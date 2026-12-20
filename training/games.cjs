// Synthetic 9x9 games. The player sees only the current hand. A game seed
// determines every draw independently of how long either player survives.
const fs = require('node:fs')
const path = require('node:path')
const source = ['rules','model','profile','strategy']
  .map(name => fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n')
const {Rules,Profile,createStrategy} = new Function(source+'\nreturn {Rules,Profile,createStrategy}')()

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let x = Math.imul(seed ^ seed >>> 15, seed | 1)
    x ^= x + Math.imul(x ^ x >>> 7, x | 61)
    return ((x ^ x >>> 14) >>> 0) / 4294967296
  }
}

function games(seed, count, limit) {
  const rand = random(seed)
  const big = ['111/111/111','11111','1/1/1/1/1','111/111','11/11/11']
  const pick = pool => pool[Math.floor(rand()*pool.length)]
  return Array.from({length:count}, (_,i) => {
    const hard = i%2===1
    const hands = Array.from({length:limit}, (_,turn) => {
      const h = Array.from({length:3}, () => pick(Rules.catalog))
      if (hard && turn%3===2) h[Math.floor(rand()*3)] = pick(big)
      return h
    })
    return {hard,hands}
  })
}

function playGame(engine, game, fast) {
  let b = Array(9).fill(0)
  let survived = 0
  for (const hand of game.hands) {
    if (fast) b = engine.simulateHand(b,hand)
    else {
      // No wall-clock cutoffs in the benchmark. Each engine must finish
      // the same search even on a busy runner. Play one full plan per hand.
      const result = engine.solve({b,hand,budget:Infinity})
      b = result.plans[0]?.b
    }
    if (!b) break
    survived++
  }
  return survived
}

module.exports = {random,games,playGame,Profile,createStrategy}
