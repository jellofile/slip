const { BrowserWindow, desktopCapturer, screen, ipcMain } = require('electron')
const path = require('path')

module.exports = ({ onShot, onFail }) => {
  let live = null

  ipcMain.on('snip:done', (e, r) => {
    if (!live) return
    const { win, full, ratio } = live
    live = null
    win.destroy()
    if (!r || r.width < 4 || r.height < 4) return
    const size = full.getSize()
    const crop = {
      x: Math.max(0, Math.round(r.x * ratio)),
      y: Math.max(0, Math.round(r.y * ratio)),
      width: Math.round(r.width * ratio),
      height: Math.round(r.height * ratio)
    }
    crop.width = Math.min(crop.width, size.width - crop.x)
    crop.height = Math.min(crop.height, size.height - crop.y)
    if (crop.width < 2 || crop.height < 2) return
    onShot(full.crop(crop).toDataURL())
  })

  ipcMain.on('snip:cancel', () => {
    if (!live) return
    const { win } = live
    live = null
    win.destroy()
  })

  return async () => {
    if (live) return
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    let full
    try {
      const sc = d.scaleFactor
      const list = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: Math.round(d.bounds.width * sc), height: Math.round(d.bounds.height * sc) }
      })
      const src = list.find(s => String(s.display_id) === String(d.id)) || list[0]
      full = src && src.thumbnail
    } catch (err) {
      return onFail(err)
    }
    if (!full || full.isEmpty()) return onFail(new Error('no screen image'))
    const win = new BrowserWindow({
      x: d.bounds.x,
      y: d.bounds.y,
      width: d.bounds.width,
      height: d.bounds.height,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      hasShadow: false,
      show: false,
      backgroundColor: '#000000',
      webPreferences: { preload: path.join(__dirname, 'snip-preload.js'), sandbox: true, contextIsolation: true }
    })
    live = { win, full, ratio: full.getSize().width / d.bounds.width }
    win.setAlwaysOnTop(true, 'screen-saver')
    await win.loadFile(path.join(__dirname, '../ui/snip.html'))
    const shown = full.resize({ width: d.bounds.width }).toJPEG(88)
    win.webContents.send('snip:image', 'data:image/jpeg;base64,' + shown.toString('base64'))
    win.show()
    win.focus()
  }
}
