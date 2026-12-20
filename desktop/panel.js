const el = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const preview = el('preview')
const view = preview.getContext('2d')
const mint = '#68f0c2'
let source = 'Exemple'
let paused = false
let worker = null
let move = null
let previous = null
let historyList = []
try {
  const saved = JSON.parse(localStorage.getItem('blocpilot-hands') || '[]')
  historyList = saved.filter(h => h.hand.length === 3 && h.hand.every(s => Rules.shape(s)))
} catch { historyList = [] }
let lastFrame = null
let stableKey = ''
let repeats = 0
let imported = null
let generation = 0
const automation = createAutomation(desktop, (active, message) => {
  el('auto').checked = active
  el('autoState').textContent = message
}, globalThis, rememberHand)
el('automatic').hidden = !desktop.windowsInput
el('auto').onchange = () => {
  if (el('auto').checked) {
    el('remember').hidden = true
    automation.enable()
  } else {
    automation.off('Mode conseil')
    stableKey = ''
  }
}
desktop.onEmergency(() => stop('Arrêt d’urgence par F8.'))

function resetAutomatic() {
  automation.off()
  el('auto').disabled = true
}

function drawBlocks(ctx, shape, left, top, size) {
  shape.split('/').forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '1') continue
      ctx.beginPath()
      ctx.roundRect(left + x * size + 1, top + y * size + 1, size - 2, size - 2, size * .14)
      ctx.fillStyle = mint
      ctx.fill()
      ctx.lineWidth = Math.max(1, size * .05)
      ctx.strokeStyle = '#ffffff'
      ctx.stroke()
      if (ctx === view) {
        ctx.fillStyle = '#085747'
        ctx.beginPath()
        ctx.arc(left + (x+.5)*size, top + (y+.5)*size, size*.105, 0, 2*Math.PI)
        ctx.fill()
      }
    }
  })
}

function showShape(s) {
  const canvas = el('piece')
  const ctx = canvas.getContext('2d')
  const {w,h} = Rules.shape(s)
  const size = Math.min(42, 116/h, 206/w)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  drawBlocks(ctx, s, 1, (120-h*size)/2, size)
  canvas.hidden = false
}

// Use coordinates from the current frame even when its logical position is unchanged.
function paint(frame) {
  const screen = el('screen')
  if (!frame) {
    preview.width = screen.width
    preview.height = screen.height
    view.drawImage(screen, 0, 0)
    return
  }
  const {g,end} = frame
  const side = g.size
  const trayHeight = Math.round(side * (frame.decor==='travel' ? .31 : .22))
  const gap = Math.round(side * .025)
  const trayY = side + gap
  preview.width = side
  preview.height = trayY + trayHeight
  view.drawImage(screen, g.l, g.top, side, side, 0, 0, side, side)
  view.drawImage(screen, g.l, end-trayHeight, side, trayHeight, 0, trayY, side, trayHeight)
  if (!move) return
  drawBlocks(view, move.s, g.x-g.l+move.x*g.step, g.y-g.top+move.y*g.step, g.step)
  const center = frame.slots[move.i].x-g.l
  view.strokeStyle = '#ffd578'
  view.lineWidth = Math.max(2, side*.009)
  view.beginPath()
  view.roundRect(center-side*.13, trayY+side*.01, side*.26, trayHeight-side*.02, side*.022)
  view.stroke()
}

function clearAdvice(title, detail = '') {
  worker?.terminate()
  worker = null
  move = null
  el('piece').hidden = true
  el('auto').disabled = !automation.active()
  el('confirm').hidden = true
  el('remember').hidden = true
  el('status').textContent = paused ? 'Arrêté' : 'Analyse'
  el('move').textContent = title
  el('detail').textContent = detail
  el('projection').textContent = ''
  if (lastFrame) paint(lastFrame)
}

function suggest(result) {
  const plan = result.plans[0]
  if (!plan) {
    if (automation.active()) automation.off('Aucun coup complet. Mode conseil.')
    el('status').textContent = 'Résultat'
    el('move').textContent = result.partial ? 'Calcul limité' : 'Tirage bloqué'
    el('detail').textContent = result.partial
      ? 'Aucune solution trouvée dans le délai.'
      : 'Aucun ordre ne permet de poser toutes les pièces telles quelles. Vérifie la capture.'
    return
  }
  move = plan.path[0]
  el('auto').disabled = source !== 'Direct' || previous.doubts.length > 0
  const shape = Rules.shape(move.s)
  const span = (start, length) => length === 1 ? start + 1 : (start+1)+' à '+(start+length)
  el('status').textContent = 'Pièce '+(move.i+1)+' · '+['gauche','milieu','droite'][move.i]
  el('move').textContent = 'L'+span(move.y,shape.h)+' · C'+span(move.x,shape.w)
  showShape(move.s)
  const rows = Rules.count[move.rows]
  const cols = Rules.count[move.cols]
  const cleared = [rows && rows+' ligne'+(rows>1?'s':''), cols && cols+' colonne'+(cols>1?'s':'')].filter(Boolean)
  el('detail').textContent = move.lines ? 'Efface '+cleared.join(' et ')+'.' :
    'Pose la forme sur les cases vertes.'
  if (result.trials) {
    el('projection').textContent = (result.trials-plan.fail)+'/'+result.trials+' tirages simulés jouables'
  }
  paint(lastFrame)
}

function analyze(frame) {
  clearAdvice('Calcul en cours…')
  previous = frame
  if (!automation.active() && source !== 'Exemple' && frame.hand.every(Boolean)) {
    const recorded = historyList.at(-1)?.key === JSON.stringify([frame.b, frame.hand])
    el('remember').hidden = false
    el('remember').disabled = recorded
    el('remember').textContent = recorded ? 'Tirage mémorisé' : 'Mémoriser ce tirage'
  }
  const job = worker = new Worker('search.js')
  job.onmessage = event => {
    if (job !== worker) return
    job.terminate()
    worker = null
    suggest(event.data)
  }
  job.onerror = () => {
    if (worker !== job) return
    resetAutomatic()
    clearAdvice('Calcul interrompu', 'Relance l’analyse.')
  }
  job.postMessage({b:frame.b, hand:frame.hand, history:historyList})
}

function accept(frame) {
  const state = automation.consume(frame)
  // Keep the plan during the native preflight. It may ask for a retry without
  // touching the mouse. Changed frames still invalidate the plan on resumption.
  if (state === 'busy') return
  lastFrame = frame
  if (state) {
    if (stableKey) clearAdvice('Vérification de la pose…')
    stableKey = ''
    paint(frame)
    return
  }
  const key = JSON.stringify([frame.b, frame.hand, frame.doubts])
  const threshold = source === 'Direct' ? 3 : 1
  if (key !== stableKey) {
    stableKey = key
    repeats = 0
    clearAdvice('Lecture en cours…')
  }
  paint(frame)
  if (++repeats < threshold) return
  if (repeats > threshold) {
    if (move && automation.active()) automation.play(frame, move)
    // Let brief animations finish before asking for a manual confirmation.
    if (repeats === 6 && source === 'Direct' && !automation.active() && !move && !worker &&
        (frame.doubts.length || !Rules.consistent(previous, frame))) {
      el('move').textContent = 'À vérifier'
      el('confirm').hidden = false
    }
    return
  }
  if (frame.doubts.length || !Rules.consistent(previous, frame)) {
    const reason = frame.doubts.length ? 'Lecture incertaine · '+frame.doubts.join(', ') : 'Plusieurs changements détectés.'
    automation.wait()
    const manual = source !== 'Direct'
    clearAdvice(manual ? 'À vérifier' : 'Nouvelle lecture…', reason)
    el('confirm').hidden = !manual
    return
  }
  analyze(frame)
}

function failure(text) {
  const verifying = automation.consume(null)
  if (verifying === 'busy') return
  automation.wait()
  stableKey = ''
  lastFrame = null
  clearAdvice(verifying ? 'Vérification de la pose…' : 'En attente', text)
  paint(null)
}

function setMode() {
  el('mode').textContent = paused ? 'En pause' : source
  el('mode').classList.toggle('live', !paused && source === 'Direct')
  el('stop').classList.toggle('resume', paused)
  el('stop').textContent = paused ? '▶  REPRENDRE' : '■  ARRÊTER'
}

function stop(reason) {
  generation++
  resetAutomatic()
  Capture.stop()
  paused = true
  setMode()
  clearAdvice('En pause', reason || 'Capture et calcul arrêtés.')
  lastFrame = null
  preview.width = 0
  el('screen').width = 0
}

function start(mode) {
  generation++
  resetAutomatic()
  Capture.stop()
  source = mode
  previous = lastFrame = null
  stableKey = ''
  paused = false
  setMode()
  preview.width = 0
  clearAdvice('Lecture en cours…')
  if (mode === 'Direct') {
    Capture.live(accept, failure, stop)
  } else {
    const url = mode === 'Image' ? URL.createObjectURL(imported) : (el('decor').value==='travel' ? '../travel-example.png' : '../image.png')
    Capture.still(url, accept, failure)
  }
}

async function listSources() {
  const ticket = ++generation
  const list = el('sources')
  list.textContent = 'Recherche des fenêtres…'
  try {
    const windows = await desktop.windows()
    if (generation !== ticket) return
    list.textContent = windows.length ? '' : 'Ouvre ton jeu puis actualise la liste.'
    for (const {id, name} of windows) {
      const button = document.createElement('button')
      button.textContent = name
      button.onclick = async () => {
        if (ticket !== generation) return
        button.disabled = true
        const selected = await desktop.choose(id).catch(() => false)
        if (ticket !== generation) return
        if (!selected) return listSources()
        dialog.close()
        start('Direct')
      }
      list.append(button)
    }
  } catch {
    list.textContent = 'Impossible de lire la liste des fenêtres.'
  }
}

function choose() {
  stop()
  dialog.showModal()
  listSources()
}

el('pin').onchange = async event => {
  const box = event.target
  box.disabled = true
  try { box.checked = await desktop.pin(box.checked) }
  finally { box.disabled = false }
}
function rememberHand({b, hand}) {
  const key = JSON.stringify([b, hand])
  if (historyList.at(-1)?.key === key) return
  const observation = {key, hand, n:b.length, fill:Rules.occupied(b)/(b.length*b.length)}
  historyList = historyList.concat(observation).slice(-500)
  el('remember').disabled = true
  try {
    localStorage.setItem('blocpilot-hands', JSON.stringify(historyList))
    el('remember').textContent = 'Tirage mémorisé'
  } catch {
    el('remember').textContent = 'Mémorisé pour la session'
  }
}
el('remember').onclick = () => rememberHand(previous)
el('confirm').onclick = () => analyze(lastFrame)
el('decor').onchange = () => {
  resetAutomatic()
  Capture.setDecor(el('decor').value)
  previous=lastFrame=null
  stableKey=''
  clearAdvice('Lecture en cours…')
  if(!paused && source !== 'Direct')start(source)
}
el('choose').onclick = choose
el('refresh').onclick = listSources
el('close').onclick = () => dialog.close()
el('stop').onclick = () => {
  if (!paused) return stop()
  if (source === 'Direct') choose()
  else start(source)
}
el('sample').onclick = () => start('Exemple')
el('image').onclick = () => {
  automation.off()
  el('file').click()
}
el('file').onchange = event => {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  imported = file
  start('Image')
}
window.addEventListener('pagehide', () => stop())
start('Exemple')
