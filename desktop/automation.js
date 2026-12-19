// One gesture at a time. A new play requires the exact simulated board and tray.
function createAutomation(api, report, clock = globalThis) {
  let phase = 'off'
  let session = 0
  let timer, expected, matches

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

  async function play(frame, move) {
    if (phase !== 'ready') return
    if (frame.doubts.length || move.s !== frame.hand[move.i]) {
      off('Vérifie la position détectée.')
      return
    }
    const id = session
    phase = 'dragging'
    report(true, 'Pose en cours · F8 pour arrêter')
    const hand = frame.hand.map((s,i) => i === move.i ? null : s)
    expected = {b:move.b, hand}
    const error = await api.play({
      position:{b:frame.b, hand:frame.hand},
      move:{s:move.s, i:move.i, x:move.x, y:move.y}
    }).catch(() => 'Glissement interrompu.')
    if (session !== id) return
    if (error) return off(error)
    phase = 'checking'
    matches = 0
    report(true, 'Vérification · F8 pour arrêter')
    timer = clock.setTimeout(() => off('Pose non confirmée. Vérifie le plateau.'), 5000)
  }

  function consume(frame) {
    if (phase === 'dragging') return true
    if (phase !== 'checking') return false
    const valid = frame && !frame.doubts.length && frame.b.join() === expected.b.join()
    const sameTray = valid && (expected.hand.some(Boolean)
      ? frame.hand.join() === expected.hand.join()
      : frame.hand.length === 3 && frame.hand.every(Boolean))
    matches = sameTray ? matches + 1 : 0
    if (matches < 3) return true
    clock.clearTimeout(timer)
    phase = 'ready'
    report(true, 'Pose confirmée · F8 pour arrêter')
    return false
  }
  return {enable, off, play, consume, active: () => phase !== 'off'}
}

if (typeof module !== 'undefined') module.exports = createAutomation
