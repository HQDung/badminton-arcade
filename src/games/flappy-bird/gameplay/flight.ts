// The rules of Flappy Bird: a bird that finds its own way from ring to ring; the player only flaps. Rings stand on posts in the sea. y is up. No DOM or Babylon.
import { coinIn } from './coins'

/** A ring stands upright; one flies through it along `yaw`, 0 being towards +z. */
export type Ring = { x: number; y: number; z: number; yaw: number }
export type Flight = {
  x: number; y: number; z: number; heading: number; vy: number
  score: number; /** Xu picked up. */ coins: number; /** The ring it flies to: those it went over the top of are behind it, without a point. */ next: number; time: number; rings: Ring[]
  state: 'ready' | 'flying' | 'over'; cause: 'rim' | 'sea' | null; /** The ring that was touched. */ hit: number | null
  /** Time not yet stepped, and where the row of random numbers is. */ rest: number; seed: number
}

export const gravity = 18, lift = 6.8
export const birdRadius = 0.44, ringRadius = 1.7, tube = 0.17
export const ahead = 8, startHeight = 4.5
/** The first ring stands far off: time to find the beat of the wings. */
export const runUp = 45
/** Between these the rings stand. */
const lowest = 3, highest = 13
/** How quickly it turns to the next ring. */
const eager = 8
const tick = 1 / 120, longest = 0.25

/** The first rings are all as easy; from here on it gets harder. */
export const easy = 10
/** How hard it is by the nth ring: 0 for the first ones, then ever nearer to 1. */
export const hardness = (n: number) => n <= easy ? 0 : (n - easy) / (n - easy + 15)
/** Metres a second on the way to the nth ring. */
export const speedAt = (n: number) => 9.5 + 4.5 * hardness(n)

function random(f: Flight): number {
  f.seed = (f.seed + 0x6d2b79f5) | 0
  let t = Math.imul(f.seed ^ (f.seed >>> 15), 1 | f.seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function addRing(f: Flight) {
  const last = f.rings.at(-1)
  if (!last) { f.rings.push({ x: 0, y: startHeight, z: runUp, yaw: 0 }); return }
  const hard = hardness(f.rings.length)
  // The way winds, but always comes round in the end: towards the sun, and away from it again.
  const round = -0.15 * f.rings.length, swing = (random(f) * 2 - 1) * (0.25 + 0.75 * hard)
  const bend = Math.max(-1, Math.min(1, swing + (round - last.yaw) * 0.3)), way = last.yaw + bend, gap = 16 - 3 * hard + random(f)
  // Every ring is a climb or a drop from the last, never more than there is time for.
  const least = 1.5 + 0.5 * hard, most = 3 + 1.2 * hard, rise = least + random(f) * (most - least), up = random(f) < 0.5
  // A bird that has just flapped falls late: when there is little time, drops are smaller than climbs.
  const drop = rise * (1 - 0.3 * hard)
  const y = last.y + (up ? last.y + rise <= highest ? rise : -drop : last.y - drop >= lowest ? -drop : rise)
  f.rings.push({ x: last.x + Math.sin(way) * gap, y, z: last.z + Math.cos(way) * gap, yaw: way })
}

export function createFlight(seed: number): Flight {
  const f: Flight = { x: 0, y: startHeight, z: 0, heading: 0, vy: 0, score: 0, coins: 0, next: 0, time: 0, rings: [], state: 'ready', cause: null, hit: null, rest: 0, seed: seed | 0 }
  while (f.rings.length < ahead) addRing(f)
  return f
}

export function flap(f: Flight) {
  if (f.state === 'over') return
  f.state = 'flying'
  f.vy = lift
}

/** Turns to the next ring by itself; in the last stretch it holds its course. */
function steer(f: Flight, { x, z }: Ring) {
  const dx = x - f.x, dz = z - f.z
  if (Math.hypot(dx, dz) < 1.5) return
  const off = Math.atan2(dx, dz) - f.heading
  f.heading += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-tick * eager))
}

function end(f: Flight, cause: 'rim' | 'sea', hit: number | null = null) {
  f.state = 'over'; f.cause = cause; f.hit = hit
}

function touches(f: Flight, { x, y, z, yaw }: Ring): boolean {
  const dx = f.x - x, dz = f.z - z
  const through = dx * Math.sin(yaw) + dz * Math.cos(yaw), side = dx * Math.cos(yaw) - dz * Math.sin(yaw), up = f.y - y
  const near = birdRadius + tube
  if (Math.hypot(Math.hypot(side, up) - ringRadius, through) < near) return true
  return up < -ringRadius && Math.hypot(dx, dz) < near
}

function step(f: Flight) {
  const next = f.rings[f.next], sin = Math.sin(next.yaw), cos = Math.cos(next.yaw)
  const was = (f.x - next.x) * sin + (f.z - next.z) * cos
  const pace = speedAt(f.next)
  steer(f, next)
  f.time += tick
  f.vy -= gravity * tick
  f.x += Math.sin(f.heading) * pace * tick
  f.z += Math.cos(f.heading) * pace * tick
  f.y += f.vy * tick
  if (f.y <= birdRadius) { f.y = birdRadius; end(f, 'sea'); return }
  for (let i = Math.max(0, f.next - 2); i < f.rings.length; i++) if (touches(f, f.rings[i])) { end(f, 'rim', i); return }
  const now = (f.x - next.x) * sin + (f.z - next.z) * cos
  if (was < 0 && now >= 0) {
    if (Math.hypot((f.x - next.x) * cos - (f.z - next.z) * sin, f.y - next.y) < ringRadius) { f.score++; f.coins += coinIn(f.next) }
    f.next++
    while (f.rings.length < f.next + ahead) addRing(f)
  }
}

/** Always in the same small steps, so that a slow phone plays the same game. */
export function stepFlight(f: Flight, seconds: number) {
  if (f.state !== 'flying') return
  f.rest += Math.min(longest, seconds)
  while (f.rest >= tick - 1e-9 && f.state === 'flying') { f.rest -= tick; step(f) }
}
