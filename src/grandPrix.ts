// Pure Binh Minh Grand Prix track rules: a closed waypoint loop and helpers.
// No Babylon or DOM imports.

export type TrackPoint = { x: number; y: number; z: number }
export type TrackSample = TrackPoint & { yaw: number }

// The single Binh Minh Grand Prix loop. It starts on the ground at the garden
// start line (heading north through the garden gate), climbs steadily into the
// sky, then rolls up and down like a roller coaster over the lake, the sports
// ground and the west hairpin before descending back to the start. The plan
// view threads only open corridors (garden gates, the shop street, the east
// lane, the north and south open land): every centreline sample stays at
// least ~2.8 m from a building footprint and clear of trees, stalls and
// hedges, and no pillar lands on a building, stall, hedge or the stage.
// y is the deck height in metres.
export const grandPrixPath: readonly TrackPoint[] = [
  { x: -58.2, z: 17, y: 0 },
  { x: -58.25, z: 22.6, y: 1.9 },
  { x: -53, z: 28.5, y: 2.6 },
  { x: -44, z: 29.5, y: 3.8 },
  { x: -36.5, z: 29.5, y: 4.8 },
  { x: -35.5, z: 42, y: 7 },
  { x: -35.5, z: 52, y: 9.2 },
  { x: -34, z: 64, y: 12 },
  { x: -44, z: 70, y: 15 },
  { x: -58, z: 66, y: 12.5 },
  { x: -72, z: 68, y: 16 },
  { x: -85, z: 63, y: 12.5 },
  { x: -99, z: 66, y: 14 },
  { x: -110, z: 72, y: 17 },
  { x: -126, z: 60, y: 14 },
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
  { x: -70, z: 4, y: 5 },
  { x: -66, z: -3, y: 5 },
  { x: -58.2, z: 10.2, y: 2.2 },
]

export function segmentLength(a: TrackPoint, b: TrackPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

export function trackLength(points: readonly TrackPoint[] = grandPrixPath): number {
  let total = 0
  for (let i = 0; i < points.length; i++) total += segmentLength(points[i], points[(i + 1) % points.length])
  return total
}

// Position at arc distance s, wrapping around the closed loop.
export function pointAt(s: number, points: readonly TrackPoint[] = grandPrixPath): TrackSample {
  const length = trackLength(points)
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
// Both effects scale with speed: a chair that is still cannot slide sideways,
// so holding a direction at the start line no longer ends the race at once.
export function driftLat(lat: number, turn: number, steer: number, dt: number, speed = 12, kick = 0.18, steerRate = 2.2): number {
  const pace = Math.max(0, Math.min(1, speed / 12))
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
