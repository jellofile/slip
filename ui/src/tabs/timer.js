import { $, mk } from '../dom.js'

const pad = n => String(n).padStart(2, '0')

const clock = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return (h ? h + ':' + pad(m) : pad(m)) + ':' + pad(s % 60)
}

export const mountTimer = () => {
  const face = $('#tface')
  const sub = $('#tsub')
  const fill = $('#tfill')
  const go = $('#tgo')
  const label = $('#tlabel')
  const presets = $('#tpresets')
  const modeBtns = [...document.querySelectorAll('#tmodes button')]
  const mins = [5, 10, 15, 25, 45, 60]

  let mode = 'count'
  let pickMin = 10
  let st = null
  let seen = false
  let tick = 0
  const watch = { on: false, t0: 0, acc: 0 }

  const watchMs = () => watch.acc + (watch.on ? Date.now() - watch.t0 : 0)

  const buildPresets = () => {
    presets.textContent = ''
    for (const m of mins) {
      const b = mk('button', m === pickMin ? 'on' : '', m + ' min')
      b.type = 'button'
      b.onclick = () => {
        pickMin = m
        buildPresets()
        paint()
      }
      presets.append(b)
    }
    const c = mk('input')
    c.type = 'number'
    c.min = '1'
    c.max = '999'
    c.placeholder = 'Other'
    c.setAttribute('aria-label', 'Custom minutes')
    c.onchange = () => {
      const v = Math.floor(+c.value)
      if (v > 0 && v < 1000) {
        pickMin = v
        buildPresets()
        paint()
      }
    }
    presets.append(c)
  }

  const running = () => st && st.mode

  const paint = () => {
    modeBtns.forEach(b => b.classList.toggle('on', b.dataset.m === mode))
    presets.hidden = mode !== 'count' || !!running()
    label.hidden = mode === 'watch'
    let text = ''
    let note = ''
    let frac = 0
    let btn = 'Start'
    if (mode === 'watch') {
      text = clock(watchMs())
      note = watch.on ? 'Running' : watch.acc ? 'Paused' : 'Ready'
      btn = watch.on ? 'Pause' : watch.acc ? 'Resume' : 'Start'
    } else if (running() && st.mode === mode) {
      const left = st.paused ? st.left : st.endAt - Date.now()
      text = clock(left)
      frac = st.total ? 1 - left / st.total : 0
      if (mode === 'pomo') note = (st.phase === 'work' ? 'Focus' : 'Break') + ', round ' + st.round
      else note = st.label || 'Counting down'
      if (st.paused) note += ' (paused)'
      btn = st.paused ? 'Resume' : 'Pause'
    } else {
      text = mode === 'pomo' ? '25:00' : clock(pickMin * 6e4)
      note = mode === 'pomo' ? '25 minutes of focus, then a break. Every fourth break is long.' : 'Pick a time and press Start.'
    }
    face.textContent = text
    sub.textContent = note
    fill.style.width = Math.round(Math.min(1, Math.max(0, frac)) * 100) + '%'
    go.textContent = btn
  }

  const loop = () => {
    clearInterval(tick)
    tick = setInterval(paint, 250)
  }

  go.onclick = () => {
    if (mode === 'watch') {
      if (watch.on) {
        watch.acc = watchMs()
        watch.on = false
      } else {
        watch.t0 = Date.now()
        watch.on = true
      }
      return paint()
    }
    if (running() && st.mode === mode) {
      if (st.paused) slip.timer.resume()
      else slip.timer.pause()
      return
    }
    if (mode === 'count') slip.timer.start({ mode: 'count', ms: pickMin * 6e4, label: label.value })
    else slip.timer.start({ mode: 'pomo', label: label.value })
  }

  $('#treset').onclick = () => {
    if (mode === 'watch') {
      watch.on = false
      watch.acc = 0
      return paint()
    }
    slip.timer.reset()
  }

  modeBtns.forEach(b => {
    b.onclick = () => {
      mode = b.dataset.m
      paint()
    }
  })

  slip.timer.onChange(s => {
    st = s && s.mode ? s : null
    if (st) mode = st.mode
    paint()
  })

  slip.timer.get().then(s => {
    st = s && s.mode ? s : null
    if (st) mode = st.mode
    seen = true
    paint()
  })

  buildPresets()
  paint()
  loop()

  return {
    show() {
      if (seen && st && st.mode) mode = st.mode
      paint()
    }
  }
}
