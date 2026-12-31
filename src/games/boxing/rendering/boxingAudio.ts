// Procedural Web Audio sound effects for "Đấm vào mồm" (Jawbreaker Ring).
// Respects the global mute setting and never requires external audio files.
export type BoxingAudio = {
  bell: (rings?: number) => void
  punch: (power: number) => void
  dash: () => void
  ko: () => void
  victory: () => void
  setMuted: (muted: boolean) => void
  dispose: () => void
}

export function createBoxingAudio(initialMuted = false): BoxingAudio {
  let muted = initialMuted
  let ctx: AudioContext | null = null

  const ensureCtx = (): AudioContext | null => {
    if (muted || typeof window === 'undefined') return null
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    if (!ctx) ctx = new AC()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    return ctx
  }

  const tone = (freq: number, endFreq: number, dur: number, gainPeak: number, type: OscillatorType, delay = 0) => {
    const c = ensureCtx()
    if (!c) return
    const now = c.currentTime + delay
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + dur)
    g.gain.setValueAtTime(0.0001, now)
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    osc.connect(g)
    g.connect(c.destination)
    osc.start(now)
    osc.stop(now + dur + 0.02)
  }

  return {
    bell(rings = 2) {
      for (let i = 0; i < rings; i++) {
        const d = i * 0.19
        tone(1180, 1160, 0.45, 0.14, 'triangle', d)
        tone(2360, 2320, 0.32, 0.07, 'sine', d)
      }
    },
    punch(power: number) {
      const heavy = Math.min(1, Math.max(0, (power - 6) / 14))
      tone(170 - heavy * 45, 42, 0.14 + heavy * 0.1, 0.22 + heavy * 0.12, 'sawtooth')
      tone(520 + heavy * 180, 110, 0.08, 0.11, 'triangle')
    },
    dash() {
      tone(320, 120, 0.11, 0.08, 'sine')
    },
    ko() {
      tone(980, 960, 0.55, 0.16, 'triangle')
      tone(220, 58, 0.38, 0.22, 'sawtooth', 0.04)
    },
    victory() {
      tone(523.25, 523.25, 0.18, 0.12, 'triangle', 0)
      tone(659.25, 659.25, 0.18, 0.12, 'triangle', 0.13)
      tone(783.99, 783.99, 0.28, 0.14, 'triangle', 0.26)
      tone(1046.5, 1046.5, 0.45, 0.15, 'triangle', 0.4)
    },
    setMuted(next: boolean) {
      muted = next
    },
    dispose() {
      if (ctx) {
        void ctx.close().catch(() => {})
        ctx = null
      }
    },
  }
}
