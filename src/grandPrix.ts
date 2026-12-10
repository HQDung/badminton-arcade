// Pure Binh Minh Grand Prix track rules: a closed waypoint loop and helpers.
// No Babylon or DOM imports.

export type TrackPoint = { x: number; y: number; z: number }
export type TrackSample = TrackPoint & { yaw: number }

// A long loop across the city: garden/square start straight, sky bridges on the
// west and north, a hairpin at the far west, downhill south avenue and a
// food-street straight back. y is the deck height in metres.
export const grandPrixPath: readonly TrackPoint[] = [
  { x: -58, z: 20, y: 0 },
  { x: -45, z: 30, y: 0 },
  { x: -38, z: 45, y: 0 },
  { x: -60, z: 60, y: 0 },
  { x: -100, z: 66, y: 1 },
  { x: -140, z: 62, y: 3 },
  { x: -166, z: 50, y: 5 },
  { x: -168, z: 20, y: 6 },
  { x: -160, z: -2, y: 5 },
  { x: -120, z: -8, y: 3 },
  { x: -80, z: -6, y: 1 },
  { x: -50, z: 4, y: 0 },
  { x: -40, z: 20, y: 0 },
  { x: -44, z: 40, y: 0 },
  { x: -56, z: 56, y: 1 },
  { x: -80, z: 58, y: 3 },
  { x: -100, z: 40, y: 4 },
  { x: -70, z: 26, y: 2 },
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

export function racePrize(place: number): number {
  if (place === 1) return 30
  if (place === 2) return 15
  if (place === 3) return 5
  return 2
}
