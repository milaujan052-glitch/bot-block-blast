let cells,pads
function grid(container,rows,n){
  container.style.gridTemplateColumns='repeat('+n+',1fr)'
  container.innerHTML=''
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const btn=document.createElement('button')
    btn.classList.toggle('on',!!(rows[y]&(1<<x)))
    btn.setAttribute('aria-label','Ligne '+(y+1)+' colonne '+(x+1))
    btn.onclick=()=>{rows[y]^=1<<x;btn.classList.toggle('on')}
    container.append(btn)
  }
}
function resize(){
  cells=Array(+$('dimension').value).fill(0)
  grid($('matrix'),cells,cells.length)
}
$('dimension').innerHTML=[6,7,8,9,10].map(n=>'<option value="'+n+'">'+n+' × '+n+'</option>').join('')
$('dimension').onchange=$('clear').onclick=resize
$('edit').onclick=()=>{
  if(mode==='Direct'&&!paused)pause('Capture en pause pour la saisie manuelle.')
  cells=current?.b.slice()||Array(9).fill(0)
  $('dimension').value=cells.length
  grid($('matrix'),cells,cells.length)
  $('draw').innerHTML=''
  pads=[0,1,2].map(i=>{
    const rows=Array(5).fill(0),s=current?.hand[i]
    if(s)Rules.shape(s).rows.forEach((v,j)=>rows[j]=v)
    const div=document.createElement('div')
    div.innerHTML='<small>Pièce '+(i+1)+'</small><div class="pad"></div>'
    $('draw').append(div)
    grid(div.lastChild,rows,5)
    return rows
  })
  $('error').textContent=''
  $('editor').showModal()
}
$('apply').onclick=()=>{
  try{
    const hand=pads.map(rows=>{
      let mask=rows.reduce((a,b)=>a|b,0)
      if(!mask)return null
      const x=Math.log2(mask&-mask),width=32-Math.clz32(mask)-x
      const s=rows.slice(rows.findIndex(Boolean),rows.findLastIndex(Boolean)+1)
        .map(row=>Array.from({length:width},(_,j)=>(row>>(j+x))&1).join('')).join('/')
      return Rules.shape(s).s
    })
    if(!hand.some(Boolean))throw Error('Dessine au moins une pièce.')
    const full=(1<<cells.length)-1
    if(cells.includes(full)||cells.reduce((v,r)=>v&r,full))throw Error('Efface les lignes et colonnes déjà complètes.')
    $('editor').close()
    reset('Manuel')
    analyze({b:cells,hand})
  }catch(e){$('error').textContent=e.message}
}
