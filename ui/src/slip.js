import { makeEditor, asMarkdown, shrink } from './editor.js'
import { $, mk, whenOf } from './dom.js'
import { plainOf, tagsOf, remindersOf } from './scan.js'
import { mountClips } from './tabs/clips.js'
import { mountCode } from './tabs/code.js'
import { mountTimer } from './tabs/timer.js'
import { mountWeb } from './tabs/web.js'

const listView = $('#frame')
const noteView = $('#noteView')
const rowsEl = $('#rows')
const findEl = $('#find')
const tagbar = $('#tagbar')
const tally = $('#tally')
const docEl = $('#doc')
const pinBtn = $('#pinBtn')
const killBtn = $('#killBtn')
const fmtBar = $('#fmt')
const newBtn = $('#newBtn')
const tabBtns = [...document.querySelectorAll('#tabs button')]

const canPaste = slip.platform === 'win32'

let pile = []
let cur = null
let ed = null
let tab = 'slips'
let tagFilter = ''
let saveTimer = 0
let killTimer = 0

const pad2 = n => String(n).padStart(2, '0')
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

const meta = n => {
  if (n._b !== n.body) {
    n._b = n.body
    n._p = plainOf(n.body)
    n._pl = n._p.toLowerCase()
    n._t = tagsOf(n.body)
  }
  return n
}

const slim = n => ({ id: n.id, body: n.body, pin: n.pin, at: n.at, daily: n.daily })

const syncReminders = () => {
  slip.remind(pile.flatMap(n => remindersOf(n.body).map(r => ({
    key: n.id + '|' + r.at + '|' + r.text,
    at: r.at,
    text: r.text || titleOf(n),
    noteId: n.id
  }))))
}

const stashNow = () => {
  clearTimeout(saveTimer)
  saveTimer = 0
  slip.save(pile.map(slim))
  syncReminders()
}
const stashSoon = () => {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(stashNow, 350)
}

const titleOf = n => {
  const line = meta(n)._p.split('\n').find(l => l.trim() && !/^\s*(```|~~~)/.test(l))
  if (!line) return 'New slip'
  return line.replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+|`{3}\w*)/, '').replace(/[*_`\\]/g, '').trim() || 'New slip'
}

const snipOf = n => {
  const lines = meta(n)._p.split('\n')
  const at = lines.findIndex(l => l.trim())
  const rest = lines.slice(at + 1)
    .filter(l => l.trim() && !/^\s*`{3}/.test(l))
    .map(l => l.replace(/^\s*(#{1,6}\s+|>\s*|[-*+]\s+(\[[ xX]\]\s+)?|\d+[.)]\s+)/, ''))
    .join(' ')
  const flat = rest.replace(/[*_`\\]/g, '').replace(/\s+/g, ' ').trim()
  return flat || 'No more text'
}

const rowFor = n => {
  const b = mk('button', n.pin ? 'row pinned' : 'row')
  b.type = 'button'
  b.append(mk('span', 't', titleOf(n)))
  const s = mk('span', 's')
  s.append(mk('span', 'd', whenOf(n.at)), mk('span', 'p', snipOf(n)))
  b.append(s)
  b.onclick = () => openNote(n)
  return b
}

const emptyState = () => {
  const d = mk('div', 'blank')
  d.innerHTML = '<svg viewBox="0 0 44 56" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M15 2H42V54H2V16Z"/><path d="M11 30H33M11 40H25"/></svg>'
  d.append(mk('p', 'big', 'No slips yet.'), mk('p', null, 'Press New, or Ctrl+N.'))
  return d
}

const paintTags = () => {
  const count = new Map()
  for (const n of pile) for (const t of meta(n)._t) count.set(t, (count.get(t) || 0) + 1)
  if (tagFilter && !count.has(tagFilter)) tagFilter = ''
  const top = [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12)
  tagbar.textContent = ''
  tagbar.hidden = !top.length
  for (const [t] of top) {
    const b = mk('button', t === tagFilter ? 'tagbtn on' : 'tagbtn', '#' + t)
    b.type = 'button'
    b.onclick = () => {
      tagFilter = tagFilter === t ? '' : t
      paintList()
    }
    tagbar.append(b)
  }
}

const paintList = () => {
  const raw = findEl.value.trim().toLowerCase()
  const want = raw.split(/\s+/).filter(w => w.startsWith('#') && w.length > 1).map(w => w.slice(1))
  const q = raw.split(/\s+/).filter(w => w && !w.startsWith('#')).join(' ')
  paintTags()
  const hits = pile
    .filter(n => {
      const m = meta(n)
      if (q && !m._pl.includes(q)) return false
      if (tagFilter && !m._t.includes(tagFilter)) return false
      return want.every(w => m._t.some(t => t.startsWith(w)))
    })
    .sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.at - a.at)
  const pins = hits.filter(n => n.pin)
  const rest = hits.filter(n => !n.pin)
  rowsEl.textContent = ''
  if (pins.length) {
    rowsEl.append(mk('div', 'lab', 'Pinned'))
    pins.forEach(n => rowsEl.append(rowFor(n)))
    if (rest.length) rowsEl.append(mk('div', 'lab', 'Slips'))
  }
  rest.forEach(n => rowsEl.append(rowFor(n)))
  if (!hits.length) rowsEl.append(raw || tagFilter ? mk('p', 'nothing', 'No matches.') : emptyState())
  tally.textContent = pile.length === 1 ? '1 slip' : pile.length + ' slips'
}

const clipsTab = mountClips({ canPaste })
const codeTab = mountCode({ getPile: () => pile, titleOf, openNote: n => openNote(n), canPaste })
const timerTab = mountTimer()
const webTab = mountWeb()

const goTab = name => {
  tab = name
  tabBtns.forEach(b => b.classList.toggle('on', b.dataset.tab === name))
  document.querySelectorAll('.page').forEach(p => { p.hidden = p.id !== 'pg-' + name })
  newBtn.hidden = name !== 'slips'
  webTab.show(name === 'web')
  if (name === 'slips') {
    paintList()
    findEl.focus()
  }
  if (name === 'clips') clipsTab.show()
  if (name === 'code') {
    codeTab.show()
    $('#codeFind').focus()
  }
  if (name === 'timer') timerTab.show()
}

$('#tabs').onclick = e => {
  const t = e.target.dataset && e.target.dataset.tab
  if (t) goTab(t)
}

const toList = () => {
  dropEditor()
  noteView.hidden = true
  listView.hidden = false
  goTab(tab)
}

const dropEditor = () => {
  if (ed) ed.destroy()
  ed = null
  docEl.textContent = ''
}

const backToList = () => {
  if (cur && !cur.body.trim()) pile = pile.filter(n => n !== cur)
  cur = null
  resetKill()
  stashNow()
  toList()
}

const paintFmt = () => {
  if (!ed) return
  const on = {
    head: ed.isActive('heading'),
    check: ed.isActive('taskList'),
    dot: ed.isActive('bulletList'),
    code: ed.isActive('codeBlock')
  }
  fmtBar.querySelectorAll('button').forEach(b => b.classList.toggle('on', !!on[b.dataset.f]))
}

const changed = () => {
  cur.body = asMarkdown(ed)
  cur.at = Date.now()
  stashSoon()
}

const openNote = n => {
  dropEditor()
  cur = n
  webTab.show(false)
  listView.hidden = true
  noteView.hidden = false
  pinBtn.textContent = n.pin ? 'Unpin' : 'Pin'
  resetKill()
  const host = document.createElement('div')
  docEl.append(host)
  ed = makeEditor(host, { md: n.body, onChange: changed, onLink: slip.url })
  ed.on('selectionUpdate', paintFmt)
  ed.on('update', paintFmt)
  paintFmt()
  ed.commands.focus(n.body ? 'end' : 'start')
  docEl.scrollTop = n.body ? docEl.scrollHeight : 0
}

const newNote = () => {
  if (cur && !cur.body.trim() && ed) return ed.commands.focus()
  const n = { id: newId(), body: '', pin: false, at: Date.now() }
  pile.push(n)
  openNote(n)
}

const dayKey = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())

const openDaily = () => {
  const now = new Date()
  const key = dayKey(now)
  let n = pile.find(x => x.daily === key)
  if (!n) {
    const head = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
    n = { id: newId(), body: '# ' + head, pin: false, at: Date.now(), daily: key }
    pile.push(n)
  }
  tab = 'slips'
  openNote(n)
  const stamp = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const last = ed.state.doc.lastChild
  const tail = last ? last.textContent.trim() : ''
  if (!/^\d{1,2}:\d\d\s?[AP]M$/i.test(tail)) {
    const parts = [{ type: 'text', text: stamp, marks: [{ type: 'bold' }] }, { type: 'text', text: ' ' }]
    const size = ed.state.doc.content.size
    if (last && last.type.name === 'paragraph' && !tail) ed.commands.insertContentAt(size - 1, parts)
    else ed.commands.insertContentAt(size, { type: 'paragraph', content: parts })
  }
  ed.commands.focus('end')
  docEl.scrollTop = docEl.scrollHeight
}

const looksCode = t => {
  const lines = t.split('\n')
  if (lines.length < 2) return false
  const ends = lines.filter(l => /[{};]\s*$/.test(l)).length
  const indented = lines.filter(l => /^( {2,}|\t)\S/.test(l)).length
  const kw = /^\s*(def |class |function |const |let |var |import |from \S+ import|#include|public |private |if \(|for \(|return\b)/m.test(t)
  return ends >= 2 || indented >= 2 || kw
}

const esc = s => String(s).replace(/([\\`*_{}\[\]<>#|~])/g, '\\$1')

const addSlip = async p => {
  const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const parts = []
  if (p.image) parts.push('![](' + (await shrink(p.image)) + ')')
  if (p.text) parts.push(looksCode(p.text) ? '```\n' + p.text.replace(/\n+$/, '') + '\n```' : p.text.trim())
  parts.push('*' + esc(p.source || 'Saved') + ' \u00b7 ' + time + '*')
  const n = { id: newId(), body: parts.join('\n\n'), pin: false, at: Date.now() }
  pile.push(n)
  stashNow()
  if (!listView.hidden && tab === 'slips') paintList()
  return n
}

const resetKill = () => {
  clearTimeout(killTimer)
  killTimer = 0
  killBtn.textContent = 'Delete'
}

killBtn.onclick = () => {
  if (!killTimer) {
    killBtn.textContent = 'Sure?'
    killTimer = setTimeout(resetKill, 2500)
    return
  }
  pile = pile.filter(n => n !== cur)
  cur = null
  resetKill()
  stashNow()
  toList()
}

pinBtn.onclick = () => {
  cur.pin = !cur.pin
  pinBtn.textContent = cur.pin ? 'Unpin' : 'Pin'
  stashNow()
}

fmtBar.onmousedown = e => e.preventDefault()
fmtBar.onclick = e => {
  const f = e.target.dataset && e.target.dataset.f
  if (!f || !ed) return
  const run = ed.chain().focus()
  if (f === 'head') {
    const lv = [1, 2, 3].find(l => ed.isActive('heading', { level: l }))
    if (!lv) run.setHeading({ level: 1 }).run()
    else if (lv < 3) run.setHeading({ level: lv + 1 }).run()
    else run.setParagraph().run()
  }
  if (f === 'check') run.toggleTaskList().run()
  if (f === 'dot') run.toggleBulletList().run()
  if (f === 'code') run.toggleCodeBlock().run()
}

docEl.addEventListener('mousedown', e => {
  if (e.target === docEl && ed) {
    e.preventDefault()
    ed.commands.focus('end')
  }
})

const lookBtn = $('#lookBtn')
const looks = ['system', 'light', 'dark']
const lookNames = { system: 'Auto', light: 'Light', dark: 'Dark' }
let look = 'system'

lookBtn.onclick = () => {
  look = looks[(looks.indexOf(look) + 1) % looks.length]
  lookBtn.textContent = lookNames[look]
  slip.setLook(look)
}

slip.look().then(t => {
  look = looks.includes(t) ? t : 'system'
  lookBtn.textContent = lookNames[look]
})

$('#backBtn').onclick = backToList
newBtn.onclick = newNote
$('#todayBtn').onclick = openDaily
findEl.addEventListener('input', paintList)

findEl.addEventListener('keydown', e => {
  const first = rowsEl.querySelector('.row')
  if (e.key === 'Enter' && first) first.click()
  if (e.key === 'ArrowDown' && first) {
    e.preventDefault()
    first.focus()
  }
})

rowsEl.addEventListener('keydown', e => {
  const all = [...rowsEl.querySelectorAll('.row')]
  const i = all.indexOf(document.activeElement)
  if (i < 0) return
  if (e.key === 'ArrowDown' && all[i + 1]) {
    e.preventDefault()
    all[i + 1].focus()
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (i === 0) findEl.focus()
    else all[i - 1].focus()
  }
})

document.addEventListener('keydown', e => {
  if (e.isComposing) return
  const mod = e.ctrlKey || e.metaKey
  if (e.key === 'Escape') {
    if (!listView.hidden && tab === 'slips' && (findEl.value || tagFilter)) {
      findEl.value = ''
      tagFilter = ''
      return paintList()
    }
    stashNow()
    return slip.hide()
  }
  if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'n') {
    e.preventDefault()
    if (!listView.hidden) goTab('slips')
    newNote()
  }
})

slip.onWake(() => {
  if (!listView.hidden) {
    if (tab === 'slips') {
      findEl.value = ''
      paintList()
      findEl.focus()
    }
    if (tab === 'code') $('#codeFind').focus()
  } else if (ed) {
    ed.commands.focus()
  }
})

slip.onAdd(p => { addSlip(p) })
slip.onDaily(openDaily)
slip.onOpen(id => {
  const n = pile.find(x => x.id === id)
  if (!n) return
  tab = 'slips'
  openNote(n)
})
slip.onLeave(stashNow)
window.addEventListener('beforeunload', stashNow)

slip.load().then(list => {
  pile = (Array.isArray(list) ? list : [])
    .filter(n => n && typeof n.body === 'string' && n.body.trim())
    .map(n => ({ id: n.id || newId(), body: n.body, pin: !!n.pin, at: Number(n.at) || Date.now(), daily: n.daily }))
  goTab('slips')
  syncReminders()
})
