function createStrategy(weights){
  const {count,occupied,placements,play,fits,catalog}=Rules
  // Cheap evaluation for every leaf. Exposed edges measure fragmentation.
  function quick(b){
    const n=b.length,full=(1<<n)-1
    let edges=0,near=0,blocks=0,space=0,pairs=full,prev=full,wide=0,tall=0
    let turns=0,lastEdge=0,empty=0,used=0
    let zero=full,one=0,two=0
    for(let i=0;i<n;i++){
      const r=b[i],free=full^r
      // Count columns with one or two empty cells in parallel.
      two=(two&r)|(one&free)
      one=(one&r)|(zero&free)
      zero&=r
      blocks+=count[r]
      const edge=(r^(r>>1))&(full>>1)
      edges+=count[edge]+(i?count[r^b[i-1]]:0)
      // Count turns along cell boundaries. Two diagonally opposite filled
      // cells contribute two turns, a straight boundary contributes none.
      if(i)turns+=count[edge^lastEdge]+2*count[edge&lastEdge&(r^b[i-1])]
      lastEdge=edge
      used|=r
      if(!r)empty++
      near+=count[r]===n-1?2:count[r]===n-2?1:0
      const a=free&(free>>1)&(free>>2)
      if(i>=2)space+=count[a&pairs]
      wide+=count[a&(a>>2)]
      if(i>=4)tall+=count[free & ~(b[i-1]|b[i-2]|b[i-3]|b[i-4])]
      pairs=prev&a
      prev=a
    }
    near+=2*count[one]+count[two]
    empty+=n-count[used]
    return -blocks*weights.blocks-edges*weights.edges+near*weights.near+
      Math.min(space,5)*weights.squares+(Math.min(5,wide)+Math.min(5,tall))*weights.bars-
      turns*weights.corners+empty*weights.empty
  }
  function regions(b){
    const n=b.length,a=b.slice(),sizes=[]
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      if(a[y]&(1<<x))continue
      const q=[y*n+x]
      a[y]|=1<<x
      function add(i,j){
        if(i>=0&&i<n&&j>=0&&j<n&&!(a[j]&(1<<i))){
          a[j]|=1<<i
          q.push(j*n+i)
        }
      }
      for(const v of q){
        const i=v%n,j=Math.floor(v/n)
        add(i-1,j);add(i+1,j);add(i,j-1);add(i,j+1)
      }
      sizes.push(q.length)
    }
    return sizes
  }
  function detail(b,library,frequencies){
    const holes=regions(b)
    let diversity=0,mobility=0,large=0,unavailable=0
    for(const s of library){
      let k=0
      for(const p of placements(b.length,s))if(fits(b,p))k++
      if(k)diversity++
      else unavailable+=frequencies?.get(s)||0
      if(s==='111/111/111')large=k
      mobility+=Math.log1p(k)
    }
    const penalty=holes.reduce((v,k)=>v+(k===1?6:k===2?3:k===3?1.5:0),0)
    return {diversity,large,free:b.length*b.length-occupied(b),holes,
      score:quick(b)+(diversity*1.5+mobility*.32-penalty)*weights.detail-unavailable}
  }
  function moves(b,hand){
    return hand.map((s,i)=>s?placements(b.length,s).map(p=>({...p,i})):[])
  }
  // Keep the best distinct successor states at the same depth.
  function keep(list,item,width){
    // A board with a different unused piece is a different search state.
    const key=(item.used??0)+':'+item.b.join()
    const j=list.findIndex(v=>v.key===key)
    if(j>=0){
      if(list[j].value>=item.value)return
      list.splice(j,1)
    }
    item.key=key
    let k=list.length
    while(k&&list[k-1].value<item.value)k--
    list.splice(k,0,item)
    if(list.length>width)list.pop()
  }
  const reward=l=>(l*3+l*l*2)*weights.reward
  function future(b,options,width){
    let beam=[{b,used:0,bonus:0}]
    for(let d=0;d<3;d++){
      const next=[]
      let winner=null
      for(const node of beam)for(let i=0;i<3;i++)if(!(node.used&(1<<i))){
        for(const p of options[i]){
          const r=play(node.b,p,d>0)
          if(!r)continue
          const bonus=node.bonus+reward(r.lines)
          const value=quick(r.b)+bonus
          if(d===2){
            if(!winner || value>winner.value)winner={b:r.b,value}
          }else if(next.length<width || value>next[width-1].value)
            keep(next,{b:r.b,bonus,used:node.used|(1<<i),value},width)
        }
      }
      if(d===2)return winner
      if(!next.length)return null
      beam=next
    }
    return beam[0]
  }
  // Each future hand is solved with only the information available at that turn.
  // A wider second pass checks apparent dead ends before counting a loss.
  function project(finalists,scenarios,deadline){
    const options = new Map()
    const cache = new Map()
    let trials=0, replays=0
    function advance(b,hand){
      const key = hand.join()
      if(!options.has(key))options.set(key,moves(b,hand))
      const id = key+'|'+b.join()
      if(!cache.has(id)){
        const choices = options.get(key)
        cache.set(id,future(b,choices,7) || future(b,choices,28))
      }
      return cache.get(id)
    }
    for(const scenario of scenarios){
      const run=[]
      for(const f of finalists){
        let board=f.b, survived=0, quality=0
        for(const hand of scenario.hands){
          if(performance.now()>=deadline)break
          const next=advance(board,hand)
          if(!next)break
          survived++
          board=next.b
          quality+=next.value / survived
        }
        if(performance.now()>=deadline)break
        run.push({survived,quality})
      }
      // Never compare two candidates evaluated on different draws.
      if(run.length!==finalists.length)break
      trials++
      if(scenario.observed)replays++
      run.forEach(({survived,quality},i)=>{
        const f=finalists[i]
        f.horizon=Math.max(f.horizon,survived)
        if(survived===0)f.fail++
        else if(survived<scenario.hands.length)f.later++
        const penalty=[360,170,85,40,0][survived]
        f.quality+=quality*.12-penalty
      })
    }
    if(trials)for(const f of finalists)f.value+=weights.projection*f.quality/trials
    return {trials,replays}
  }

  function solve({b,hand,history=[],outcomes={},endings={},budget=2500}){
    const begin=performance.now(),deadline=begin+budget
    const options=moves(b,hand),depth=hand.filter(Boolean).length
    const hist=Model.pool(history,b),scenarios=Model.scenarios(hist)
    const library=[...new Set([...catalog,...hist.flatMap(h=>h.hand),...hand.filter(Boolean)])]
    let leaves=0,nodes=0,partial=false
    const best=[],tried=new Map()
    const steps=Array.from({length:depth},()=>({placement:null,result:null}))
    function walk(board,used,bonus,level){
      if(level===depth){
        leaves++
        const value=quick(board)+bonus
        if(best.length<144 || value>best[143].value){
          const path=steps.map(({placement:p,result})=>({s:p.s,i:p.i,x:p.x,y:p.y,...result}))
          keep(best,{b:board,value,bonus,path},144)
        }
        return
      }
      // Different piece orders can give exactly the same board and last
      // piece. A lower bonus cannot improve any continuation of that state.
      let key
      if(level===2){
        key=used+':'+board.join()
        const previous=tried.get(key)
        if(previous && previous.bonus>=bonus){leaves+=previous.leaves;return}
      }
      const startLeaves=leaves
      for(let i=0;i<hand.length;i++)if(!(used&(1<<i))){
        for(const p of options[i]){
          if(++nodes%2048===0&&performance.now()>begin+budget*.62){partial=true;return}
          const r=play(board,p,level>0)
          if(!r)continue
          steps[level].placement=p
          steps[level].result=r
          walk(r.b,used|(1<<i),bonus+reward(r.lines),level+1)
          if(partial)return
        }
      }
      if(key)tried.set(key,{bonus,leaves:leaves-startLeaves})
    }
    if(depth)walk(b,0,0,0)
    // Penalise boards that cannot accept shapes frequently seen in this décor.
    const frequencies=new Map()
    for(const {hand} of hist)for(const s of hand)
      frequencies.set(s,(frequencies.get(s)||0)+12/(3*(hist.length+12)))
    const finalists=best.map(v=>{
      const info=detail(v.b,library,frequencies)
      const group=Rules.bucket(v.b),record=outcomes[group],end= endings[group]
      // A bounded adjustment, shrunk toward neutral for small samples.
      const learned=record && record[1]>=8 ? 8*(2*record[0]-record[1])/(record[1]+24) : 0
      const terminal=end && end[1]>=8 ? 4*(2*end[0]-end[1])/(end[1]+24) : 0
      return {...v,info,value:info.score+v.bonus+learned+terminal,fail:0,later:0,quality:0,horizon:0}
    }).sort((a,b)=>b.value-a.value).slice(0,10)
    const projection=finalists.length ? project(finalists,scenarios,deadline) :
      {trials:0,replays:0}
    finalists.sort((a,b)=>b.value-a.value)
    return {plans:finalists.slice(0,3),leaves,partial,...projection,depth,library:library.length,
      observed:hist.length,ms:Math.round(performance.now()-begin)}
  }
  // Use the same beam search as the projection for low-cost training games.
  function simulateHand(b,hand) {
    const choices=moves(b,hand)
    return (future(b,choices,22) || future(b,choices,64))?.b
  }
  return {solve,regions,detail,simulateHand}
}
const Strategy=createStrategy(Profile)
