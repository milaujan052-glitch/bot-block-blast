const {availableParallelism} = require('node:os')
const {Worker, workerData, parentPort, isMainThread} = require('node:worker_threads')
const {games,playGame,createStrategy} = require('./games.cjs')

function evaluate(profiles,seed,count,limit) {
  const inputs = games(seed,count,limit)
  const workers = Math.max(1,Math.min(4,availableParallelism()-1,count))
  // Split by game, not by player. Each worker tests all profiles on its
  // sequences, with no adaptive feedback during validation.
  const tasks = Array.from({length:workers},(_,id) => new Promise((resolve,reject) => {
    const subset = inputs.filter((_,i)=>i%workers===id)
    const worker = new Worker(__filename,{workerData:{subset,profiles}})
    worker.once('message',resolve)
    worker.once('error',reject)
    worker.once('exit',code=>{ if(code!==0) reject(Error('Worker '+code)) })
  }))
  return Promise.all(tasks).then(shards=>inputs.map((_,i)=>shards[i%workers][Math.floor(i/workers)]))
}

if (!isMainThread) {
  const engines = workerData.profiles.map(createStrategy)
  parentPort.postMessage(workerData.subset.map(game=>({
    hard:game.hard, scores:engines.map(engine=>playGame(engine,game,false))
  })))
}

function select(profiles,rows) {
  const totals = profiles.map((_,i)=>rows.reduce((n,row)=>n+row.scores[i],0))
  return {winner:profiles[totals.indexOf(Math.max(...totals))],totals}
}

function assess(rows) {
  const difference = ({scores:[base,candidate]})=>candidate-base
  const n = rows.length
  const sum = (list,fn)=>list.reduce((v,row)=>v+fn(row),0)
  const mean = sum(rows,difference)/n
  const se = Math.sqrt(sum(rows,row=>(difference(row)-mean)**2)/(n*(n-1)))
  const lower = mean-1.99*se // paired 95% interval, 80 independent games
  const easyGain = sum(rows.filter(r=>!r.hard),difference)
  const hardGain = sum(rows.filter(r=>r.hard),difference)
  const reference = sum(rows,r=>r.scores[0])
  const candidate = sum(rows,r=>r.scores[1])
  const accepted = n===80 && rows.filter(r=>r.hard).length===40 &&
    lower>0 && easyGain>=0 && hardGain>=0 && candidate>reference*1.03
  return {accepted,reference,candidate,easyGain,hardGain,lower,mean,
    wins:rows.filter(r=>difference(r)>0).length,
    losses:rows.filter(r=>difference(r)<0).length}
}
module.exports = {evaluate,select,assess}
