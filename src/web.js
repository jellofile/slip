const { WebContentsView, session, shell } = require('electron')

const partition = 'persist:slip-web'

module.exports = ({ onState }) => {
  let host = null
  let view = null
  let want = false
  let box = { x: 0, y: 0, width: 0, height: 0 }

  const snap = () => {
    if (!view) return { url: '', title: '', back: false, fwd: false, loading: false }
    const wc = view.webContents
    return { url: wc.getURL(), title: wc.getTitle(), back: wc.navigationHistory.canGoBack(), fwd: wc.navigationHistory.canGoForward(), loading: wc.isLoading() }
  }

  const push = () => onState(snap())

  const fit = () => {
    if (!view) return
    view.setVisible(want && box.width > 0)
    view.setBounds({ x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) })
  }

  const make = () => {
    const ses = session.fromPartition(partition)
    ses.setUserAgent(ses.getUserAgent().replace(/\s(?:Electron|slip)\/\S+/g, ''))
    ses.setPermissionRequestHandler((wc, perm, cb) => cb(['clipboard-sanitized-write', 'fullscreen'].includes(perm)))
    view = new WebContentsView({ webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false } })
    host.contentView.addChildView(view)
    const wc = view.webContents
    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (!/^https?:/i.test(url)) return { action: 'deny' }
      if (disposition === 'new-window') return { action: 'allow' }
      wc.loadURL(url)
      return { action: 'deny' }
    })
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading']) wc.on(ev, push)
    fit()
  }

  return {
    attach(win) { host = win },
    open(url) {
      if (!/^https?:\/\//i.test(url)) return
      if (!view) make()
      view.webContents.loadURL(url).catch(() => {})
      fit()
    },
    nav(act) {
      if (!view) return
      const wc = view.webContents
      if (act === 'back') wc.navigationHistory.goBack()
      if (act === 'fwd') wc.navigationHistory.goForward()
      if (act === 'reload') wc.reload()
      if (act === 'stop') wc.stop()
      if (act === 'external' && /^https?:/i.test(wc.getURL())) shell.openExternal(wc.getURL())
    },
    bounds(r) {
      if (r && isFinite(r.width) && isFinite(r.height)) box = r
      fit()
    },
    show(v) {
      want = !!v
      fit()
    },
    focus() {
      if (view && want) view.webContents.focus()
    },
    state: snap,
    has: () => !!view
  }
}
