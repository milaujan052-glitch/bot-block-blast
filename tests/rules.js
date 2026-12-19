const assert=require('node:assert/strict')
const {shape,catalog,play,placements}=Rules
function reference(b,p){
  const n=b.length,a=b.map(r=>Array.from({length:n},(_,i)=>(r>>i)&1))
  for(const [dy,l] of p.s.split('/').entries())for(let x=0;x<l.length;x++)if(+l[x]){
    if(a[p.y+dy][p.x+x])return null
    a[p.y+dy][p.x+x]=1
  }
  const rows=a.map(l=>l.every(Boolean)),cols=a.map((_,x)=>a.every(l=>l[x]))
  return a.map((l,y)=>l.reduce((r,v,x)=>r+(!rows[y]&&!cols[x]?v<<x:0),0))
}
assert.deepEqual(play([6,1,1],placements(3,'1')[0]),{b:[0,0,0],rows:1,cols:1,lines:2})
let seed=1234
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
let checks=0
for(const n of [6,8,9,10])for(const s of catalog){
  const a=shape(s)
  assert.equal(placements(n,s).length,(n-a.w+1)*(n-a.h+1))
  for(const p of placements(n,s)){
    const b=Array.from({length:n},()=>Math.floor(rand()*2**n)&Math.floor(rand()*2**n))
    assert.deepEqual(play(b,p)?.b??null,reference(b,p))
    checks++
  }
}
console.log(checks,'simulations conformes au modèle matriciel',catalog.length,'formes')
