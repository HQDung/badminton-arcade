// Track registry and the elevated second circuit: "Sky Serpent" / "Rồng Mây".
// Pure data & math (no Babylon or DOM imports).
//
// Sky Serpent flies high above the city and north bay (y in [24, 62] m) so it
// never intersects any building, tree, or terrain. It is built for non-stop
// drift chains, banking corners, a dramatic ascending Twin Mega-Helix, a
// high-altitude swallow-kite glide gap, a smooth 360-degree barrel roll, and
// a triple-wave roller coaster ("Sóng Mây").
import {
  grandPrixPath,
  pointAt,
  registerSmoothedPath,
  rollAt,
  trackLength,
  turnDelta,
  type TrackPoint,
  type TrackSample,
} from './grandPrix.ts'

export type RaceTrackId = 'city' | 'skySerpent'
export const RACE_TRACK_IDS: readonly RaceTrackId[] = ['city', 'skySerpent']

// Twin Mega-Helix: 1 clean ascending turn rising 25 m above the north bay
// with zero self-intersection: enters from the west-south side, exits high to the north-west.
const megaHelix: TrackPoint[] = (() => {
  const pts: TrackPoint[] = []
  const cx = 30
  const cz = 132
  const steps = 32
  const turns = 1.0
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Enter at angle 1.5*PI (south edge: 30, 108) heading east, circle CCW, exit high heading east->north-west.
    const ang = -Math.PI / 2 + t * Math.PI * 2 * turns
    const r = 24 - 4 * t
    const y = 31 + 25 * t
    pts.push({ x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r, y })
  }
  return pts
})()

export const skySerpentPath: readonly TrackPoint[] = [
  // 1. Sky Launch Straight (above the arena, heading north).
  { x: -54, z: 48, y: 26 },
  { x: -54, z: 62, y: 26 },
  { x: -54, z: 76, y: 26.5 },
  // 2. Double Banked S-Chicane (4 sweeping drift corners over the bay).
  { x: -48, z: 92, y: 27.5 },
  { x: -34, z: 100, y: 28.5 },
  { x: -20, z: 94, y: 29.0 },
  { x: -10, z: 82, y: 29.5 },
  { x: 4, z: 78, y: 30.0 },
  { x: 18, z: 84, y: 30.5 },
  { x: 24, z: 98, y: 30.8 },
  // 3. Mega-Helix Climb (y = 31 -> 56 m, 25 m vertical clearance over entry!).
  ...megaHelix,
  // 4. Summit Launch Lip & Sky-Dive Plunge (kite glide gap + zero-G barrel roll).
  { x: 46, z: 118, y: 56.5 },
  { x: 48, z: 142, y: 55.0 },
  { x: 38, z: 166, y: 50.0 },
  { x: 16, z: 180, y: 44.5 },
  { x: -10, z: 184, y: 39.0 },
  { x: -38, z: 182, y: 34.0 },
  { x: -64, z: 176, y: 30.5 },
  { x: -86, z: 164, y: 28.5 },
  { x: -104, z: 146, y: 28.0 },
  // 5. Triple-Wave Roller Coaster ("Sóng Mây", sweeping south along the west bay).
  { x: -116, z: 126, y: 37.0 },
  { x: -118, z: 106, y: 28.0 },
  { x: -114, z: 86, y: 39.0 },
  { x: -106, z: 68, y: 27.5 },
  { x: -96, z: 52, y: 37.0 },
  { x: -86, z: 39, y: 27.0 },
  // 6. Final Banked Dragon Hairpin returning straight into the Sky Launch Gate.
  { x: -74, z: 32, y: 26.2 },
  { x: -62, z: 34, y: 26.0 },
  { x: -55.5, z: 40, y: 26.0 },
]

registerSmoothedPath(skySerpentPath)

const rollBehind: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const rollAhead: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
let serpentStunt: { flipStart: number; flipEnd: number } | undefined

function findNearestS(points: readonly TrackPoint[], x: number, z: number): number {
  let best = 0
  let bestDist = Infinity
  const len = trackLength(points)
  const sample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
  for (let s = 0; s < len; s += 1) {
    pointAt(s, points, sample)
    const d = Math.hypot(sample.x - x, sample.z - z)
    if (d < bestDist) {
      bestDist = d
      best = s
    }
  }
  return best
}

/**
 * Dynamic banking for Sky Serpent: leans smoothly into every turn (up to +-0.42 rad)
 * and performs a graceful 360-degree barrel roll along the west sky-dive plunge.
 */
export function skySerpentRollAt(s: number): number {
  const len = trackLength(skySerpentPath)
  const at = ((s % len) + len) % len
  serpentStunt ??= {
    flipStart: findNearestS(skySerpentPath, -10, 184),
    flipEnd: findNearestS(skySerpentPath, -86, 164),
  }
  if (at > serpentStunt.flipStart && at < serpentStunt.flipEnd) {
    const t = (at - serpentStunt.flipStart) / (serpentStunt.flipEnd - serpentStunt.flipStart)
    const ease = 0.2
    const rate = 1 / (1 - ease)
    const turned = t < ease ? (rate * t * t) / (2 * ease)
      : t > 1 - ease ? 1 - (rate * (1 - t) * (1 - t)) / (2 * ease)
        : rate * (t - ease / 2)
    return Math.PI * 2 * turned
  }
  const behind = pointAt(at - 10, skySerpentPath, rollBehind)
  const ahead = pointAt(at + 10, skySerpentPath, rollAhead)
  const curve = turnDelta(behind.yaw, ahead.yaw)
  return Math.max(-0.26, Math.min(0.26, -curve * 0.42))
}

export function trackPathFor(id: RaceTrackId = 'city'): readonly TrackPoint[] {
  return id === 'skySerpent' ? skySerpentPath : grandPrixPath
}

export function trackRollFor(id: RaceTrackId = 'city'): (s: number) => number {
  return id === 'skySerpent' ? skySerpentRollAt : (s: number) => rollAt(s)
}
