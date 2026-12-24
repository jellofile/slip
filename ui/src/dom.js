export const $ = s => document.querySelector(s)

export const mk = (tag, cls, text) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text != null) el.textContent = text
  return el
}

export const whenOf = ts => {
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if ((now - d) / 864e5 < 7) return d.toLocaleDateString([], { weekday: 'long' })
  const sameYear = d.getFullYear() === now.getFullYear()
  return d.toLocaleDateString([], sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' })
}

export const mini = (label, fn) => {
  const b = mk('button', 'mini', label)
  b.type = 'button'
  b.onclick = e => {
    e.stopPropagation()
    fn(b)
  }
  return b
}

export const flash = (b, text) => {
  const was = b.textContent
  b.textContent = text
  setTimeout(() => { b.textContent = was }, 1100)
}
