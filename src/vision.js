// Profile for the navy board and blue tray in image.png. All distances scale
// with the detected frame, never with the position of the game on the screen.
const Vision=((Rules)=>{
  function locate({data:d,width:w,height:h}){
    const navy=i=>d[i]<30&&d[i+1]<51&&d[i+2]>=91&&d[i+2]<142&&d[i+3]>200
    let best
    for(let y=0;y<h;y++){
      let start=-1
      for(let x=0;x<=w;x++){
        if(x<w&&navy(4*(y*w+x))){if(start<0)start=x;continue}
        if(start<0)continue
        const l=start,size=x-l
        start=-1
        if(size<125||size>h||best&&size<best.size*.94)continue
        const cx=l+Math.floor(size/2)
        let top=y
        while(top>0&&navy(4*((top-1)*w+cx)))top--
        if(top+size>h+3)continue
        let hit=0
        for(let i=1;i<20;i++){
          const a=Math.round(i*size/20),m=Math.round(.012*size)
          for(const [u,v] of [[a,m],[a,size-m],[m,a],[size-m,a]])
            if(navy(4*((top+v)*w+l+u)))hit++
        }
        // Allow a few more compressed border pixels on small captures.
        const minimum = size < 250 ? 67 : 68
        if(hit>=minimum&&(!best||hit>best.hit||hit===best.hit&&size>best.size))best={l,top,size,hit}
      }
    }
    if(!best)throw Error('Cadre bleu introuvable. Montre la grille entière et les pièces.')
    const {l,top,size}=best
    const span=size*.947, x=l+size*.0265,y=top+size*.0265
    // Compare boundary contrast at candidate grid pitches against cell interiors.
    const delta=(i,j)=>Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2])
    const scores=[]
    for(let n=6;n<=10;n++){
      const step=span/n, r=Math.max(1,Math.round(step*.04))
      let score=0
      for(let a=1;a<n;a++)for(let b=0;b<n;b++)for(const f of [.3,.5,.7]){
        const i=4*(Math.floor(y+(b+f)*step)*w+Math.floor(x+a*step))
        const j=4*(Math.floor(y+a*step)*w+Math.floor(x+(b+f)*step))
        score+=delta(i-4*r,i+4*r)+delta(j-4*r*w,j+4*r*w)
        score+=delta(i,i+4*r)+delta(j,j+4*r*w)
      }
      scores.push({n,score:score/(n*(n-1)*3)})
    }
    scores.sort((a,b)=>b.score-a.score)
    if(scores[0].score<scores[1].score*1.14||scores[0].score<16)
      throw Error('Taille de grille incertaine. Utilise la saisie manuelle.')
    return {l,top,size,n:scores[0].n,x,y,step:span/scores[0].n}
  }
  function board(img,g){
    const {data:d,width:w}=img,{x,y,step,n}=g,b=Array(n).fill(0)
    const doubts=[]
    for(let j=0;j<n;j++)for(let k=0;k<n;k++){
      let empty=0
      for(const a of [.24,.5,.76])for(const c of [.24,.5,.76]){
        const i=4*(Math.floor(y+(j+a)*step)*w+Math.floor(x+(k+c)*step))
        if(d[i]<59&&d[i+1]>=40&&d[i+1]<96&&d[i+2]>130&&d[i+2]<195)empty++
      }
      if(empty<=4)b[j]|=1<<k
      if(empty>1&&empty<8)doubts.push('L'+(j+1)+' C'+(k+1))
    }
    const full=(1<<n)-1
    if(b.includes(full)||b.reduce((v,r)=>v&r,full))doubts.push('ligne ou colonne en cours d’effacement')
    return {b,doubts}
  }
  function connected(piece){
    const reached = piece.rows.map(()=>0)
    reached[0] = piece.rows[0] & -piece.rows[0]
    for(let i=1;i<piece.size;i++){
      for(let y=0;y<piece.h;y++){
        const adjacent = reached[y-1] | reached[y] | reached[y+1]
        reached[y] = piece.rows[y] & (adjacent | adjacent<<1 | adjacent>>1)
      }
    }
    return reached.every((mask,y)=>mask===piece.rows[y])
  }
  function pieces({data:d,width:w,height:h},g){
    const {l,top,size}=g,pitch=size*.0401
    const bg=i=>d[i]>=24&&d[i]<91&&d[i+1]>=30&&d[i+1]<105&&d[i+2]>=104&&d[i+2]<167&&d[i+2]-d[i]>38
    let begin=0,end=0
    for(let y=Math.floor(top+size*1.04);y<Math.min(h,top+size*1.85);y++){
      const blue=[.355,.645].every(u=>bg(4*(y*w+Math.floor(l+size*u))))
      if(blue){if(!begin)begin=y;end=y}
      else if(end-begin>size*.18)break
      else begin=end=0
    }
    if(end-begin<size*.18||end-begin>size*.26||end>=h-1)
      throw Error('Zone des pièces introuvable. Inclure le bas du jeu.')
    const cy=(begin+end)/2,doubts=[]
    const slots=[.215,.5,.785].map(u=>({x:l+size*u,y:cy,pitch}))
    const hand=slots.map(({x:cx},id)=>{
      const label='pièce '+(id+1)
      let left=w,right=0,up=h,down=0,total=0
      for(let y=Math.ceil(cy-2.55*pitch);y<=cy+2.55*pitch;y++)
        for(let x=Math.ceil(cx-2.65*pitch);x<=cx+2.65*pitch;x++){
          // Discard isolated compression artefacts and one-pixel colour fringes.
          const index=4*(y*w+x)
          if(bg(index) || (bg(index-4) && bg(index+4)) ||
            (bg(index-4*w) && bg(index+4*w)))continue
          left=Math.min(left,x);right=Math.max(right,x)
          up=Math.min(up,y);down=Math.max(down,y);total++
        }
      if(total < pitch*pitch*.06)return null
      const dx=(right-left+1)/pitch,dy=(down-up+1)/pitch
      const cols=Math.round(dx),rows=Math.round(dy)
      if(!cols||!rows||cols>5||rows>5||Math.abs(dx-cols)>.29||Math.abs(dy-rows)>.29||
        Math.abs((left+right)/2-cx)>pitch*.3||Math.abs((up+down)/2-cy)>pitch*.3){
        doubts.push(label);return null
      }
      const lines=[]
      for(let y=0;y<rows;y++){
        let line=''
        for(let x=0;x<cols;x++){
          let k=0
          for(const a of [.25,.5,.75])for(const b of [.25,.5,.75]){
            const i=4*(Math.floor(cy+(y+b-rows/2)*pitch)*w+Math.floor(cx+(x+a-cols/2)*pitch))
            if(!bg(i))k++
          }
          if(k>1&&k<8)doubts.push(label)
          line+=k>=5?'1':'0'
        }
        lines.push(line)
      }
      const s=lines.join('/')
      try{
        const p=Rules.shape(s)
        const areaError=Math.abs(total/(pitch*pitch*p.size)-1)
        // The catalogue is a forecast list, not an exhaustive list of game pieces.
        // Require stronger area and connectivity evidence for novel shapes.
        if(areaError>.25 || (!Rules.catalog.includes(s) && (areaError>.14 || !connected(p))))
          doubts.push(label)
        return s
      }catch{doubts.push(label);return null}
    })
    return {hand,slots,doubts:[...new Set(doubts)],end}
  }
  function read(img){
    const g=locate(img),a=board(img,g),t=pieces(img,g)
    if(!t.hand.some(Boolean))throw Error('Aucune pièce lisible. Attente du tirage.')
    return {b:a.b,hand:t.hand,slots:t.slots,doubts:[...a.doubts,...t.doubts],g,end:t.end}
  }
  return {read,locate,board,pieces}
})(typeof Rules !== 'undefined' ? Rules : require('./rules.js'))

if (typeof module !== 'undefined') module.exports = Vision
