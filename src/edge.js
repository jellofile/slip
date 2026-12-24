const koffi = require('koffi')

const u32 = koffi.load('user32.dll')
const gdi = koffi.load('gdi32.dll')

const setRgn = u32.func('int32 __stdcall SetWindowRgn(intptr h, intptr rgn, bool redraw)')
const mkRgn = gdi.func('intptr __stdcall CreateRectRgn(int32 l, int32 t, int32 r, int32 b)')
const getFg = u32.func('intptr __stdcall GetForegroundWindow()')
const setFg = u32.func('bool __stdcall SetForegroundWindow(intptr h)')
const isWin = u32.func('bool __stdcall IsWindow(intptr h)')
const textLen = u32.func('int32 __stdcall GetWindowTextLengthW(intptr h)')
const textGet = u32.func('int32 __stdcall GetWindowTextW(intptr h, void *buf, int32 max)')
const keyEv = u32.func('void __stdcall keybd_event(uint8 vk, uint8 scan, uint32 flags, uintptr extra)')
const clipSeq = u32.func('uint32 __stdcall GetClipboardSequenceNumber()')

const handleOf = win => {
  const b = win.getNativeWindowHandle()
  return b.length === 8 ? Number(b.readBigUInt64LE(0)) : b.readUInt32LE(0)
}

const clip = (me, w) => {
  setRgn(me, w == null ? 0 : mkRgn(0, 0, Math.max(0, Math.round(w)), 20000), true)
}

const foreground = () => Number(getFg())

const titleOf = h => {
  if (!h || !isWin(h)) return ''
  const n = textLen(h)
  if (n <= 0) return ''
  const buf = new Uint16Array(n + 1)
  const got = textGet(h, buf, n + 1)
  return String.fromCharCode(...buf.slice(0, got))
}

const focusOn = h => {
  if (!h || !isWin(h)) return false
  return setFg(h)
}

const pasteKeys = () => {
  keyEv(0x11, 0, 0, 0)
  keyEv(0x56, 0, 0, 0)
  keyEv(0x56, 0, 2, 0)
  keyEv(0x11, 0, 2, 0)
}

const seq = () => clipSeq()

module.exports = { handleOf, clip, foreground, titleOf, focusOn, pasteKeys, seq }
