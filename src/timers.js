const idle = () => ({ mode: '', phase: '', endAt: 0, left: 0, paused: false, round: 1, label: '', total: 0 })
const plan = { work: 25, short: 5, long: 15, every: 4 }

module.exports = ({ notify, onChange }) => {
  let st = idle()
  let tm = 0

  const arm = () => {
    clearTimeout(tm)
    if (st.mode && !st.paused) tm = setTimeout(end, Math.max(0, st.endAt - Date.now()))
  }

  const phase = (name, round) => {
    const mins = name === 'work' ? plan.work : round % plan.every === 0 ? plan.long : plan.short
    st = { ...st, mode: 'pomo', phase: name, round, total: mins * 6e4, endAt: Date.now() + mins * 6e4, paused: false, left: 0 }
    arm()
  }

  const end = () => {
    if (st.mode === 'count') {
      notify('Timer finished', st.label || 'Time is up.')
      st = idle()
    } else if (st.mode === 'pomo') {
      if (st.phase === 'work') {
        const long = st.round % plan.every === 0
        notify(long ? 'Long break' : 'Short break', 'Focus round ' + st.round + ' is done.')
        phase('break', st.round)
      } else {
        notify('Back to focus', 'Round ' + (st.round + 1) + ' starts now.')
        phase('work', st.round + 1)
      }
    }
    onChange(st)
  }

  return {
    get: () => st,
    start({ mode, ms, label }) {
      clearTimeout(tm)
      st = idle()
      st.label = String(label || '').slice(0, 80)
      if (mode === 'count' && ms > 0) {
        st = { ...st, mode: 'count', total: ms, endAt: Date.now() + ms }
        arm()
      } else if (mode === 'pomo') {
        phase('work', 1)
      }
      onChange(st)
    },
    pause() {
      if (!st.mode || st.paused) return
      st.left = Math.max(0, st.endAt - Date.now())
      st.paused = true
      clearTimeout(tm)
      onChange(st)
    },
    resume() {
      if (!st.mode || !st.paused) return
      st.endAt = Date.now() + st.left
      st.paused = false
      arm()
      onChange(st)
    },
    reset() {
      clearTimeout(tm)
      st = idle()
      onChange(st)
    }
  }
}
