// The wooden game in the supplied recording uses a ten-cell board.
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const Vision=require('../src/vision.js')
const Rules=require('../src/rules.js')
const {geometry,locateHeld}=require('../desktop/drag.cjs')
const moves=[
  // Stable position, held piece, stable result, slot and landing coordinates.
  [.4,2.8,3.8,2,7,7],
  [3.8,6.1,6.6,1,5,7],
  [6.6,9.1,10.15,0,8,5],
  [10.15,13.3,14,0,7,2],
  [14,20.05,20.65,1,0,7],
  [20.65,23.3,25.08,2,1,7],
  [25.08,27.05,28.15,1,0,3]
]
function image(t,width){
  const height=Math.round(width*1018/450)
  const data=execFileSync('ffmpeg',['-v','error','-ss',String(t),'-i','video block blast decor 3.mp4',
    '-vf','scale='+width+':'+height,'-frames:v','1','-pix_fmt','rgba','-f','rawvideo','-'],{maxBuffer:width*height*4+8})
  return {data,width,height}
}
for(const width of [450,302,360,585]){
  let img=image(moves[0][0],width),before=Vision.read(img,'third')
  assert.deepEqual(before.b,Array(10).fill(0))
  assert.deepEqual(before.hand,['11/11','01/01/11','111/111/111'])
  for(const [,hover,end,i,x,y] of moves){
    assert.deepEqual(before.doubts,[])
    const s=before.hand[i]
    if(width===450){
      const shape=geometry(before,{i,s,x,y})
      const seen=locateHeld(img,image(hover,width),shape,1.12)
      assert.ok(seen && seen.visible===shape.cells.length && Math.hypot(seen.x,seen.y)<shape.step*.8,
        'Pièce tenue à '+hover+' s '+JSON.stringify(seen))
    }
    img=image(end,width)
    const after=Vision.read(img,'third')
    assert.deepEqual(after.doubts,[],width+' px à '+end+' s')
    const played=Rules.observedMove(before,after)
    assert.deepEqual([played?.i,played?.x,played?.y],[i,x,y])
    before=after
  }
  console.log(width+' px · 7 poses et deux changements de tirage vérifiés')
}
