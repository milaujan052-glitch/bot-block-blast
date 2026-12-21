const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  memory: request => ipcRenderer.sendSync('memory',request),
  windowsInput: process.platform === 'win32',
  enable: () => ipcRenderer.invoke('enable'),
  disable: () => ipcRenderer.invoke('disable'),
  play: request => ipcRenderer.invoke('play', request),
  onEmergency: callback => ipcRenderer.on('emergency', () => callback()),
  pin: enabled => ipcRenderer.invoke('pin', enabled),
  windows: () => ipcRenderer.invoke('windows'),
  choose: id => ipcRenderer.invoke('choose', id)
})
