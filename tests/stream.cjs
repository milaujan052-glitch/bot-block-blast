// Feed a real MediaStream generated from a changing canvas into the capture pipeline.
// Only the OS chooser is substituted. No access to other windows is needed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const server=require('node:http').createServer((req,res)=>{
 res.setHeader('Content-Type','text/html')
 res.end(require('fs').readFileSync('BlocPilot.html'))
})
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const page=await browser.newPage()
 page.setDefaultTimeout(5000)
 page.on('pageerror',console.log)
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.getByText('Tirage bloqué',{exact:true}).waitFor()
 await page.evaluate(()=>{
   const c=document.createElement('canvas'),s=document.querySelector('#screen')
   c.width=s.width;c.height=s.height
   const ctx=c.getContext('2d')
   ctx.drawImage(s,0,0)
   // Remove the block at row 6, column 5 for a playable frame.
   ctx.fillStyle='#153aa1'
   ctx.fillRect(346,620,58,58)
   window.feed=c.captureStream(10)
   navigator.mediaDevices.getDisplayMedia=async()=>feed
   const start=ctx.getImageData(0,0,c.width,c.height)
   window.restore=()=>ctx.putImageData(start,0,0)
   window.change=()=>{
     // Place the 4-wide middle bar on row 5 and remove it from the tray.
     ctx.fillStyle='#ff3311'
     ctx.fillRect(405,561,235,57)
     ctx.fillStyle='#3c4686'
     ctx.fillRect(323,1080,110,40)
   }
   window.obscure=()=>ctx.clearRect(0,0,c.width,c.height)
   setInterval(()=>ctx.fillRect(0,0,1,1),100)
 })
 await page.click('#live')
 await page.waitForSelector('.step')
 await page.evaluate(()=>obscure())
 await page.waitForSelector('.step',{state:'detached'})
 await page.evaluate(()=>restore())
 await page.waitForSelector('.step')
 await page.evaluate(()=>change())
 await page.waitForFunction(()=>current?.hand[1]===null&&lastGood===current)
 assert.equal(await page.evaluate(()=>current.b[4]),502)
 await page.click('#stop')
 assert.equal(await page.evaluate(()=>feed.getTracks()[0].readyState),'ended')
 assert.equal(await page.locator('.step').count(),0)
 console.log('Flux vidéo, perte de détection, reprise, synchronisation et arrêt OK')
 }finally{server.close();await browser.close()}
})()
