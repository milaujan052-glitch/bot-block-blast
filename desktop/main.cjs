const {app, BrowserWindow, desktopCapturer, globalShortcut, ipcMain} = require('electron')
const path = require('node:path')
const {pathToFileURL} = require('node:url')

const entry = path.join(__dirname, 'panel.html')
const localPage = pathToFileURL(entry).href
app.setName('BlocPilot')

app.whenReady().then(() => {
  const panel = new BrowserWindow({
    title: 'BlocPilot',
    width: 575, height: 570, minWidth: 504, minHeight: 544,
    useContentSize: true, alwaysOnTop: true, autoHideMenuBar: true,
    backgroundColor: '#10151f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false
    }
  })
  panel.removeMenu()
  const contents = panel.webContents
  contents.setWindowOpenHandler(() => ({action: 'deny'}))
  contents.on('will-navigate', event => event.preventDefault())

  function fromPanel(frame) {
    return !panel.isDestroyed() && frame === contents.mainFrame && frame.url === localPage
  }
  function handle(channel, action) {
    ipcMain.handle(channel, (event, arg) => {
      if (!fromPanel(event.senderFrame)) throw Error('Fenêtre inconnue')
      return action(arg)
    })
  }
  // A synchronous commit returns before the next gesture or window close.
  let memory
  ipcMain.on('memory',(event,{decor,action,position,move,motion,legacy,epoch,result})=>{
    if(!fromPanel(event.senderFrame)){event.returnValue={error:true};return}
    try {
      memory ||= require('./memory.cjs').openMemory(path.join(app.getPath('userData'),'parties.sqlite'))
      if(action==='plan'){
        event.returnValue=memory.plan(decor,position,epoch,result) || null
        return
      }
      if(action==='observe'||action==='blocked')memory.observe(decor,position,move,motion,action==='blocked')
      else if(action==='import')memory.importLegacy(legacy)
      else if(action==='won'||action==='lost')memory.finish(decor,action)
      else if(action==='slow')memory.slow(decor,move.s+'@'+move.i)
      else if(action!=='load')throw Error('Action inconnue')
      event.returnValue=memory.load(decor)
    } catch {event.returnValue={error:true}}
  })
  handle('pin', enabled => {
    panel.setAlwaysOnTop(enabled === true)
    return panel.isAlwaysOnTop()
  })

  // Only expose window titles to the chooser. A selection grants one video request.
  let choices = new Map()
  let selected = null
  let liveSource = null
  let player = null
  function disable() {
    if (!player) return
    const active = player
    player = null
    globalShortcut.unregister('F8')
    active.stop()
  }
  handle('disable', disable)
  handle('enable', () => {
    disable()
    if (process.platform !== 'win32' || !liveSource) return 'Choisis une fenêtre Windows.'
    try {
      const driver = require('./windows.cjs').target(liveSource)
      player = require('./drag.cjs').createDrag(driver)
      if (!globalShortcut.register('F8', () => {
        disable()
        if (!contents.isDestroyed()) contents.send('emergency')
      })) {
        disable()
        return 'F8 indisponible. Libère ce raccourci.'
      }
      driver.activate()
      return null
    } catch (error) {
      disable()
      return error.message
    }
  })
  handle('play', async ({position, move, tuning}) => {
    const active = player
    if (!active) return 'Jeu automatique arrêté.'
    try {
      return {motion:await active.play(position, move, tuning)}
    } catch (error) {
      if (active === player && error.code === 'RECHECK') return {retry:true, reason:error.message}
      if (active === player) disable()
      return error.message
    }
  })
  panel.on('close', disable)
  contents.on('render-process-gone', disable)
  contents.on('did-start-navigation', disable)
  handle('windows', async () => {
    disable()
    liveSource = null
    const sources = await desktopCapturer.getSources({
      types: ['window'], thumbnailSize: {width: 0, height: 0}
    })
    choices = new Map(sources.filter(s => s.id !== panel.getMediaSourceId() && s.name)
      .map(s => [s.id, s]))
    return Array.from(choices.values(), ({id, name}) => ({id, name}))
  })
  handle('choose', id => {
    selected = choices.get(id)
    choices.clear()
    return Boolean(selected)
  })
  contents.session.setDisplayMediaRequestHandler((request, respond) => {
    const source = selected
    selected = null
    if (!source || !fromPanel(request.frame) || !request.videoRequested || request.audioRequested) {
      respond({})
      return
    }
    liveSource = source.id
    respond({video: source})
  })
  panel.loadFile(entry)
})
app.on('window-all-closed', () => app.quit())
