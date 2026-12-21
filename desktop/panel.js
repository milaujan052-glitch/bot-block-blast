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
let experience={outcomes:{},calibration:{},streak:0}
let verifiedFrame=null
let pendingSearch=null
let activeDecor='classic'

function memory(action,frame,move,motion,legacy){
  const position=frame && {b:frame.b,hand:frame.hand}
  const data=desktop.memory({decor:activeDecor,action,position,move,motion,legacy})
  if(data.error){
    historyList=[]
    experience={outcomes:{},calibration:{},streak:0}
    el('learning').textContent='Mémoire indisponible sur le disque'
    return
  }
  experience=data
  historyList=data.history
  el('learning').textContent=data.hands+' tirages · vitesse '+(1+Math.floor(data.streak/8))+'/5'
}
function observe(frame,placed,motion){
  if(source==='Direct' && !frame.doubts.length)memory('observe',frame,placed,motion)
}
function cancelPrediction(){
  pendingSearch?.job?.terminate()
  pendingSearch=null
}
function searchInput(frame){
  return {b:frame.b,hand:frame.hand,history:historyList,outcomes:experience.outcomes,endings:experience.endings}
}
function cachedPlan(frame,result){
  if(source!=='Direct' || frame.doubts?.length || !experience.history)return null
  const completed=Object.values(experience.outcomes).reduce((n,[,total])=>n+total,0)
  const epoch=[Math.floor(experience.hands/4),Math.floor(completed/4),JSON.stringify(experience.endings)].join('|')
  const position={b:frame.b,hand:frame.hand}
  const cached=desktop.memory({decor:activeDecor,action:'plan',position,epoch,result})
  return cached?.plans ? cached : null
}
function predictNext(frame,placement){
  if(pendingSearch || frame.hand.filter(Boolean).length<2)return
  const next={b:placement.b,hand:frame.hand.map((s,i)=>i===placement.i?null:s)}
  const key=JSON.stringify([activeDecor,next.b,next.hand])
  const result=cachedPlan(next)
  if(result){pendingSearch={key,result};return}
  const job=new Worker('search.js')
  const prediction={job,key,result:null}
  pendingSearch=prediction
  job.onmessage=e=>{prediction.result=e.data;job.terminate()}
  job.onerror=()=>{if(pendingSearch===prediction)cancelPrediction()}
  job.postMessage(searchInput(next))
}
let lastFrame = null
let stableKey = ''
let repeats = 0
let imported = null
let generation = 0
const automation = createAutomation(desktop, (active, message) => {
  if(!active)el('resync').hidden=true
  el('auto').checked = active
  el('autoState').textContent = message
}, globalThis, undefined, {
  tuning: move=>({streak:experience.streak,offset:experience.calibration[move.s+'@'+move.i]}),
  slow: move=>memory('slow',null,move),
  stalled: ()=>{el('resync').hidden=false},
  confirm: (before,move,after,motion)=>{
    el('resync').hidden=true
    observe(after,move,motion)
    verifiedFrame=after
  }
})
el('resync').onclick=()=>{
  automation.off()
  cancelPrediction()
  verifiedFrame=previous=lastFrame=null
  stableKey=''
  clearAdvice('Relecture de la grille…')
  automation.enable()
}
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
  const trayHeight = Math.round(side * (frame.decor==='third' ? .29 : frame.decor==='travel' ? .31 : .22))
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
    if(!result.partial && source==='Direct' && !previous.doubts.length)memory('blocked',previous)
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
  if(frame!==verifiedFrame)observe(frame,Rules.observedMove(previous,frame))
  verifiedFrame=null
  previous=frame
  if (source==='Image' && frame.hand.every(Boolean) && !frame.doubts.length){
    el('remember').hidden=false
    el('remember').disabled=false
  }
  const key=JSON.stringify([activeDecor,frame.b,frame.hand])
  if(pendingSearch?.key!==key)cancelPrediction()
  const prediction=pendingSearch
  pendingSearch=null
  const result=prediction?.result || (!prediction && cachedPlan(frame))
  if(result){
    if(prediction?.job)cachedPlan(frame,result)
    suggest(result)
    return
  }
  const job=worker=prediction?.job || new Worker('search.js')
  job.onmessage = event => {
    if (job !== worker) return
    job.terminate()
    worker = null
    cachedPlan(frame,event.data)
    suggest(event.data)
  }
  job.onerror = () => {
    if (worker !== job) return
    resetAutomatic()
    clearAdvice('Calcul interrompu', 'Relance l’analyse.')
  }
  if(!prediction)job.postMessage(searchInput(frame))
}

function accept(frame) {
  const state = automation.consume(frame)
  // Keep the plan during the native preflight. It may ask for a retry without
  // touching the mouse. Changed frames still invalidate the plan on resumption.
  if (state === 'busy') return
  lastFrame = frame
  if (state) {
    const detail=frame.doubts.length ? 'Lecture incertaine · '+frame.doubts.join(', ') :
      'En attente de la grille et des pièces restantes.'
    if (stableKey) clearAdvice('Vérification de la pose…',detail)
    else el('detail').textContent=detail
    stableKey = ''
    paint(frame)
    return
  }
  const key = JSON.stringify([frame.b, frame.hand, frame.doubts])
  const threshold = source === 'Direct' ? 3 : 1
  if (key !== stableKey) {
    stableKey = key
    repeats = frame===verifiedFrame ? threshold-1 : 0
    clearAdvice('Lecture en cours…')
  }
  paint(frame)
  if (++repeats < threshold) return
  if (repeats > threshold) {
    if(move && automation.active()){
      predictNext(frame,move)
      automation.play(frame,move)
    }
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
  cancelPrediction()
  verifiedFrame=null
  resetAutomatic()
  Capture.stop()
  el('outcome').hidden=true
  paused = true
  setMode()
  clearAdvice('En pause', reason || 'Capture et calcul arrêtés.')
  lastFrame = null
  preview.width = 0
  el('screen').width = 0
}

function start(mode) {
  generation++
  cancelPrediction()
  verifiedFrame=null
  resetAutomatic()
  Capture.stop()
  source = mode
  previous = lastFrame = null
  stableKey = ''
  paused = false
  el('outcome').hidden=mode!=='Direct'
  setMode()
  preview.width = 0
  clearAdvice('Lecture en cours…')
  if (mode === 'Direct') {
    Capture.live(accept, failure, stop,150)
  } else {
    const url = mode === 'Image' ? URL.createObjectURL(imported) : ({classic:'../image.png',travel:'../travel-example.png',third:'../third-example.png'})[activeDecor]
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
el('remember').onclick = () => {
  memory('observe',previous)
  el('remember').disabled=true
}
el('confirm').onclick = () => analyze(lastFrame)
el('decor').onchange = () => {
  resetAutomatic()
  cancelPrediction()
  activeDecor=el('decor').value
  verifiedFrame=null
  memory('load')
  Capture.setDecor(activeDecor)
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
for(const outcome of ['won','lost'])el(outcome).onclick=()=>{
  if(source==='Direct' && !paused){
    memory(outcome)
    stop('Résultat de la partie enregistré.')
  }
}
try {
  const legacy=JSON.parse(localStorage.getItem('blocpilot-hands')||'[]')
  if(legacy.length)memory('import',null,null,null,legacy)
}catch{}
memory('load')
start('Exemple')
