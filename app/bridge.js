const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('launcher', {
  action: (name, value) => ipcRenderer.send('action', name, value),
  listen: callback => ipcRenderer.on('state', (_, state) => callback(state))
})
