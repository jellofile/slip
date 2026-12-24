const fs = require('fs')

const dateOf = s => {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(String(s))
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : 0
}

module.exports = ({ file, notify }) => {
  let list = []
  let fired = new Set()
  try { fired = new Set(JSON.parse(fs.readFileSync(file, 'utf8'))) } catch {}

  const save = () => {
    try { fs.writeFileSync(file, JSON.stringify([...fired].slice(-400))) } catch {}
  }

  const check = () => {
    const now = Date.now()
    for (const r of list) {
      const at = dateOf(r.at)
      if (!at || at > now || fired.has(r.key)) continue
      fired.add(r.key)
      save()
      if (now - at < 48 * 36e5) notify('Reminder', r.text || 'Something is due', r.noteId)
    }
  }

  setInterval(check, 15000)

  return {
    set(l) {
      list = (Array.isArray(l) ? l : []).filter(r => r && typeof r.key === 'string' && typeof r.at === 'string')
      check()
    },
    check
  }
}
