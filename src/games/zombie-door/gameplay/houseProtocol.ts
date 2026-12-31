// What phones and the room that guards one house together say to each other (server/houseRoom.ts).
import { normalizePresenceLook, readAppearance } from '../../../characterAppearance.ts'
import { fighterOf, friends, type FighterId } from '../../../friends.ts'
import { isValidPlayerName, normalizePlayerName } from '../../../multiplayer/clubProtocol.ts'
import type { Mate, Phase } from './guard.ts'
import { levels } from './levels.ts'

/** Whoever wears Goku fights with a beam. The phone and the room both read it from the look. */
export const throwsBeam = (look: string | null | undefined) => readAppearance(look ?? null).character === 'goku'
export const houseRoomPath = '/ws/house'
/** The ring under everybody's guardians, by seat: none of them is a colour that means something in the fight. */
export const seatColors = ['#5cc8ff', '#ff8fd6', '#b79bff', '#f4f1ea', '#ffa95c', '#6fe0a8', '#ff7a7a', '#7d8bff'] as const

/** A friend somebody brings along. */
export type Brought = { id: FighterId; hearts: 1 | 2 | 3 }
export const houseDeeds = ['swing', 'pick', 'put', 'lift', 'pull', 'drop', 'pad', 'kindle', 'pour', 'fell', 'takeLamp', 'setLamp'] as const
export type HouseDeed = (typeof houseDeeds)[number]
/** `open` is the highest level open to them. */
type Guest = { token: string; name?: string; look?: string | null; mates: Brought[]; open: number }
export type HouseEntry = ({ type: 'house_create' } & Guest) | ({ type: 'house_join'; code: string; ticket?: string; resume?: string } & Guest)
export type HouseCommand =
  | HouseEntry
  | { type: 'house_level'; level: number }
  | { type: 'house_ready'; ready: boolean }
  /** Ready for the round, on the map. */
  | { type: 'house_start'; round: number }
  /** On from a round that is over. */
  | { type: 'house_next'; round: number }
  /** `at` is how often the room has put one somewhere (`HousePerson.at`): what one walked before that does not count. */
  | { type: 'house_pose'; round: number; at: number; x: number; z: number; yaw: number }
  | { type: 'house_do'; round: number; seq: number; what: HouseDeed; id?: FighterId }
  | { type: 'house_leave' }

export type HouseError = 'invalid' | 'unavailable' | 'unauthorized' | 'full' | 'in_progress'
export type HouseSeat = { id: string; name?: string; look?: string | null; ready: boolean; /** Has pressed Start, or on, in this round. */ start: boolean; here: boolean }
export type HouseRoomEvent = {
  type: 'house_room'; phase: 'lobby' | 'play'; round: number; level: number; /** Levels the host may pick. */ open: number; reserved: number
  /** In the order in which they came. The first one hosts. */
  seats: HouseSeat[]
}
/** A level laid out: `people` in the order of `Guard.people`. With the seed everybody makes the same ground. */
export type HouseLaid = { type: 'house_laid'; round: number; level: number; seed: number; people: { seat: string; name?: string; look?: string | null; mates: readonly Mate[] }[] }
/** Lists of numbers by houseState.ts. */
export type HouseState = {
  type: 'house_state'; round: number; tick: number; phase: Phase; light: number; news: number
  /** turn, sent, wait, fallen, score, struck, through, blown, flood, washed, sinceWashed */
  now: number[]
  people: (number | string)[][]; foes: number[][]; posts: (number | string)[][]; shots: (number | string)[][]
  fires: number[][]; traps: number[][]; drops: number[][]; areas: number[][]
  /** Only on the maps that have them. */
  broth?: number[]; pads?: number[][]; lit?: number[]; nests?: number[]; culms?: number[]; lanterns?: number[][]
}
export type HouseEvent =
  | { type: 'house_joined'; code: string; seat: string }
  | HouseRoomEvent | HouseLaid | HouseState
  /** The seed of who is bitten in everybody's city. */
  | { type: 'house_lost'; round: number; level: number; seed: number }
  | { type: 'house_error'; code: HouseError }

const known = new Set<string>(friends.map(({ id }) => fighterOf(id)))
export function readBrought(value: unknown): Brought[] | null {
  if (!Array.isArray(value) || value.length > known.size) return null
  const seen = new Set<string>(), out: Brought[] = []
  for (const one of value) {
    const { id, hearts } = (one ?? {}) as { id?: unknown; hearts?: unknown }
    if (typeof id !== 'string' || !known.has(id) || seen.has(id) || hearts !== 1 && hearts !== 2 && hearts !== 3) return null
    seen.add(id)
    out.push({ id: id as FighterId, hearts })
  }
  return out
}

const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0
const longEntry = 8192, longElse = 1024
export function parseHouseCommand(raw: string): HouseCommand | null {
  if (raw.length > longEntry) return null
  let value: Record<string, unknown>
  try { value = JSON.parse(raw) } catch { return null }
  if (!value || typeof value !== 'object') return null
  const { type, token, code, ticket, resume, round } = value
  if (type === 'house_create' || type === 'house_join') {
    const mates = readBrought(value.mates), { open } = value
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || !mates || !whole(open) || open < 1 || open > levels.length) return null
    const name = typeof value.name === 'string' ? normalizePlayerName(value.name) : ''
    const guest = { token, mates, open, name: isValidPlayerName(name) ? name : undefined, look: normalizePresenceLook(value.look) }
    if (type === 'house_create') return { type, ...guest }
    if (typeof code !== 'string' || !/^[A-Z0-9]{6}$/i.test(code) || [ticket, resume].some((id) => id !== undefined && !(typeof id === 'string' && id.length === 36))) return null
    return { type, code: code.toUpperCase(), ticket: ticket as string | undefined, resume: resume as string | undefined, ...guest }
  }
  if (raw.length > longElse) return null
  switch (type) {
    case 'house_level': return whole(value.level) ? { type, level: value.level } : null
    case 'house_ready': return typeof value.ready === 'boolean' ? { type, ready: value.ready } : null
    case 'house_start':
    case 'house_next': return whole(round) ? { type, round } : null
    case 'house_pose': {
      const { at, x, z, yaw } = value
      return whole(round) && whole(at) && [x, z, yaw].every(Number.isFinite) ? { type, round, at, x: x as number, z: z as number, yaw: yaw as number } : null
    }
    case 'house_do': {
      const { seq, what, id } = value
      if (!whole(round) || !whole(seq) || !houseDeeds.includes(what as HouseDeed) || what === 'pick' && !(typeof id === 'string' && known.has(id))) return null
      return { type, round, seq, what: what as HouseDeed, ...(what === 'pick' && { id: id as FighterId }) }
    }
    case 'house_leave': return { type }
  }
  return null
}
