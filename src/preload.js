const { contextBridge, ipcRenderer } = require('electron')

const on = ch => fn => ipcRenderer.on(ch, (e, p) => fn(p))

contextBridge.exposeInMainWorld('slip', {
  platform: process.platform,
  load: () => ipcRenderer.invoke('notes:get'),
  save: list => ipcRenderer.send('notes:put', list),
  hide: () => ipcRenderer.send('hide'),
  url: u => ipcRenderer.send('url', u),
  look: () => ipcRenderer.invoke('look:get'),
  setLook: t => ipcRenderer.send('look:set', t),
  onWake: fn => ipcRenderer.on('wake', () => fn()),
  onLeave: fn => ipcRenderer.on('leave', () => fn()),
  onAdd: on('slip:add'),
  onDaily: fn => ipcRenderer.on('slip:daily', () => fn()),
  onOpen: on('slip:open'),
  remind: list => ipcRenderer.send('remind:set', list),
  pasteText: t => ipcRenderer.send('paste:text', t),
  clips: {
    list: () => ipcRenderer.invoke('clips:list'),
    act: (act, id) => ipcRenderer.send('clips:act', { act, id }),
    onChange: on('clips:changed')
  },
  timer: {
    get: () => ipcRenderer.invoke('timer:get'),
    start: o => ipcRenderer.send('timer:start', o),
    pause: () => ipcRenderer.send('timer:pause'),
    resume: () => ipcRenderer.send('timer:resume'),
    reset: () => ipcRenderer.send('timer:reset'),
    onChange: on('timer:changed')
  },
  web: {
    open: u => ipcRenderer.send('web:open', u),
    nav: a => ipcRenderer.send('web:nav', a),
    bounds: r => ipcRenderer.send('web:bounds', r),
    show: v => ipcRenderer.send('web:show', v),
    state: () => ipcRenderer.invoke('web:state'),
    onChange: on('web:changed')
  }
})
