// Pure rules for the incense rite and the wandering soul in the cemetery: at the
// old stone in the middle of the plot the visitor takes a stick of incense,
// lights it, and plants it at one of the three ritual graves. Three planted
// sticks settle the lingering soul, pay 15 Xu and mark the ghost stamp. While
// the rite is unfinished the soul drifts along the dirt track and lunges at
// anyone who strays too close to a grave. No Babylon or DOM imports; all
// player-visible strings live in ./i18n.
import { copyFor, defaultLocale, type Copy } from './i18n'
import { cemeteryFloatStart, cemeteryGateX, cemeteryGraves, cemeteryLand, cemeteryPath, cemeteryStele, constrain } from './walkmap'
import type { Point, Rect } from './walkmap'

export const cemeteryRitualGraves = cemeteryGraves.filter(({ ritual }) => ritual)
export const cemeteryRites = cemeteryRitualGraves.length
export const cemeteryRewardXu = 15
// How close (metres) the visitor must stand in front of a grave to plant a stick.
export const cemeteryPlantReach = 1.7

export type CemeteryPhase = 'take' | 'light' | 'plant' | 'done'
export type CemeteryState = { phase: CemeteryPhase; lit: number; planted: readonly number[] }

export function newCemeteryState(): CemeteryState {
  return { phase: 'take', lit: 0, planted: [] }
}

// The ritual grave the visitor stands in front of, or -1. The headstone sits at
// the south end of the mound, so the spot in front of it is two and a half
// metres down from the mound centre. Graves that already hold a stick are done.
export function cemeteryGraveAt(x: number, z: number, planted: readonly number[] = []): number {
  for (let i = 0; i < cemeteryRitualGraves.length; i++) {
    if (planted.includes(i)) continue
    const grave = cemeteryRitualGraves[i]
    if (Math.hypot(x - grave.x, z - (grave.z - 2.4)) <= cemeteryPlantReach) return i
  }
  return -1
}

// Take a stick of incense out of the bowl at the old stone: quick hands.
export function takeIncense(state: CemeteryState): CemeteryState {
  return state.phase === 'take' ? { ...state, phase: 'light' } : state
}

// Light the stick in hand.
export function lightIncense(state: CemeteryState): CemeteryState {
  return state.phase === 'light' ? { ...state, phase: 'plant' } : state
}

// Plant the lit stick at the grave in front of the visitor (index from
// cemeteryGraveAt). One stick per grave; the third one settles the soul.
export function plantIncense(state: CemeteryState, graveAt: number): { state: CemeteryState; planted: boolean } {
  if (state.phase !== 'plant' || graveAt < 0 || graveAt >= cemeteryRites || state.planted.includes(graveAt)) {
    return { state, planted: false }
  }
  const planted = [...state.planted, graveAt]
  const phase: CemeteryPhase = planted.length >= cemeteryRites ? 'done' : 'take'
  return { state: { phase, lit: planted.length, planted }, planted: true }
}

// The reward is paid once, when the soul settles.
export function cemeteryReward(state: CemeteryState): number {
  return state.phase === 'done' ? cemeteryRewardXu : 0
}

// Which ritual graves hold a planted stick, as the bit mask the 3D smoke reads.
export function cemeteryIncenseMask(planted: readonly number[]): number {
  let mask = 0
  for (const grave of planted) mask |= 1 << grave
  return mask
}

// The line on the UI changes with every beat; the seed rotates the wording.
export function cemeteryLine(kind: 'take' | 'light' | 'plant', seed: number, text: Copy = copyFor[defaultLocale]): string {
  const pack = text.city.cemetery
  const lines = kind === 'take' ? pack.takeLine : kind === 'light' ? pack.lightLine : pack.plantLine
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

// Drifting whispers heard anywhere in the plot; the seed picks the line so the
// UI can rotate them without timers inside the rules.
export function cemeteryWhisper(seed: number, text: Copy = copyFor[defaultLocale]): string {
  const lines = text.city.cemetery.whisper
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

// The line when the soul catches the visitor and drags them back to the gate.
export function cemeteryCatchLine(seed: number, text: Copy = copyFor[defaultLocale]): string {
  const lines = text.city.cemetery.catchLine
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

// Which ritual graves hold a planted stick, back out of the bit mask.
export function cemeteryPlantedFromMask(mask: number): number[] {
  const planted: number[] = []
  for (let i = 0; i < cemeteryRites; i++) if ((mask & (1 << i)) !== 0) planted.push(i)
  return planted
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

// The wandering soul: it drifts along the dirt track at a walk and lunges at
// anyone who stirs a grave or strays down to the old well. The gate mouth, the
// incense bowl and the front of an unplanted ritual grave are safe, and so is
// the whole plot once the rite is done. It moves a little slower than the
// visitor walks, so a run for safety always has a chance. Pure: the 3D wisp
// follows the state this returns.
export type SoulMode = 'wander' | 'chase'
export type SoulState = { x: number; z: number; mode: SoulMode; node: number; caught: boolean }
export type SoulOptions = { graveAt: number; done?: boolean; still?: boolean }

// Where the soul starts and returns: the central grave the wisp haunts.
export const cemeterySoulHome: Point = { x: -140.0, z: -38.0 }
export const cemeterySoulWanderSpeed = 1.15
export const cemeterySoulChaseSpeed = 2.55
export const cemeterySoulCatchRadius = 0.9
// How far the soul senses the visitor, and how far a lunge follows them.
export const cemeterySoulSight = 9.0
// How close to a mound centre (or inside the well's corner of the track) the
// visitor has to stand to stir the soul up.
export const cemeterySoulGraveReach = 2.8
export const cemeteryWellLure: Rect = { x0: -132.5, x1: -122.5, z0: -47.0, z1: -41.0 }
// The safe spots: the gate opening and the bowl at the foot of the old stone.
export const cemeteryGateMouth: Point = { x: cemeteryGateX, z: cemeteryLand.z1 }
export const cemeteryBowl: Point = {
  x: (cemeteryStele.x0 + cemeteryStele.x1) / 2,
  z: (cemeteryStele.z0 + cemeteryStele.z1) / 2 - 0.78,
}
export const cemeterySoulGateSafe = 3.4
export const cemeterySoulBowlSafe = 2.6

function cemeteryNodeNear(x: number, z: number): number {
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < cemeteryPath.length; i++) {
    const distance = Math.hypot(cemeteryPath[i].x - x, cemeteryPath[i].z - z)
    if (distance < bestDistance) {
      bestDistance = distance
      best = i
    }
  }
  return best
}

export function newSoulState(): SoulState {
  return {
    x: cemeterySoulHome.x, z: cemeterySoulHome.z, mode: 'wander',
    node: cemeteryNodeNear(cemeterySoulHome.x, cemeterySoulHome.z), caught: false,
  }
}

// True while the visitor stands somewhere the soul cannot touch them.
export function cemeterySoulSafe(x: number, z: number, graveAt: number): boolean {
  if (graveAt >= 0) return true
  if (Math.hypot(x - cemeteryGateMouth.x, z - cemeteryGateMouth.z) <= cemeterySoulGateSafe) return true
  return Math.hypot(x - cemeteryBowl.x, z - cemeteryBowl.z) <= cemeterySoulBowlSafe
}

// True when the visitor is close enough to a grave — or down by the old well —
// to stir the soul into a chase.
export function cemeterySoulProvoked(x: number, z: number): boolean {
  if (x >= cemeteryWellLure.x0 && x <= cemeteryWellLure.x1 && z >= cemeteryWellLure.z0 && z <= cemeteryWellLure.z1) return true
  for (const grave of cemeteryGraves) if (Math.hypot(x - grave.x, z - grave.z) <= cemeterySoulGraveReach) return true
  return false
}

export function stepCemeterySoul(state: SoulState, px: number, pz: number, dt: number, opts: SoulOptions): SoulState {
  const step = Math.max(0, Math.min(dt, 0.1))
  const gap = Math.hypot(px - state.x, pz - state.z)
  const quiet = opts.still === true || opts.done === true
  let mode: SoulMode = state.mode
  if (quiet || cemeterySoulSafe(px, pz, opts.graveAt)) mode = 'wander'
  else if (mode === 'wander') mode = gap <= cemeterySoulSight && cemeterySoulProvoked(px, pz) ? 'chase' : 'wander'
  else if (gap > cemeterySoulSight) mode = 'wander'
  const point: Point = { x: state.x, z: state.z }
  let node = state.node
  let caught = false
  if (mode === 'chase' && gap <= cemeterySoulCatchRadius) {
    caught = true
    mode = 'wander'
    node = cemeteryNodeNear(point.x, point.z)
  } else if (step > 0) {
    const target = mode === 'chase' ? { x: px, z: pz } : cemeteryPath[node % cemeteryPath.length]
    const dx = target.x - point.x
    const dz = target.z - point.z
    const reach = Math.hypot(dx, dz)
    if (reach > 0.0001) {
      const move = Math.min(reach, (mode === 'chase' ? cemeterySoulChaseSpeed : cemeterySoulWanderSpeed) * step)
      point.x += (dx / reach) * move
      point.z += (dz / reach) * move
      constrain(point, true)
    }
    if (mode === 'wander' && reach <= 0.45) node = (node + 1) % cemeteryPath.length
  }
  return { x: point.x, z: point.z, mode, node, caught }
}
