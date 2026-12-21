// Each row is a bit mask, least significant bit at the left edge.
const Rules = (() => {
  const count = Array.from({length:1024}, (_,x)=>x.toString(2).split('1').length-1)
  function shape(s) {
    const lines=s.split('/'), h=lines.length, w=lines[0].length
    if(!w || w>5 || h>5 || lines.some(l=>l.length!==w || /[^01]/.test(l) || !l.includes('1'))
      || Array.from({length:w},(_,i)=>lines.every(l=>l[i]==='0')).some(Boolean))
      throw Error('Forme invalide ou non recadrée')
    const rows=lines.map(l=>parseInt([...l].reverse().join(''),2))
    return {s,w,h,rows,size:rows.reduce((a,r)=>a+count[r],0)}
  }
  // Different orientations are separate possible draws in the catalogue.
  function catalogueOrientations(s) {
    const list=[]
    for(let i=0;i<4;i++){
      list.push(s)
      const rows=s.split('/').reverse()
      s=[...rows[0]].map((_,x)=>rows.map(l=>l[x]).join('')).join('/')
    }
    return list
  }
  const catalog=[...new Set(['1','11','111','1111','11111','11/11','111/111','111/111/111',
    '10/11','10/10/11','01/01/11','100/100/111','111/010','110/011','011/110',
    '10/01','100/010/001','010/111/010','111/010/010','101/111','11/11/10','11/11/01'].flatMap(catalogueOrientations))]
  const cache=new Map()
  function placements(n,s) {
    const key=n+':'+s
    if(cache.has(key)) return cache.get(key)
    const p=shape(s), list=[]
    for(let y=0;y<=n-p.h;y++) for(let x=0;x<=n-p.w;x++)
      list.push({x,y,s,columns:((1<<p.w)-1)<<x,rows:p.rows.map(r=>r<<x)})
    cache.set(key,list)
    return list
  }
  function fits(b,p) {
    for(let i=0;i<p.rows.length;i++) if(b[p.y+i]&p.rows[i])return false
    return true
  }
  // Compute both sets of lines before removing their union.
  function play(b,p,stable=false) {
    if(!fits(b,p))return null
    const a=b.slice(), full=(1<<b.length)-1
    let rows=0,cols=stable ? p.columns : full
    for(let i=0;i<p.rows.length;i++){
      const y=p.y+i
      a[y]|=p.rows[i]
      if(a[y]===full)rows|=1<<y
    }
    // After a simulated clear, only touched rows and columns can newly fill.
    if(stable){
      for(let y=0;cols && y<a.length;y++)cols&=a[y]
    }else{
      for(let y=0;y<a.length;y++){
        cols&=a[y]
        if(a[y]===full)rows|=1<<y
      }
    }
    if(cols||rows)for(let i=0;i<a.length;i++)a[i]=(rows>>i)&1?0:a[i]&~cols
    return {b:a,rows,cols,lines:count[rows]+count[cols]}
  }
  function occupied(b){return b.reduce((a,r)=>a+count[r],0)}
  // Group observed starting boards by occupancy and room for a 3x3 square.
  function bucket(b){
    const n=b.length,full=(1<<n)-1
    let roomy=false
    for(let i=2;i<n&&!roomy;i++){
      const free=full&~(b[i]|b[i-1]|b[i-2])
      roomy=Boolean(free&(free>>1)&(free>>2))
    }
    return n+'/'+Math.floor(occupied(b)*8/(n*n))+'/'+Number(roomy)
  }
  function observedMove(old,next){
    if(!old||old.b.length!==next.b.length)return null
    let found=null
    for(let i=0;i<old.hand.length;i++){
      const s=old.hand[i]
      if(!s)continue
      const rest=old.hand.map((v,j)=>j===i?null:v)
      if(rest.some(Boolean)?rest.join()!==next.hand.join():!next.hand.every(Boolean))continue
      for(const p of placements(old.b.length,s)){
        const result=play(old.b,p)
        if(result && result.b.join()===next.b.join()){
          if(found)return null // More than one placement explains the clear.
          found={i,s,x:p.x,y:p.y,...result}
        }
      }
    }
    return found
  }
  function consistent(old,next) {
    if(!old||old.b.length!==next.b.length)return true
    if(old.b.join()===next.b.join() && old.hand.join()===next.hand.join())return true
    return old.hand.some((s,i)=>{
      if(!s)return false
      const rest=old.hand.map((v,j)=>j===i?null:v)
      if(rest.some(Boolean)?rest.join()!==next.hand.join():next.hand.filter(Boolean).length!==3)return false
      return placements(old.b.length,s).some(p=>play(old.b,p)?.b.join()===next.b.join())
    })
  }
  return {shape,placements,play,fits,catalog,count,occupied,consistent,bucket,observedMove}
})()

if (typeof module !== 'undefined') module.exports = Rules
