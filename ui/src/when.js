const pad = n => String(n).padStart(2, '0')
const days = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export const stampOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())

export const dateOf = s => {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(String(s))
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null
}

const clock = (h, mi, mer) => {
  h = +h
  mi = mi ? +mi : 0
  if (mer) {
    if (h < 1 || h > 12) return null
    if (mer === 'pm' && h < 12) h += 12
    if (mer === 'am' && h === 12) h = 0
  } else if (h > 23) return null
  return mi > 59 ? null : [h, mi]
}

const timeTail = /^(\d{1,2})(?::(\d\d))?(am|pm)?$/

export const parseWhen = (tok, now = new Date()) => {
  const t = String(tok).trim().toLowerCase()
  let m = /^(\d{1,4})\s?(m|min|mins|h|hr|hrs|d)$/.exec(t)
  if (m) {
    const n = +m[1]
    const ms = m[2] === 'd' ? 864e5 : m[2][0] === 'h' ? 36e5 : 6e4
    return new Date(now.getTime() + n * ms)
  }
  m = /^(\d{1,2}):(\d\d)$/.exec(t) || /^(\d{1,2})(?::(\d\d))?(am|pm)$/.exec(t)
  if (m) {
    const c = clock(m[1], m[2], m[3])
    if (!c) return null
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), c[0], c[1])
    if (d <= now) d.setDate(d.getDate() + 1)
    return d
  }
  m = /^tom(?:orrow)?(.*)$/.exec(t)
  if (m) {
    let c = [9, 0]
    if (m[1]) {
      const tt = timeTail.exec(m[1])
      if (!tt || (!tt[2] && !tt[3])) return null
      c = clock(tt[1], tt[2], tt[3])
      if (!c) return null
    }
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, c[0], c[1])
  }
  m = /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*(.*)$/.exec(t)
  if (m) {
    let c = [9, 0]
    if (m[2]) {
      const tt = timeTail.exec(m[2])
      if (!tt || (!tt[2] && !tt[3])) return null
      c = clock(tt[1], tt[2], tt[3])
      if (!c) return null
    }
    let add = (days.indexOf(m[1]) - now.getDay() + 7) % 7
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, c[0], c[1])
    if (d <= now) d.setDate(d.getDate() + 7)
    return d
  }
  return null
}

const hm = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

export const prettyWhen = (d, now = new Date()) => {
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const gap = Math.round((b - a) / 864e5)
  if (gap === 0) return hm(d)
  if (gap === 1) return 'Tomorrow ' + hm(d)
  if (gap > 1 && gap < 7) return d.toLocaleDateString([], { weekday: 'short' }) + ' ' + hm(d)
  const o = { month: 'short', day: 'numeric' }
  if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric'
  return d.toLocaleDateString([], o) + ' ' + hm(d)
}

export const reminderRe = /@(\d{1,4}(?:m|min|mins|h|hr|hrs|d)|\d{1,2}:\d\d|\d{1,2}(?::\d\d)?(?:am|pm)|tom(?:orrow)?(?:\d{1,2}(?::\d\d)?(?:am|pm)?)?|(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*(?:\d{1,2}(?::\d\d)?(?:am|pm)?)?)$/i
