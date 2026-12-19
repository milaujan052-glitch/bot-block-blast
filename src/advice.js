const Advice=(()=>{
  function shape(s,limit=12){
    if(!s)return '<div class="icon">—</div>'
    const {w,h}=Rules.shape(s),u=Math.min(limit,Math.floor(42/Math.max(w,h))-1)
    return '<div class="icon"><div class="shape" style="--w:'+w+';--u:'+u+'px">'+[...s.replaceAll('/','')].map(c=>'<i class="'+(+c?'fill':'')+'"></i>').join('')+'</div></div>'
  }
  function board(b,p){
    const n=b.length
    const mask=p?Rules.shape(p.s).rows:[]
    let html='<small></small>'
    for(let i=1;i<=n;i++)html+='<small>'+i+'</small>'
    for(let y=0;y<n;y++){
      html+='<small>'+ (y+1)+'</small>'
      for(let x=0;x<n;x++){
        const fill=(b[y]>>x)&1,target=p&&x>=p.x&&((mask[y-p.y]>>(x-p.x))&1)
        const clear=p&&(((p.rows>>y)|(p.cols>>x))&1)
        html+='<div class="cell'+(fill?' on':'')+(target?' target':'')+(clear?' clear':'')+'"></div>'
      }
    }
    return html
  }
  function explain(p,info){
    const {w,h}=Rules.shape(p.s)
    const span=(a,k)=>k===1?a+1:(a+1)+' à '+(a+k)
    const location=(h>1?'Lignes ':'Ligne ')+span(p.y,h)+' · '+(w>1?'Colonnes ':'Colonne ')+span(p.x,w)
    const lines=Rules.count[p.rows],cols=Rules.count[p.cols]
    const erased=[lines&&lines+' ligne'+(lines>1?'s':''),cols&&cols+' colonne'+(cols>1?'s':'')].filter(Boolean).join(' et ')
    const reason=p.lines?'Efface '+erased+'.':'Aucune ligne effacée à cette étape.'
    return '<div class="eyebrow">PIÈCE '+(p.i+1)+' · '+(w===1&&h>1?'VERTICALE':h===1&&w>1?'HORIZONTALE':'FORME INDIQUÉE')+'</div><h3>'+location+'</h3><p>'+reason+' À la fin du plan, '+info.free+' cases libres et '+(info.large?info.large+' emplacement'+(info.large>1?'s':''):'aucun emplacement')+' pour un carré 3 × 3.</p>'
  }
  function steps(path,index){
    return path.map((p,i)=>'<button data-step="'+i+'" class="step '+(index===i?'active':'')+'"><b>'+(i+1)+'</b>'+shape(p.s,9)+'Pièce '+(p.i+1)+'<small>L'+(p.y+1)+' · C'+(p.x+1)+'</small></button>').join('')
  }
  function forecast(r,f,choice){
    const stat=(n,label)=>'<div><strong>'+n+'</strong><small>'+label+'</small></div>'
    const pick=r.plans.length<2?'':'<select aria-label="Plan" id="choice">'+r.plans.map((_,i)=>'<option value="'+i+'" '+(choice===i?'selected':'')+'>'+(i?'Variante '+i:'Plan conseillé')+'</option>').join('')+'</select>'
    const risk=r.trials?(f.fail+f.later)+' blocage(s) sur '+r.trials+' '+(r.observed>=12?'scénarios historiques':'scénarios de test')+' dont '+f.fail+' dès le prochain tirage.':'Aucun scénario futur terminé.'
    return '<div class="row"><h2>Projection</h2>'+pick+'</div><div class="metrics">'+stat(r.leaves.toLocaleString('fr-FR'),'séquences')+stat(f.info.diversity+'/'+r.library,'formes jouables')+stat(r.depth+(r.trials?6:0),'coups max.')+'</div><p>'+risk+' Ce résultat de simulation ne garantit pas la suite.</p><p>'+(r.partial?'Recherche limitée par le temps. ':'')+(r.rotation!=null?'Calcul après rotation. ':'')+'Temps de recherche · '+r.ms+' ms</p>'
  }
  return {shape,board,explain,steps,forecast}
})()
