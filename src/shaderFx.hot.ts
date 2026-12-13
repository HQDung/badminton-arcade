// Per-frame shader-effect stepping with zero in-function allocations (enforced by hot.test.ts).
// Walkway registers its targets once at build time; the step only mutates.
export const fxUniforms = { time: 0, wave: 0 }
export const fxClouds: { position: { x: number } }[] = []
export const fxBumps: { uOffset: number }[] = []
const fxState = { last: -1 }

export function stepShaderFx(now: number, motion: boolean, ocean: { time: number }) {
  if (fxState.last < 0) fxState.last = now - 16
  let dt = (now - fxState.last) / 1000
  fxState.last = now
  if (!motion) return
  fxUniforms.time += Math.max(0, Math.min(0.25, dt))
  ocean.time = fxUniforms.time % (Math.PI * 20)
  const drift = 5 * Math.sin(fxUniforms.time * 0.026)
  for (let i = 0; i < fxClouds.length; i++) {
    fxClouds[i].position.x = drift * (1 + i * 0.13)
  }
  for (let i = 0; i < fxBumps.length; i++) {
    fxBumps[i].uOffset = (fxUniforms.time * 0.018) % 1
  }
}
