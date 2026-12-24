const strip = s => s.replace(/(\d),(?=\d{3}(\D|$))/g, '$1')

const show = n => {
  if (typeof n !== 'number' || !isFinite(n)) return null
  return String(Number(n.toPrecision(12)))
}

const fns = {
  sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10, exp: Math.exp
}
const consts = { pi: Math.PI, e: Math.E }

const lex = src => {
  const out = []
  const re = /\s*(?:(\d+\.?\d*|\.\d+)|([a-z_]+)|(\*\*|[-+*\/^()%]))/giy
  let m
  let at = 0
  while (at < src.length) {
    re.lastIndex = at
    m = re.exec(src)
    if (!m) return null
    at = re.lastIndex
    if (m[1] !== undefined) out.push({ n: parseFloat(m[1]) })
    else if (m[2]) out.push({ w: m[2].toLowerCase() })
    else out.push({ o: m[3] === '**' ? '^' : m[3] })
    if (/^\s*$/.test(src.slice(at))) break
  }
  return out
}

const evalMath = src => {
  const t = lex(strip(src))
  if (!t || !t.length) return null
  let i = 0
  const peek = () => t[i]
  const isOp = o => t[i] && t[i].o === o
  const isWord = w => t[i] && t[i].w === w
  const fail = () => { throw new Error('bad') }

  const primary = () => {
    const x = t[i]
    if (!x) fail()
    if (x.n !== undefined) {
      i++
      return { v: x.n }
    }
    if (x.o === '(') {
      i++
      const r = add()
      if (!isOp(')')) fail()
      i++
      return r
    }
    if (x.w) {
      i++
      if (x.w in consts) return { v: consts[x.w] }
      if (x.w in fns && isOp('(')) {
        i++
        const r = add()
        if (!isOp(')')) fail()
        i++
        return { v: fns[x.w](r.v) }
      }
    }
    return fail()
  }

  const postfix = () => {
    let r = primary()
    while (isOp('%')) {
      const nxt = t[i + 1]
      if (nxt && (nxt.n !== undefined || nxt.o === '(' || (nxt.w && !['of', 'mod'].includes(nxt.w)))) break
      i++
      r = { v: r.v / 100, pct: true }
    }
    return r
  }

  const unary = () => {
    if (isOp('-')) { i++; const r = unary(); return { v: -r.v, pct: r.pct } }
    if (isOp('+')) { i++; return unary() }
    return postfix()
  }

  const power = () => {
    const base = unary()
    if (isOp('^')) {
      i++
      const e = power()
      return { v: Math.pow(base.v, e.v) }
    }
    return base
  }

  const mul = () => {
    let l = power()
    for (;;) {
      if (isOp('*')) { i++; l = { v: l.v * power().v } }
      else if (isOp('/')) { i++; l = { v: l.v / power().v } }
      else if (isWord('mod')) { i++; l = { v: l.v % power().v } }
      else if (isWord('of') && l.pct) { i++; l = { v: l.v * power().v } }
      else break
    }
    return l
  }

  const add = () => {
    let l = mul()
    for (;;) {
      if (isOp('+')) { i++; const r = mul(); l = { v: r.pct ? l.v * (1 + r.v) : l.v + r.v } }
      else if (isOp('-')) { i++; const r = mul(); l = { v: r.pct ? l.v * (1 - r.v) : l.v - r.v } }
      else break
    }
    return l
  }

  try {
    const r = add()
    if (i !== t.length) return null
    return r.pct ? show(r.v * 100) + '%' : show(r.v)
  } catch {
    return null
  }
}

const groups = {
  length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852 },
  mass: { kg: 1, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318, t: 1000 },
  volume: { l: 1, ml: 0.001, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, floz: 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375 },
  time: { s: 1, ms: 0.001, min: 60, h: 3600, d: 86400, wk: 604800 },
  data: { byte: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12, kib: 1024, mib: 1048576, gib: 1073741824, tib: 1099511627776, bit: 0.125 },
  speed: { 'm/s': 1, kph: 1000 / 3600, mph: 0.44704, kn: 1852 / 3600 }
}
const names = {
  meter: 'm', meters: 'm', metre: 'm', metres: 'm', kilometer: 'km', kilometers: 'km', kilometre: 'km', kilometres: 'km',
  centimeter: 'cm', centimeters: 'cm', millimeter: 'mm', millimeters: 'mm', mile: 'mi', miles: 'mi', yard: 'yd', yards: 'yd',
  foot: 'ft', feet: 'ft', inch: 'in', inches: 'in', kilogram: 'kg', kilograms: 'kg', kgs: 'kg', gram: 'g', grams: 'g',
  pound: 'lb', pounds: 'lb', lbs: 'lb', ounce: 'oz', ounces: 'oz', stone: 'st', tonne: 't', tonnes: 't',
  liter: 'l', liters: 'l', litre: 'l', litres: 'l', milliliter: 'ml', milliliters: 'ml', gallon: 'gal', gallons: 'gal',
  quart: 'qt', quarts: 'qt', pint: 'pt', pints: 'pt', cups: 'cup', tablespoon: 'tbsp', teaspoon: 'tsp',
  second: 's', seconds: 's', sec: 's', secs: 's', minute: 'min', minutes: 'min', mins: 'min', hour: 'h', hours: 'h', hr: 'h', hrs: 'h',
  day: 'd', days: 'd', week: 'wk', weeks: 'wk', b: 'byte', bytes: 'byte', kilobytes: 'kb', megabytes: 'mb', gigabytes: 'gb', terabytes: 'tb', bits: 'bit',
  kmh: 'kph', 'km/h': 'kph', knot: 'kn', knots: 'kn', 'mi/h': 'mph',
  celsius: 'c', fahrenheit: 'f', kelvin: 'k', '°c': 'c', '°f': 'f'
}
const canon = u => {
  u = u.toLowerCase().replace(/\.$/, '')
  return names[u] || u
}
const find = u => {
  for (const g of Object.keys(groups)) if (u in groups[g]) return g
  return ['c', 'f', 'k'].includes(u) ? 'temp' : null
}
const toC = (v, u) => (u === 'c' ? v : u === 'f' ? (v - 32) * 5 / 9 : v - 273.15)
const fromC = (v, u) => (u === 'c' ? v : u === 'f' ? v * 9 / 5 + 32 : v + 273.15)

const convert = src => {
  const m = /^(.+?)\s*([a-z°][a-z°\/]*)\s+(?:to|in|into|as)\s+([a-z°][a-z°\/]*)$/i.exec(src.trim())
  if (!m) return null
  const a = canon(m[2])
  const b = canon(m[3])
  const ga = find(a)
  if (!ga || ga !== find(b)) return null
  const n = parseFloat(evalMath(m[1]))
  if (!isFinite(n)) return null
  const out = ga === 'temp' ? fromC(toC(n, a), b) : (n * groups[ga][a]) / groups[ga][b]
  const dataName = { byte: 'B', bit: 'bit', kb: 'KB', mb: 'MB', gb: 'GB', tb: 'TB', kib: 'KiB', mib: 'MiB', gib: 'GiB', tib: 'TiB' }
  const label = ga === 'data' ? dataName[b] : b
  return Number(out.toPrecision(8)).toString() + ' ' + (ga === 'temp' ? '°' + label.toUpperCase() : label)
}

const hex3 = h => (h.length === 3 ? h.split('').map(c => c + c).join('') : h)
const hslOf = (r, g, b) => {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  const d = mx - mn
  let h = 0
  let s = 0
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1))
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
    h = Math.round(h * 60)
    if (h < 0) h += 360
  }
  return 'hsl(' + h + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)'
}

const colour = src => {
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})\s+(?:to|in|as)\s+(rgb|hsl|hex)$/i.exec(src.trim())
  let rgb
  let want
  if (m) {
    const h = hex3(m[1])
    rgb = [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16))
    want = m[2].toLowerCase()
  } else {
    m = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)\s+(?:to|in|as)\s+(hex|hsl)$/i.exec(src.trim())
    if (!m) return null
    rgb = [+m[1], +m[2], +m[3]]
    want = m[4].toLowerCase()
    if (rgb.some(x => x > 255)) return null
  }
  if (want === 'rgb') return 'rgb(' + rgb.join(', ') + ')'
  if (want === 'hsl') return hslOf(...rgb)
  return '#' + rgb.map(x => x.toString(16).padStart(2, '0')).join('')
}

export const calc = src => {
  const s = String(src).replace(/^=\s*/, '').trim()
  if (!s) return null
  return colour(s) || convert(s) || evalMath(s)
}
