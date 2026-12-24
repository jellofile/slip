const { clipboard, ClipboardItem, nativeImage } = require('electron')

const readText = () => clipboard.readText()

const readPng = async () => {
  const items = await clipboard.read()
  for (const it of items) {
    const kind = it.types.find(t => t.startsWith('image/'))
    if (!kind) continue
    const blob = await it.getType(kind)
    const img = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()))
    if (!img.isEmpty()) return img.toPNG()
  }
  return null
}

const hasImage = () => clipboard.has('image/png')

const writeText = t => clipboard.writeText(t)

const writePng = png => clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })])

module.exports = { readText, readPng, hasImage, writeText, writePng }
