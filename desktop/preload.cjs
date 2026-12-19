const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  pin: enabled => ipcRenderer.invoke('pin', enabled),
  windows: () => ipcRenderer.invoke('windows'),
  choose: id => ipcRenderer.invoke('choose', id)
})
