// Holding the door: three lanes, plants in the way, a sling, and light to grow more.
// Metres and seconds; the door is at +z, zombies come from -z.
// Everything a fight needs is made here once, so a step allocates nothing.
import type { ParkPlantId } from '../../../friends'

export const lanes = [-2.15, 0, 2.15] as const
/** Friends stand anywhere on it: a plant now, an animal or a ghost later. */
export const lawn = { x0: -2.7, x1: 2.7, z0: -6, z1: 3 } as const
/** Metres each keeps to itself. */
export const elbowRoom = 1.2
export const mostPlaced = 12
export const field = { spawn: -20, door: 4.4 } as const

export type FoeKind = 'thuong' | 'toc'
export const foeKinds: Record<FoeKind, { hp: number; speed: number }> = {
  thuong: { hp: 4, speed: 0.45 },
  toc: { hp: 8, speed: 0.35 },
}
export const plantCost: Record<ParkPlantId, number> = { chuoi: 25, duaHau: 50, sen: 50, ot: 75, sauRieng: 75, chomChom: 75 }
export const plantHp = 10
export const lampCount = 3
export const dropLight = 25
export const reloadTime = 0.8
export const flightTime = 0.7

export type TeamPlant = { id: ParkPlantId; hearts: 1 | 2 | 3 }
export type Wave = { size: number; tough: number }
export type LevelRules = { id: number; gap: number; waves: readonly Wave[] }
export type Foe = {
  on: boolean; kind: FoeKind; lane: number; x: number; z: number; hp: number
  // Seconds left standing still, and stuck to others.
  still: number; linked: number
  // Seconds into the bite it is taking, 0 while it walks; seconds since it was last hurt.
  bite: number; hurt: number
}
export type Planted = { on: boolean; x: number; z: number; id: ParkPlantId; hearts: 1 | 2 | 3; hp: number; grow: number }
export type Shot = { on: boolean; id: ParkPlantId; hearts: 1 | 2 | 3; lane: number; x: number; z: number; left: number; back: boolean }
export type Drop = { on: boolean; x: number; z: number; left: number }
export type Battle = {
  level: LevelRules; team: readonly TeamPlant[]; phase: 'play' | 'won' | 'lost'
  time: number; light: number; lamps: number; reload: number
  // Which wave is coming, how many of it are out, and seconds to the next one.
  wave: number; sent: number; wait: number; toCome: number; total: number
  foes: Foe[]; beds: Planted[]; shots: Shot[]; drops: Drop[]
  sling: (ParkPlantId | null)[]
  // Seconds of fire left in each lane.
  fire: number[]
  // Seconds to the door's next drop of light, and with nothing to throw.
  glow: number; bare: number
  // Whose fruit the door hands out next, and which lane each zombie takes.
  turn: number; order: number[]
}
export type Aim = { lane: number; x: number; z: number }

const many = <T>(count: number, make: () => T) => Array.from({ length: count }, make)

export function createBattle(level: LevelRules, team: readonly TeamPlant[], seed = 1): Battle {
  const total = level.waves.reduce((sum, { size }) => sum + size, 0)
  let state = seed >>> 0
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  // Every three zombies take the three lanes in some order, so no lane stays empty.
  const order: number[] = []
  while (order.length < total) {
    const three = [0, 1, 2]
    while (three.length) order.push(three.splice(Math.floor(random() * three.length), 1)[0])
  }
  const throws = team.filter(({ id }) => id !== 'sen')
  const sling: (ParkPlantId | null)[] = many(5, () => null)
  for (let i = 0; i < 3 && throws.length; i++) sling[i] = throws[i % throws.length].id
  return {
    level, team, phase: 'play', time: 0, light: 50, lamps: lampCount, reload: 0,
    wave: 0, sent: 0, wait: 8, toCome: total, total,
    foes: many(64, (): Foe => ({ on: false, kind: 'thuong', lane: 0, x: 0, z: field.spawn, hp: 0, still: 0, linked: 0, bite: 0, hurt: 9 })),
    beds: many(mostPlaced, (): Planted => ({ on: false, x: 0, z: 0, id: 'duaHau', hearts: 1, hp: 0, grow: 0 })),
    shots: many(8, (): Shot => ({ on: false, id: 'duaHau', hearts: 1, lane: 0, x: 0, z: 0, left: 0, back: false })),
    drops: many(12, (): Drop => ({ on: false, x: 0, z: 0, left: 0 })),
    sling, fire: [0, 0, 0], glow: 8, bare: 0, turn: 0, order,
  }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

// A pull in CSS pixels, down and to the side, to where the fruit comes down.
export function aimFrom(pullX: number, pullY: number): Aim | null {
  if (!(pullY >= 24)) return null
  const x = clamp(-pullX / 60, -1, 1) * lanes[2]
  let lane = 0
  for (let i = 1; i < lanes.length; i++) if (Math.abs(lanes[i] - x) < Math.abs(lanes[lane] - x)) lane = i
  return { lane, x: lanes[lane], z: 3 - 21 * (Math.min(pullY, 160) - 24) / 136 }
}

export function shoot(b: Battle, aim: Aim | null): boolean {
  const id = b.sling[0], shot = b.shots.find((s) => !s.on)
  if (!aim || !id || !shot || b.reload > 0 || b.phase !== 'play') return false
  b.sling.shift()
  b.sling.push(null)
  b.reload = reloadTime
  Object.assign(shot, { on: true, id, hearts: b.team.find((t) => t.id === id)?.hearts ?? 1, ...aim, left: flightTime, back: false })
  return true
}

/** Whether somebody can stand here: on the lawn, not on top of another. */
export const canPlant = (b: Battle, x: number, z: number): boolean => x >= lawn.x0 && x <= lawn.x1 && z >= lawn.z0 && z <= lawn.z1
  && b.beds.some((p) => !p.on) && !b.beds.some((p) => p.on && Math.hypot(p.x - x, p.z - z) < elbowRoom)

export function plantAt(b: Battle, id: ParkPlantId, x: number, z: number): boolean {
  const plant = b.team.find((t) => t.id === id)
  if (!plant || b.phase !== 'play' || b.light < plantCost[id] || !canPlant(b, x, z)) return false
  Object.assign(b.beds.find((p) => !p.on)!, { on: true, x, z, id, hearts: plant.hearts, hp: plantHp, grow: 0 })
  b.light -= plantCost[id]
  return true
}

export function takeDrop(b: Battle, index: number): boolean {
  const drop = b.drops[index]
  if (!drop?.on) return false
  drop.on = false
  b.light += dropLight
  return true
}

export const stars = (b: Battle): 0 | 1 | 2 | 3 => b.phase === 'won' ? Math.max(0, Math.min(3, b.lamps)) as 0 | 1 | 2 | 3 : 0
