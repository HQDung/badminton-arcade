/** Default Kamehameha beam lifetime (seconds), matching Goku's 1.25s..2.60s window. */
export const KAME_BEAM_DURATION = 1.35

export const KAME_EASE_IN_END = 0.24
export const KAME_HOLD_END = 0.72
export const KAME_PINCH_MID = 0.84
export const KAME_DETACH_START = 0.84

export const KAME_PHASE_IDLE = 0
export const KAME_PHASE_EASE_IN = 1
export const KAME_PHASE_HOLD = 2
export const KAME_PHASE_EASE_OUT = 3

/** Flat sample slot indices written by sampleKamehamehaInto (zero allocations). */
export const KAME_WIDTH = 0
export const KAME_CORE_WIDTH = 1
export const KAME_SHEATH_WIDTH = 2
export const KAME_AURA_WIDTH = 3
export const KAME_LENGTH = 4
export const KAME_ORIGIN_GAP = 5
export const KAME_HEAD_SCALE = 6
export const KAME_HEAD_ALPHA = 7
export const KAME_FLARE_SCALE = 8
export const KAME_FLARE_SPREAD = 9
export const KAME_FLARE_ALPHA = 10
export const KAME_BEAM_ALPHA = 11
export const KAME_AURA_ALPHA = 12
export const KAME_SPARK_ALPHA = 13
export const KAME_PHASE = 14
export const KAME_SAMPLE_COUNT = 15

export type KamePhaseKey = 'idle' | 'easeIn' | 'hold' | 'easeOut'

export function kamePhaseKey(phase: number): KamePhaseKey {
  if (phase === KAME_PHASE_EASE_IN) return 'easeIn'
  if (phase === KAME_PHASE_HOLD) return 'hold'
  if (phase === KAME_PHASE_EASE_OUT) return 'easeOut'
  return 'idle'
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp01(t)
  return 1 - inv * inv * inv
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2
}

function clearSample(out: Float64Array): void {
  for (let i = 0; i < KAME_SAMPLE_COUNT; i++) out[i] = 0
}

/**
 * Evaluates the Kamehameha beam timeline into a caller-owned Float64Array.
 * Zero heap allocations, safe to call inside per-frame .hot.ts loops.
 *
 * All channels are strictly continuous across t = 0.24 and t = 0.72 in both
 * normal and reduced motion, and cleanly zero at t <= 0 and t >= 1.
 *
 * Timeline phases (normalized t = elapsed / duration):
 * - 0.00..0.24 Ease-in: rapid forward launch, width eases in 0.22x -> 1.04x
 * - 0.24..0.72 Hold: roaring pulsing ease-in-out width surges (~0.68x..1.32x)
 * - 0.72..0.84 Fast ease-out pinch: 1.00x -> 0.28x while compact crown shatters
 * - 0.84..1.00 Dissipation: 0.28x -> 0.00x, origin detaches, sparks linger
 */
export function sampleKamehamehaInto(
  elapsed: number,
  duration: number,
  reduced: boolean,
  out: Float64Array,
): void {
  if (!(duration > 0) || elapsed <= 0 || elapsed >= duration) {
    clearSample(out)
    return
  }

  const t = elapsed / duration

  if (t < KAME_EASE_IN_END) {
    const u = t / KAME_EASE_IN_END
    const widthEase = easeInOutCubic(u)
    const lengthEase = easeOutCubic(clamp01(u * 1.18))
    const width = lerp(0.22, 1.04, widthEase)
    const bloom = easeOutCubic(u)

    out[KAME_WIDTH] = width
    out[KAME_CORE_WIDTH] = width * lerp(0.74, 0.82, widthEase)
    out[KAME_SHEATH_WIDTH] = width * lerp(0.95, 1.03, widthEase)
    out[KAME_AURA_WIDTH] = width * lerp(1.06, 1.18, widthEase)
    out[KAME_LENGTH] = lengthEase
    out[KAME_ORIGIN_GAP] = 0
    out[KAME_HEAD_SCALE] = lerp(0.36, 1.08, bloom)
    out[KAME_HEAD_ALPHA] = clamp01(easeOutCubic(clamp01(u * 2.8)))
    out[KAME_FLARE_SCALE] = lerp(0.30, 1.02, bloom)
    out[KAME_FLARE_SPREAD] = lerp(0.06, 0.20, widthEase)
    out[KAME_FLARE_ALPHA] = clamp01(easeOutCubic(clamp01(u * 2.2)))
    out[KAME_BEAM_ALPHA] = clamp01(easeOutCubic(clamp01(u * 2.6)))
    out[KAME_AURA_ALPHA] = 0.96 * clamp01(easeOutCubic(clamp01(u * 2.0)))
    out[KAME_SPARK_ALPHA] = clamp01(easeOutCubic(clamp01(u * 1.6)))
    out[KAME_PHASE] = KAME_PHASE_EASE_IN
    return
  }

  if (t < KAME_HOLD_END) {
    const u = (t - KAME_EASE_IN_END) / (KAME_HOLD_END - KAME_EASE_IN_END)
    // Smooth entry/exit envelope guarantees exact continuity at 0.24 and 0.72.
    const env = smoothstep(0, 0.14, u) * (1 - smoothstep(0.86, 1, u))
    let surge = 0
    let width = lerp(1.04, 1.0, u)
    if (reduced) {
      width += 0.04 * env * Math.sin(u * Math.PI)
    } else {
      const rawWave = 0.5 + 0.5 * Math.sin(u * Math.PI * 5 + 0.35)
      const shapedWave = easeInOutSine(rawWave)
      const harmonic = 0.06 * Math.sin(u * Math.PI * 9.5 + 0.8)
      surge = (shapedWave - 0.5) * 0.64 + harmonic
      width += surge * env
    }
    const posSurge = surge > 0 ? surge * env : 0
    const flarePulse = reduced ? 0.03 * env * Math.sin(u * Math.PI) : 0.14 * env * Math.sin(u * Math.PI * 7.2)

    out[KAME_WIDTH] = width
    out[KAME_CORE_WIDTH] = width * (0.82 + posSurge * 0.14)
    out[KAME_SHEATH_WIDTH] = width * (1.03 + posSurge * 0.08)
    out[KAME_AURA_WIDTH] = width * (1.18 + posSurge * 0.30)
    out[KAME_LENGTH] = 1
    out[KAME_ORIGIN_GAP] = 0
    out[KAME_HEAD_SCALE] = lerp(1.08, 1.0, u) + (reduced ? 0 : surge * 0.32 * env)
    out[KAME_HEAD_ALPHA] = 1
    out[KAME_FLARE_SCALE] = lerp(1.02, 1.0, u) + flarePulse + (reduced ? 0 : posSurge * 0.28)
    out[KAME_FLARE_SPREAD] = 0.20 + (reduced ? 0.02 * env * Math.sin(u * Math.PI) : (posSurge * 0.42 + 0.06 * env))
    out[KAME_FLARE_ALPHA] = 1
    out[KAME_BEAM_ALPHA] = 1
    out[KAME_AURA_ALPHA] = 0.96 + (reduced ? 0 : posSurge * 0.08)
    out[KAME_SPARK_ALPHA] = 1
    out[KAME_PHASE] = KAME_PHASE_HOLD
    return
  }

  // Ease-out pinch (0.72 -> 0.84 drops fast 1.00x -> 0.28x while crown shatters),
  // then detached tapered tail dissipation (0.84 -> 1.00 drops 0.28x -> 0.00x).
  const u = (t - KAME_HOLD_END) / (1 - KAME_HOLD_END)
  const pinchMidU = (KAME_PINCH_MID - KAME_HOLD_END) / (1 - KAME_HOLD_END)
  const width = u < pinchMidU
    ? lerp(1.0, 0.28, easeInOutCubic(u / pinchMidU))
    : lerp(0.28, 0.0, easeOutCubic((u - pinchMidU) / (1 - pinchMidU)))

  // Compact spiky muzzle crown shatter peaking around t = 0.78.
  const flareRise = smoothstep(0, 0.22, u)
  const flareFall = 1 - smoothstep(0.22, 0.56, u)
  const flareBurst = flareRise * flareFall
  const detachU = (t - KAME_DETACH_START) / (1 - KAME_DETACH_START)
  const originGap = t <= KAME_DETACH_START ? 0 : smoothstep(0, 1, detachU) * 0.24

  const flareAmp = reduced ? 0.10 : 0.24
  const spreadAmp = reduced ? 0.14 : 0.38

  out[KAME_WIDTH] = width
  out[KAME_CORE_WIDTH] = width * lerp(0.82, 0.42, smoothstep(0, 0.72, u))
  out[KAME_SHEATH_WIDTH] = width * lerp(1.03, 0.88, smoothstep(0, 0.72, u))
  out[KAME_AURA_WIDTH] = width * lerp(1.18, 1.44, smoothstep(0.08, 0.72, u))
  out[KAME_LENGTH] = lerp(1, 0.76, smoothstep(0.42, 1, u))
  out[KAME_ORIGIN_GAP] = originGap
  out[KAME_HEAD_SCALE] = lerp(1.0, 0.22, easeOutCubic(clamp01(u * 1.18))) + flareBurst * (reduced ? 0.03 : 0.08)
  out[KAME_HEAD_ALPHA] = 1 - smoothstep(0.14, 0.78, u)
  out[KAME_FLARE_SCALE] = lerp(1.0, 0.32, smoothstep(0.28, 1, u)) + flareBurst * flareAmp
  out[KAME_FLARE_SPREAD] = lerp(0.20, 0.14, smoothstep(0.42, 1, u)) + flareBurst * spreadAmp
  out[KAME_FLARE_ALPHA] = 1 - smoothstep(0.30, 0.88, u)
  out[KAME_BEAM_ALPHA] = 1 - smoothstep(0.16, 1, u)
  out[KAME_AURA_ALPHA] = 0.96 * (1 - smoothstep(0.28, 1, u))
  out[KAME_SPARK_ALPHA] = 1 - smoothstep(0.48, 1, u)
  out[KAME_PHASE] = KAME_PHASE_EASE_OUT
}
