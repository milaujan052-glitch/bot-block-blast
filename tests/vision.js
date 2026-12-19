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
