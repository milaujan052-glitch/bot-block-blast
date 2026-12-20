const assert = require('node:assert/strict')
const {test} = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {games,createStrategy,Profile,playGame} = require('../training/games.cjs')
const {assess,evaluate,select} = require('../training/evaluate.cjs')
const {evolve} = require('../training/search.cjs')
const {profileSource,save} = require('../training/train.cjs')
const Rules = require('../src/rules.js')

test('Les parties et la sélection dépendent de la graine et non du joueur',()=>{
  const pool = games(24,8,6)
  assert.deepEqual(pool,games(24,8,6))
  assert.notDeepEqual(pool,games(2024,8,6))
  assert.equal(pool.filter(g=>g.hard).length,4)
  for(const game of pool) for(const hand of game.hands) {
    assert.equal(hand.length,3)
    assert.ok(hand.every(s=>Rules.catalog.includes(s)))
  }
  const opts={rounds:2,size:4,batch:6,limit:10}
  const a = evolve(Profile,21,opts)
  assert.deepEqual(a,evolve(Profile,21,opts))
  assert.equal(a.length,3)
  assert.equal(select(a,[{scores:[2,4,0]},{scores:[0,1,3]}]).winner,a[1])
})

test('Le simulateur garde les orientations du bac et exige une suite complète',()=>{
  const engine = createStrategy(Profile)
  const b = [506,488,479,406,22,23,375,375,247]
  const hand = ['111/001','1111','11111']
  assert.equal(engine.simulateHand(b,hand),undefined)
  const vertical = hand.with(1,'1/1/1/1')
  assert.ok(engine.simulateHand(b,vertical))
  assert.equal(hand[1],'1111')
})

test('Le contrôle en parallèle donne les mêmes résultats que le moteur complet',async()=>{
  const rows = await evaluate([Profile,Profile],45,2,1)
  const engine = createStrategy(Profile)
  games(45,2,1).forEach((g,i)=>{
    const score = playGame(engine,g,false)
    assert.deepEqual(rows[i],{hard:g.hard,scores:[score,score]})
  })
})

function outcomes(gain) {
  return Array.from({length:80},(_,i)=>({hard:i%2===1,scores:[15,15+gain(i)]}))
}
test('Un écart faible, incertain ou défavorable aux grands blocs est refusé',()=>{
  assert.equal(assess(outcomes(()=>0)).accepted,false)
  assert.equal(assess(outcomes(i=>i%4===0 ? 1 : 0)).accepted,false)
  assert.equal(assess(outcomes(i=>i%4<2 ? -9 : 11)).accepted,false)
  assert.equal(assess(outcomes(i=>i%2===0 ? 10 : -1)).accepted,false)
  assert.equal(assess(outcomes(()=>5).slice(0,20)).accepted,false)
  assert.equal(assess(outcomes(()=>5)).accepted,true)
})

test('Seul un profil retenu produit une copie lançable, sans changer l’original',t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'blocpilot-training-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const candidate = {...Profile,blocks:Profile.blocks+.1}
  const report = {seed:7,candidate,result:assess(outcomes(()=>0))}
  const src = path.join(__dirname,'../src/profile.js')
  const before = fs.readFileSync(src,'utf8')
  save(path.join(dir,'reject'),report)
  assert.equal(fs.existsSync(path.join(dir,'reject/BlocPilot')),false)
  save(path.join(dir,'pass'),{...report,result:assess(outcomes(()=>2))})
  const copy = path.join(dir,'pass/BlocPilot')
  assert.equal(fs.readFileSync(path.join(copy,'src/profile.js'),'utf8'),profileSource(candidate))
  for (const name of ['desktop/search.js','desktop/vendor/koffi.node','Lancer BlocPilot.cmd','image.png']) {
    assert.ok(fs.existsSync(path.join(copy,name)))
  }
  assert.equal(fs.readFileSync(src,'utf8'),before)
})

test('Le rapport de comparaison publié respecte le seuil de sélection',()=>{
  const report = require('../benchmarks/2.3.0.json')
  assert.deepEqual(assess(report.validation),report.result)
  assert.equal(report.result.accepted,true)
  assert.deepEqual(report.candidate,Profile)
})
