export const money = (n, cur = 'Rs') => `${cur} ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 })}`

export function minsSince(ts) {
  return Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 60000))
}

export function clock(ms) {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random())

// Pakistani mobile (03xx...) or any international number with 8-15 digits
export const validPhone = (p) => !p || /^\+?\d{8,15}$/.test(p.replace(/[\s-]/g, ''))
export const validEmail = (e) => !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

// Short beep for new orders (no audio file needed)
export function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination)
    g.gain.setValueAtTime(0.25, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
    o.start(); o.stop(ctx.currentTime + 0.6)
  } catch { /* browser blocked audio */ }
}
