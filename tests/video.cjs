// Recheck actual pickup, hover and release frames from the supplied recording.
const {execFileSync} = require('node:child_process')
const assert = require('node:assert/strict')
const Vision = require('../src/vision.js')
const Rules = require('../src/rules.js')
const {geometry,locateHeld} = require('../desktop/drag.cjs')

const moves = [
  // Before, hover and after times in tenths of a second, slot, shape, column, row.
  [0,38,60,0,'1/1',1,0],
  [60,126,150,1,'10/01',3,1],
  [150,195,220,2,'11/11/11',3,6],
  [220,263,288,0,'111/001',4,0],
  [288,336,360,1,'10/01',3,3],
  [360,403,414,2,'001/001/111',1,6]
]
const times = [...new Set(moves.flatMap(row=>row.slice(0,3)))]
const select = times.map(t=>'eq(n,'+t+')').join('+')
const bytes = execFileSync('ffmpeg', ['-v','error','-i','video block blast.mp4',
  '-vf',"fps=10,select='"+select+"'",'-fps_mode','passthrough',
  '-pix_fmt','rgba','-f','rawvideo','-'], {maxBuffer:64000000})
const width=754, height=1340, stride=width*height*4
assert.equal(bytes.length,times.length*stride)
function image(t){
  const start = times.indexOf(t)*stride
  return {width,height,data:bytes.subarray(start,start+stride)}
}
for(const [start,hover,end,i,s,x,y] of moves){
  const before = Vision.read(image(start))
  const after = Vision.read(image(end))
  assert.deepEqual(before.doubts,[])
  assert.deepEqual(after.doubts,[])
  assert.equal(before.hand[i],s)
  const shape = geometry(before,{i,s,x,y})
  const held = locateHeld(image(start),image(hover),shape)
  assert.ok(held?.aligned,'Alignement à '+hover/10+' s '+JSON.stringify(held))
  assert.ok(Rules.consistent(before,after))
  const placement=Rules.placements(before.g.n,s).find(p=>p.x===x && p.y===y)
  assert.deepEqual(Rules.play(before.b,placement).b,after.b)
  console.log(hover/10+' s · '+s+' · alignement et plateau après pose vérifiés')
}

// A small mirrored window must still yield the same seven stable positions.
const stills = [...new Set(moves.flatMap(([start,,end])=>[start,end]))]
for (const w of [400,320,256]) {
  const h = Math.round(w*height/width)
  const size = w*h*4
  const filter = stills.map(t=>'eq(n,'+t+')').join('+')
  const scaled = execFileSync('ffmpeg',['-v','error','-i','video block blast.mp4',
    '-vf',"fps=10,select='"+filter+"',scale="+w+":"+h,'-fps_mode','passthrough',
    '-pix_fmt','rgba','-f','rawvideo','-'], {maxBuffer:size*stills.length})
  stills.forEach((t,i)=>{
    const original = Vision.read(image(t))
    const result = Vision.read({width:w,height:h,data:scaled.subarray(i*size,(i+1)*size)})
    assert.deepEqual(result.doubts,[])
    assert.deepEqual(result.b,original.b)
    assert.deepEqual(result.hand,original.hand)
  })
  console.log(w+' px · '+stills.length+' positions identiques')
}
