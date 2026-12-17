// Pure rules for the cemetery night: the visitor takes the gatekeeper's job,
// lights incense and releases the restless souls (siêu độ) before the giant
// incense stick burns out. No Babylon or DOM imports; copy lives in ./i18n.
import { cemeteryGraves, cemeteryRitualGraves } from './walkmap'
import type { Point } from './walkmap'
import type { Owned, ShopItem } from './cityGame'

export const nightLength = 270
export const nightReward_xu = 15
// Metres within which the visitor stands "at" a grave, and inside its smoke.
export const nightReach = 2.8
export const nightSmokeRadius = 3.2
const calmSeconds = 12
const calmRate = 0.35
const hurtStep = 0.5
const hurtMax = 3
const rateMax = 2.5

// Six graves: the three old family graves plus three spread across the lawns.
export const cemeteryNightGraves: readonly Point[] = (() => {
  const picks: Point[] = cemeteryRitualGraves.map(({ x, z }) => ({ x, z }))
  const spare = cemeteryGraves.filter((grave) => !grave.ritual)
  for (const index of [Math.floor(spare.length * 0.2), Math.floor(spare.length * 0.5), Math.floor(spare.length * 0.8)]) {
    picks.push({ x: spare[index].x, z: spare[index].z })
  }
  return picks
})()

export type NightPhase = 'idle' | 'night' | 'won' | 'lost' | 'left'
// 0 mossy, 1 wiped (portrait clear), 2 incense lit, 3 released.
export type GraveStep = 0 | 1 | 2 | 3
export type NightState = {
  phase: NightPhase
  clock: number
  steps: readonly GraveStep[]
  incense: boolean
  talisman: 0 | 1 | 2
  // Length of this night's incense in seconds (longer with lamp oil).
  span: number
  hurt: number
  calm: number
}

// What Keeper Từ sells to help with the rite; one of each owned item is used
// up each time a night begins.
export const keeperItems: readonly ShopItem[] = [
  { id: 'nhang-tram', price: 4 },
  { id: 'dau-den', price: 7 },
  { id: 'bua-du', price: 10 },
]
export const lampOilSeconds = 45
export type NightPerks = { incense: boolean; oil: boolean; charm: boolean }
export const noPerks: NightPerks = { incense: false, oil: false, charm: false }

export function perksFrom(owned: Owned): NightPerks {
  return { incense: (owned['nhang-tram'] ?? 0) > 0, oil: (owned['dau-den'] ?? 0) > 0, charm: (owned['bua-du'] ?? 0) > 0 }
}
// The shop ids a night with these perks uses up.
export function perkItemIds(perks: NightPerks): string[] {
  const ids: string[] = []
  if (perks.incense) ids.push('nhang-tram')
  if (perks.oil) ids.push('dau-den')
  if (perks.charm) ids.push('bua-du')
  return ids
}

export function newNight(kept: readonly number[] = []): NightState {
  const steps = cemeteryNightGraves.map((_, index): GraveStep => (kept.includes(index) ? 3 : 0))
  return { phase: 'idle', clock: nightLength, span: nightLength, steps, incense: false, talisman: 0, hurt: 0, calm: 0 }
}

// Accepting twice mid-night changes nothing: one talisman, one clock.
export function acceptJob(state: NightState, perks: NightPerks = noPerks): NightState {
  if (state.phase === 'night') return state
  const fresh = newNight(nightKeep(state))
  const span = nightLength + (perks.oil ? lampOilSeconds : 0)
  return { ...fresh, phase: 'night', clock: span, span, incense: perks.incense, talisman: perks.charm ? 2 : 1 }
}

// How fast the stick burns: faster the more the ghosts have touched the
// visitor and later in the night, slower right after a release.
export function nightRate(state: NightState): number {
  if (state.calm > 0) return calmRate
  const late = state.clock < state.span / 2 ? 0.25 : 0
  return Math.min(rateMax, 1 + state.hurt * hurtStep + late)
}

export function tickNight(state: NightState, dt: number): NightState {
  if (state.phase !== 'night' || dt <= 0) return state
  const clock = Math.max(0, state.clock - dt * nightRate(state))
  const calm = Math.max(0, state.calm - dt)
  return { ...state, clock, calm, phase: clock <= 0 ? 'lost' : 'night' }
}

function withStep(state: NightState, grave: number, from: GraveStep, to: GraveStep, patch: Partial<NightState> = {}): NightState {
  if (state.phase !== 'night' || state.steps[grave] !== from) return state
  const steps = state.steps.map((step, index): GraveStep => (index === grave ? to : step))
  const won = steps.every((step) => step === 3)
  return { ...state, ...patch, steps, phase: won ? 'won' : state.phase }
}

export function takeNightIncense(state: NightState): NightState {
  return state.phase === 'night' && !state.incense ? { ...state, incense: true } : state
}
export function wipeGrave(state: NightState, grave: number): NightState {
  return withStep(state, grave, 0, 1)
}
export function lightGrave(state: NightState, grave: number): NightState {
  return state.incense ? withStep(state, grave, 1, 2, { incense: false }) : state
}
export function prayGrave(state: NightState, grave: number): NightState {
  return withStep(state, grave, 2, 3, { calm: calmSeconds })
}

export function touchByGhost(state: NightState, safe: boolean): NightState {
  if (state.phase !== 'night' || safe) return state
  return { ...state, hurt: Math.min(hurtMax, state.hurt + 1) }
}

// True when the visitor stands in the smoke of a released grave.
export function nightSmoke(state: NightState, x: number, z: number): boolean {
  return cemeteryNightGraves.some((grave, index) => state.steps[index] === 3 && Math.hypot(x - grave.x, z - grave.z) <= nightSmokeRadius)
}

// The grave the visitor stands at (any unfinished step), or -1.
export function nightGraveAt(state: NightState, x: number, z: number): number {
  for (let i = 0; i < cemeteryNightGraves.length; i++) {
    if (state.steps[i] !== 3 && Math.hypot(x - cemeteryNightGraves[i].x, z - cemeteryNightGraves[i].z) <= nightReach) return i
  }
  return -1
}

// One talisman a night: 'leave' ends the night neutrally, 'break' survives one bite.
export function useTalisman(state: NightState, mode: 'leave' | 'break'): NightState {
  if (state.phase !== 'night' || state.talisman === 0) return state
  return mode === 'leave' ? { ...state, phase: 'left', talisman: 0 } : { ...state, talisman: (state.talisman - 1) as 0 | 1 }
}

export function nightEmber(state: NightState): number {
  return Math.max(0, Math.min(1, state.clock / state.span))
}
export function nightReward(state: NightState): number {
  return state.phase === 'won' ? nightReward_xu : 0
}
// Released graves that carry over this session: a win resets the plot.
export function nightKeep(state: NightState): number[] {
  if (state.phase === 'won') return []
  const kept: number[] = []
  state.steps.forEach((step, index) => { if (step === 3) kept.push(index) })
  return kept
}

// Letting go of a prayer before it is finished (or walking off mid-bow) angers
// the soul: the same sting as a ghost touch, smoke or no smoke.
export function abandonPrayer(state: NightState): NightState {
  return touchByGhost(state, false)
}

// Begin the night with whatever the visitor bought. A second tap (the night is
// already on) changes nothing and uses nothing up.
export function startNight(state: NightState, owned: Owned): { state: NightState; used: string[] } {
  if (state.phase === 'night') return { state, used: [] }
  const perks = perksFrom(owned)
  return { state: acceptJob(state, perks), used: perkItemIds(perks) }
}
