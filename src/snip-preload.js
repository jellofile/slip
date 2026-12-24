const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('snip', {
  onImage: fn => ipcRenderer.on('snip:image', (e, src) => fn(src)),
  done: r => ipcRenderer.send('snip:done', r),
  cancel: () => ipcRenderer.send('snip:cancel')
})
