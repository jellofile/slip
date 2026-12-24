const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, nativeImage, nativeTheme, dialog, shell, Notification } = require('electron')
const path = require('path')
const fs = require('fs')
const makeClips = require('./clips')
const makeTimers = require('./timers')
const makeReminders = require('./remind')
const makeWeb = require('./web')
const makeSnip = require('./snip')
const io = require('./clipio')

const combo = 'Control+Alt+N'
const comboClip = 'Control+Alt+V'
const comboSnip = 'Control+Alt+S'
const comboDaily = 'Control+Alt+D'
const wide = 420
const span = 190
const onWin = process.platform === 'win32'
let edge = null
if (onWin) {
  try { edge = require('./edge') } catch (err) { console.error(err) }
}

let win = null
let tray = null
let isOpen = false
let busy = false
let quitting = false
let geo = null
let me = 0
let prevWin = 0
let clips = null
let timers = null
let reminders = null
let web = null
let takeSnip = null
const alive = new Set()

const wait = ms => new Promise(r => setTimeout(r, ms))
const dataPath = name => path.join(app.getPath('userData'), name)

const sendUi = (ch, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(ch, payload)
}

const notify = (title, body, onClick) => {
  if (!Notification.isSupported()) return
  const n = new Notification({ title, body: String(body || '').slice(0, 180), icon: path.join(__dirname, '../assets/icon.png') })
  alive.add(n)
  n.on('close', () => alive.delete(n))
  n.on('click', () => {
    alive.delete(n)
    if (onClick) onClick()
  })
  n.show()
}

const notesPath = () => path.join(app.getPath('userData'), 'notes.json')

ipcMain.handle('notes:get', () => {
  let raw
  try {
    raw = fs.readFileSync(notesPath(), 'utf8')
  } catch {
    return []
  }
  try {
    return JSON.parse(raw)
  } catch {
    try { fs.renameSync(notesPath(), notesPath() + '.bad-' + Date.now()) } catch {}
    return []
  }
})

ipcMain.on('notes:put', (e, list) => {
  if (!Array.isArray(list)) return
  const tmp = notesPath() + '.tmp'
  try {
    fs.mkdirSync(path.dirname(tmp), { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(list))
    fs.renameSync(tmp, notesPath())
  } catch (err) {
    console.error('could not save notes', err)
  }
})

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json')
const looks = ['system', 'light', 'dark']

const readLook = () => {
  try {
    const t = JSON.parse(fs.readFileSync(settingsPath(), 'utf8')).theme
    return looks.includes(t) ? t : 'system'
  } catch {
    return 'system'
  }
}

const setLook = t => {
  if (!looks.includes(t)) return
  nativeTheme.themeSource = t
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
    fs.writeFileSync(settingsPath(), JSON.stringify({ theme: t }))
  } catch (err) {
    console.error('could not save settings', err)
  }
  if (win) win.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#000000' : '#ffffff')
  if (tray) tray.setContextMenu(trayMenu())
}

ipcMain.handle('look:get', () => nativeTheme.themeSource)
ipcMain.on('look:set', (e, t) => setLook(t))

ipcMain.on('hide', () => flip())

ipcMain.on('remind:set', (e, list) => { if (reminders) reminders.set(list) })

ipcMain.handle('clips:list', () => (clips ? clips.list() : { paused: false, items: [] }))
ipcMain.on('clips:act', async (e, { act, id }) => {
  if (!clips) return
  if (act === 'copy') await clips.copy(id)
  if (act === 'pin') clips.pin(id)
  if (act === 'del') clips.del(id)
  if (act === 'clear') clips.clear()
  if (act === 'pause') clips.pause()
  if (act === 'slip') {
    const f = clips.full(id)
    if (f) sendUi('slip:add', { ...f, source: 'From the clipboard' })
  }
  if (act === 'paste' && (await clips.copy(id))) pasteBack()
})

ipcMain.on('paste:text', async (e, text) => {
  if (typeof text !== 'string' || !text) return
  await io.writeText(text)
  pasteBack()
})

ipcMain.handle('timer:get', () => (timers ? timers.get() : null))
ipcMain.on('timer:start', (e, o) => { if (timers && o) timers.start(o) })
ipcMain.on('timer:pause', () => { if (timers) timers.pause() })
ipcMain.on('timer:resume', () => { if (timers) timers.resume() })
ipcMain.on('timer:reset', () => { if (timers) timers.reset() })

ipcMain.on('web:open', (e, url) => { if (web) web.open(String(url)) })
ipcMain.on('web:nav', (e, act) => { if (web) web.nav(act) })
ipcMain.on('web:bounds', (e, r) => { if (web) web.bounds(r) })
ipcMain.on('web:show', (e, v) => { if (web) web.show(v) })
ipcMain.handle('web:state', () => (web ? web.state() : null))

ipcMain.on('url', (e, u) => {
  if (/^https?:\/\//i.test(u)) shell.openExternal(u)
})

const ease = k => 1 - Math.pow(1 - k, 3)

const tween = (from, to, onFrame) => new Promise(done => {
  const t0 = Date.now()
  const step = () => {
    const k = Math.min(1, (Date.now() - t0) / span)
    onFrame(from + (to - from) * ease(k))
    if (k < 1) setTimeout(step, 1)
    else done()
  }
  step()
})

const paintBg = () => win.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#000000' : '#ffffff')

const cursorDisplay = () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint())

const slideTo = (a, v, scale) => {
  win.setBounds({ x: Math.round(a.x + a.width - v), y: a.y, width: wide, height: a.height })
  if (edge) edge.clip(me, v * scale)
}

const pasteBack = async () => {
  if (!onWin || !edge) {
    if (isOpen) flip()
    return
  }
  await settle()
  if (isOpen) await flip()
  await settle()
  await wait(80)
  if (prevWin) edge.focusOn(prevWin)
  await wait(140)
  edge.pasteKeys()
}

const settle = async () => {
  while (busy) await wait(25)
}

const openDrawer = async () => {
  await settle()
  if (!isOpen) await flip()
  await settle()
}

const slideIn = async () => {
  paintBg()
  if (edge) {
    const mine = edge.handleOf(win)
    const f = edge.foreground()
    if (f && f !== mine) prevWin = f
  }
  const d = cursorDisplay()
  geo = { a: d.workArea, scale: d.scaleFactor }
  win.setBounds({ x: geo.a.x + geo.a.width, y: geo.a.y, width: wide, height: geo.a.height })
  if (edge) {
    me = edge.handleOf(win)
    edge.clip(me, 0)
  }
  win.setAlwaysOnTop(true, 'floating')
  win.showInactive()
  await tween(0, wide, v => slideTo(geo.a, v, geo.scale))
  if (edge) edge.clip(me, null)
  win.focus()
  win.webContents.focus()
  win.webContents.send('wake')
}

const slideOut = async () => {
  win.webContents.send('leave')
  if (edge) edge.clip(me, wide * geo.scale)
  await tween(wide, 0, v => slideTo(geo.a, v, geo.scale))
  win.setAlwaysOnTop(false)
  win.hide()
}

const flip = async () => {
  if (busy || !win) return
  busy = true
  try {
    if (isOpen) await slideOut()
    else await slideIn()
    isOpen = !isOpen
  } catch (err) {
    console.error(err)
  }
  busy = false
}

const makeWin = () => {
  win = new BrowserWindow({
    width: wide,
    height: 700,
    show: false,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    title: 'slip',
    icon: path.join(__dirname, '../assets/icon.png'),
    backgroundColor: '#ffffff',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  win.setMenuBarVisibility(false)
  win.loadFile(path.join(__dirname, '../ui/index.html'))
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.on('close', e => {
    if (quitting) return
    e.preventDefault()
    if (isOpen) flip()
  })
}

const trayMenu = () => {
  const items = [
    { label: 'Open slip', click: () => flip() },
    { label: 'Save clipboard as a slip', click: () => captureClip() },
    { label: 'Screenshot to a slip', click: () => snipKey() },
    { label: 'Today\u2019s slip', click: () => dailyKey() }
  ]
  items.push({
    label: 'Look',
    submenu: [
      { label: 'Match system', type: 'radio', checked: nativeTheme.themeSource === 'system', click: () => setLook('system') },
      { label: 'Light', type: 'radio', checked: nativeTheme.themeSource === 'light', click: () => setLook('light') },
      { label: 'Dark', type: 'radio', checked: nativeTheme.themeSource === 'dark', click: () => setLook('dark') }
    ]
  })
  if (onWin) {
    items.push({
      label: 'Start with Windows',
      type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: it => app.setLoginItemSettings({ openAtLogin: it.checked })
    })
  }
  items.push({ type: 'separator' }, { label: 'Quit', click: () => app.quit() })
  return Menu.buildFromTemplate(items)
}

const previewOf = p => (p.text ? p.text.replace(/\s+/g, ' ').trim() : 'An image') 

const captureClip = async () => {
  let p = null
  const text = await io.readText()
  if (text && text.trim()) p = { text }
  else if (await io.hasImage()) {
    const png = await io.readPng()
    if (png) p = { image: 'data:image/png;base64,' + png.toString('base64') }
  }
  if (!p) return notify('Nothing to save', 'The clipboard is empty.')
  let from = ''
  if (edge) {
    try { from = edge.titleOf(edge.foreground()) } catch {}
  }
  p.source = from ? 'From ' + from : 'From the clipboard'
  sendUi('slip:add', p)
  notify('Saved to slip', previewOf(p))
}

const snipKey = async () => {
  await settle()
  if (isOpen) {
    await flip()
    await wait(160)
  }
  takeSnip()
}

const dailyKey = async () => {
  await openDrawer()
  sendUi('slip:daily')
}

const startModules = () => {
  clips = makeClips({
    file: dataPath('clips.json'),
    seq: edge ? edge.seq : null,
    onChange: (() => {
      let t = 0
      return () => {
        clearTimeout(t)
        t = setTimeout(() => sendUi('clips:changed', clips.list()), 120)
      }
    })()
  })
  clips.start()
  timers = makeTimers({
    notify: (t, b) => notify(t, b, () => openDrawer()),
    onChange: st => sendUi('timer:changed', st)
  })
  reminders = makeReminders({
    file: dataPath('fired.json'),
    notify: (t, b, id) => notify(t, b, async () => {
      await openDrawer()
      sendUi('slip:open', id)
    })
  })
  web = makeWeb({ onState: s => sendUi('web:changed', s) })
  web.attach(win)
  takeSnip = makeSnip({
    onShot: image => {
      sendUi('slip:add', { image, source: 'Screenshot' })
      notify('Saved to slip', 'Screenshot saved.')
    },
    onFail: err => {
      console.error(err)
      notify('Screenshot failed', 'slip could not capture the screen. On Wayland this is not allowed.')
    }
  })
}

const makeTray = () => {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '../assets/tray.png')))
  tray.setToolTip('slip, Ctrl+Alt+N')
  tray.setContextMenu(trayMenu())
  tray.on('click', () => flip())
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => flip())
  app.on('before-quit', () => { quitting = true })
  app.on('will-quit', () => {
    globalShortcut.unregisterAll()
    if (clips) clips.stop()
  })
  app.on('window-all-closed', () => {})
  app.whenReady().then(() => {
    app.setAppUserModelId('dev.slip.app')
    nativeTheme.themeSource = readLook()
    makeWin()
    startModules()
    makeTray()
    const taken = []
    const bind = (key, name, fn) => {
      if (!globalShortcut.register(key, fn)) taken.push(name)
    }
    bind(combo, 'Ctrl+Alt+N', () => flip())
    bind(comboClip, 'Ctrl+Alt+V', () => captureClip())
    bind(comboSnip, 'Ctrl+Alt+S', () => snipKey())
    bind(comboDaily, 'Ctrl+Alt+D', () => dailyKey())
    if (taken.length) dialog.showErrorBox('slip', taken.join(', ') + (taken.length > 1 ? ' are' : ' is') + ' already used by another program, so slip cannot listen for ' + (taken.length > 1 ? 'them' : 'it') + '.')
  })
}
