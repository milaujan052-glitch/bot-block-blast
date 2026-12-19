// One gesture at a time. Never repeat a gesture while waiting for its result.
function createAutomation(api, report, clock = globalThis, onVerified = () => {}) {
  let phase = 'off'
  let session = 0
  let timer, expected, matches, tray

  function off(message = 'Disponible en direct · F8 pour arrêter') {
    session++
    clock.clearTimeout(timer)
    if (phase !== 'off') api.disable()
    phase = 'off'
    expected = null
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
    phase = 'dragging'
    report(true, 'Pose en cours · F8 pour arrêter')
    const position = {b:frame.b, hand:frame.hand}
    const result = await api.play({
      position,
      move:{s:move.s, i:move.i, x:move.x, y:move.y}
    }).catch(() => 'Glissement interrompu.')
    if (session !== id) return
    // Only the native check BEFORE moving the mouse can request a fresh read.
    if (result?.retry) {
      phase = 'ready'
      wait()
      return 'retry'
    }
    if (result) return off(result)
    phase = 'checking'
    expected = {b:move.b, hand:frame.hand.map((s,i) => i === move.i ? null : s), position}
    matches = 0
    tray = null
    report(true, 'Vérification · F8 pour arrêter')
    timer = clock.setTimeout(() => {
      report(true, 'Pose à vérifier · J’attends le résultat sans cliquer · F8 pour arrêter')
    }, 5000)
  }

  function consume(frame) {
    if (phase === 'dragging') return true
    if (phase !== 'checking') return false
    const valid = frame && !frame.doubts.length && frame.b.join() === expected.b.join()
    const sameTray = valid && (expected.hand.some(Boolean)
      ? frame.hand.join() === expected.hand.join()
      : frame.hand.length === 3 && frame.hand.every(Boolean))
    const key = sameTray ? frame.hand.join() : null
    matches = key ? (key === tray ? matches + 1 : 1) : 0
    tray = key
    if (matches < 3) return true
    clock.clearTimeout(timer)
    phase = 'ready'
    report(true, 'Pose confirmée · F8 pour arrêter')
    if (expected.position.hand.every(Boolean)) onVerified(expected.position)
    expected = null
    return false
  }
  return {enable, off, play, wait, consume, active: () => phase !== 'off'}
}

if (typeof module !== 'undefined') module.exports = createAutomation
