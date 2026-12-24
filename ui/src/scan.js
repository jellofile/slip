const fenceRe = /^[ \t]*(```|~~~)([^\n]*)\n([\s\S]*?)\n?^[ \t]*\1[ \t]*$/gm
const imgRe = /!\[[^\]]*\]\([^)]*\)/g
const dueRe = /@(\d{4}-\d\d-\d\dT\d\d:\d\d)/g

export const snippetsOf = md => {
  const out = []
  fenceRe.lastIndex = 0
  let m
  while ((m = fenceRe.exec(md))) {
    const code = m[3]
    if (code.trim()) out.push({ lang: (m[2].trim().split(/\s+/)[0] || '').toLowerCase(), code })
  }
  return out
}

const noCode = md => md.replace(fenceRe, '\n').replace(/`[^`\n]*`/g, ' ')

export const plainOf = md => md.replace(imgRe, ' ').replace(dueRe, ' ')

export const tagsOf = md => {
  const seen = new Set()
  const text = noCode(md).replace(imgRe, ' ').replace(/\]\([^)]*\)/g, ']')
  const re = /(^|\s)#([a-z][\w-]{1,30})(?=$|[\s.,;:!?)])/gim
  let m
  while ((m = re.exec(text))) seen.add(m[2].toLowerCase())
  return [...seen]
}

export const remindersOf = md => {
  const out = []
  for (const line of noCode(md).split('\n')) {
    if (/^\s*[-*+]\s+\\?\[[xX]\\?\]/.test(line)) continue
    const stamps = [...line.matchAll(/@(\d{4}-\d\d-\d\dT\d\d:\d\d)/g)].map(m => m[1])
    if (!stamps.length) continue
    const text = line
      .replace(/@\d{4}-\d\d-\d\dT\d\d:\d\d/g, ' ')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\\?\[[ xX]?\\?\]\s*)?/, '')
      .replace(/\s+/g, ' ')
      .trim()
    for (const at of stamps) out.push({ at, text })
  }
  return out
}
