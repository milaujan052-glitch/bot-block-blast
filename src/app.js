const $=id=>document.getElementById(id)
const example='/*IMAGE*/'
const engine=URL.createObjectURL(new Blob([$('core').textContent,'\n',$('engine').textContent],{type:'text/javascript'}))
let job,result,current,lastGood,mode='Exemple',paused=false,choice=0,index=0,floating
let stable='',frames=0,accepted='',historyList=[],saved=false
const signature=d=>JSON.stringify([d.b,d.hand])
try{historyList=JSON.parse(localStorage.getItem('blocpilot-v1')||'[]').filter(v=>{
  if(!Array.isArray(v.hand)||v.hand.length!==3)return false
  return v.hand.every(s=>Rules.shape(s))
})}catch{historyList=[]}
function syncFloat(){
  if(!floating||floating.closed)return
  const root=floating.document.querySelector('main')
  root.innerHTML=document.querySelector('.layout').outerHTML
  root.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>{index=+btn.dataset.step;render()})
}
function draw(b,hand,p){
  $('board').style.setProperty('--n',b.length)
  $('board').innerHTML=Advice.board(b,p)
  $('size').textContent=b.length+' × '+b.length
  $('hand').innerHTML=hand.map((s,i)=>'<div class="tile '+(p?.i===i?'active':'')+'">'+Advice.shape(s)+'Pièce '+(i+1)+'</div>').join('')
}
function cancel(){
  job?.terminate()
  job=result=null
  $('save').disabled=true
  $('forecast').hidden=true
}
function message(title,text=''){
  cancel()
  $('advice').innerHTML='<h2></h2><p></p>'
  $('advice').firstChild.textContent=title
  $('advice').lastChild.textContent=text
  if(current)draw(current.b,current.hand)
  else{
    $('board').innerHTML=''
    $('hand').innerHTML=''
    $('size').textContent='—'
  }
  syncFloat()
}
function render(){
  const r=result,f=r.plans[choice]
  if(!f){
    message(r.partial?'Temps de calcul écoulé':'Tirage bloqué',r.partial?'Aucune solution trouvée dans le délai.':'Aucun ordre ne permet de finir ce tirage, même avec une rotation horaire d’une seule pièce. Vérifie la saisie ou envisage une relance.')
    updateStats()
    return
  }
  const p=f.path[index],hand=current.hand.slice()
  for(const prev of f.path.slice(0,index))hand[prev.i]=null
  draw(index?f.path[index-1].b:current.b,hand,p)
  const warning=r.rotation==null?'':'<div class="notice"><b>Bonus nécessaire</b> · Tirage impossible tel quel. Si le jeu le permet, tourne la pièce '+(r.rotation+1)+' de 90° vers la droite avant de suivre ce plan.</div>'
  $('advice').innerHTML=warning+Advice.explain(p,f.info)+Advice.steps(f.path,index)
  $('advice').querySelectorAll('button').forEach(btn=>btn.onclick=()=>{index=+btn.dataset.step;render()})
  $('forecast').hidden=false
  $('forecast').innerHTML=Advice.forecast(r,f,choice)
  if($('choice'))$('choice').onchange=e=>{choice=+e.target.value;index=0;render()}
  syncFloat()
}
function analyze(d){
  current=lastGood={b:d.b,hand:d.hand}
  saved=historyList.at(-1)?.key===signature(d)
  message('Calcul en cours…','Recherche des séquences et comparaison des tirages futurs.')
  choice=index=0
  updateStats()
  const w=job=new Worker(engine)
  w.onmessage=e=>{
    if(job!==w)return
    result=e.data
    w.terminate()
    job=null
    render()
  }
  w.onerror=()=>{if(job===w)message('Erreur de calcul','Essaie de relancer l’analyse dans Chrome ou Edge.')}
  w.postMessage({...current,history:historyList})
}
function accept(d){
  const key=signature(d)+JSON.stringify(d.doubts)
  if(mode==='Direct'){
    if(key!==stable){
      stable=key
      accepted=''
      frames=1
      current=d
      message('Vérification de la capture…')
      return
    }
    if(++frames<3||accepted===key)return
  }
  accepted=key
  current=d
  saved=historyList.at(-1)?.key===signature(d)
  if(d.doubts.length||!Rules.consistent(lastGood,d)){
    message('Vérification nécessaire',d.doubts.length?'Lecture incertaine · '+d.doubts.join(', '):'Le changement ne correspond pas à un seul coup. Vérifie la grille et les pièces.')
    const ok=document.createElement('button')
    ok.textContent='Position correcte'
    ok.onclick=()=>analyze(d)
    $('advice').append(ok)
    return
  }
  analyze(d)
}
function failure(text){
  if(!current&&$('advice').lastChild?.textContent?.startsWith(text))return
  stable=accepted=''
  current=null
  message('Lecture impossible',text+' Tu peux aussi modifier la grille à la main.')
}
function status(){
  $('state').textContent=paused?'En pause':mode
  $('stop').textContent=paused?'▶  REPRENDRE':"■  ARRÊTER L'ANALYSE"
  document.body.classList.toggle('paused',paused)
  $('view').disabled=mode==='Manuel'||paused
}
function reset(source){
  Capture.stop()
  mode=source
  paused=false
  current=lastGood=null
  saved=false
  accepted=stable=''
  status()
  message('Lecture en cours…')
}
function pause(text){
  Capture.stop()
  paused=true
  status()
  message('Analyse arrêtée',text||'La capture et les calculs sont interrompus.')
}
function startLive(){
  reset('Direct')
  Capture.live(accept,failure,pause)
}
function load(src,label){
  reset(label)
  Capture.still(src,accept,failure)
}
$('stop').onclick=()=>{
  if(!paused)return pause()
  if(mode==='Direct')return startLive()
  paused=false
  status()
  if(current&&lastGood===current)analyze(current)
  else if(current)accept(current)
  else load(example,'Exemple')
}
$('live').onclick=startLive
$('example').onclick=()=>load(example,'Exemple')
$('import').onclick=()=>$('file').click()
$('file').onchange=e=>{
  const file=e.target.files[0]
  if(file)load(URL.createObjectURL(file),'Image')
  e.target.value=''
}
document.addEventListener('paste',e=>{
  const file=e.clipboardData.files[0]
  if(file?.type.startsWith('image/')&&!$('editor').open)load(URL.createObjectURL(file),'Image')
})
$('view').onclick=()=>$('preview').showModal()
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
if(window.documentPictureInPicture){
  $('pin').hidden=false
  $('pin').onclick=async()=>{
    if(floating&&!floating.closed){floating.close();return}
    try{
      floating=await documentPictureInPicture.requestWindow({width:370,height:765})
      const doc=floating.document
      doc.head.append(document.querySelector('style').cloneNode(true))
      doc.body.className='float'
      doc.body.innerHTML='<button class="danger">■ ARRÊTER L’ANALYSE</button><main></main>'
      doc.querySelector('button').onclick=()=>{pause();floating.close()}
      syncFloat()
    }catch{alert('La fenêtre flottante est indisponible sur ce navigateur.')}
  }
}
function updateStats(){
  $('num').textContent=historyList.length
  $('save').disabled=paused||!current||current!==lastGood||saved||mode==='Exemple'||current.hand.filter(Boolean).length!==3
  $('undo').disabled=!historyList.length
  const pool=current?Model.pool(historyList,current.b):historyList
  const last=historyList.at(-1)
  $('outcomes').hidden=!last
  $('won').classList.toggle('primary',last?.completed===true)
  $('lost').classList.toggle('primary',last?.completed===false)
  const known=pool.filter(h=>typeof h.completed==='boolean')
  const forecasts=pool.filter(h=>typeof h.hit==='boolean')
  const summary=(known.length?'<p>'+known.filter(h=>h.completed).length+' tirages terminés sur '+known.length+' résultats renseignés.</p>':'')+
    (forecasts.length?'<p>La forme la plus fréquente avant chaque tirage est apparue '+forecasts.filter(h=>h.hit).length+' fois sur '+forecasts.length+' prévisions.</p>':'')
  $('stats').innerHTML=summary+'<p>'+pool.length+' tirage(s) comparable(s). '+(pool.length<12?'Scénarios de test jusqu’à 12 tirages. ':'')+'Fréquence de présence par tirage et intervalle indicatif à 95 %. Le prochain tirage reste inconnu.</p>'+
    Model.stats(pool).map(v=>'<div class="row">'+Advice.shape(v.s,9)+'<b>'+Math.round(v.p*100)+' %</b> · '+v.k+' fois <small>('+Math.round(v.low*100)+' à '+Math.round(v.high*100)+' %)</small></div>').join('')
}
function persist(refresh=true){
  try{localStorage.setItem('blocpilot-v1',JSON.stringify(historyList))}
  catch{alert('Stockage local indisponible. Historique limité à cette session.')}
  if(refresh&&!paused&&current&&current===lastGood)analyze(current)
  else updateStats()
}
$('save').onclick=()=>{
  if($('save').disabled)return
  const past=Model.pool(historyList,current.b)
  const prediction=past.length>=12?Model.stats(past)[0].s:null
  historyList.push({
    n:current.b.length,fill:Rules.occupied(current.b)/current.b.length**2,
    hand:current.hand.slice(),key:signature(current),
    hit:prediction?current.hand.includes(prediction):null
  })
  historyList=historyList.slice(-500)
  saved=true
  persist()
}
for(const id of ['won','lost'])$(id).onclick=()=>{
  const last=historyList.at(-1)
  if(!last)return
  const completed=id==='won'
  last.completed=last.completed===completed?null:completed
  persist(false)
}
$('undo').onclick=()=>{historyList.pop();saved=!!current&&historyList.at(-1)?.key===signature(current);persist()}
updateStats()
load(example,'Exemple')
