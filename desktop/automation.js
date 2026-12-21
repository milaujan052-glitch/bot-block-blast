// One gesture at a time. Never repeat a gesture while waiting for its result.
function createAutomation(api, report, clock = globalThis, onVerified = () => {}, learning = {}) {
  const rules = typeof Rules !== 'undefined' ? Rules : require('../src/rules.js')
  let phase = 'off'
  let session = 0
  let failures = 0, lastPosition
  let timer, expected, matches, tray

  function off(message = 'Disponible en direct · F8 pour arrêter') {
    session++
    clock.clearTimeout(timer)
    if (phase !== 'off') api.disable()
    phase = 'off'
    expected = null
    failures = 0
    report(false, message)
  }

  async function enable() {
    if (phase !== 'off') return
    const id = ++session
    phase = 'starting'
    report(true, 'Activation… · F8 pour arrêter')
    const error = await api.enable().catch(() => 'Activation impossible.')
    if (id !== session) return
    if (error) return off(error)
    report(true, 'Départ dans 2 s · F8 pour arrêter')
    timer = clock.setTimeout(() => {
      phase = 'ready'
      report(true, 'En attente du coup · F8 pour arrêter')
    }, 2000)
  }

  function wait() {
    if (phase === 'ready') {
      phase = 'waiting'
      report(true, 'Relecture en cours · F8 pour arrêter')
    }
  }

  async function play(frame, move) {
    if (phase !== 'ready' && phase !== 'waiting') return
    if (frame.doubts.length || move.s !== frame.hand[move.i]) {
      wait()
      return 'retry'
    }
    const id = session
    const position = {b:frame.b, hand:frame.hand}
    if(frame.decor)position.decor=frame.decor
    const key = JSON.stringify(position)
    if (key !== lastPosition) failures = 0
    lastPosition = key
    phase = 'dragging'
    if (!failures) report(true, 'Vérification avant pose · F8 pour arrêter')
    const result = await api.play({
      position, tuning:learning.tuning?.(move),
      move:{s:move.s, i:move.i, x:move.x, y:move.y}
    }).catch(() => 'Glissement interrompu.')
    if (session !== id) return
    // Only the native check BEFORE moving the mouse can request a fresh read.
    if (result?.retry) {
      const reason = result.reason || 'Image Windows différente.'
      failures = Math.min(failures+1, 3)
      phase = 'cooldown'
      const hint = failures < 3 || position.decor==='third' ? 'Nouvel essai' : 'Dégage ou agrandis le jeu'
      report(true, reason+' '+hint+' · F8 pour arrêter')
      timer = clock.setTimeout(() => {
        if (id === session) phase = 'ready'
      }, failures*800)
      return 'retry'
    }
    if (result && !result.motion) {
      learning.slow?.(move)
      return off(result)
    }
    failures = 0
    phase = 'checking'
    expected = {move,motion:result?.motion,b:move.b, hand:frame.hand.map((s,i) => i === move.i ? null : s), position}
    matches = 0
    tray = null
    report(true, 'Vérification · F8 pour arrêter')
    timer = clock.setTimeout(() => {
      learning.slow?.(move)
      if(position.decor==='third')learning.stalled?.()
      report(true, 'Pose à vérifier · J’attends le résultat sans cliquer · F8 pour arrêter')
    }, 5000)
  }

  function consume(frame) {
    if (phase === 'dragging') return 'busy'
    if (phase !== 'checking') return false
    const valid = frame && !frame.doubts.length && frame.decor===expected.position.decor
    const sameTray = valid && (expected.hand.some(Boolean)
      ? frame.hand.join() === expected.hand.join()
      : frame.hand.length === 3 && frame.hand.every(Boolean))
    const key = sameTray ? JSON.stringify([frame.b,frame.hand]) : null
    matches = key ? (key === tray ? matches + 1 : 1) : 0
    tray = key
    if (matches < 3) return true
    // A neighbouring snap consumes the correct slot but changes the board.
    // Accept only a unique legal placement after a longer stable interval.
    if(frame.b.join()!==expected.b.join()){
      if(expected.position.decor!=='third' || matches<6)return true
      const actual=rules.observedMove(expected.position,frame)
      if(!actual || actual.i!==expected.move.i)return true
      learning.slow?.(expected.move)
      expected.move=actual
      expected.motion=null
    }
    clock.clearTimeout(timer)
    phase = 'ready'
    report(true, 'Pose confirmée · F8 pour arrêter')
    if (expected.position.hand.every(Boolean)) onVerified(expected.position)
    learning.confirm?.(expected.position,expected.move,frame,expected.motion)
    expected = null
    return false
  }
  return {enable, off, play, wait, consume, active: () => phase !== 'off'}
}

if (typeof module !== 'undefined') module.exports = createAutomation
