// Pure concert choreography and light maths. No Babylon or DOM imports, so the
// same beats drive the renderer, tests and the future playlist mode.
export type ConcertMode = 'show' | 'idle'
export const concertBpm = 112

export type SingerPose = {
  pelvisY: number; torsoX: number; torsoY: number; torsoZ: number
  headX: number; headY: number; headZ: number
  armLX: number; armLZ: number; forearmLX: number
  armRX: number; armRZ: number; forearmRX: number
  legLX: number; legRX: number
  ribbonX: number; ribbonY: number; ribbonZ: number; micX: number
}

export type LedPose = { center: number; left: number; right: number; lower: number; header: number; trim: number }
export type LedColor = { r: number; g: number; b: number }
export type BeamPose = { yaw: number; pitch: number; alpha: number; heat: number }
export type AudiencePose = { bob: number; sway: number; stick: number; glow: number }

const tau = Math.PI * 2
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))
const wave = (phase: number, offset = 0) => Math.sin(phase * tau + offset)

export function concertBeat(now: number, bpm = concertBpm) {
  return ((now / 1000) * (bpm / 60)) % 1
}

export function fillSingerPose(out: SingerPose, now: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const beat = concertBeat(now)
  const phase = now / 1000
  const slow = wave(phase * 0.17)
  const pulse = mode === 'show' ? wave(beat) : 0
  const groove = mode === 'show' ? 1 : 0.28
  const motion = reducedMotion ? 0 : 1
  out.pelvisY = motion * (0.018 * pulse + 0.006 * slow) * groove
  out.torsoX = motion * (0.035 + 0.035 * wave(beat, 0.6)) * groove
  out.torsoY = motion * 0.11 * slow * groove
  out.torsoZ = motion * 0.075 * wave(phase * 0.55) * groove
  out.headX = motion * (0.06 + 0.08 * wave(beat, 0.9)) * groove
  out.headY = motion * (0.18 * slow + 0.05 * wave(beat, 1.4)) * groove
  out.headZ = motion * 0.06 * wave(beat, 0.2) * groove
  out.armLX = motion * (-0.55 + 0.16 * wave(beat, 0.4)) * groove
  out.armLZ = motion * (1.55 + 0.42 * wave(beat, 1.1)) * groove
  out.forearmLX = motion * (-0.18 + 0.08 * wave(beat, 1.8)) * groove
  out.armRX = motion * (0.35 + 0.06 * wave(beat, 2.2)) * groove
  out.armRZ = motion * (-0.36 + 0.05 * wave(beat, 0.7)) * groove
  out.forearmRX = motion * (-1.05 + 0.08 * wave(beat, 2.6)) * groove
  out.legLX = motion * 0.08 * wave(beat, 0.3) * groove
  out.legRX = motion * -0.08 * wave(beat, 0.3) * groove
  out.ribbonX = motion * (0.12 + 0.15 * wave(beat, 1.2)) * groove
  out.ribbonY = motion * 0.22 * wave(phase * 0.8) * groove
  out.ribbonZ = motion * 0.1 * wave(beat, 2.4) * groove
  out.micX = motion * (0.08 + 0.04 * wave(beat, 1.5)) * groove
}

export function fillLedPose(out: LedPose, now: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const beat = concertBeat(now)
  const groove = mode === 'show' ? 1 : 0.3
  const motion = reducedMotion ? 0.18 : 1
  out.center = clamp01((0.45 + 0.5 * wave(beat)) * groove * motion + 0.12)
  out.left = clamp01((0.4 + 0.48 * wave(beat, 2.1)) * groove * motion + 0.12)
  out.right = clamp01((0.4 + 0.48 * wave(beat, 4.2)) * groove * motion + 0.12)
  out.lower = clamp01((0.35 + 0.5 * wave(beat, 1.1)) * groove * motion + 0.1)
  out.header = clamp01((0.5 + 0.45 * wave(beat, 0.5)) * groove * motion + 0.1)
  out.trim = clamp01((0.5 + 0.5 * wave(beat, 3.2)) * groove * motion + 0.08)
}

const palette = [
  [1, 0.12, 0.22], [1, 0.74, 0.08], [0.55, 0.9, 1], [1, 0.28, 0.12],
  [0.78, 0.93, 1], [1, 0.08, 0.18],
]
export function fillLedColor(out: LedColor, channel: number, now: number, mode: ConcertMode = 'show', reducedMotion = false) {
  if (channel === 5) {
    out.r = 1
    out.g = 0.08
    out.b = 0.16
    return
  }
  const beat = concertBeat(now)
  const mix = reducedMotion ? 0.25 : mode === 'show' ? 0.5 + 0.5 * wave(beat, channel * 0.8) : 0.25
  const a = palette[channel % palette.length]
  const b = palette[(channel + 2) % palette.length]
  out.r = a[0] + (b[0] - a[0]) * mix
  out.g = a[1] + (b[1] - a[1]) * mix
  out.b = a[2] + (b[2] - a[2]) * mix
}

export function fillBeamPose(out: BeamPose, now: number, index: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const phase = now / 1000
  const groove = mode === 'show' ? 1 : 0.35
  const motion = reducedMotion ? 0.2 : 1
  const direction = index === 1 ? -1 : 1
  out.yaw = direction * (0.55 + 0.38 * Math.sin(phase * 0.9 + index * 2.1)) * motion
  out.pitch = (-0.62 + 0.16 * Math.sin(phase * 0.7 + index)) * motion
  out.alpha = (0.17 + 0.07 * (0.5 + 0.5 * Math.sin(phase * 1.8 + index))) * groove
  out.heat = (0.55 + 0.45 * Math.sin(phase * 2.2 + index)) * groove
}

export function fillAudiencePose(out: AudiencePose, now: number, phase: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const beat = concertBeat(now)
  const groove = mode === 'show' ? 1 : 0.25
  const motion = reducedMotion ? 0 : 1
  out.bob = motion * (0.055 + 0.07 * wave(beat, phase)) * groove
  out.sway = motion * 0.16 * wave(beat, phase + 1.3) * groove
  out.stick = motion * 0.55 * wave(beat, phase + 2.2) * groove
  out.glow = 0.55 + 0.45 * wave(beat, phase + 0.4) * groove
}

export function concertVisible(x: number, z: number) {
  return x < -70 && x > -125 && z > 25 && z < 58
}
