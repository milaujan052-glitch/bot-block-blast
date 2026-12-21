const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const {test} = require('node:test')
const {createDrag, geometry, locateHeld} = require('../desktop/drag.cjs')
const createAutomation = require('../desktop/automation.js')
const Vision = require('../src/vision.js')
const Rules = require('../src/rules.js')

const image = {
  width:747, height:1238,
  data:execFileSync('python3', ['-c', `from PIL import Image
import sys
a = Image.open("image.png").convert("RGBA")
a.paste((21,58,161,255),(346,620,404,678))
sys.stdout.buffer.write(a.tobytes())`], {maxBuffer:4000000})
}
const frame = Vision.read(image)
const move = {i:0, s:'111/001', x:6, y:4}
const placement = Rules.placements(9, move.s).find(p => p.x===6 && p.y===4)
move.b = Rules.play(frame.b, placement).b
const shape = geometry(frame, move)

function fixture(lift) {
  const events = []
  const rect = {left:-840,top:15,width:image.width,height:image.height}
  let point, pressed = false
  return {
    events, rect:()=>rect, active:()=>true, contains:()=>true, held:()=>pressed,
    position:()=>point,
    move(p) {point=p},
    button(down) {
      events.push({down, x:point.x-rect.left, y:point.y-rect.top})
      pressed = down
    },
    snapshot() {
      if (!pressed || lift === null) return image
      const data = Buffer.from(image.data)
      const centerX = point.x-rect.left
      const centerY = point.y-rect.top-lift
      for (const [x,y] of [[-1,-.5],[0,-.5],[1,-.5],[1,.5]]) {
        const left = Math.round(centerX+x*59-28)
        const top = Math.round(centerY+y*59-28)
        for(let row=top;row<top+56;row++) {
          const start=(row*image.width+left)*4
          data.fill(Buffer.from([124,255,222,255]),start,start+56*4)
        }
      }
      return {...image,data}
    }
  }
}

test('Prise sur une case pleine et correction du décalage visuel', async () => {
  const driver = fixture(91)
  await createDrag(driver).play(frame,move)
  assert.equal(driver.events.length,2)
  const [start,end] = driver.events
  assert.ok(start.down && !end.down)
  assert.ok(Math.abs(start.x-215)<3 && Math.abs(start.y-1087)<3)
  assert.ok(Math.abs(end.x-shape.center.x)<10)
  assert.ok(Math.abs(end.y-91-shape.center.y)<10)
  assert.equal(locateHeld(image,image,shape),null)
})

test('Retour au bac si la pièce disparaît', async () => {
  const driver = fixture(null)
  await assert.rejects(createDrag(driver).play(frame,move), /Alignement/)
  assert.deepEqual(driver.events,[{...shape.grab,down:true},{...shape.grab,down:false}])
})

test('Fenêtre masquée, position différente, coup illégal et arrêt en vol', async () => {
  const driver = fixture(0)
  const drag = createDrag(driver)
  driver.active=()=>false
  await assert.rejects(drag.play(frame,move), /inactive/)
  driver.active=()=>true
  await assert.rejects(drag.play({...frame,b:move.b},move),{code:'RECHECK',message:/changé/})
  const snapshot = driver.snapshot
  driver.snapshot = () => ({...image,data:Buffer.alloc(image.data.length)})
  await assert.rejects(drag.play(frame,move),{code:'RECHECK'})
  driver.snapshot = snapshot
  await assert.rejects(drag.play(frame,{...move,x:1}),/indisponible/)
  await assert.rejects(drag.play(frame,{...move,s:'1/1/1'}),/incertaine/)
  assert.equal(driver.events.length,0)
  const button = driver.button
  driver.button = down => {
    button(down)
    if (down) setImmediate(drag.stop)
  }
  await assert.rejects(drag.play(frame,move),/Arrêt/)
  assert.deepEqual(driver.events.map(e=>e.down),[true,false])
})

test('Une animation longue suspend les gestes sans désactiver le mode automatique', async () => {
  let timer, calls=0, disabled=0
  const clock={setTimeout(fn){timer=fn},clearTimeout(){timer=null}}
  const api={enable:async()=>null,disable(){disabled++},play:async()=>{calls++;return null}}
  const verified=[]
  const auto=createAutomation(api,()=>{},clock,position=>verified.push(position))
  await auto.play(frame,move)
  assert.equal(calls,0)
  await auto.enable()
  timer()
  await Promise.all([auto.play(frame,move),auto.play(frame,move)])
  assert.equal(calls,1)
  const next={b:move.b,hand:[null,'1111','11111'],doubts:[]}
  assert.ok(auto.consume(frame))
  assert.ok(auto.consume(next))
  assert.ok(auto.consume({...next,hand:frame.hand}))
  assert.ok(auto.consume(next))
  assert.ok(auto.consume(next))
  assert.equal(auto.consume(next),false)
  assert.deepEqual(verified,[{b:frame.b,hand:frame.hand}])
  const second = {i:2,s:'11111',x:3,y:5,b:move.b}
  await auto.play(next,second)
  assert.equal(calls,2)
  timer()
  await auto.play(next,second)
  assert.equal(calls,2)
  assert.equal(disabled,0)
  assert.equal(auto.active(),true)
  const last={b:second.b,hand:[null,'1111',null],doubts:[]}
  assert.ok(auto.consume(last))
  assert.ok(auto.consume(null))
  assert.ok(auto.consume({...last,doubts:['L1 C1']}))
  assert.ok(auto.consume(last))
  assert.ok(auto.consume(last))
  assert.equal(auto.consume(last),false)
  assert.equal(verified.length,1)
  await auto.play(last,{i:1,s:'1111',b:frame.b})
  assert.equal(calls,3)
  const changed={...frame,hand:['1','11','111']}
  assert.ok(auto.consume(frame))
  assert.ok(auto.consume(changed))
  assert.ok(auto.consume(frame))
  assert.ok(auto.consume(frame))
  assert.equal(auto.consume(frame),false)
  assert.equal(verified.length,1)
  auto.off()
  assert.equal(disabled,1)
  assert.equal(auto.active(),false)
})

test('Une relecture avant le clic reste possible. Une perte de focus arrête le jeu.', async () => {
  let timer, calls=0, disabled=0
  const clock={setTimeout(fn){timer=fn},clearTimeout(){timer=null}}
  const api={enable:async()=>null,disable(){disabled++},
    play:async()=>++calls===1 ? {retry:true} : 'Fenêtre inactive.'}
  const auto=createAutomation(api,()=>{},clock)
  await auto.enable()
  timer()
  auto.wait()
  assert.equal(await auto.play({...frame,doubts:['pièce 2']},move),'retry')
  assert.equal(calls,0)
  assert.equal(await auto.play(frame,move),'retry')
  assert.equal(auto.active(),true)
  assert.equal(disabled,0)
  await auto.play(frame,move)
  assert.equal(calls,1)
  timer()
  await auto.play(frame,move)
  assert.equal(calls,2)
  assert.equal(auto.active(),false)
  assert.equal(disabled,1)
})

test('Une différence persistante conserve le plan, espace les contrôles et respecte F8',async()=>{
  let timer, delay, calls=0, status
  const clock={setTimeout(fn,ms){timer=fn;delay=ms},clearTimeout(){timer=null}}
  const api={enable:async()=>null,disable(){},play:async()=>{
    calls++
    return {retry:true,reason:'Cadre masqué.'}
  }}
  const auto=createAutomation(api,(_,s)=>status=s,clock)
  await auto.enable()
  for (const ms of [800,1600,2400]){
    timer()
    await auto.play(frame,move)
    assert.equal(delay,ms)
    assert.equal(auto.consume(frame),false)
    await auto.play(frame,move)
  }
  assert.equal(calls,3)
  assert.ok(auto.active())
  assert.match(status,/Cadre masqué.*agrandis/)
  const pending=timer
  auto.off()
  pending()
  await auto.play(frame,move)
  assert.equal(calls,3)
})

test('Le contrôle natif retrouve le bac malgré une différence de palette avec la vidéo',async()=>{
  const driver=fixture(200)
  const capture=driver.snapshot
  driver.snapshot=()=>{
    const source=capture()
    const data=Buffer.from(source.data)
    // Keep the board unchanged. Shift the native tray background out of
    // the original blue thresholds for the duration of the entire gesture.
    for(let y=1037;y<1161;y++)for(let x=134;x<616;x++){
      const i=4*(source.width*y+x)
      if(data[i]<91 && data[i+1]<105 && data[i+2]>=104 && data[i+2]<167) {
        data[i]=97
        data[i+1]=65
        data[i+2]=85
      }
    }
    return {...source,data}
  }
  await createDrag(driver).play(frame,move)
  assert.deepEqual(driver.events.map(e=>e.down),[true,false])
})

test('Block travel mesure la position de la barre avant de viser la case',async()=>{
  const base={width:623,height:1245,data:execFileSync('python3',['-c',
    'from PIL import Image; import sys; sys.stdout.buffer.write(Image.open("travel-example.png").convert("RGBA").tobytes())'
  ],{maxBuffer:4000000})}
  const travel=Vision.read(base,'travel')
  const target={i:2,s:'111',x:3,y:7}
  const outline=geometry(travel,target)
  for(const [side,lift,scale] of [[22,50,1],[-18,290,1],[9,125,.45]]){
    const driver=fixture(null)
    driver.rect=()=>({left:0,top:0,width:623,height:1245})
    let point,held=false,end
    driver.move=p=>{point=p}
    driver.position=()=>point
    driver.button=down=>{held=down;if(!down)end=point}
    driver.snapshot=()=>{
      if(!held)return base
      const data=Buffer.from(base.data)
      const block=Math.round(outline.step*scale)
      for(const cell of outline.cells){
        const x=Math.round(point.x+side+(cell.x-.5)*block)
        const y=Math.round(point.y-lift+(cell.y-.5)*block)
        for(let row=y+2;row<y+block-2;row++){
          if(row<0||row>=base.height)continue
          const a=(row*base.width+Math.max(0,x+2))*4
          const b=(row*base.width+Math.min(base.width,x+block-2))*4
          if(b>a)data.fill(Buffer.from([250,93,85,255]),a,b)
        }
      }
      return {...base,data}
    }
    await createDrag(driver).play(travel,target)
    assert.ok(Math.abs(end.x+side-outline.center.x)<outline.step*.25)
    assert.ok(Math.abs(end.y-lift-outline.center.y)<outline.step*.25)
  }
})

test('Le décor en bois vérifie la prise et corrige son décalage après apprentissage',async()=>{
  const base={width:450,height:600,data:execFileSync('python3',['-c',
    'from PIL import Image; import sys; sys.stdout.buffer.write(Image.open("third-example.png").convert("RGBA").tobytes())'
  ],{maxBuffer:2000000})}
  const board=Vision.read(base,'third'),move={i:2,s:'111/111/111',x:7,y:7}
  const shape=geometry(board,move),rect={left:0,top:0,width:450,height:600}
  let point,pressed=false,released
  const lift=2.95*shape.step,shift=.3*shape.step
  const driver={rect:()=>rect,active:()=>true,position:()=>point,held:()=>pressed,
    contains:({x,y})=>x>=0 && y>=0 && x<450 && y<600,
    move(p){point=p},button(down){pressed=down;if(!down)released=point},
    snapshot(){
      if(!pressed)return base
      const data=Buffer.from(base.data),pitch=shape.step*1.12
      for(const cell of shape.cells){
        const x=Math.round(point.x+shift+(cell.x-.5)*pitch)
        const y=Math.round(point.y-lift+(cell.y-.5)*pitch)
        for(let row=Math.max(0,y+1);row<Math.min(base.height,y+pitch-1);row++){
          const a=Math.max(0,x+1),b=Math.min(base.width,Math.floor(x+pitch-1))
          if(b>a)data.fill(Buffer.from([240,178,28,255]),4*(row*450+a),4*(row*450+b))
        }
      }
      return {...base,data}
    }}
  for(const tuning of [{},{streak:32,offset:{count:3,dx:-.3,dy:2.95}}]){
    const measured=await createDrag(driver).play(board,move,tuning)
    assert.equal(measured.tick,tuning.streak?8:16)
    assert.ok(Math.abs(released.x+shift-shape.center.x)<shape.step*.25)
    assert.ok(Math.abs(released.y-lift-shape.center.y)<shape.step*.25)
  }
})

test('Bois · reprise après une pose décalée, puis deuxième et troisième gestes',async()=>{
  let timer,confirmed,slowed=0,stalled=0,calls=0
  const clock={setTimeout(fn){timer=fn},clearTimeout(){timer=null}}
  const api={enable:async()=>null,disable(){},play:async()=>{calls++;return {motion:{dx:0,dy:2.8}}}}
  const auto=createAutomation(api,()=>{},clock,undefined,{
    confirm:(_,move,after,motion)=>{confirmed={move,after,motion}},
    slow:()=>slowed++,stalled:()=>stalled++
  })
  const start={decor:'third',b:Array(10).fill(0),hand:['11/11','01/01/11','111/111/111'],doubts:[]}
  function place(frame,i,x,y){
    const s=frame.hand[i]
    const p=Rules.placements(10,s).find(p=>p.x===x && p.y===y)
    const move={i,s,x,y,...Rules.play(frame.b,p)}
    return {move,after:{...frame,b:move.b,hand:frame.hand.with(i,null)}}
  }
  await auto.enable()
  timer()
  await auto.play(start,place(start,0,7,3).move)
  const shifted=place(start,0,6,3)
  for(let n=0;n<8;n++)assert.equal(auto.consume({...shifted.after,b:start.b}),true)
  for(let n=0;n<5;n++)assert.equal(auto.consume(shifted.after),true)
  assert.equal(auto.consume(shifted.after),false)
  assert.equal(confirmed.move.x,6)
  assert.equal(confirmed.motion,null)
  assert.equal(slowed,1)
  const second=place(shifted.after,1,8,3)
  await auto.play(shifted.after,second.move)
  timer()
  assert.equal(stalled,1)
  for(let n=0;n<3;n++)assert.equal(auto.consume(second.after),n<2)
  await auto.play(second.after,place(second.after,2,7,0).move)
  assert.equal(calls,3)
})
