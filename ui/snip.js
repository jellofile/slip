const bg = document.getElementById('bg')
const sel = document.getElementById('sel')
const dim = document.getElementById('dim')
const hint = document.getElementById('hint')

let a = null
let box = null

snip.onImage(src => { bg.src = src })

const frame = (x0, y0, x1, y1) => ({
  x: Math.min(x0, x1),
  y: Math.min(y0, y1),
  width: Math.abs(x1 - x0),
  height: Math.abs(y1 - y0)
})

const draw = r => {
  sel.hidden = false
  sel.style.left = r.x + 'px'
  sel.style.top = r.y + 'px'
  sel.style.width = r.width + 'px'
  sel.style.height = r.height + 'px'
  dim.textContent = Math.round(r.width) + ' \u00d7 ' + Math.round(r.height)
}

document.addEventListener('mousedown', e => {
  if (e.button !== 0) return snip.cancel()
  a = { x: e.clientX, y: e.clientY }
  hint.hidden = true
  draw(frame(a.x, a.y, a.x, a.y))
})

document.addEventListener('mousemove', e => {
  if (!a) return
  box = frame(a.x, a.y, e.clientX, e.clientY)
  draw(box)
})

document.addEventListener('mouseup', e => {
  if (!a) return
  box = frame(a.x, a.y, e.clientX, e.clientY)
  a = null
  snip.done(box)
})

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') snip.cancel()
})

document.addEventListener('contextmenu', e => {
  e.preventDefault()
  snip.cancel()
})
