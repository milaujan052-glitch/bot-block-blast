const {app, BrowserWindow, desktopCapturer, ipcMain} = require('electron')
const path = require('node:path')
const {pathToFileURL} = require('node:url')

const entry = path.join(__dirname, 'panel.html')
const localPage = pathToFileURL(entry).href
app.setName('BlocPilot')

app.whenReady().then(() => {
  const panel = new BrowserWindow({
    title: 'BlocPilot',
    width: 575, height: 502, minWidth: 504, minHeight: 470,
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
  handle('pin', enabled => {
    panel.setAlwaysOnTop(enabled === true)
    return panel.isAlwaysOnTop()
  })

  // Only expose window titles to the chooser. A selection grants one video request.
  let choices = new Map()
  let selected = null
  handle('windows', async () => {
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
    respond({video: source})
  })
  panel.loadFile(entry)
})
app.on('window-all-closed', () => app.quit())
