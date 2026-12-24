const { nativeImage } = require('electron')
const io = require('./clipio')
const crypto = require('crypto')
const fs = require('fs')

const md5 = b => crypto.createHash('md5').update(b).digest('hex')
const cap = 40
const imgCap = 10

module.exports = ({ file, seq, onChange }) => {
  let items = []
  let last = ''
  let paused = false
  let timer = 0
  let nextId = 1

  const thumbOf = png => nativeImage.createFromBuffer(png).resize({ width: 220 }).toDataURL()

  const loadPins = () => {
    try {
      for (const p of JSON.parse(fs.readFileSync(file, 'utf8'))) {
        if (p.kind === 'text' && typeof p.text === 'string') items.push({ id: nextId++, kind: 'text', text: p.text, hash: md5(p.text), at: p.at || Date.now(), pin: true })
        if (p.kind === 'image' && typeof p.png === 'string') {
          const png = Buffer.from(p.png, 'base64')
          items.push({ id: nextId++, kind: 'image', png, thumb: thumbOf(png), hash: md5(png), at: p.at || Date.now(), pin: true })
        }
      }
    } catch {}
  }

  const savePins = () => {
    const out = items.filter(i => i.pin).map(i => (i.kind === 'text' ? { kind: 'text', text: i.text, at: i.at } : { kind: 'image', png: i.png.toString('base64'), at: i.at }))
    try { fs.writeFileSync(file, JSON.stringify(out)) } catch {}
  }

  const sig = async () => {
    if (seq) return String(seq())
    const t = await io.readText()
    return (await io.hasImage()) + '|' + t.length + '|' + t.slice(0, 200)
  }

  const grab = async () => {
    const text = await io.readText()
    if (text && text.trim()) return { kind: 'text', text: text.slice(0, 50000), hash: md5(text.slice(0, 50000)) }
    if (await io.hasImage()) {
      const png = await io.readPng()
      if (png && png.length < 8e6) return { kind: 'image', png, thumb: thumbOf(png), hash: md5(png) }
    }
    return null
  }

  const trim = () => {
    let imgs = 0
    let plain = 0
    items = items.filter(i => {
      if (i.pin) return true
      if (i.kind === 'image' && ++imgs > imgCap) return false
      return ++plain <= cap
    })
  }

  const add = it => {
    const old = items.find(i => i.hash === it.hash)
    items = items.filter(i => i !== old)
    items.unshift({ id: nextId++, at: Date.now(), pin: old ? old.pin : false, ...it })
    trim()
    onChange()
  }

  let flying = false

  const poll = async () => {
    if (flying) return
    flying = true
    try {
      const s = await sig()
      if (s === last) return
      last = s
      if (paused) return
      const it = await grab()
      if (it) add(it)
    } catch {
    } finally {
      flying = false
    }
  }

  const find = id => items.find(i => i.id === id)

  return {
    async start() {
      loadPins()
      try { last = await sig() } catch {}
      timer = setInterval(poll, 600)
    },
    stop() { clearInterval(timer) },
    list() {
      return {
        paused,
        items: items.map(i => ({
          id: i.id,
          kind: i.kind,
          text: i.kind === 'text' ? i.text.slice(0, 800) : '',
          chars: i.kind === 'text' ? i.text.length : 0,
          thumb: i.thumb || '',
          pin: i.pin,
          at: i.at
        }))
      }
    },
    full(id) {
      const i = find(id)
      if (!i) return null
      return i.kind === 'text' ? { text: i.text } : { image: 'data:image/png;base64,' + i.png.toString('base64') }
    },
    async copy(id) {
      const i = find(id)
      if (!i) return false
      if (i.kind === 'text') await io.writeText(i.text)
      else await io.writePng(i.png)
      try { last = await sig() } catch {}
      return true
    },
    pin(id) {
      const i = find(id)
      if (i) {
        i.pin = !i.pin
        savePins()
        onChange()
      }
    },
    del(id) {
      items = items.filter(i => i.id !== id)
      savePins()
      onChange()
    },
    clear() {
      items = items.filter(i => i.pin)
      onChange()
    },
    pause(v) {
      paused = typeof v === 'boolean' ? v : !paused
      onChange()
    }
  }
}
