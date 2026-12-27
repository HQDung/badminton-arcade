// Pure concert choreography and light maths. No Babylon or DOM imports, so the
// same beats drive the renderer, tests and the future playlist mode.
import { concertBeamFixtures, concertDeckTopY, concertSinger, concertSolids } from './concertLayout'

export type ConcertMode = 'show' | 'idle'
export const concertBpm = 112

export type SingerPose = {
  pelvisY: number; torsoX: number; torsoY: number; torsoZ: number
  headX: number; headY: number; headZ: number
  armLX: number; armLZ: number; forearmLX: number
  armRX: number; armRZ: number; forearmRX: number
  legLX: number; legRX: number
  micX: number
}

export type LedPose = { center: number; left: number; right: number; lower: number; header: number; trim: number }
export type LedColor = { r: number; g: number; b: number }
export type BeamPose = { yaw: number; pitch: number; length: number; alpha: number; heat: number }
export const concertBeamFloorRadius = 3.5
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
  const groove = mode === 'show' ? 1 : 0.55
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
  out.micX = motion * (0.08 + 0.04 * wave(beat, 1.5)) * groove
}

export function fillLedPose(out: LedPose, now: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const beat = concertBeat(now)
  const groove = mode === 'show' ? 1 : 0.55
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
  const mix = reducedMotion ? 0.4 : mode === 'show' ? 0.5 + 0.5 * wave(beat, channel * 0.8) : 0.5
  const a = palette[channel % palette.length]
  const b = palette[(channel + 2) % palette.length]
  out.r = a[0] + (b[0] - a[0]) * mix
  out.g = a[1] + (b[1] - a[1]) * mix
  out.b = a[2] + (b[2] - a[2]) * mix
}

export function fillBeamPose(out: BeamPose, now: number, index: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const phase = now / 1000
  const fixture = concertBeamFixtures[index] ?? concertBeamFixtures[0]!
  const groove = mode === 'show' ? 1 : 0.55
  const motion = reducedMotion ? 0.2 : 1
  // Mirrored yaw (left fixtures sweep left, right fixtures sweep right) and one
  // shared sweep phase keep the arch: narrow and steep over the catwalk tip,
  // wide and shallow over the deck corners.
  const sweep = Math.sin(phase * 0.9 + (fixture.cool ? 1.9 : 0))
  out.yaw = fixture.side * (0.55 + 0.38 * sweep) * motion
  out.pitch = (-0.62 + 0.16 * sweep) * motion
  out.length = (fixture.y - concertDeckTopY) / Math.cos(out.pitch)
  out.alpha = (0.17 + 0.07 * (0.5 + 0.5 * Math.sin(phase * 1.8 + index))) * groove
  out.heat = (0.55 + 0.45 * Math.sin(phase * 2.2 + index)) * groove
}

export function fillAudiencePose(out: AudiencePose, now: number, phase: number, mode: ConcertMode = 'show', reducedMotion = false) {
  const beat = concertBeat(now)
  const groove = mode === 'show' ? 1 : 0.55
  const motion = reducedMotion ? 0 : 1
  out.bob = motion * (0.055 + 0.07 * wave(beat, phase)) * groove
  out.sway = motion * 0.16 * wave(beat, phase + 1.3) * groove
  out.stick = motion * 0.55 * wave(beat, phase + 2.2) * groove
  out.glow = 0.55 + 0.45 * wave(beat, phase + 0.4) * groove
}

export function concertVisible(x: number, z: number) {
  return Math.abs(x - concertSinger.x) < 27.5 && z > concertSinger.z - 7 && z < concertSinger.z + 30
}

// --- Stage fireworks: cold spark fountains at the stage corners ------------
export type FireworkSparkPose = { x: number; y: number; z: number; scale: number }
// Each fountain sits a little inside a corner of the T stage, on the deck top:
// the four corners of the main deck and the two corners of the catwalk tip.
const fireworkInset = 0.75
const fireworkTop = concertSinger.y + 0.06
const mainDeck = concertSolids[0]!
const catwalk = concertSolids[1]!
export const concertFireworkEmitters = [
  { x: mainDeck.x0 + fireworkInset, y: fireworkTop, z: mainDeck.z0 + fireworkInset },
  { x: mainDeck.x1 - fireworkInset, y: fireworkTop, z: mainDeck.z0 + fireworkInset },
  { x: mainDeck.x0 + fireworkInset, y: fireworkTop, z: mainDeck.z1 - fireworkInset },
  { x: mainDeck.x1 - fireworkInset, y: fireworkTop, z: mainDeck.z1 - fireworkInset },
  { x: catwalk.x0 + 0.55, y: fireworkTop, z: catwalk.z0 + fireworkInset },
  { x: catwalk.x1 - 0.55, y: fireworkTop, z: catwalk.z0 + fireworkInset },
] as const
export const concertFireworkSparksPerEmitter = 56
export const concertFireworkSparks = concertFireworkEmitters.length * concertFireworkSparksPerEmitter
const fireworkLife = 1.8
const fireworkGravity = 4.9
const goldenAngle = 2.399963229728653
export function concertFireworkAlpha(now: number, mode: ConcertMode = 'show', reducedMotion = false) {
  if (reducedMotion || mode !== 'show') return 0
  const beat = concertBeat(now)
  return 0.84 + 0.16 * (0.5 + 0.5 * wave(beat))
}
export function fillFireworkSpark(out: FireworkSparkPose, now: number, index: number,
  mode: ConcertMode = 'show', reducedMotion = false) {
  const per = concertFireworkSparksPerEmitter
  const emitter = concertFireworkEmitters[Math.floor(index / per) % concertFireworkEmitters.length]!
  const spark = index % per
  if (reducedMotion || mode !== 'show') {
    out.x = emitter.x
    out.y = emitter.y
    out.z = emitter.z
    out.scale = 0
    return
  }
  const seconds = now / 1000
  // Every eighth spark is the bright burning core at the nozzle.
  if (spark % 8 === 0) {
    const flick = 0.5 + 0.5 * Math.sin(seconds * 21 + spark * 1.7 + index)
    out.x = emitter.x + Math.sin(seconds * 13 + spark) * 0.16
    out.y = emitter.y + 0.32 + flick * 0.26
    out.z = emitter.z + Math.cos(seconds * 11 + spark) * 0.16
    out.scale = 1.6 + (1 - flick) * 0.35
    return
  }
  const lane = spark * goldenAngle
  const lift = 10.5 + ((spark * 7) % 11) * 0.5
  const spread = 0.22 + ((spark * 5) % 9) * 0.085
  const cycle = fireworkLife * (0.78 + ((spark * 3) % 5) * 0.06)
  const phase = ((spark * 0.6180339887) % 1) * cycle + index * 0.031
  const age = ((seconds + phase) % cycle + cycle) % cycle
  const life = age / cycle
  const flare = age * (1 + life * 0.6)
  const fade = Math.min(1, life / 0.08, (1 - life) / 0.22)
  out.x = emitter.x + Math.cos(lane) * spread * flare
  out.y = Math.max(emitter.y, emitter.y + lift * age - fireworkGravity * age * age)
  out.z = emitter.z + Math.sin(lane) * spread * flare
  out.scale = 0.56 * fade * (0.7 + (spark % 3) * 0.16)
}
