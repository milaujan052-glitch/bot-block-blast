// SQLite stores only logical game observations. No video frames are written.
const {DatabaseSync} = require('node:sqlite')
const Rules = require('../src/rules.js')
const {readFileSync}=require('node:fs')
const profile=readFileSync(require.resolve('../src/profile.js'),'utf8')
const policy='search-2.5.0'+'|'+profile

function openMemory(file) {
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS draws(
      id INTEGER PRIMARY KEY, decor TEXT NOT NULL, board TEXT NOT NULL,
      hand TEXT NOT NULL, bucket TEXT NOT NULL, outcome TEXT, time INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS draws_by_decor ON draws(decor,id);
    CREATE TABLE IF NOT EXISTS plays(
      id INTEGER PRIMARY KEY, decor TEXT NOT NULL, draw_id INTEGER, time INTEGER NOT NULL,
      before TEXT, after TEXT NOT NULL, move TEXT, motion TEXT);
    CREATE TABLE IF NOT EXISTS imports(key TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS endings(
      id INTEGER PRIMARY KEY, decor TEXT NOT NULL, play_id INTEGER NOT NULL,
      result TEXT NOT NULL, time INTEGER NOT NULL, UNIQUE(decor,play_id));
    CREATE INDEX IF NOT EXISTS plays_by_decor ON plays(decor,id);
    CREATE TABLE IF NOT EXISTS plans(
      decor TEXT NOT NULL, position TEXT NOT NULL, epoch TEXT NOT NULL,
      result TEXT NOT NULL, UNIQUE(decor,position));
    CREATE TABLE IF NOT EXISTS state(decor TEXT PRIMARY KEY, position TEXT, draw_id INTEGER,
      streak INTEGER DEFAULT 0, calibration TEXT DEFAULT '{}');
  `)
  const sql=s=>db.prepare(s)
  const state=sql('SELECT * FROM state WHERE decor=?')
  const insert=sql('INSERT OR IGNORE INTO state(decor) VALUES (?)')
  function get(decor) {
    if(!['classic','travel','third'].includes(decor))throw Error('Décor inconnu.')
    insert.run(decor)
    return state.get(decor)
  }
  function load(decor) {
    const current=get(decor)
    const recent=sql('SELECT board,hand FROM draws WHERE decor=? ORDER BY id DESC LIMIT 500').all(decor).reverse()
    const history=recent.map(row=>{
      const b=JSON.parse(row.board),hand=JSON.parse(row.hand)
      return {hand,n:b.length,fill:Rules.occupied(b)/(b.length*b.length),key:JSON.stringify([b,hand])}
    })
    const outcomes={}
    for(const row of sql('SELECT bucket,count(*) AS n,sum(outcome=\'placed\') AS wins FROM draws WHERE decor=? AND outcome IS NOT NULL GROUP BY bucket').all(decor)){
      outcomes[row.bucket]=[row.wins,row.n]
    }
    const endings={}
    for(const row of sql(`SELECT draws.bucket,count(*) AS n,sum(endings.result='won') AS wins
      FROM endings JOIN plays ON plays.id=endings.play_id JOIN draws ON draws.id=plays.draw_id
      WHERE endings.decor=? GROUP BY draws.bucket`).all(decor))endings[row.bucket]=[row.wins,row.n]
    const counts=sql('SELECT count(*) AS hands FROM draws WHERE decor=?').get(decor)
    return {history,outcomes,endings,...counts,streak:current.streak,calibration:JSON.parse(current.calibration)}
  }
  function importLegacy(rows){
    if(!Array.isArray(rows))return
    db.exec('BEGIN IMMEDIATE')
    try{
      for(const row of rows.slice(-500)){
        try {
          const [b,hand]=JSON.parse(row.key)
          // The old history had no decor tag. Travel is always 8x8, but
          // Classic also accepts 8x8, so leave unassignable records intact.
          if(!Array.isArray(b)||b.length===8||b.length<6||b.length>10||
             !b.every(v=>Number.isInteger(v)&&v>=0&&v<2**b.length)||
             !Array.isArray(hand)||hand.length!==3||!hand.every(s=>Rules.shape(s)))continue
          if(!sql('INSERT OR IGNORE INTO imports VALUES (?)').run(row.key).changes)continue
          sql('INSERT INTO draws(decor,board,hand,bucket,time) VALUES (?,?,?,?,?)')
            .run('classic',JSON.stringify(b),JSON.stringify(hand),Rules.bucket(b),0)
        }catch(e){if(e.code?.startsWith('ERR_SQLITE'))throw e}
      }
      db.exec('COMMIT')
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function finish(decor,result){
    if(!get(decor).position)return
    if(!['won','lost'].includes(result))throw Error('Résultat inconnu.')
    const last=sql('SELECT id FROM plays WHERE decor=? ORDER BY id DESC LIMIT 1').get(decor)
    if(!last)return
    db.exec('BEGIN IMMEDIATE')
    try{
      sql('INSERT OR IGNORE INTO endings(decor,play_id,result,time) VALUES (?,?,?,?)').run(decor,last.id,result,Date.now())
      sql('UPDATE state SET position=NULL,draw_id=NULL WHERE decor=?').run(decor)
      db.exec('COMMIT')
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  function observe(decor,{b,hand},move,motion,blocked=false) {
    const current=get(decor)
    const position=JSON.stringify([b,hand])
    const old=current.position && JSON.parse(current.position)
    const changed=current.position!==position
    if(!changed&&!blocked)return
    let draw=current.draw_id,streak=current.streak,calibration=JSON.parse(current.calibration)
    const verified=old && move && (() => {
      if(old[1][move.i]!==move.s)return false
      const remaining=old[1].map((s,i)=>i===move.i?null:s)
      if(remaining.some(Boolean) ? remaining.join()!==hand.join() : !hand.every(Boolean))return false
      const p=Rules.placements(b.length,move.s).find(p=>p.x===move.x&&p.y===move.y)
      return old[0].length===b.length && p && Rules.play(old[0],p)?.b.join()===b.join()
    })()
    db.exec('BEGIN IMMEDIATE')
    try {
      if(changed){
        if(!verified && !(old && Rules.consistent({b:old[0],hand:old[1]},{b,hand}) && old[0].length===b.length))draw=null
        if(verified && hand.every(Boolean) && draw)
          sql("UPDATE draws SET outcome='placed' WHERE id=? AND outcome IS NULL").run(draw)
        if(hand.every(Boolean)){
          draw=sql('INSERT INTO draws(decor,board,hand,bucket,time) VALUES (?,?,?,?,?)')
            .run(decor,JSON.stringify(b),JSON.stringify(hand),Rules.bucket(b),Date.now()).lastInsertRowid
        }
        if(verified && motion){
          if(motion.corrections<=1)streak=Math.min(32,streak+1)
          else streak=Math.max(0,streak-4)
          if(Number.isFinite(motion.dx)&&Number.isFinite(motion.dy)){
            const key=move.s+'@'+move.i, prior=calibration[key]
            if(Math.abs(motion.dx)<=3 && Math.abs(motion.dy)<=7){
              const near=prior && Math.hypot(prior.dx-motion.dx,prior.dy-motion.dy)<.45
              calibration[key]={dx:near?(prior.dx+motion.dx)/2:motion.dx,
                dy:near?(prior.dy+motion.dy)/2:motion.dy,count:near?Math.min(32,prior.count+1):1}
            }
          }
        }
        sql('INSERT INTO plays(decor,draw_id,time,before,after,move,motion) VALUES (?,?,?,?,?,?,?)')
          .run(decor,verified?current.draw_id:draw,Date.now(),current.position,position,
            verified?JSON.stringify(move):null,verified&&motion?JSON.stringify(motion):null)
      }
      if(blocked && draw)sql("UPDATE draws SET outcome='blocked' WHERE id=? AND outcome IS NULL").run(draw)
      sql('UPDATE state SET position=?,draw_id=?,streak=?,calibration=? WHERE decor=?')
        .run(position,draw,streak,JSON.stringify(calibration),decor)
      db.exec('COMMIT')
    } catch(e){db.exec('ROLLBACK');throw e}
  }
  // Reuse a complete search for the identical board and ordered tray. Refresh
  // after four new draws, a change in trained weights, or a reported game end.
  function plan(decor,position,epoch,result) {
    get(decor)
    const key=JSON.stringify([position.b,position.hand]),revision=policy+'|'+epoch
    if(!result){
      const row=sql('SELECT result FROM plans WHERE decor=? AND position=? AND epoch=?').get(decor,key,revision)
      return row ? JSON.parse(row.result) : null
    }
    if(result.partial || !result.plans.length || !result.trials)return
    sql('INSERT OR REPLACE INTO plans(decor,position,epoch,result) VALUES (?,?,?,?)')
      .run(decor,key,revision,JSON.stringify(result))
    sql('DELETE FROM plans WHERE decor=? AND rowid NOT IN (SELECT rowid FROM plans WHERE decor=? ORDER BY rowid DESC LIMIT 200)').run(decor,decor)
  }
  function slow(decor,key){
    const c=get(decor),calibration=JSON.parse(c.calibration)
    delete calibration[key]
    sql('UPDATE state SET streak=?,calibration=? WHERE decor=?').run(Math.floor(c.streak/2),JSON.stringify(calibration),decor)
  }
  return {observe,load,plan,slow,finish,importLegacy,close:()=>db.close()}
}
module.exports={openMemory}
