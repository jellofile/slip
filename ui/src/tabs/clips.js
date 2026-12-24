import { $, mk, whenOf, mini, flash } from '../dom.js'

export const mountClips = ({ addSlip, canPaste }) => {
  const rows = $('#clipRows')
  const note = $('#clipNote')
  const pauseBtn = $('#clipPause')
  let data = { paused: false, items: [] }

  const card = it => {
    const d = mk('div', it.pin ? 'clip pinned' : 'clip')
    const meta = mk('div', 'meta')
    meta.append(mk('span', 'when', whenOf(it.at)), mk('span', null, it.kind === 'image' ? 'Image' : it.chars + ' characters'))
    d.append(meta)
    if (it.kind === 'image') {
      const img = mk('img', 'thumb')
      img.src = it.thumb
      img.alt = 'Copied image'
      d.append(img)
    } else {
      d.append(mk('div', 'body', it.text))
    }
    const act = mk('div', 'acts')
    act.append(
      mini('Copy', b => {
        slip.clips.act('copy', it.id)
        flash(b, 'Copied')
      }),
      mini('Slip it', b => {
        slip.clips.act('slip', it.id)
        flash(b, 'Saved')
      })
    )
    if (canPaste) act.append(mini('Paste', () => slip.clips.act('paste', it.id)))
    act.append(mini(it.pin ? 'Unpin' : 'Pin', () => slip.clips.act('pin', it.id)), mini('Remove', () => slip.clips.act('del', it.id)))
    d.append(act)
    return d
  }

  const paint = () => {
    note.textContent = data.paused ? 'Paused' : 'Recording'
    pauseBtn.textContent = data.paused ? 'Resume' : 'Pause'
    rows.textContent = ''
    if (!data.items.length) {
      const b = mk('div', 'blank')
      b.append(mk('p', 'big', 'Nothing copied yet.'), mk('p', null, 'Copy something and it shows up here.'), mk('p', 'fine', 'History lives in memory only. Pinned clips are saved.'))
      rows.append(b)
      return
    }
    const pins = data.items.filter(i => i.pin)
    const rest = data.items.filter(i => !i.pin)
    if (pins.length) {
      rows.append(mk('div', 'lab', 'Pinned'))
      pins.forEach(i => rows.append(card(i)))
      if (rest.length) rows.append(mk('div', 'lab', 'Recent'))
    }
    rest.forEach(i => rows.append(card(i)))
  }

  pauseBtn.onclick = () => slip.clips.act('pause')
  $('#clipClear').onclick = () => slip.clips.act('clear')
  slip.clips.onChange(d => {
    data = d
    paint()
  })

  return {
    show() {
      slip.clips.list().then(d => {
        data = d
        paint()
      })
    }
  }
}
