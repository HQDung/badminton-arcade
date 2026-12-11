// Pure Binh Minh Grand Prix track rules: a closed waypoint loop and helpers.
// No Babylon or DOM imports.

export type TrackPoint = { x: number; y: number; z: number }
export type TrackSample = TrackPoint & { yaw: number }

// The single Binh Minh Grand Prix loop. Start and finish share a dedicated
// yard in the west end of the wheelchair garden: the racers launch from the
// ground line heading east, seaward first, climb over the shop street, run
// north along the sea past the quay, then continue west over the sea north
// of the city (the backdrop peaks there stay below 11 m, well under the
// deck) before rolling over the lake, the sports ground and the west
// hairpin and descending back to the line from the south-west, so the
// finishing straight runs in the same eastward direction as the start. The
// plan view threads only open corridors (garden gates, the shop street, the
// sea edge and the north/south open land): every centreline sample stays at
// least ~2.8 m from a building footprint and clear of trees, stalls, hedges
// and mountain slopes, and there are no ground pillars anywhere for walkers
// to bump into. Over the city the deck rides at 12-20 m so the floating
// ribbon never blocks the walking view.
// y is the deck height in metres.
export const grandPrixPath: readonly TrackPoint[] = [
  { x: -58, z: 16.5, y: 0 },
  { x: -57, z: 23, y: 3 },
  { x: -52.5, z: 28.8, y: 4.8 },
  { x: -44, z: 29.5, y: 6.2 },
  { x: -36.5, z: 29.5, y: 6.6 },
  { x: -32.5, z: 40, y: 9 },
  { x: -32.5, z: 54, y: 11.5 },
  { x: -24, z: 90, y: 16 },
  { x: -58, z: 96, y: 20 },
  { x: -90, z: 86, y: 16 },
  { x: -128, z: 84, y: 20 },
  { x: -140, z: 74, y: 19 },
  { x: -156, z: 62, y: 15 },
  { x: -166, z: 54, y: 18 },
  { x: -168, z: 44, y: 19 },
  { x: -168, z: 32, y: 16.5 },
  { x: -163, z: 18, y: 12.5 },
  { x: -152, z: 4, y: 10 },
  { x: -144, z: -9, y: 12 },
  { x: -128, z: -9, y: 8 },
  { x: -116, z: -3, y: 11 },
  { x: -104, z: -8, y: 7.5 },
  { x: -92, z: -5, y: 6 },
  { x: -80, z: -1, y: 4 },
  { x: -71, z: 6, y: 4.5 },
  { x: -64, z: 15, y: 2.2 },
]

export function segmentLength(a: TrackPoint, b: TrackPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

// The shipped loop is driven and drawn through a corner-cut (Chaikin)
// smoothing of the waypoints, so hairpins become wide-radius arcs the
// chair can carve like a racing line instead of snapping heading at each
// vertex. Custom point sets in tests keep the raw polyline behaviour.
function chaikin(points: readonly TrackPoint[], iterations = 4): TrackPoint[] {
  // Smooth the plan view only; heights are then re-sampled from the raw
  // loop by arc-length fraction so roller peaks/valleys and the ground
  // start line keep their designed profile instead of being flattened.
  let pts: TrackPoint[] = points.map((p) => ({ ...p }))
  for (let iter = 0; iter < iterations; iter++) {
    const out: TrackPoint[] = []
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      out.push(
        { x: a.x * 0.75 + b.x * 0.25, y: a.y, z: a.z * 0.75 + b.z * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, y: a.y, z: a.z * 0.25 + b.z * 0.75 },
      )
    }
    pts = out
  }
  const planar = (a: TrackPoint, b: TrackPoint) => Math.hypot(b.x - a.x, b.z - a.z)
  const rawCum: number[] = [0]
  for (let i = 0; i < points.length; i++) rawCum.push(rawCum[i] + planar(points[i], points[(i + 1) % points.length]))
  const rawTotal = rawCum[rawCum.length - 1]
  let smoothTotal = 0
  const cum: number[] = [0]
  for (let i = 0; i < pts.length; i++) {
    smoothTotal += planar(pts[i], pts[(i + 1) % pts.length])
    cum.push(smoothTotal)
  }
  return pts.map((p, i) => {
    const target = (cum[i] / smoothTotal) * rawTotal
    let seg = 0
    while (seg < points.length - 1 && rawCum[seg + 1] < target) seg++
    const a = points[seg]
    const b = points[(seg + 1) % points.length]
    const segLen = rawCum[seg + 1] - rawCum[seg]
    const t = segLen > 0 ? Math.max(0, Math.min(1, (target - rawCum[seg]) / segLen)) : 0
    return { ...p, y: a.y + (b.y - a.y) * t }
  })
}

const smoothedCache = new WeakMap<readonly TrackPoint[], TrackPoint[]>()
function smoothedPoints(points: readonly TrackPoint[]): readonly TrackPoint[] {
  let pts = smoothedCache.get(points)
  if (!pts) {
    pts = chaikin(points)
    smoothedCache.set(points, pts)
  }
  return pts
}

function effectivePoints(points: readonly TrackPoint[]): readonly TrackPoint[] {
  return points === grandPrixPath ? smoothedPoints(points) : points
}

export function trackLength(points: readonly TrackPoint[] = grandPrixPath): number {
  const pts = effectivePoints(points)
  let total = 0
  for (let i = 0; i < pts.length; i++) total += segmentLength(pts[i], pts[(i + 1) % pts.length])
  return total
}

// Position at arc distance s, wrapping around the closed loop.
export function pointAt(s: number, incoming: readonly TrackPoint[] = grandPrixPath): TrackSample {
  const points = effectivePoints(incoming)
  const length = trackLength(incoming)
  const wrapped = length > 0 ? ((s % length) + length) % length : 0
  let walked = 0
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const dz = b.z - a.z
    const seg = Math.hypot(dx, dy, dz)
    if (walked + seg >= wrapped || i === points.length - 1) {
      const t = seg > 0 ? Math.max(0, Math.min(1, (wrapped - walked) / seg)) : 0
      return { x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t, yaw: Math.atan2(dx, dz) }
    }
    walked += seg
  }
  const first = points[0]
  return { x: first.x, y: first.y, z: first.z, yaw: 0 }
}

// Deck pitch at arc distance s (radians, positive nose-up on a climb), sampled
// a few metres either side so a waypoint kink cannot snap the chair.
export function pitchAt(s: number, points: readonly TrackPoint[] = grandPrixPath, span = 3): number {
  const behind = pointAt(s - span, points)
  const ahead = pointAt(s + span, points)
  const rise = ahead.y - behind.y
  const run = Math.hypot(ahead.x - behind.x, ahead.z - behind.z)
  return run > 0 ? Math.atan2(rise, run) : 0
}

export type SectorCheckpoint = { sector: number; at: number }

// Four evenly spaced sector checkpoints around the loop.
export function sectorCheckpoints(points: readonly TrackPoint[] = grandPrixPath, sectors = 4): SectorCheckpoint[] {
  const length = trackLength(points)
  return Array.from({ length: sectors }, (_, sector) => ({ sector, at: (length * sector) / sectors }))
}

// Which sector a wrapped arc distance is in, for lap/sector timing.
export function sectorAt(s: number, points: readonly TrackPoint[] = grandPrixPath, sectors = 4): number {
  const length = trackLength(points)
  if (length <= 0) return 0
  const wrapped = ((s % length) + length) % length
  return Math.min(sectors - 1, Math.floor((wrapped / length) * sectors))
}

// Speed multiplier from a height change over one step: downhill is faster,
// uphill slower, flat unchanged. Clamped so the car never stops or flies.
export function slopeFactor(deltaY: number, perMetre = 0.12): number {
  return Math.max(0.6, Math.min(1.5, 1 - deltaY * perMetre))
}

// Signed shortest turn between two tangents, wrapped to [-pi, pi].
export function turnDelta(fromYaw: number, toYaw: number): number {
  const delta = toYaw - fromYaw
  return Math.atan2(Math.sin(delta), Math.cos(delta))
}

// Lateral offset after one driving step: the street turning under a racer that
// keeps going straight pushes it to the outside of the bend, while steering
// pulls it back to the middle. Positive `lat` is the racer's right.
// The polyline track turns at whole corner in a single frame, so `kick` is the
// metres pushed per radian of corner: keep it small (0.18) so a corner needs a
// short counter-steer, not a perfect one. With 0.55 a hairpin threw the chair
// 0.8 m aside in one frame and an untouched race ended after ~3 s.
// Both effects scale with speed: a moving chair that is still cannot slide
// sideways, so holding a direction at the start line no longer ends the
// race at once. One exception: a chair stopped on the edge (see
// edgeTargetFactor) still answers an inward steer, so the player can always
// pull back in and restart.
export function driftLat(lat: number, turn: number, steer: number, dt: number, speed = 12, kick = 0.18, steerRate = 3): number {
  const escaping = Math.abs(lat) > streetHalfWidth - 0.6 && steer !== 0 && Math.sign(steer) === -Math.sign(lat)
  const pace = escaping ? Math.max(0.4, Math.min(1, speed / 12)) : Math.max(0, Math.min(1, speed / 12))
  return lat - turn * kick * pace + steer * steerRate * dt * pace
}

// Seconds left for a racer at `total`/`speed` to finish, following the same
// slope rule as the live NPC drivers. Used to project the bots' result order
// when the player is knocked out.
export function finishEta(total: number, speed: number, raceDistance: number, baseSpeed: number, points: readonly TrackPoint[] = grandPrixPath, step = 0.25): number {
  let travelled = total
  let t = 0
  while (travelled < raceDistance && t < 600) {
    const slope = slopeFactor(pointAt(travelled + 3, points).y - pointAt(travelled, points).y)
    speed += (baseSpeed * slope - speed) * Math.min(1, step * 3)
    travelled += speed * step
    t += step
  }
  return t
}

// The racing ribbon is about 3 m wide, so a racer's centre line leaves the
// street once its lateral offset passes 1.5 m from the track centre.
export const streetHalfWidth = 1.5

export function offStreet(lat: number, halfWidth = streetHalfWidth): boolean {
  return Math.abs(lat) > halfWidth
}

// Stuck-on-the-edge state: touching the edge line sticks the chair there
// (the driver controls the speed, forced to zero while stuck) until the
// player steers back well inside the street. Nothing auto-steers the chair
// back in, and hitting the edge never ends the race.
export function nextEdgeStuck(lat: number, steer: number, stuck: boolean, halfWidth = streetHalfWidth): boolean {
  if (!stuck) return Math.abs(lat) >= halfWidth - 1e-6
  return Math.abs(lat) > halfWidth - 0.6 || steer === 0 || Math.sign(steer) === Math.sign(lat)
}

// Frame-rate independent easing of a heading toward its target along the
// shortest turn, for smoothing the chase camera through track corners.
export function approachYaw(current: number, target: number, dt: number, rate = 4.5): number {
  if (dt <= 0) return current
  return current + turnDelta(current, target) * (1 - Math.exp(-dt * rate))
}

// Boulders sitting on the racing line: hitting one stops the chair dead
// until the player steers around it. Offsets alternate sides (with the odd
// centred rock) so every lap demands a few overtakes. Positions are lap
// fractions so they stay spread out if the loop is ever edited.
export type RockObstacle = { s: number; lat: number }

export function rockObstacles(points: readonly TrackPoint[] = grandPrixPath): RockObstacle[] {
  const length = trackLength(points)
  const lats = [-0.8, 0.85, -0.85, 0, 0.8, -0.8, 0.85, 0, -0.85, 0.8, -0.85]
  return lats.map((lat, i) => ({ s: length * (0.07 + 0.08 * i), lat }))
}

// Is a racer at wrapped lap distance `wrappedS` and lateral offset `lat`
// inside a rock's footprint? Longitudinal window is the rock depth plus
// the chair length; lateral window is rock half-width plus chair half.
export function rockBlocks(wrappedS: number, lat: number, rocks: readonly RockObstacle[], lapLength: number): boolean {
  for (const rock of rocks) {
    const ds = (((wrappedS - rock.s) % lapLength) + lapLength * 1.5) % lapLength - lapLength / 2
    if (Math.abs(ds) < 1.05 && Math.abs(lat - rock.lat) < 0.95) return true
  }
  return false
}

export function racePrize(place: number): number {
  if (place === 1) return 30
  if (place === 2) return 15
  if (place === 3) return 5
  return 2
}

// Total payout: placement prize plus the coins picked up during the race.
export function raceReward(place: number, coins: number): number {
  return racePrize(place) + Math.max(0, Math.floor(coins))
}

export type GrandPrixBest = { lap: number; total: number }

const bestKey = 'badminton-arcade.gp-best'

export function parseBestTime(raw: string | null | undefined): GrandPrixBest | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<GrandPrixBest>
    if (typeof value.lap !== 'number' || typeof value.total !== 'number') return null
    if (!Number.isFinite(value.lap) || !Number.isFinite(value.total)) return null
    return { lap: Math.max(0, value.lap), total: Math.max(0, value.total) }
  } catch {
    return null
  }
}

export function serializeBestTime(best: GrandPrixBest): string {
  return JSON.stringify({ lap: Math.max(0, best.lap), total: Math.max(0, best.total) })
}

export function formatBestTime(best: GrandPrixBest | null): string {
  if (!best) return ''
  const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`
  return `Vòng ${mmss(best.lap)} · Tổng ${mmss(best.total)}`
}

export const grandPrixBestKey = bestKey
