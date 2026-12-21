// Prefer the known blue palette, then sample a matching layout. Distances scale
// with the detected frame, never with the position of the game on the screen.
const Vision=((Rules)=>{
  function locate(img, adaptive=false){
    const {data:d,width:w,height:h}=img
    const navy=i=>d[i]<30&&d[i+1]<51&&d[i+2]>=91&&d[i+2]<142&&d[i+3]>200
    let best
    // A different skin can retain the same frame and grid geometry.
    // Use a uniform border as the colour reference, then check all four sides.
    let anchor
    const border=adaptive ? i=>d[i+3]>200 && Math.abs(d[i]-d[anchor])<13 &&
      Math.abs(d[i+1]-d[anchor+1])<13 && Math.abs(d[i+2]-d[anchor+2])<13 : navy
    for(let y=0;y<h;y++){
      let start=-1
      for(let x=0;x<=w;x++){
        if(adaptive&&start<0)anchor=4*(y*w+x)
        if(x<w&&border(4*(y*w+x))){if(start<0)start=x;continue}
        if(start<0)continue
        const l=start,size=x-l
        start=-1
        if(size<125||size>h||best&&size<best.size*.94)continue
        const cx=l+Math.floor(size/2)
        let top=y
        while(top>0&&border(4*((top-1)*w+cx)))top--
        if(top+size>h+3)continue
        let hit=0
        for(let i=1;i<20;i++){
          const a=Math.round(i*size/20),m=Math.round(.012*size)
          for(const [u,v] of [[a,m],[a,size-m],[m,a],[size-m,a]])
            if(border(4*((top+v)*w+l+u)))hit++
        }
        // Allow a few more compressed border pixels on small captures.
        const minimum = size < 250 ? 67 : 68
        if(hit>=minimum&&(!best||hit>best.hit||hit===best.hit&&size>best.size))best={l,top,size,hit}
      }
    }
    if(!best&&!adaptive)return locate(img,true)
    if(!best)throw Error('Cadre introuvable. Montre la grille entière et les pièces.')
    const {l,top,size}=best
    const span=size*.947, x=l+size*.0265,y=top+size*.0265
    // Compare boundary contrast at candidate grid pitches against cell interiors.
    const delta=(i,j)=>Math.abs(d[i]-d[j])+Math.abs(d[i+1]-d[j+1])+Math.abs(d[i+2]-d[j+2])
    const scores=[]
    for(let n=6;n<=10;n++){
      const step=span/n, r=Math.max(1,Math.round(step*.04))
      let score=0
      for(let a=1;a<n;a++)for(let b=0;b<n;b++)for(const f of [.3,.5,.7]){
        const i=4*(Math.floor(y+(b+f)*step)*w+Math.floor(x+a*step))
        const j=4*(Math.floor(y+a*step)*w+Math.floor(x+(b+f)*step))
        score+=delta(i-4*r,i+4*r)+delta(j-4*r*w,j+4*r*w)
        score+=delta(i,i+4*r)+delta(j,j+4*r*w)
      }
      scores.push({n,score:score/(n*(n-1)*3)})
    }
    scores.sort((a,b)=>b.score-a.score)
    if(scores[0].score<scores[1].score*1.14||scores[0].score<16)
      throw Error('Taille de grille incertaine. Utilise la saisie manuelle.')
    return {l,top,size,adaptive,n:scores[0].n,x,y,step:span/scores[0].n}
  }
  function background(d,indices,tolerance){
    const median=c=>indices.map(i=>d[i+c]).sort((a,b)=>a-b)[indices.length>>1]
    const r=median(0),green=median(1),blue=median(2)
    return i=>Math.abs(d[i]-r)<tolerance && Math.abs(d[i+1]-green)<tolerance &&
      Math.abs(d[i+2]-blue)<tolerance
  }
  function checker(d,w,{x,y,step,n}){
    // Empty squares are flat right up to the rim. Tiles have bevels.
    const groups=[[],[]]
    for(let row=0;row<n;row++)for(let col=0;col<n;col++){
      const index=(u,v)=>4*(Math.floor(y+(row+v)*step)*w+Math.floor(x+(col+u)*step))
      const center=index(.5,.5)
      const flat=background(d,[center],13)
      if([index(.5,.09),index(.5,.91),index(.09,.5),index(.91,.5)].every(flat))
        groups[(row+col)%2].push(center)
    }
    return groups.map(indices=>{
      const match=background(d,indices,22)
      if(indices.length<3 || indices.filter(match).length<indices.length*.8)
        throw Error('Fond de grille incertain. Agrandis le jeu.')
      return match
    })
  }
  function board(img,g){
    const {data:d,width:w}=img,{x,y,step,n}=g,b=Array(n).fill(0)
    const doubts=[]
    const palette=g.adaptive ? checker(d,w,g) : null
    for(let j=0;j<n;j++)for(let k=0;k<n;k++){
      let empty=0
      for(const a of [.24,.5,.76])for(const c of [.24,.5,.76]){
        const i=4*(Math.floor(y+(j+a)*step)*w+Math.floor(x+(k+c)*step))
        if(palette ? palette[(j+k)%2](i) : d[i]<59&&d[i+1]>=40&&d[i+1]<96&&d[i+2]>130&&d[i+2]<195)empty++
      }
      if(empty<=4)b[j]|=1<<k
      if(empty>1&&empty<8)doubts.push('L'+(j+1)+' C'+(k+1))
    }
    const full=(1<<n)-1
    if(b.includes(full)||b.reduce((v,r)=>v&r,full))doubts.push('ligne ou colonne en cours d’effacement')
    return {b,doubts}
  }
  function connected(piece){
    const reached = piece.rows.map(()=>0)
    reached[0] = piece.rows[0] & -piece.rows[0]
    for(let i=1;i<piece.size;i++){
      for(let y=0;y<piece.h;y++){
        const adjacent = reached[y-1] | reached[y] | reached[y+1]
        reached[y] = piece.rows[y] & (adjacent | adjacent<<1 | adjacent>>1)
      }
    }
    return reached.every((mask,y)=>mask===piece.rows[y])
  }
  function pieces(img,g,adaptive=g.adaptive){
    const {data:d,width:w,height:h}=img
    const {l,top,size}=g,pitch=size*.0401
    // Estimate tray colour from the gaps between slots on alternate skins.
    const rails=[.095,.355,.645,.905]
    const samples=[]
    for(const v of [1.38,1.4,1.42])for(const u of rails)
      samples.push(4*(Math.floor(top+size*v)*w+Math.floor(l+size*u)))
    const flat=adaptive && samples.every(background(d,samples,7))
    const bg=adaptive ? background(d,samples,flat ? 10 : 35) : i=>d[i]>=24&&d[i]<91&&d[i+1]>=30&&d[i+1]<105&&d[i+2]>=104&&d[i+2]<167&&d[i+2]-d[i]>38
    let begin=0,end=0
    for(let y=Math.floor(top+size*1.04);y<Math.min(h,top+size*1.85);y++){
      const check=u=>bg(4*(y*w+Math.floor(l+size*u)))
      const blue=adaptive ? rails.filter(check).length>=3 : [.355,.645].every(check)
      if(blue){if(!begin)begin=y;end=y}
      else if(end-begin>size*.18)break
      else begin=end=0
    }
    if(end-begin<size*.18||end-begin>size*.26||end>=h-1){
      if(!adaptive)return pieces(img,g,true)
      throw Error('Zone des pièces introuvable. Inclure le bas du jeu.')
    }
    const cy=(begin+end)/2,doubts=[]
    const slots=[.215,.5,.785].map(u=>({x:l+size*u,y:cy,pitch}))
    const hand=slots.map(({x:cx},id)=>{
      const label='pièce '+(id+1)
      let left=w,right=0,up=h,down=0,total=0
      for(let y=Math.ceil(cy-2.55*pitch);y<=cy+2.55*pitch;y++)
        for(let x=Math.ceil(cx-2.65*pitch);x<=cx+2.65*pitch;x++){
          // Discard isolated compression artefacts and one-pixel colour fringes.
          const index=4*(y*w+x)
          if(bg(index) || (bg(index-4) && bg(index+4)) ||
            (bg(index-4*w) && bg(index+4*w)))continue
          left=Math.min(left,x);right=Math.max(right,x)
          up=Math.min(up,y);down=Math.max(down,y);total++
        }
      if(total < pitch*pitch*.06)return null
      const dx=(right-left+1)/pitch,dy=(down-up+1)/pitch
      const cols=Math.round(dx),rows=Math.round(dy)
      if(!cols||!rows||cols>5||rows>5||Math.abs(dx-cols)>.29||Math.abs(dy-rows)>.29||
        Math.abs((left+right)/2-cx)>pitch*.3||Math.abs((up+down)/2-cy)>pitch*.3){
        doubts.push(label);return null
      }
      const lines=[]
      for(let y=0;y<rows;y++){
        let line=''
        for(let x=0;x<cols;x++){
          let k=0
          for(const a of [.25,.5,.75])for(const b of [.25,.5,.75]){
            const i=4*(Math.floor(cy+(y+b-rows/2)*pitch)*w+Math.floor(cx+(x+a-cols/2)*pitch))
            if(!bg(i))k++
          }
          if(k>1&&k<8)doubts.push(label)
          line+=k>=5?'1':'0'
        }
        lines.push(line)
      }
      const s=lines.join('/')
      try{
        const p=Rules.shape(s)
        const areaError=Math.abs(total/(pitch*pitch*p.size)-1)
        // The catalogue is a forecast list, not an exhaustive list of game pieces.
        // Require stronger area and connectivity evidence for novel shapes.
        if(areaError>.25 || (!Rules.catalog.includes(s) && (areaError>.14 || !connected(p))))
          doubts.push(label)
        return s
      }catch{doubts.push(label);return null}
    })
    return {hand,slots,doubts:[...new Set(doubts)],end}
  }
  function travel({data,width,height}){
    const pixel=(x,y)=>4*(Math.floor(y)*width+Math.floor(x))
    const backdrop=i=>Math.abs(data[i]-30)<18 && Math.abs(data[i+1]-71)<19 && Math.abs(data[i+2]-127)<23
    const dark=i=>data[i]<60 && data[i+1]<59 && data[i+2]<100
    // Find a long run between blue margins. Require a square with the
    // repeated dark intersections of the eight-by-eight grid.
    let g
    for(let y=2;y<height && !g;y+=3){
      let left=-1
      for(let x=1;x<width;x++){
        if(backdrop(pixel(x,y))){
          if(left<0)continue
          const size=x-left
          if(size>=125 && size<height && dark(pixel(left+size*.5,y))){
            const mid=Math.floor(left+size*.5)
            let top=y
            while(top>0 && !backdrop(pixel(mid,top-1)))top--
            if(top+size*1.45<height && y-top<size){
              const step=size*.988/8, gx=left+size*.006, gy=top+size*.006
              let hits=0
              for(let j=1;j<8;j++)for(let k=1;k<8;k++){
                const px=gx+k*step,py=gy+j*step,delta=Math.max(1,step*.03)
                if([-delta,0,delta].some(d=>dark(pixel(px+d,py)) || dark(pixel(px,py+d))))hits++
              }
              if(hits>=44 && [.1,.5,.9].every(f=>backdrop(pixel(left+size*f,top+size*1.035)))){
                g={l:left,top,size,x:gx,y:gy,step,n:8}
                break
              }
            }
          }
          left=-1
        }else if(left<0 && backdrop(pixel(x-1,y)))left=x
      }
    }
    if(!g)throw Error('Block travel · montre la grille entière et les trois pièces.')
    return readColoredFrame({data,width,height},g,'travel',dark,
      i=>!backdrop(i) && Math.max(data[i],data[i+1],data[i+2])>100)
  }

  function third(img){
    const {data,width,height}=img
    const dark=i=>data[i]<88 && data[i+1]<28 && data[i+2]<33 && data[i]-data[i+1]>14
    const pixel=(x,y)=>4*(Math.floor(y)*width+Math.floor(x))
    // Anchor on the lower rim and the strip of wood between board and tray.
    // The animated hand may obscure the top edge, even on a full first row.
    const marks=[.12,.32,.5,.68,.88]
    let foundBoard=false
    for(let y=120;y<height;y++){
      let left=-1
      for(let x=0;x<=width;x++){
        if(x<width && dark(pixel(x,y))){if(left<0)left=x;continue}
        if(left<0)continue
        const l=left,size=x-left
        left=-1
        if(size<125 || y<size*.94 || y+size*.34>=height)continue
        const mid=Math.floor(l+size*.5)
        if(dark(pixel(mid,y+size*.025)))continue
        let bottom=y+1
        while(bottom-y<size*.025 && dark(pixel(mid,bottom)))bottom++
        const test=(u,v)=>dark(pixel(l+u*size,bottom+v*size))
        if(marks.filter(f=>test(f,-.009) && !test(f,.024) && test(f,.09)).length<4)continue
        // Measure the outer edges on the straight part of the frame. Use
        // multiple heights because a coloured tile may touch either side.
        const edges=[]
        for(const f of marks){
          const row=Math.floor(bottom-size*f)
          let lo=l+Math.round(.01*size),hi=x-Math.round(.01*size)
          if(!dark(pixel(lo,row)) || !dark(pixel(hi,row)))continue
          while(lo>0 && dark(pixel(lo-1,row)))lo--
          while(hi+1<width && dark(pixel(hi+1,row)))hi++
          if(hi-lo+1<size*1.04)edges.push([lo,hi])
        }
        if(edges.length<3)continue
        const median=values=>values.sort((a,b)=>a-b)[values.length>>1]
        const lo=median(edges.map(pair=>pair[0]))
        const side=median(edges.map(pair=>pair[1]))-lo+1
        const top=Math.round(bottom-side*.99)
        if(top<0 || bottom+side*.334>=height)continue
        const g={l:lo,top,size:side,n:10,x:lo+side*.022,y:top+side*.016,step:side*.0954}
        foundBoard=true
        const empty=i=>data[i]<100 && data[i+1]<36 && data[i+2]<40
        const tile=i=>{
          const max=Math.max(data[i],data[i+1],data[i+2]),min=Math.min(data[i],data[i+1],data[i+2])
          return max>109 && max-min>42
        }
        const frame=readColoredFrame(img,g,'third',empty,tile)
        if(frame.hand.some(Boolean))return frame
      }
    }
    if(foundBoard)throw Error('Block decor 3 · aucune pièce reconnue dans le bac.')
    throw Error('Block decor 3 · montre la grille entière et le bac du décor en bois.')
  }

  // Every wooden tray shape is centred on its slot. Test odd and even
  // dimensions against the tile faces, ignoring the thin bevels and tray rim.
  function woodPiece(slot,pixel,tile,doubts,id){
    const points=[]
    for(let v=-2.2;v<2.14;v+=.125)for(let u=-2.55;u<2.55;u+=.125){
      const on=tile(pixel(slot.x+u*slot.pitch,slot.y+v*slot.pitch))
      points.push({u,v,on})
    }
    const ink=points.reduce((sum,p)=>sum+Number(p.on),0)
    if(ink<14)return null
    const mask=fitWoodPiece(points)
    if(mask)return mask
    // A small piece is sensitive to a few pixels of scaling or vertical
    // drift. Re-centre on the coloured area, excluding isolated edge noise.
    const inkPoints=points.filter(p=>p.on)
    function offset(axis){
      const values=inkPoints.map(p=>p[axis]).sort((a,b)=>a-b)
      const trim=Math.floor(values.length*.025)
      return (values[trim]+values[values.length-1-trim])/2
    }
    const dx=offset('u'),dy=offset('v')
    if(Math.max(Math.abs(dx),Math.abs(dy))<=.42){
      const centered=fitWoodPiece(points.map(({u,v,on})=>({u:u-dx,v:v-dy,on})))
      if(centered){
        slot.x+=dx*slot.pitch
        slot.y+=dy*slot.pitch
        return centered
      }
    }
    doubts.push('pièce '+(id+1))
    return null
  }

  function fitWoodPiece(points){
    let best
    for(const w of [4,5])for(const h of [4,5]){
      const total=Array(w*h).fill(0),on=Array(w*h).fill(0)
      let error=0,area=0
      for(const p of points){
        const x=p.u+w/2,y=p.v+h/2,c=Math.floor(x),r=Math.floor(y)
        if(c<0||c>=w||r<0||r>=h){if(p.on)error++;continue}
        if(Math.min(x-c,c+1-x,y-r,r+1-y)<.09)continue
        const i=r*w+c
        total[i]++
        if(p.on){on[i]++;area++}
      }
      let l=w,t=h,right=-1,bottom=-1
      const bits=on.map((k,i)=>{
        const filled=k*2>total[i]
        error+=filled ? total[i]-k : k
        if(filled){
          const x=i%w,y=Math.floor(i/w)
          l=Math.min(l,x);right=Math.max(right,x);t=Math.min(t,y);bottom=Math.max(bottom,y)
        }
        return filled?'1':'0'
      })
      if(right<0 || l+right!==w-1 || t+bottom!==h-1)continue
      const rows=[]
      for(let y=t;y<=bottom;y++)rows.push(bits.slice(y*w+l,y*w+right+1).join(''))
      const mask=rows.join('/'),score=error/Math.max(1,area)
      if(score>.24 || best && score>=best.score)continue
      try{if(connected(Rules.shape(mask)))best={mask,score}}catch{}
    }
    return best?.mask || null
  }

  function readColoredFrame({width,height},g,decor,emptyCell,tile){
    const pixel=(x,y)=>4*(Math.floor(y)*width+Math.floor(x))
    const b=Array(g.n).fill(0),doubts=[]
    const wood=decor==='third'
    const samples=wood ? [.2,.35,.5,.65,.8] : [.25,.5,.75]
    const points=samples.length**2
    for(let row=0;row<g.n;row++)for(let col=0;col<g.n;col++){
      let empty=0
      for(const v of samples)for(const u of samples)
        if(emptyCell(pixel(g.x+(col+u)*g.step,g.y+(row+v)*g.step)))empty++
      if(empty<points/2)b[row]|=1<<col
      if(empty>points*.2 && empty<points*.8)doubts.push('L'+(row+1)+' C'+(col+1))
    }
    const full=(1<<g.n)-1
    if(b.includes(full)||b.reduce((a,r)=>a&r,full))doubts.push('effacement en cours')
    const pitch=g.step*(wood ? .553 : .45), cy=g.top+g.size*(wood?1.187:1.285)
    const slots=(wood?[.184,.5,.817]:[.19,.5,.81]).map(f=>({x:g.l+g.size*f,y:cy,pitch}))
    const hand=slots.map((slot,i)=>{
      if(wood)return woodPiece(slot,pixel,tile,doubts,i)
      let l=width,r=-1,t=height,bottom=-1
      for(let y=Math.ceil(cy-2.65*pitch);y<=cy+2.65*pitch;y++)
        for(let x=Math.ceil(slot.x-2.65*pitch);x<=slot.x+2.65*pitch;x++)
          if(tile(pixel(x,y))){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);bottom=Math.max(bottom,y)}
      if(r<0)return null
      const w=(r-l+1)/pitch,h=(bottom-t+1)/pitch,cols=Math.round(w),rows=Math.round(h)
      if(!cols||!rows||cols>5||rows>5||Math.abs(w-cols)>.27||Math.abs(h-rows)>.27){
        doubts.push('pièce '+(i+1));return null
      }
      slot.x=(l+r)/2;slot.y=(t+bottom)/2
      const mask=Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,k)=>{
        let count=0
        for(const v of [.3,.5,.7])for(const u of [.3,.5,.7])
          if(tile(pixel(l+(k+u)*(r-l+1)/cols,t+(j+v)*(bottom-t+1)/rows)))count++
        if(count>1&&count<8)doubts.push('pièce '+(i+1))
        return count>=5?'1':'0'
      }).join('')).join('/')
      try{if(connected(Rules.shape(mask)))return mask}catch{}
      doubts.push('pièce '+(i+1));return null
    })
    if(!wood && !hand.some(Boolean))throw Error('En attente des pièces du bac.')
    return {g,b,hand,slots,doubts,end:cy+g.size*(wood ? .145 : .155),decor}
  }
  function read(img,decor){
    if(decor==='travel')return travel(img)
    if(decor==='third')return third(img)
    const g=locate(img),a=board(img,g)
    let t=pieces(img,g)
    // Native desktop pixels and video frames may have different colour ranges.
    // Retry a noisy tray with its own palette, keeping every confident slot.
    if(!g.adaptive && t.doubts.length){
      try{
        const alt=pieces(img,g,true)
        if(!alt.doubts.length && t.hand.every((s,i)=>
          t.doubts.includes('pièce '+(i+1)) ? !!alt.hand[i] : s===alt.hand[i]))t=alt
      }catch{ /* Keep the uncertain reading. */ }
    }
    if(!t.hand.some(Boolean))throw Error('Aucune pièce lisible. Attente du tirage.')
    return {b:a.b,hand:t.hand,slots:t.slots,doubts:[...a.doubts,...t.doubts],g,end:t.end}
  }
  return {read,locate,board,pieces}
})(typeof Rules !== 'undefined' ? Rules : require('./rules.js'))

if (typeof module !== 'undefined') module.exports = Vision
