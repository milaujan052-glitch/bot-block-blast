const {random,games,playGame,createStrategy} = require('./games.cjs')

// Allowed range and initial mutation scale. The full solver's detail and
// projection weights stay fixed, since the beam omits both.
const limits = {
  blocks:[.4,4,.65], edges:[.25,4,.7], near:[-1,2.5,.75],
  squares:[0,4,.95], bars:[0,2,.48], corners:[0,4,.95],
  empty:[-3,3,1.1], reward:[0,2,.42]
}
function mutate(base,rand,scale) {
  const weights = {...base}
  for (const [name,[min,max,step]] of Object.entries(limits)) {
    const change = (rand()+rand()+rand()-1.5)*2*step*scale
    weights[name] = +Math.min(max,Math.max(min,base[name]+change)).toFixed(3)
  }
  return weights
}

function evolve(base,seed,{rounds=6,size=10,batch=64,limit=36}={}) {
  const rand = random(seed)
  let parents = [base]
  for (let r=0; r<rounds; r++) {
    // All candidates in one generation play the exact same games. Refresh
    // both the sequences and the scores of surviving parents every round.
    const pool = games(seed+r+1,batch,limit)
    const candidates = parents.slice()
    while (candidates.length<size) {
      candidates.push(mutate(parents[candidates.length%parents.length],rand,1.4-r/rounds))
    }
    const ranked = candidates.map(weights=>{
      const engine = createStrategy(weights)
      const score = pool.reduce((sum,g)=>sum+playGame(engine,g,true),0)
      return {weights,score}
    }).sort((a,b)=>b.score-a.score)
    parents = ranked.slice(0,3).map(p=>p.weights)
    console.log('Génération',r+1,'·',ranked[0].score,'tirages réussis sur',batch,'parties')
  }
  return parents
}
module.exports = {evolve}
