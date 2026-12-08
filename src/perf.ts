// Frame-time governor: one quality step down when the smoothed frame time stays too slow; never steps back up in a session.
export const slowMs = 33
export const windowFrames = 60
export const maxLevel = 3

// Heavy shader effects step down with the quality governor: bloom/rays/reflections drop at level 1,
// shadows and leaf-waving at level 2. Everything is off by level 3 except the static scene.
export type ShaderFx = { bloom: boolean; godRays: boolean; reflections: boolean; shadows: boolean; waving: boolean }
export function shaderFx(level: number): ShaderFx {
  return {
    bloom: level < 1,
    godRays: level < 1,
    reflections: level < 1,
    shadows: level < 2,
    waving: level < 2,
  }
}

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
