import { Editor, Extension, InputRule, Node } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import Suggestion from '@tiptap/suggestion'
import Pic from '@tiptap/extension-image'
import { calc } from './calc.js'
import { parseWhen, stampOf, dateOf, prettyWhen } from './when.js'
import StarterKit from '@tiptap/starter-kit'
import { TaskList, TaskItem } from '@tiptap/extension-list'
import { Markdown } from '@tiptap/markdown'
import { Placeholder } from '@tiptap/extensions'
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { createLowlight, common } from 'lowlight'
import powershell from 'highlight.js/lib/languages/powershell'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import dart from 'highlight.js/lib/languages/dart'
import scala from 'highlight.js/lib/languages/scala'
import haskell from 'highlight.js/lib/languages/haskell'
import elixir from 'highlight.js/lib/languages/elixir'

const lowlight = createLowlight(common)
lowlight.register({ powershell, dockerfile, dart, scala, haskell, elixir })

export const tongues = [
  ['', 'Plain text'],
  ['python', 'Python'],
  ['javascript', 'JavaScript'],
  ['typescript', 'TypeScript'],
  ['java', 'Java'],
  ['c', 'C'],
  ['cpp', 'C++'],
  ['csharp', 'C#'],
  ['go', 'Go'],
  ['rust', 'Rust'],
  ['ruby', 'Ruby'],
  ['php', 'PHP'],
  ['swift', 'Swift'],
  ['kotlin', 'Kotlin'],
  ['dart', 'Dart'],
  ['scala', 'Scala'],
  ['haskell', 'Haskell'],
  ['elixir', 'Elixir'],
  ['lua', 'Lua'],
  ['r', 'R'],
  ['sql', 'SQL'],
  ['bash', 'Shell'],
  ['powershell', 'PowerShell'],
  ['dockerfile', 'Dockerfile'],
  ['json', 'JSON'],
  ['yaml', 'YAML'],
  ['ini', 'TOML / INI'],
  ['xml', 'HTML / XML'],
  ['css', 'CSS'],
  ['scss', 'SCSS'],
  ['markdown', 'Markdown'],
  ['diff', 'Diff']
]

const aliasOf = new Map(tongues.filter(t => t[0]).map(t => [t[0], t[0]]))
const aliasTable = {
  py: 'python', python3: 'python', js: 'javascript', jsx: 'javascript', mjs: 'javascript',
  ts: 'typescript', tsx: 'typescript', 'c++': 'cpp', cc: 'cpp', hpp: 'cpp', 'c#': 'csharp', cs: 'csharp',
  golang: 'go', rs: 'rust', rb: 'ruby', kt: 'kotlin', sh: 'bash', shell: 'bash', zsh: 'bash',
  ps1: 'powershell', pwsh: 'powershell', docker: 'dockerfile', yml: 'yaml', toml: 'ini',
  html: 'xml', xhtml: 'xml', svg: 'xml', md: 'markdown', hs: 'haskell', ex: 'elixir', exs: 'elixir', patch: 'diff'
}
const canon = l => {
  if (!l) return ''
  const k = String(l).toLowerCase()
  return aliasOf.get(k) || aliasTable[k] || k
}

const CodeSlab = CodeBlockLowlight.extend({
  addNodeView() {
    return ({ node, editor, getPos }) => {
      let cur = node
      const dom = document.createElement('div')
      dom.className = 'slab'
      const head = document.createElement('div')
      head.className = 'slabhead'
      head.contentEditable = 'false'
      const pick = document.createElement('select')
      pick.setAttribute('aria-label', 'Code language')
      const fill = lang => {
        pick.textContent = ''
        const list = tongues.slice()
        if (lang && !list.some(t => t[0] === lang)) list.push([lang, lang])
        for (const [id, label] of list) {
          const o = document.createElement('option')
          o.value = id
          o.textContent = label
          pick.append(o)
        }
        pick.value = lang
      }
      fill(canon(cur.attrs.language))
      pick.onchange = () => {
        const pos = getPos()
        if (typeof pos !== 'number') return
        editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...cur.attrs, language: pick.value || null }))
        editor.commands.focus()
      }
      const copy = document.createElement('button')
      copy.type = 'button'
      copy.textContent = 'Copy'
      copy.onmousedown = e => e.preventDefault()
      copy.onclick = () => {
        navigator.clipboard.writeText(cur.textContent).then(() => {
          copy.textContent = 'Copied'
          setTimeout(() => { copy.textContent = 'Copy' }, 1200)
        })
      }
      head.append(pick, copy)
      const pre = document.createElement('pre')
      const code = document.createElement('code')
      code.className = 'hljs'
      pre.append(code)
      dom.append(head, pre)
      return {
        dom,
        contentDOM: code,
        update(n) {
          if (n.type !== cur.type) return false
          cur = n
          const l = canon(n.attrs.language)
          if (pick.value !== l) fill(l)
          return true
        },
        stopEvent: e => head.contains(e.target),
        ignoreMutation: m => !code.contains(m.target)
      }
    }
  }
})

const Spaces = Extension.create({
  name: 'spaces',
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => {
        if (!editor.isActive('codeBlock')) return false
        return editor.commands.insertContent('  ')
      },
      'Shift-Tab': ({ editor }) => {
        if (!editor.isActive('codeBlock')) return false
        const { $from } = editor.state.selection
        const start = $from.start()
        const before = $from.parent.textContent.slice(0, $from.parentOffset)
        const lineAt = before.lastIndexOf('\n') + 1
        const text = $from.parent.textContent.slice(lineAt)
        const lead = /^ {1,2}/.exec(text)
        if (!lead) return true
        const from = start + lineAt
        return editor.commands.deleteRange({ from, to: from + lead[0].length })
      }
    }
  }
})

const Ticker = Extension.create({
  name: 'ticker',
  addInputRules() {
    return [
      new InputRule({
        find: /^\[([ xX]?)\]\s$/,
        handler: ({ state, range, chain, match }) => {
          const $f = state.selection.$from
          let inBullet = false
          for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'bulletList') inBullet = true
          if (!inBullet) return null
          const done = /x/i.test(match[1])
          chain().deleteRange(range).toggleTaskList().updateAttributes('taskItem', { checked: done }).run()
        }
      })
    ]
  }
})

export const shrink = (src, max = 1000) => new Promise(done => {
  const img = new Image()
  img.onload = () => {
    const k = Math.min(1, max / img.width)
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.width * k))
    c.height = Math.max(1, Math.round(img.height * k))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const png = c.toDataURL('image/png')
    done(png.length > 450000 ? c.toDataURL('image/jpeg', 0.85) : png)
  }
  img.onerror = () => done(src)
  img.src = src
})

const readFile = f => new Promise(done => {
  const r = new FileReader()
  r.onload = () => done(r.result)
  r.readAsDataURL(f)
})

const pics = list => [...(list || [])].filter(f => /^image\//.test(f.type))

const Due = Node.create({
  name: 'reminder',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return { at: { default: '' } }
  },
  parseHTML() {
    return [{ tag: 'span[data-due]', getAttrs: el => ({ at: el.getAttribute('data-due') }) }]
  },
  renderHTML({ node }) {
    return ['span', { 'data-due': node.attrs.at, class: 'due' }, node.attrs.at]
  },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span')
      const d = dateOf(node.attrs.at)
      dom.className = d && d < new Date() ? 'due late' : 'due'
      dom.setAttribute('data-due', node.attrs.at)
      dom.contentEditable = 'false'
      dom.textContent = d ? prettyWhen(d) : node.attrs.at
      return { dom }
    }
  },
  markdownTokenizer: {
    name: 'reminder',
    level: 'inline',
    start: src => src.indexOf('@2'),
    tokenize: src => {
      const m = /^@(\d{4}-\d\d-\d\dT\d\d:\d\d)/.exec(src)
      if (!m) return undefined
      return { type: 'reminder', raw: m[0], at: m[1] }
    }
  },
  parseMarkdown: (token, h) => h.createNode('reminder', { at: token.at }),
  renderMarkdown: node => '@' + node.attrs.at,
  addInputRules() {
    const src = '(?:^|\\s)@([a-z0-9:]{2,16})\\s$'
    return [
      new InputRule({
        find: new RegExp(src, 'i'),
        handler: ({ range, chain, match }) => {
          const when = parseWhen(match[1])
          if (!when) return null
          const end = range.to
          const from = end - match[1].length - 2
          chain().deleteRange({ from, to: end }).insertContent([{ type: 'reminder', attrs: { at: stampOf(when) } }, { type: 'text', text: ' ' }]).run()
        }
      })
    ]
  }
})

const TagGlow = Extension.create({
  name: 'tagGlow',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('tagGlow'),
        props: {
          decorations: state => {
            const out = []
            state.doc.descendants((node, pos, parent) => {
              if (!node.isText || parent.type.spec.code || node.marks.some(m => m.type.name === 'code' || m.type.name === 'link')) return
              const re = /(^|\s)(#[a-z][\w-]{1,30})(?=$|[\s.,;:!?)])/gi
              let m
              while ((m = re.exec(node.text))) {
                const at = pos + m.index + m[1].length
                out.push(Decoration.inline(at, at + m[2].length, { class: 'tag' }))
              }
            })
            return DecorationSet.create(state.doc, out)
          }
        }
      })
    ]
  }
})

const Sum = Extension.create({
  name: 'sum',
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { selection } = editor.state
        if (!selection.empty) return false
        const { $from } = selection
        if ($from.parent.type.name !== 'paragraph') return false
        const text = $from.parent.textContent
        const m = /^=\s*(.+)$/.exec(text)
        if (!m) return false
        const out = calc(m[1])
        if (out == null) return false
        const from = $from.start()
        const to = $from.end()
        return editor.chain().insertContentAt({ from, to }, m[1].trim() + ' = ' + out).splitBlock().run()
      }
    }
  }
})

const when10 = () => new Date(Date.now() + 10 * 6e4)
const when60 = () => new Date(Date.now() + 60 * 6e4)

const remind = (e, r, d) => {
  const c = e.chain().focus().deleteRange(r)
  if (!e.isActive('taskList')) c.toggleTaskList()
  c.insertContent([{ type: 'reminder', attrs: { at: stampOf(d) } }, { type: 'text', text: ' ' }]).run()
}

const code = lang => (e, r) => e.chain().focus().deleteRange(r).setCodeBlock({ language: lang }).run()
const nowText = o => (e, r) => e.chain().focus().deleteRange(r).insertContent(new Date().toLocaleString([], o)).run()

const slashItems = [
  { t: 'Heading 1', k: 'h1 title', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 1 }).run() },
  { t: 'Heading 2', k: 'h2 subtitle', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run() },
  { t: 'Heading 3', k: 'h3', run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run() },
  { t: 'Checklist', k: 'todo task check', run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
  { t: 'Bullet list', k: 'ul bullets', run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { t: 'Numbered list', k: 'ol numbers', run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { t: 'Quote', k: 'blockquote', run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { t: 'Divider', k: 'hr line rule', run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
  { t: 'Table', k: 'grid rows columns', run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { t: 'Code block', k: 'code snippet', run: code(null) },
  { t: 'Code: Python', k: 'py python', run: code('python') },
  { t: 'Code: JavaScript', k: 'js javascript node', run: code('javascript') },
  { t: 'Code: TypeScript', k: 'ts typescript', run: code('typescript') },
  { t: 'Code: Shell', k: 'bash sh shell terminal', run: code('bash') },
  { t: 'Code: SQL', k: 'sql query', run: code('sql') },
  { t: 'Code: JSON', k: 'json', run: code('json') },
  { t: 'Remind me in 10 minutes', k: 'reminder alarm due', run: (e, r) => remind(e, r, when10()) },
  { t: 'Remind me in 1 hour', k: 'reminder alarm due', run: (e, r) => remind(e, r, when60()) },
  { t: 'Remind me tomorrow at 9', k: 'reminder alarm due morning', run: (e, r) => remind(e, r, parseWhen('tom')) },
  { t: 'Today\u2019s date', k: 'date day', run: nowText({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) },
  { t: 'Time now', k: 'clock time', run: nowText({ hour: 'numeric', minute: '2-digit' }) }
]

const Slash = Extension.create({
  name: 'slash',
  addProseMirrorPlugins() {
    let box = null
    let list = []
    let pick = 0
    let current = null
    const paint = () => {
      box.textContent = ''
      list.forEach((it, i) => {
        const b = document.createElement('button')
        b.type = 'button'
        b.className = i === pick ? 'on' : ''
        b.textContent = it.t
        b.onmousedown = e => {
          e.preventDefault()
          current.command(it)
        }
        box.append(b)
      })
      const on = box.querySelector('.on')
      if (on) on.scrollIntoView({ block: 'nearest' })
    }
    const place = () => {
      const r = current.clientRect && current.clientRect()
      if (!r) return
      const h = Math.min(box.offsetHeight, 260)
      box.style.left = Math.max(8, Math.min(r.left, window.innerWidth - box.offsetWidth - 8)) + 'px'
      const below = r.bottom + 6
      box.style.top = (below + h > window.innerHeight ? Math.max(8, r.top - h - 6) : below) + 'px'
    }
    return [
      Suggestion({
        editor: this.editor,
        pluginKey: new PluginKey('slash'),
        char: '/',
        allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
        items: ({ query }) => {
          const q = query.toLowerCase()
          return slashItems.filter(i => !q || i.t.toLowerCase().includes(q) || i.k.includes(q)).slice(0, 30)
        },
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => ({
          onStart: p => {
            current = p
            list = p.items
            pick = 0
            box = document.createElement('div')
            box.className = 'slashmenu'
            document.body.append(box)
            paint()
            place()
          },
          onUpdate: p => {
            current = p
            list = p.items
            pick = Math.min(pick, Math.max(0, list.length - 1))
            paint()
            place()
          },
          onKeyDown: ({ event }) => {
            if (!list.length) return false
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              pick = (pick + (event.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length
              paint()
              return true
            }
            if (event.key === 'Enter' || event.key === 'Tab') {
              current.command(list[pick])
              return true
            }
            if (event.key === 'Escape') {
              event.stopPropagation()
              return false
            }
            return false
          },
          onExit: () => {
            if (box) box.remove()
            box = null
          }
        })
      })
    ]
  }
})

const looksMarked = t => /^(#{1,6} |[-*+] |\d+[.)] |```|> |- \[[ xX]\] )/m.test(t)

export const makeEditor = (host, { md, onChange, onLink }) => {
  const editor = new Editor({
    element: host,
    injectCSS: false,
    content: md,
    contentType: 'markdown',
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        underline: false,
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true }
      }),
      CodeSlab.configure({ lowlight, defaultLanguage: null }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      Placeholder.configure({ placeholder: 'Slip something in' }),
      Pic.configure({ allowBase64: true }),
      Due,
      TagGlow,
      Slash,
      Sum,
      Spaces,
      Ticker
    ],
    editorProps: {
      attributes: { spellcheck: 'false' },
      handleClickOn: (view, pos, node, nodePos, event) => {
        const a = event.target.closest && event.target.closest('a')
        if (a) {
          event.preventDefault()
          onLink(a.href)
          return true
        }
        return false
      },
      handleDrop: (view, event) => {
        const files = pics(event.dataTransfer && event.dataTransfer.files)
        if (!files.length) return false
        event.preventDefault()
        files.forEach(f => readFile(f).then(shrink).then(src => editor.chain().focus().setImage({ src }).run()))
        return true
      },
      handlePaste: (view, event) => {
        const cd = event.clipboardData
        const files = pics(cd && cd.files)
        if (files.length) {
          files.forEach(f => readFile(f).then(shrink).then(src => editor.chain().focus().setImage({ src }).run()))
          return true
        }
        if (!cd || cd.getData('text/html')) return false
        const text = cd.getData('text/plain')
        if (!text || editor.isActive('codeBlock') || !looksMarked(text)) return false
        editor.commands.insertContent(editor.markdown.parse(text))
        return true
      }
    },
    onUpdate: () => onChange()
  })
  return editor
}

export const asMarkdown = editor => editor.getMarkdown().replace(/\n{3,}/g, '\n\n').replace(/\s+$/, '')

const grow = (tree, into) => {
  for (const c of tree.children || []) {
    if (c.type === 'text') into.append(c.value)
    else if (c.type === 'element') {
      const s = document.createElement(c.tagName)
      if (c.properties && c.properties.className) s.className = c.properties.className.join(' ')
      grow(c, s)
      into.append(s)
    }
  }
}

export const colorize = (el, source, lang) => {
  el.textContent = ''
  const l = canon(lang)
  if (l && lowlight.registered(l)) {
    try {
      grow(lowlight.highlight(l, source), el)
      return
    } catch {}
  }
  el.textContent = source
}

export const langName = id => {
  const hit = tongues.find(t => t[0] === canon(id))
  return hit ? hit[1] : id || 'Plain text'
}

export const langId = canon
