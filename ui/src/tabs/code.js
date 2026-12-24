import { $, mk, mini, flash } from '../dom.js'
import { snippetsOf, tagsOf } from '../scan.js'
import { colorize, langName, langId } from '../editor.js'

export const mountCode = ({ getPile, titleOf, openNote, canPaste }) => {
  const rows = $('#codeRows')
  const find = $('#codeFind')
  const pick = $('#codeLang')
  let all = []

  const gather = () => {
    all = []
    for (const n of getPile()) {
      const tags = tagsOf(n.body)
      for (const s of snippetsOf(n.body)) all.push({ n, tags, lang: langId(s.lang), key: langId(s.lang) || 'plain', code: s.code, title: titleOf(n) })
    }
    all.sort((a, b) => b.n.at - a.n.at)
    const langs = [...new Set(all.map(s => s.key))].sort((a, b) => langName(a === 'plain' ? '' : a).localeCompare(langName(b === 'plain' ? '' : b)))
    const keep = pick.value || '*'
    pick.textContent = ''
    const first = mk('option', null, 'All languages')
    first.value = '*'
    pick.append(first)
    for (const l of langs) {
      const o = mk('option', null, langName(l === 'plain' ? '' : l))
      o.value = l
      pick.append(o)
    }
    pick.value = langs.includes(keep) || keep === '*' ? keep : '*'
  }

  const card = s => {
    const d = mk('div', 'snip')
    const head = mk('div', 'slabhead')
    const left = mk('span', 'which')
    left.append(mk('b', null, langName(s.lang)))
    const t = mk('button', 'from', s.title)
    t.type = 'button'
    t.onclick = () => openNote(s.n)
    left.append(t)
    head.append(left)
    const act = mk('span', 'acts')
    act.append(
      mini('Copy', b => {
        navigator.clipboard.writeText(s.code)
        flash(b, 'Copied')
      })
    )
    if (canPaste) act.append(mini('Paste', () => slip.pasteText(s.code)))
    head.append(act)
    const lines = s.code.split('\n')
    const shown = lines.slice(0, 12).join('\n')
    const pre = mk('pre')
    const code = mk('code', 'hljs')
    colorize(code, shown, s.lang)
    pre.append(code)
    d.append(head, pre)
    if (lines.length > 12) d.append(mk('div', 'more', lines.length - 12 + ' more lines'))
    return d
  }

  const paint = () => {
    const raw = find.value.trim().toLowerCase()
    const want = raw.split(/\s+/).filter(w => w.startsWith('#')).map(w => w.slice(1))
    const words = raw.split(/\s+/).filter(w => w && !w.startsWith('#'))
    const lang = pick.value
    const hits = all.filter(s => {
      if (lang !== '*' && s.key !== lang) return false
      if (want.some(w => !s.tags.some(t => t.startsWith(w)))) return false
      const hay = (s.code + ' ' + s.title + ' ' + langName(s.lang)).toLowerCase()
      return words.every(w => hay.includes(w))
    })
    rows.textContent = ''
    if (!hits.length) {
      const b = mk('div', 'blank')
      if (all.length) b.append(mk('p', 'big', 'No snippets match.'))
      else b.append(mk('p', 'big', 'No snippets yet.'), mk('p', null, 'Code blocks from your slips collect here.'), mk('p', 'fine', 'Type /code in a slip to add one.'))
      rows.append(b)
      return
    }
    hits.slice(0, 80).forEach(s => rows.append(card(s)))
  }

  find.addEventListener('input', paint)
  pick.addEventListener('change', paint)

  return {
    show() {
      gather()
      paint()
    }
  }
}
