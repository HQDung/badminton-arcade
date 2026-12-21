// Pure rules for the incense rite in the cemetery: at the old stone beside
// the gate walk the visitor takes a lit stick of incense and plants it at the
// three old family graves. Three planted sticks settle the rite, pay 15 Xu
// and mark the ghost stamp. There is no panel and no chase: the walker does
// everything at the objects themselves, and the 3D scene answers (smoke, a
// warm glow, floating text). No Babylon or DOM imports; all player-visible
// strings live in ./i18n.
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cemeteryBowl, cemeteryBridge, cemeteryFloatStart, cemeteryGateHalf, cemeteryGateX, cemeteryLand, cemeteryRitualGraves, cemeteryZone } from './walkmap'
import type { Point } from './walkmap'

export { cemeteryRitualGraves }
export const cemeteryRites = cemeteryRitualGraves.length
export const cemeteryRewardXu = 15
// How close (metres) the visitor must stand to the bowl or a grave.
export const cemeteryPlantReach = 2.8
export const cemeteryShrineReach = 2.8

export type CemeteryPhase = 'take' | 'plant' | 'done'
export type CemeteryState = { phase: CemeteryPhase; lit: number; planted: readonly number[] }

export function newCemeteryState(): CemeteryState {
  return { phase: 'take', lit: 0, planted: [] }
}

// The old family grave the visitor stands at, or -1. Graves that already hold
// a stick are done.
export function cemeteryGraveAt(x: number, z: number, planted: readonly number[] = []): number {
  for (let i = 0; i < cemeteryRitualGraves.length; i++) {
    if (planted.includes(i)) continue
    const grave = cemeteryRitualGraves[i]
    if (Math.hypot(x - grave.x, z - grave.z) <= cemeteryPlantReach) return i
  }
  return -1
}

// True when the visitor stands at the bowl by the old stone.
export function cemeteryAtShrine(x: number, z: number): boolean {
  return Math.hypot(x - cemeteryBowl.x, z - cemeteryBowl.z) <= cemeteryShrineReach
}

// Take a lit stick from the bowl; the smoke is already rising from it.
export function takeIncense(state: CemeteryState): CemeteryState {
  return state.phase === 'take' ? { ...state, phase: 'plant', lit: state.planted.length } : state
}

// Plant the lit stick at the grave in front of the visitor (index from
// cemeteryGraveAt). One stick per grave; the third one settles the rite.
export function plantIncense(state: CemeteryState, graveAt: number): { state: CemeteryState; planted: boolean } {
  if (state.phase !== 'plant' || graveAt < 0 || graveAt >= cemeteryRites || state.planted.includes(graveAt)) {
    return { state, planted: false }
  }
  const planted = [...state.planted, graveAt]
  const phase: CemeteryPhase = planted.length >= cemeteryRites ? 'done' : 'plant'
  return { state: { phase, lit: planted.length, planted }, planted: true }
}

// The reward is paid once, when the rite settles.
export function cemeteryReward(state: CemeteryState): number {
  return state.phase === 'done' ? cemeteryRewardXu : 0
}

// Which ritual graves hold a planted stick, as the bit mask the 3D smoke reads.
export function cemeteryIncenseMask(planted: readonly number[]): number {
  let mask = 0
  for (const grave of planted) mask |= 1 << grave
  return mask
}

// Which ritual graves hold a planted stick, back out of the bit mask.
export function cemeteryPlantedFromMask(mask: number): number[] {
  const planted: number[] = []
  for (let i = 0; i < cemeteryRites; i++) if ((mask & (1 << i)) !== 0) planted.push(i)
  return planted
}

// The line shown on the small context prompt; the seed rotates the wording.
export function cemeteryLine(kind: 'take' | 'plant', seed: number, text: Copy = copyFor[defaultLocale]): string {
  const pack = text.city.cemetery
  const lines = kind === 'take' ? pack.takeLine : pack.plantLine
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

// How much of a mist bank is drawn at `distance` metres: nothing within
// `near`, all of it beyond `far`, a smooth ramp between. The fade is what
// makes the fog melt away as the visitor walks up to it.
export const cemeteryMistNear = 6.0
export const cemeteryMistFar = 18.0
export function cemeteryMistAlpha(distance: number, near = cemeteryMistNear, far = cemeteryMistFar): number {
  if (distance <= near) return 0
  if (distance >= far) return 1
  const k = (distance - near) / (far - near)
  return k * k * (3 - 2 * k)
}

// The ring of cloud round the whole island reads at full weight from afar and
// parts puff by puff as the visitor comes within reach of it, so the bridge
// mouth and the gate walk are never hidden behind mist.
export const cemeteryShroudNear = 8.0
export const cemeteryShroudFar = 26.0
export function cemeteryShroudAlpha(distance: number): number {
  return cemeteryMistAlpha(distance, cemeteryShroudNear, cemeteryShroudFar)
}

// True on the frame the visitor steps through the gate from the bridge side.
// The gate is the only way in, so this fires once when entering, never while
// wandering the plot and never when walking back out to the bridge.
export const cemeteryGateStep = 0.4
export function cemeteryGateCrossed(prevZ: number, z: number, x: number): boolean {
  const line = cemeteryLand.z1 - cemeteryGateStep
  return Math.abs(x - cemeteryGateX) <= cemeteryGateHalf + 0.6 && prevZ > line && z <= line
}

// The same step in for the UI fright: x does not matter there, only the frame
// that crosses the line, so the full-screen face and the night start together.
export function cemeteryGateEntered(prevZ: number, z: number): boolean {
  const line = cemeteryLand.z1 - cemeteryGateStep
  return prevZ > line && z <= line
}

// How deep the gloom of the plot lies, 0..1. It starts at the city foot of the
// bridge and closes in across the span, full by the gate, so the colours sink
// as the visitor walks in and lift again as soon as they step back off the
// bridge. Both the 3D atmosphere (fog, sky, mist) and the scene lights read it.
export const cemeteryGloomFoot = -9
export const cemeteryGloomDeep = cemeteryZone.z1 - 0.5
export function cemeteryGloom(x: number, z: number): number {
  const onBridge = x >= cemeteryBridge.x0 - 0.5 && x <= cemeteryBridge.x1 + 0.5
    && z <= cemeteryGloomFoot && z >= cemeteryGloomDeep
  const inside = x >= cemeteryZone.x0 && x <= cemeteryZone.x1
    && z >= cemeteryZone.z0 && z <= cemeteryZone.z1
  if (!onBridge && !inside) return 0
  const k = Math.max(0, Math.min(1, (cemeteryGloomFoot - z) / (cemeteryGloomFoot - cemeteryGloomDeep)))
  return k * k * (3 - 2 * k)
}

// Floating paper lanterns let go from the cemetery bridge head into the sea
// channel: one needs a moment's gap after the last before the next is let
// go, at most a few float at once, and each drifts out from the shore and
// fades into the fog after its life. Pure: times are milliseconds from the
// same monotonic clock, positions come from walkmap (cemeteryFloatStart/End).
export const cemeteryFloatMax = 6
export const cemeteryFloatGap = 1.4
export const cemeteryFloatLife = 26
// How close (metres) to the bridge head the visitor must stand to let one go.
export const cemeteryFloatReach = 5.0
export type CemeteryFloats = { at: readonly number[]; total: number }

export function newCemeteryFloats(): CemeteryFloats {
  return { at: [], total: 0 }
}

// True when the visitor stands at the cemetery bridge head.
export function cemeteryFloatNear(x: number, z: number): boolean {
  return Math.hypot(x - cemeteryFloatStart.x, z - cemeteryFloatStart.z) <= cemeteryFloatReach
}

// How many lanterns are still afloat at `now`.
export function floatsAfloat(state: CemeteryFloats, now: number): number {
  let afloat = 0
  for (const at of state.at) if (now - at < cemeteryFloatLife * 1000) afloat++
  return afloat
}

// Seconds left before the next lantern may be let go (0 when ready).
export function floatsWait(state: CemeteryFloats, now: number): number {
  let wait = 0
  for (const at of state.at) {
    const gap = at + cemeteryFloatGap * 1000 - now
    if (gap > wait) wait = gap
  }
  return wait / 1000
}

// Let go a lantern: refused while the last one is still drifting clear or
// when the channel already holds as many as it can.
export function releaseFloat(state: CemeteryFloats, now: number): { state: CemeteryFloats; released: boolean } {
  if (floatsWait(state, now) > 0 || floatsAfloat(state, now) >= cemeteryFloatMax) return { state, released: false }
  const at = state.at.filter((time) => now - time < cemeteryFloatLife * 1000)
  at.push(now)
  return { state: { at, total: state.total + 1 }, released: true }
}

// How far out along the channel a lantern released at `at` has drifted, 0..1.
export function floatDrift(at: number, now: number): number {
  const k = Math.max(0, Math.min(1, (now - at) / (cemeteryFloatLife * 1000)))
  return 1 - (1 - k) * (1 - k)
}

// How solid a lantern released at `at` still is at `now`: it surfaces in the
// first second, drifts at full strength and fades out over its last stretch.
export function floatFade(at: number, now: number): number {
  const elapsed = (now - at) / 1000
  if (elapsed <= 0) return 0
  if (elapsed < 1.2) return elapsed / 1.2
  const left = cemeteryFloatLife - elapsed
  return left >= 6 ? 1 : Math.max(0, left / 6)
}

// Where the floating text rises for the reward, just above the old stone.
export const cemeteryRewardAt: Point = { x: cemeteryBowl.x + 0.4, z: cemeteryBowl.z - 0.4 }
