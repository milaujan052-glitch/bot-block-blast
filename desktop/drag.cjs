const {setTimeout: delay} = require('node:timers/promises')
const Rules = require('../src/rules.js')
const Vision = require('../src/vision.js')

function samePosition(a, b) {
  return JSON.stringify([a.b, a.hand]) === JSON.stringify([b.b, b.hand])
}

function geometry(frame, move) {
  const {g, hand, slots, b} = frame
  const {i, s, x, y} = move
  if (frame.doubts.length || !Number.isInteger(i) || !s || s !== hand[i])
    throw Error('Pièce incertaine.')
  const placement = Rules.placements(g.n, s).find(p => p.x === x && p.y === y)
  if (!placement || !Rules.fits(b, placement)) throw Error('Place indisponible.')
  const piece = Rules.shape(s)
  const cells = []
  for (let row=0; row<piece.h; row++) {
    for (let col=0; col<piece.w; col++) {
      if (!(piece.rows[row] & (1<<col))) continue
      cells.push({x:col+.5-piece.w/2, y:row+.5-piece.h/2})
    }
  }
  // The bounding-box centre can be a hole. Grab the nearest filled block.
  const norm = a => a.x*a.x + a.y*a.y
  cells.sort((a,b) => norm(a)-norm(b))
  const slot = slots[i]
  const grab = {
    x: Math.floor(slot.x + cells[0].x*slot.pitch),
    y: Math.floor(slot.y + cells[0].y*slot.pitch)
  }
  const center = {x:g.x+(x+piece.w/2)*g.step, y:g.y+(y+piece.h/2)*g.step}
  return {grab, center, cells, step:g.step}
}

// Find the held piece relative to the intended centre. Only count pixels that
// changed since pickup, so existing pieces of the same colour don't attract it.
function locateHeld(before, after, shape, scale=1) {
  const {grab, center, cells, step} = shape
  const {width, height} = before
  const pitch=step*scale
  const source = (grab.y*width+grab.x)*4
  function match(x,y) {
    const ix = Math.floor(x), iy = Math.floor(y)
    if (ix<0 || iy<0 || ix>=width || iy>=height) return 0
    const px = (iy*width+ix)*4
    let change=0, distance=0
    for (let c=0; c<3; c++) {
      change += Math.abs(after.data[px+c]-before.data[px+c])
      distance += Math.abs(after.data[px+c]-before.data[source+c])
    }
    return change > 65 ? Math.max(0, 1-distance/320) : 0
  }
  // The game shrinks the tiles when the preview snaps to the board.
  // Match their inner faces and use the outer edges to refine the centre.
  const inner = [-.21, 0, .21]
  const outer = [-.37, .37]
  let best = null
  for (let dy=-36; dy<=36; dy++) {
    for (let dx=-18; dx<=18; dx++) {
      const offset = {x:dx*step/8, y:dy*step/8}
      let total = 0, visible = 0
      for (const cell of cells) {
        const x = center.x + cell.x*pitch + offset.x
        const y = center.y + cell.y*pitch + offset.y
        let hit = 0
        for (const a of inner) for (const b of inner)
          hit += match(x+a*pitch, y+b*pitch)
        let edge = 0
        for (const d of outer)
          edge += match(x+d*pitch,y) + match(x,y+d*pitch)
        total += (hit + edge*.25)/10
        if (hit>2.7) visible++
      }
      const score = total/cells.length - .001*Math.hypot(dx,dy)
      if (visible >= Math.ceil(.6*cells.length) && score>.38 && (!best || score>best.score))
        best = {...offset, score, visible}
    }
  }
  if (best) best.aligned = best.visible === cells.length &&
    Math.max(Math.abs(best.x),Math.abs(best.y)) <= step*.25
  return best
}

// Travel can display a tray-sized piece until it snaps. Prefer the normal
// size and try smaller previews when the full silhouette isn't visible.
function travelHeld(before, after, shape) {
  for (const scale of [1,.75,.45]) {
    const held=locateHeld(before,after,shape,scale)
    if(held && held.visible===shape.cells.length)return held
  }
  return null
}

function createDrag(driver) {
  let stopped = false, down = false, busy = false
  function release() {
    if (down) {
      driver.button(false)
      down = false
    }
  }
  function stop() {
    stopped = true
    release()
  }

  async function play(position, move, tuning={}) {
    const started=Date.now()
    const level=Math.min(4,Math.max(0,Math.floor((Number(tuning?.streak)||0)/8)))
    const tick=16-level*2
    if (stopped || busy) throw Error('Commande indisponible.')
    busy = true
    try {
      const rect = driver.rect()
      const screenPoint = p => ({x:rect.left+Math.round(p.x), y:rect.top+Math.round(p.y)})
      let point
      function check() {
        if (stopped) throw Error('Arrêt demandé.')
        if (!driver.active() || JSON.stringify(driver.rect()) !== JSON.stringify(rect))
          throw Error('Fenêtre déplacée ou inactive.')
        if (point) {
          const pos = driver.position()
          if (Math.hypot(point.x-pos.x, point.y-pos.y)>3)
            throw Error('Souris reprise en main.')
          if (!driver.contains(point)) throw Error('Fenêtre recouverte.')
        }
      }
      function go(destination) {
        check()
        if (!driver.contains(destination)) throw Error('Trajet masqué. Dégage le jeu.')
        driver.move(destination)
        point = destination
      }
      async function glide(to, steps) {
        const start = point
        for (let i=1; i<=steps; i++) {
          const f=i/steps
          go({x:Math.round(start.x+(to.x-start.x)*f), y:Math.round(start.y+(to.y-start.y)*f)})
          await delay(tick)
        }
        check()
      }

      check()
      if (driver.held()) throw Error('Relâche le bouton de la souris.')
      const before = driver.snapshot(rect)
      let frame
      try {
        frame = Vision.read(before,position.decor)
        if (frame.doubts.length) throw Error('Windows · vérifie '+frame.doubts.slice(0,3).join(', ')+'.')
        if (!samePosition(frame, position)) {
          if (frame.b.join() !== position.b.join()) throw Error('Le plateau a changé.')
          throw Error('Les pièces diffèrent à l’écran.')
        }
      } catch (error) {
        // No mouse input yet. Let the panel reacquire a stable position.
        error.code = 'RECHECK'
        throw error
      }
      const shape = geometry(frame, move)
      const start = screenPoint(shape.grab)
      // In the recorded game the cursor is about 200 px below the piece
      // at a 59 px pitch. Scale this initial estimate, then use visual feedback.
      const travel = frame.decor === 'travel'
      const probe = {x:frame.g.x+frame.g.step*4,y:frame.g.y+frame.g.step*7}
      const wood = frame.decor === 'third'
      // The wooden game lifts a held piece about 110 px at a 39 px pitch.
      const lift = wood ? 2.8 : 3.4
      const fallback = travel ? probe : {x:shape.center.x, y:shape.center.y+lift*shape.step}
      const learned=tuning?.offset
      const known=learned?.count>=3 && Math.abs(learned.dx)<=3 && Math.abs(learned.dy)<=7
      const estimate=known && {x:shape.center.x+learned.dx*shape.step,
        y:shape.center.y+learned.dy*shape.step}
      const useOffset=known && driver.contains(screenPoint(estimate))
      const goal=screenPoint(useOffset ? estimate : fallback)
      for (let n=0; n<=22; n++) {
        const sample = {x:Math.round(start.x+(goal.x-start.x)*n/22),
                        y:Math.round(start.y+(goal.y-start.y)*n/22)}
        if (!driver.contains(sample)) throw Error('Trajet masqué. Dégage le jeu.')
      }
      go(start)
      await delay(80)
      check()
      if (driver.held()) throw Error('Souris déjà utilisée.')
      driver.button(true)
      down = true
      await delay(travel ? 180 : 110)
      if(travel || wood){
        // Cross the drag threshold gradually while the left button is down.
        await glide({x:start.x,y:start.y-Math.round(shape.step*.35)},6)
      }
      await glide(goal, 22)
      if (travel && !useOffset) {
        // Measure the enlarged piece away from the tray, including sideways
        // displacement when pickup is off-centre. Only then approach the target.
        await delay(160)
        check()
        const observed = travelHeld(before, driver.snapshot(rect), {
          ...shape, center:{x:probe.x,y:probe.y-2*shape.step}
        })
        if (!observed || observed.visible !== shape.cells.length) {
          await glide(start,18)
          throw Error('Block travel · pièce déplacée introuvable. Retour au bac.')
        }
        const target = screenPoint({x:shape.center.x-observed.x,
          y:shape.center.y+2*shape.step-observed.y})
        if (!driver.contains(target)) {
          await glide(start,18)
          throw Error('Block travel · cible hors fenêtre. Retour au bac.')
        }
        await glide(target,22)
      }
      // Some games lift the piece above the cursor or enlarge it on pickup.
      for (let attempt=0; attempt<4; attempt++) {
        await delay(160)
        check()
        const after = driver.snapshot(rect)
        const held = travel ? travelHeld(before,after,shape) : locateHeld(before,after,shape,wood ? 1.12 : 1)
        if (!held) break
        // Centre more precisely if the preview sits on the edge of a valid snap.
        const nearCenter = Math.max(Math.abs(held.x),Math.abs(held.y)) < shape.step*.2
        if (held.aligned && (nearCenter || attempt >= 2)) {
          check()
          const measured={dx:(point.x-rect.left-shape.center.x)/shape.step,
            dy:(point.y-rect.top-shape.center.y)/shape.step,corrections:attempt,
            elapsed:Date.now()-started,tick}
          release()
          // Keep the game cursor clear of the board and tray during recognition.
          await delay(110)
          check()
          const park = screenPoint({x:frame.g.l+frame.g.size*.45, y:frame.g.top-0.75*shape.step})
          if (driver.contains(park) && !driver.held()) go(park)
          return measured
        }
        const next = {x:Math.round(point.x-held.x), y:Math.round(point.y-held.y)}
        if ((!travel && !wood && next.y>start.y) || !driver.contains(next)) break
        await glide(next, 7)
      }
      await glide(start, 18)
      throw Error('Alignement incertain. Pièce ramenée au bac.')
    } finally {
      busy = false
      release()
    }
  }
  return {play, stop}
}
module.exports = {createDrag, geometry, locateHeld}
