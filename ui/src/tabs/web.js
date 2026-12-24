import { $ } from '../dom.js'

const shape = text => {
  const t = text.trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  if (/^(localhost|[\w-]+(\.[\w-]+)+)(:\d+)?([\/?#].*)?$/i.test(t)) return 'https://' + t
  return 'https://duckduckgo.com/?q=' + encodeURIComponent(t)
}

export const mountWeb = () => {
  const host = $('#webhost')
  const url = $('#wUrl')
  const back = $('#wBack')
  const fwd = $('#wFwd')
  const reload = $('#wReload')
  let on = false
  let loading = false
  let tried = false

  const keep = u => {
    try { localStorage.setItem('slip.web.last', u) } catch {}
  }
  const lastUrl = () => {
    try { return localStorage.getItem('slip.web.last') || '' } catch { return '' }
  }

  const fit = () => {
    if (!on) return
    const r = host.getBoundingClientRect()
    slip.web.bounds({ x: r.left, y: r.top, width: r.width, height: r.height })
  }

  const paint = s => {
    if (!s) return
    back.disabled = !s.back
    fwd.disabled = !s.fwd
    loading = !!s.loading
    reload.textContent = loading ? 'Stop' : 'Reload'
    if (s.url && document.activeElement !== url) url.value = s.url
    if (/^https?:/i.test(s.url || '')) keep(s.url)
  }

  const go = u => {
    if (!u) return
    slip.web.open(u)
    url.blur()
  }

  new ResizeObserver(fit).observe(host)

  url.addEventListener('keydown', e => {
    if (e.key === 'Enter') go(shape(url.value))
  })
  url.addEventListener('focus', () => url.select())
  back.onclick = () => slip.web.nav('back')
  fwd.onclick = () => slip.web.nav('fwd')
  reload.onclick = () => slip.web.nav(loading ? 'stop' : 'reload')
  $('#wExt').onclick = () => slip.web.nav('external')
  $('#launch').onclick = e => {
    const u = e.target.dataset && e.target.dataset.url
    if (u) go(u)
  }
  slip.web.onChange(paint)

  return {
    show(v) {
      on = v
      slip.web.show(v)
      if (!v) return
      requestAnimationFrame(() => {
        fit()
        slip.web.state().then(s => {
          paint(s)
          if (!tried && (!s || !s.url) && lastUrl()) {
            tried = true
            go(lastUrl())
          }
        })
      })
    }
  }
}
