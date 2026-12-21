/** Radians, seconds and normalized body lengths. State belongs to one fish. */
export type FishMotionPhase = 'idle' | 'hooked' | 'caught'
export type FishMotionProfile = {
  hz: number; amp: number; lag: number; hookHz: number; hookAmp: number
  head: number; body: number; tail: number; fins: number; bounce: number; rodBend: number
}
const rad = Math.PI / 180
export const fishMotionProfiles: Readonly<Record<string, Readonly<FishMotionProfile>>> = {
  minnow: { hz: 2.4, amp: 18 * rad, lag: .9, hookHz: 2, hookAmp: 1.6, head: .1, body: .35, tail: 1, fins: .12, bounce: .35, rodBend: .15 },
  puffer: { hz: 1.2, amp: 10 * rad, lag: .6, hookHz: 2.6, hookAmp: 1.3, head: 0, body: .05, tail: .4, fins: .5, bounce: .2, rodBend: .3 },
  gold: { hz: 1.6, amp: 16 * rad, lag: .85, hookHz: 2.2, hookAmp: 1.8, head: .1, body: .35, tail: 1, fins: .2, bounce: .3, rodBend: .4 },
  koi: { hz: 4.3 / (2 * Math.PI), amp: 18 * rad, lag: .9, hookHz: 2, hookAmp: 1.6, head: .1, body: .35, tail: 1, fins: .2, bounce: .15, rodBend: .7 },
  grouper: { hz: .8, amp: 10 * rad, lag: .7, hookHz: 2.4, hookAmp: 2, head: .1, body: .35, tail: 1, fins: .2, bounce: .08, rodBend: .9 },
  tuna: { hz: 1.4, amp: 8 * rad, lag: .5, hookHz: 2, hookAmp: 1.5, head: .03, body: .1, tail: 1, fins: .15, bounce: .05, rodBend: 1 },
  shark: { hz: .7, amp: 14 * rad, lag: 1, hookHz: 1.8, hookAmp: 1.6, head: .1, body: .35, tail: 1, fins: .15, bounce: 0, rodBend: 1 },
}

// Resolves presentation only. No atlas cell or boss-effect identifiers are assigned here.
export function fishMotionProfile(kind: string, stage = 0): Readonly<FishMotionProfile> {
  if (stage === 4 && kind === 'grouper') return fishMotionProfiles.koi
  return Object.hasOwn(fishMotionProfiles, kind) ? fishMotionProfiles[kind] : fishMotionProfiles.minnow
}

export type FishMotionState = {
  clockMs: number; phase: number; hz: number; amp: number; bias: number; roll: number
  headYaw: number; bodyYaw: number; tailYaw: number; dorsal: number; pectoral: number
  pitch: number; bounce: number
}

/** Initialize once outside the frame loop. Caller supplies storage. */
export function resetFishMotion(out: FishMotionState, profile: Readonly<FishMotionProfile>, clockMs = 0) {
  out.clockMs = clockMs
  out.phase = 0
  out.hz = profile.hz
  out.amp = profile.amp
  out.bias = out.roll = out.headYaw = out.bodyYaw = out.tailYaw = 0
  out.dorsal = out.pectoral = out.pitch = out.bounce = 0
}

/** Seeded smooth pulses on a stable 250–600 ms schedule. No random/global state. */
export function fishMotionPulse(seed: number, ageMs: number) {
  const hash = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0
  const interval = 250 + hash % 351
  const age = Math.max(0, ageMs)
  const index = Math.floor(age / interval)
  const local = age - index * interval
  const strength = .65 + ((Math.imul(index + 1, hash | 1) >>> 0) % 351) / 1000
  return Math.sin(Math.PI * Math.min(1, local / 150)) * Math.exp(-local / 95) * strength
}

/** Monotonic game clock pauses motion and parameter smoothing together.
 * phaseAgeMs comes from the state-entry timestamp, so caught decay survives dropped frames.
 * Joint angles are local rigid rotations about Forma +Z; roll/pitch are root rotations.
 */
export function stepFishMotion(out: FishMotionState, profile: Readonly<FishMotionProfile>, clockMs: number,
  state: FishMotionPhase, phaseAgeMs: number, tension: number, seed: number, linePitch: number, reduced: boolean) {
  const delta = Math.max(0, clockMs - out.clockMs) / 1000
  out.clockMs = Math.max(out.clockMs, clockMs)
  const t = Math.min(1, Math.max(0, tension))
  const hooked = state === 'hooked'
  const caught = state === 'caught'
  const decay = caught ? Math.exp(-Math.max(0, phaseAgeMs) / 650) : 1
  const hz = profile.hz * (hooked ? 1 + (profile.hookHz - 1) * (.4 + .6 * t) : caught ? .55 : 1)
  const amp = profile.amp * (hooked ? 1 + (profile.hookAmp - 1) * (.4 + .6 * t) : caught ? 2.5 * decay + .08 : 1)
  // Exponential parameter relaxation is stable at variable frame rates (95% in 120 ms).
  const blend = 1 - Math.exp(-delta * 25)
  const previousHz = out.hz
  out.hz += (hz - out.hz) * blend
  out.amp += (amp - out.amp) * blend
  out.bias += ((hooked ? -Math.min(1, Math.max(-1, linePitch)) * .55 : 0) - out.bias) * blend
  out.roll += ((caught ? Math.PI / 2 : hooked ? .08 * Math.sin(clockMs / 180) * t : 0) - out.roll) * blend
  out.phase = (out.phase + 2 * Math.PI * (hz * delta + (previousHz - hz) * blend / 25)) % (2 * Math.PI)
  const motion = reduced ? .4 : 1
  const pulse = hooked ? fishMotionPulse(seed, phaseAgeMs) * t : caught ? fishMotionPulse(seed, phaseAgeMs) * (decay + .025) : 0
  const amplitude = (out.amp + pulse * profile.amp) * motion
  out.bodyYaw = amplitude * profile.body * Math.sin(out.phase - profile.lag)
  out.headYaw = amplitude * profile.head * Math.sin(out.phase) - .4 * out.bodyYaw
  out.tailYaw = amplitude * profile.tail * Math.sin(out.phase - 2 * profile.lag)
  out.dorsal = amplitude * profile.fins * Math.sin(out.phase + .8)
  out.pectoral = amplitude * profile.fins * Math.sin(out.phase - .8)
  out.pitch = out.bias * motion
  out.bounce = caught ? profile.bounce * pulse * motion : Math.sin(out.phase / 2) * .015 * motion
}
