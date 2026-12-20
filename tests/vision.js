const exec=require('child_process').execFileSync
for(const factor of [1,.5,.75,1.3,.33]){
 const width=Math.round(747*factor)+120,height=Math.round(1238*factor)+100
 const data=exec('python3',['-c',`from PIL import Image
import sys
a=Image.new("RGBA",(${width},${height}))
a.paste(Image.open("image.png").resize((${width-120},${height-100})),(80,40))
sys.stdout.buffer.write(a.tobytes())`],{maxBuffer:20000000})
 const detected=Vision.read({width,height,data})
 console.log("Détection",factor,detected.g.n,"×",detected.g.n)
 assert.deepEqual(detected.b,sample.b)
 assert.deepEqual(detected.hand,sample.hand)
 assert.deepEqual(detected.doubts,[])
}

// A second skin with identical geometry but different board and tray colours.
for(const width of [747,480,320,256]){
 const height=Math.round(width*1238/747)
 const data=exec('python3',['-c',`from PIL import Image
import sys
a=Image.open("image.png").convert("RGBA").resize((${width},${height}))
sys.stdout.buffer.write(a.tobytes())`],{maxBuffer:4000000})
 for(let i=0;i<data.length;i+=4){
   const red=data[i]
   data[i]=data[i+2]
   data[i+2]=red
 }
 const result=Vision.read({width,height,data})
 assert.ok(result.g.adaptive)
 assert.deepEqual(result.b,sample.b)
 assert.deepEqual(result.hand,sample.hand)
 assert.deepEqual(result.doubts,[])
}

for(const width of [623,480,320]){
 const height=Math.round(width*1245/623)
 const data=exec('python3',['-c',`from PIL import Image
import sys
a=Image.open("travel-example.png").convert("RGBA").resize((${width},${height}))
sys.stdout.buffer.write(a.tobytes())`],{maxBuffer:4000000})
 const detected=Vision.read({width,height,data},'travel')
 assert.equal(detected.g.n,8)
 assert.deepEqual(detected.b,[63,39,7,7,1,0,0,0])
 assert.deepEqual(detected.hand,['111/001/001','111/111/111','111'])
 assert.deepEqual(detected.doubts,[])
}
