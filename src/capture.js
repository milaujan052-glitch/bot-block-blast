// Display capture only. No interaction with the source window.
const Capture=(()=>{
  const screen=document.querySelector('#screen'),video=document.querySelector('video')
  const ctx=screen.getContext('2d',{willReadFrequently:true})
  let stream,timer,epoch=0,decor
  function stop(){
    epoch++
    clearInterval(timer)
    if(stream)stream.getTracks().forEach(t=>t.stop())
    stream=null
    video.srcObject=null
  }
  function frame(source,w,h){
    const ratio=Math.min(1,2200/Math.max(w,h))
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    if(!width||!height)throw Error('Image vide.')
    if(screen.width!==width||screen.height!==height){screen.width=width;screen.height=height}
    ctx.globalCompositeOperation='copy'
    ctx.drawImage(source,0,0,width,height)
    return Vision.read(ctx.getImageData(0,0,width,height),decor)
  }
  async function live(read,fail,end,interval=350){
    stop()
    const id=epoch
    try{
      if(!navigator.mediaDevices?.getDisplayMedia)throw Error('Partage non disponible. Utilise Chrome ou Edge sur ordinateur, ou importe une image.')
      const s=await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:interval<350?10:5}},audio:false})
      if(id!==epoch){s.getTracks().forEach(t=>t.stop());return}
      stream=s
      const track=s.getVideoTracks()[0]
      track.onended=()=>{if(id===epoch)end()}
      video.srcObject=s
      await video.play()
      if(id!==epoch)return
      timer=setInterval(()=>{
        if(track.muted||video.readyState<2){fail('Capture interrompue.');return}
        try{read(frame(video,video.videoWidth,video.videoHeight))}
        catch(e){fail(e.message)}
      },interval)
    }catch(e){if(id===epoch)end(e.name==='NotAllowedError'?'Partage annulé ou refusé.':e.message)}
  }
  async function still(src,read,fail){
    stop()
    const id=epoch,img=new Image()
    try{
      img.src=src
      await img.decode()
      if(id===epoch)read(frame(img,img.naturalWidth,img.naturalHeight))
    }catch(e){if(id===epoch)fail(e.message)}
    finally{if(src.startsWith('blob:'))URL.revokeObjectURL(src)}
  }
  return {stop,live,still,setDecor(value){decor=value}}
})()
