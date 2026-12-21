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

// Reproduce the supplied 615px layout, including the last orange domino.
// Fill the top row separately to ensure that no top rim is required.
const expected=[0,516,516,516,644,516,517,544,7,514]
function woodenFixture(handVisible,fullTop,shift){
  const width=615,height=1234,data=Buffer.alloc(width*height*4)
  function rect(x,y,w,h,color){
    for(let row=y;row<y+h;row++)data.fill(Buffer.from([...color,255]),4*(row*width+x),4*(row*width+x+w))
  }
  rect(0,0,width,height,[124,59,40])
  rect(27,340,559,554,[48,3,2])
  const board=expected.slice()
  if(fullTop)board[0]=1019
  for(let y=0;y<10;y++)for(let x=0;x<10;x++){
    const filled=board[y]&(1<<x)
    rect(42+53*x,352+53*y,51,51,filled?[222,91,19]:[70,16,10])
  }
  if(handVisible)rect(470,250,95,101,[250,240,230])
  rect(27,921,559,163,[120,31,25])
  rect(37,933,539,139,[75,18,11])
  for(const x of [103,132])rect(x,991+shift,27,28,[243,115,19])
  const result=Vision.read({width,height,data},'third')
  assert.deepEqual(result.b,board)
  assert.deepEqual(result.hand,['11',null,null])
  assert.deepEqual(result.doubts,[])
  const shape=geometry(result,{s:'11',i:0,x:0,y:1})
  assert.ok(shape.grab.x>=103 && shape.grab.x<159 && Math.abs(shape.grab.y-1005-shift)<12)
}
for(const visible of [true,false])for(const top of [true,false])
  for(const shift of [0,7,-7])woodenFixture(visible,top,shift)
console.log('Dernier domino orange, avec et sans main blanche · 12 variantes vérifiées')
// The score animation covers the board at 32 s, but the last tray slot
// must still be readable. Do not approve the obscured board for a click.
const animation=Vision.read(image(32,450),'third')
assert.deepEqual(animation.hand,['11',null,null])
assert.ok(animation.doubts.length)
