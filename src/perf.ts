// Frame-time governor: one quality step down when the smoothed frame time stays too slow; never steps back up in a session.
export const slowMs = 33
export const windowFrames = 60
export const maxLevel = 3

// Heavy shader effects step down with the quality governor: bloom/reflections drop at level 1,
// shadows and leaf-waving at level 2. Everything is off by level 3 except the static scene.
export type ShaderFx = { bloom: boolean; reflections: boolean; shadows: boolean; waving: boolean }
export function shaderFx(level: number): ShaderFx {
  return {
    bloom: level < 1,
    reflections: level < 1,
    shadows: level < 2,
    waving: level < 2,
  }
}

// Sharpness goes first: a scene drawn at more than one pixel per CSS pixel gives that up, step by step, before any effect does.
export const sharpMs = 22
/** Render pixels per CSS pixel, from the plainest to the sharpest this screen can show. */
export function sharpSteps(deviceRatio: number): readonly number[] {
  const most = Math.min(2, Math.max(1, deviceRatio || 1))
  return most <= 1.1 ? [1] : most <= 1.5 ? [1, most] : [1, 1.4, most]
}

const canvasPixelBudget = 6_500_000

export function canvasSharpSteps(width: number, height: number, dpr: number, mobile: boolean, ceiling: number) {
  const native = sharpSteps(dpr)
  const preferred = native[mobile ? Math.min(1, native.length - 1) : native.length - 1]
  const maxRatio = Math.max(1, Math.sqrt(canvasPixelBudget / (width * height)))
  return sharpSteps(Math.min(maxRatio, preferred, ceiling))
}

/** `spare` is how many steps of sharpness there are to give up; `onSharp` hears how many are left. */
export function makeGovernor(onLevel: (level: number) => void, spare = 0, onSharp: (left: number) => void = () => {}) {
  const alpha = 2 / (windowFrames + 1)
  let ema = 0
  let slowFrames = 0
  let seen = 0
  let level = 0

  function frame(ms: number) {
    // Hidden tabs and loading stalls are not a sign of a slow device.
    if (!(ms > 0) || ms > 500 || level >= maxLevel) return
    ema = seen++ === 0 ? ms : ema + alpha * (ms - ema)
    slowFrames = seen >= windowFrames && ema > (spare > 0 ? sharpMs : slowMs) ? slowFrames + 1 : 0
    if (slowFrames < windowFrames) return
    ema = 0
    seen = 0
    slowFrames = 0
    if (spare > 0) onSharp(--spare)
    else onLevel(++level)
  }

  function setSpare(steps: number) {
    if (spare === steps) return
    spare = steps
    ema = seen = slowFrames = 0
  }

  return { frame, setSpare, get level() { return level } }
}
