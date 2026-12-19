const sample={b:[506,488,479,406,22,23,375,375,247],hand:['111/001','1111','11111']}
assert.equal(Strategy.solve(sample).leaves,0)
// Free one square in row 6. Every plan must retain the original tray shapes.
const playable={...sample,b:sample.b.with(5,7)}
const win=Strategy.solve(playable)
assert.equal(win.leaves,12)
const scenarios=Model.scenarios([])
assert.equal(win.trials,scenarios.length)
assert.equal(win.replays,0)
assert.ok(scenarios.every(p=>p.hands.length===4 && p.hands.every(h=>h.length===3)))
const firstDraws=new Set(scenarios.flatMap(p=>p.hands[0]))
assert.ok(catalog.every(s=>firstDraws.has(s)))
const open=Strategy.solve({b:Array(9).fill(0),hand:['1',null,null]})
assert.equal(open.plans[0].horizon,4)
for(const plan of win.plans){
  assert.deepEqual(plan.path.map(p=>p.i).sort(),[0,1,2])
  for(const p of plan.path)assert.equal(p.s,sample.hand[p.i])
}
// An upright bar is legal only when it was actually drawn upright.
const vertical={...sample,hand:sample.hand.with(1,'1/1/1/1')}
assert.equal(Strategy.solve(vertical).leaves,71)
assert.equal(Strategy.solve({...sample,b:Array(9).fill(0),budget:0}).partial,true)
const hist=Array.from({length:18},()=>({...sample,n:9,fill:.6}))
assert.equal(Model.stats(hist)[0].p,1)
assert.equal(Model.stats(hist)[0].high,1)
assert.equal(Model.stats(hist).length,3)
const mixed=Model.scenarios(hist)
assert.equal(mixed.filter(p=>p.observed).length,15)
assert.ok(mixed.filter(p=>!p.observed).length>=8)
assert.ok(mixed.filter(p=>p.observed).every(p=>p.hands.every(hand=>hand===sample.hand)))
assert.equal(Strategy.solve({...playable, history:hist}).replays,15)
assert.equal(Model.pool(hist,sample.b).length,18)
assert.equal(Model.pool(hist,Array(8).fill(0)).length,0)
function exhaustive(b,hand){
  if(!hand.some(Boolean))return 1
  let sum=0
  for(const [i,s] of hand.entries())if(s)
    for(const p of placements(b.length,s)){
      const r=reference(b,p)
      if(r)sum+=exhaustive(r,hand.with(i,null))
    }
  return sum
}
for(let t=0;t<45;t++){
 const b=Array.from({length:6},()=>1+Math.floor(rand()*62))
 if(b.reduce((a,r)=>a&r))continue
 const hand=Array.from({length:3},()=>catalog[Math.floor(rand()*catalog.length)])
 const result=Strategy.solve({b,hand})
 assert.equal(result.leaves,exhaustive(b,hand))
 assert.equal(result.plans.length>0,result.leaves>0)
}
let times=[],total=0
for(let round=0;round<4;round++){
 let b=Array(9).fill(0)
 for(let t=0;t<15;t++){
   let hand=Array.from({length:3},()=>catalog[Math.floor(rand()*catalog.length)])
   const r=Strategy.solve({b,hand})
   times.push(r.ms)
   total+=r.leaves
   if(!r.plans.length)break
   const plan=r.plans[0]
   assert.equal(plan.path.length,3)
   for(const p of plan.path){
     assert.equal(hand[p.i],p.s)
     const next=reference(b,p),rest=hand.with(p.i,null)
     if(rest.some(Boolean))assert(Rules.consistent({b,hand},{b:next,hand:rest}))
     b=next
     hand=rest
     assert.deepEqual(b,p.b)
   }
 }
}
times.sort((a,b)=>a-b)
console.log(times.length,'tirages en 4 parties simulées,',total,'séquences, médiane',times[Math.floor(times.length/2)],'ms, max',times.at(-1),'ms')
