// Frame-time governor: one quality step down when the smoothed frame time stays too slow; never steps back up in a session.
export const slowMs = 33
export const windowFrames = 60
export const maxLevel = 3

// Bloom (GlowLayer) only makes sense at full quality; the first governor step turns it off.
export function bloomAllowed(level: number) { return level < 1 }

export function makeGovernor(onLevel: (level: number) => void) {
  const alpha = 2 / (windowFrames + 1)
  let ema = 0
  let slowFrames = 0
  let seen = 0
  let level = 0

  function frame(ms: number) {
    // Hidden tabs and loading stalls are not a sign of a slow device.
    if (!(ms > 0) || ms > 500 || level >= maxLevel) return
    ema = seen++ === 0 ? ms : ema + alpha * (ms - ema)
    slowFrames = seen >= windowFrames && ema > slowMs ? slowFrames + 1 : 0
    if (slowFrames < windowFrames) return
    level++
    ema = 0
    seen = 0
    slowFrames = 0
    onLevel(level)
  }

  return { frame, get level() { return level } }
}
