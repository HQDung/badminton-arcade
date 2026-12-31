// Pure Binh Minh Grand Prix track rules: a closed waypoint loop and helpers.
// No Babylon or DOM imports.

export type TrackPoint = { x: number; y: number; z: number }
export type TrackSample = TrackPoint & { yaw: number }

// A single wide turn of corkscrew over the sea, climbing 15 m (two turns
// made the lap drag). The helix is centred on the
// one low mountain cone kept from the backdrop (walkway.ts, height 15):
// the ribbon circles it at radius 20 -> 15 m, well above the cone, so the
// mountain sits inside the spiral as scenery; the exit leaves heading
// east, ready for the long sea run and the dive.
const skySpiral: TrackPoint[] = (() => {
  const pts: TrackPoint[] = []
  const turns = 1
  const steps = 24
  const cx = -120
  const cz = 96
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const ang = -Math.PI / 2 + t * Math.PI * 2 * turns
    const r = 20 - 5 * t
    pts.push({ x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r, y: 19 + 15 * t })
  }
  return pts
})()

// Sea level in walkway.ts: shipDeckY (0.74) + shipWaterline (-2.84).
// The home straight dives below this line onto the seabed track.
export const SEA_Y = -2.1

// Seabed sand bed under the underwater ribbon (built in city.ts): a flat
// block whose top sits 5.075 m below the surface. The deck rides ~1 m
// above it on the flat stretch. The bed now spans the whole exploration
// loop: from the dive east of the northern mountain island (x~48,
// z~98) west and south to the return run (z~44).
export const SEABED_RECT = { x0: -66, x1: 52, z0: 40, z1: 104 }
export const SEABED_TOP = SEA_Y - 5.075

// Stepped beach ramp on the east shoreline where the track climbs out of
// the sea: the natural land plate ends in a vertical quay at x=-36.4
// (top y=0), so a sand embankment is built from the seabed toe east of
// the quay up to the land top. Its corridor (x -36.4..-19, z 52..60)
// rises 7.175 m over 17.4 m (about 23 degrees); the deck follows it
// 0.55 m above the surface and breaks the waterline over the submerged
// ramp within ~1.5 m of the emerged beach head.
export const BEACH_RAMP = { x0: -36.4, x1: -19, z0: 52, z1: 60 }

export function beachRampY(x: number): number {
  const t = Math.max(0, Math.min(1, (BEACH_RAMP.x1 - x) / (BEACH_RAMP.x1 - BEACH_RAMP.x0)))
  return SEABED_TOP + t * (0 - SEABED_TOP)
}

// x where the ramp surface emerges through the waterline.
export const BEACH_RAMP_EMERGE_X = BEACH_RAMP.x1 - ((SEA_Y - SEABED_TOP) / (0 - SEABED_TOP)) * (BEACH_RAMP.x1 - BEACH_RAMP.x0)

// Oval arena (city.ts): bowl floor ellipse inside a wider foundation
// ellipse; tops are the cylinder top heights in city.ts.
// The bowl hugs the start/finish loop below, so most of the plot stays open ground.
export const ARENA = { x: -53.2, z: 54, floorRx: 10, floorRz: 12.4, foundationRx: 12.7, foundationRz: 15.2, floorTop: 0.02, foundationTop: -0.05 }

// Arena surface height at a point (floor top inside the bowl ellipse,
// foundation top inside the foundation ellipse), or -Infinity outside.
export function arenaSurfaceAt(x: number, z: number): number {
  const dx = x - ARENA.x
  const dz = z - ARENA.z
  if ((dx / ARENA.floorRx) ** 2 + (dz / ARENA.floorRz) ** 2 <= 1) return ARENA.floorTop
  if ((dx / ARENA.foundationRx) ** 2 + (dz / ARENA.foundationRz) ** 2 <= 1) return ARENA.foundationTop
  return -Infinity
}

// Approximate distance from a point to the foundation ellipse boundary
// (radial approximation; 0 inside).
export function arenaDistanceAt(x: number, z: number): number {
  const dx = x - ARENA.x
  const dz = z - ARENA.z
  const d = Math.hypot(dx, dz)
  if (d === 0) return 0
  const cos = dx / d
  const sin = dz / d
  const boundary = (ARENA.foundationRx * ARENA.foundationRz) / Math.hypot(ARENA.foundationRz * cos, ARENA.foundationRx * sin)
  return Math.max(0, d - boundary)
}

export type TrackTerrain = {
  groundHeight: (x: number, z: number) => number
  isWaterColumn: (x: number, z: number) => boolean
  distanceToLand: (x: number, z: number) => number
}

export type TrackValidationError = {
  kind: 'solid' | 'clearance' | 'underwater-land' | 'surface-crossing' | 'grade'
  s: number
  x: number
  y: number
  z: number
  message: string
}

// Samples the driven ribbon (pointAt, so the shipped loop is checked as
// actually driven/drawn) every <= step metres across the road width and
// the car height, and verifies the shoreline rules:
// - no sample is inside a solid (below the terrain surface);
// - below sea level the deck keeps `clearance` above the seabed/ramp,
//   and every below-sea sample sits in a water column (never under land);
// - every waterline crossing is in a water cell within 3 m of land;
// - on the low shore stretch (y < shoreY) the grade stays within
//   maxGradeDeg. On land the deck may rest on the roadbed/floor
//   (deckBottom >= ground - roadbedTolerance); the clearance rule uses
//   the terrain surface, which the beach ramp provides on the climb-out.
export function validateTrackPath(
  points: readonly TrackPoint[],
  terrain: TrackTerrain,
  seaLevel: number = SEA_Y,
  opts: { step?: number; halfWidth?: number; clearance?: number; maxGradeDeg?: number; shoreY?: number; carHeight?: number } = {},
): TrackValidationError[] {
  const requestedStep = opts.step ?? 0.25
  const step = Number.isFinite(requestedStep) && requestedStep > 0 ? Math.min(0.25, requestedStep) : 0.25
  const halfWidth = opts.halfWidth ?? streetHalfWidth
  const clearance = opts.clearance ?? 0.35
  const maxGrade = ((opts.maxGradeDeg ?? 30) * Math.PI) / 180
  const shoreY = opts.shoreY ?? 2
  const carHeight = opts.carHeight ?? 1.2
  const deckHalf = 0.09
  const errors: TrackValidationError[] = []
  const length = trackLength(points)
  const laterals = [-halfWidth, -halfWidth / 2, 0, halfWidth / 2, halfWidth]
  const heights = [0, carHeight / 2, carHeight]
  let prev: TrackSample | null = null
  for (let s = 0; s <= length; s += step) {
    const p = pointAt(s, points)
    const deckBottom = p.y - deckHalf
    for (const lat of laterals) {
      const x = p.x + Math.cos(p.yaw) * lat
      const z = p.z - Math.sin(p.yaw) * lat
      const ground = terrain.groundHeight(x, z)
      for (const h of heights) {
        // Car-height samples stand on the deck top; the slab itself may
        // rest on the roadbed where the ribbon runs on the ground.
        const y = p.y + deckHalf + h
        if (y < ground - 1e-6) {
          errors.push({ kind: 'solid', s, x, y, z, message: `sample inside terrain at s=${s.toFixed(1)} (${x.toFixed(1)},${y.toFixed(2)},${z.toFixed(1)}) ground=${ground.toFixed(2)}` })
        }
      }
      const centreGround = terrain.groundHeight(p.x, p.z)
      if (lat === 0) {
        if (p.y < seaLevel) {
          if (!terrain.isWaterColumn(p.x, p.z)) {
            errors.push({ kind: 'underwater-land', s, x: p.x, y: p.y, z: p.z, message: `below sea level under land at s=${s.toFixed(1)} (${p.x.toFixed(1)},${p.z.toFixed(1)}) ground=${centreGround.toFixed(2)}` })
          }
          if (deckBottom < centreGround + clearance - 1e-6) {
            errors.push({ kind: 'clearance', s, x: p.x, y: p.y, z: p.z, message: `seabed clearance ${(deckBottom - centreGround).toFixed(2)}m < ${clearance}m at s=${s.toFixed(1)}` })
          }
        } else if (centreGround >= seaLevel && deckBottom < centreGround - 0.12) {
          errors.push({ kind: 'clearance', s, x: p.x, y: p.y, z: p.z, message: `deck below roadbed at s=${s.toFixed(1)} (${p.x.toFixed(1)},${p.z.toFixed(1)})` })
        }
      }
    }
    if (prev && Math.max(prev.y, p.y) < shoreY && Math.abs(pitchAt(s, points, 1.5)) > maxGrade) {
      errors.push({ kind: 'grade', s, x: p.x, y: p.y, z: p.z, message: `shore grade ${((Math.abs(pitchAt(s, points, 1.5)) * 180) / Math.PI).toFixed(1)}deg exceeds ${((maxGrade * 180) / Math.PI).toFixed(0)}deg at s=${s.toFixed(1)}` })
    }
    if (prev && (prev.y - seaLevel) * (p.y - seaLevel) < 0) {
      const t = (seaLevel - prev.y) / (p.y - prev.y)
      const cx = prev.x + (p.x - prev.x) * t
      const cz = prev.z + (p.z - prev.z) * t
      if (!terrain.isWaterColumn(cx, cz)) {
        errors.push({ kind: 'surface-crossing', s, x: cx, y: seaLevel, z: cz, message: `waterline crossing not in water at (${cx.toFixed(1)},${cz.toFixed(1)})` })
      } else if (terrain.distanceToLand(cx, cz) > 3 + 1e-6) {
        errors.push({ kind: 'surface-crossing', s, x: cx, y: seaLevel, z: cz, message: `waterline crossing ${terrain.distanceToLand(cx, cz).toFixed(1)}m from land (>3m) at (${cx.toFixed(1)},${cz.toFixed(1)})` })
      }
    }
    prev = p
  }
  return errors
}

// The single Binh Minh Grand Prix loop. It begins and ends at the circular
// arena on the former apartment land between the nursing home and the
// grocery, in the middle of the city district (not out at sea), entered
// through a main gate on its south side square-on to the main street.
// Racers leave from the start line on the far (north) side of the arena
// heading north, sweep east over the shore, north over the city, west
// down the shop street, cross the square and the old garden site, circle
// the whole city on the sky ribbon - over the back lane, the west park
// and the pier - climb one turn of the sky spiral over the sea, then drop
// straight into it just west of the northern mountain island (bank left,
// bank right, barrel roll), loop the seabed and climb out at the beach
// ramp. The homecoming enters the arena from the east (left of the main
// gate) on its own arrival line, crosses the arena floor and curves north
// to close the loop at the start line. So the finish always arrives from
// the sea, never across the roofs of the city, while the middle of the
// lap is the sightseeing pass over the city.
// The plan view threads only open corridors; every centreline sample clears
// the buildings, houses, trees and mountain slopes checked in
// grandPrixLand.test.ts.
// y is the deck height in metres.
export const grandPrixPath: readonly TrackPoint[] = [
  // Start line inside the arena on the far (north) side from the main
  // gate, heading north out of the arena, then east over the shore and
  // south along the east side toward the shop street.
  { x: -54, z: 62, y: 0 },
  { x: -53.5, z: 66, y: 0.5 },
  { x: -52, z: 70, y: 1.3 },
  { x: -49.5, z: 72.5, y: 2.2 },
  { x: -46, z: 74, y: 3.2 },
  { x: -42.5, z: 73.5, y: 4.2 },
  { x: -39.5, z: 70.5, y: 5.2 },
  { x: -36, z: 64, y: 6.0 },
  { x: -34.5, z: 58, y: 7.3 },
  { x: -34, z: 52, y: 8.6 },
  { x: -34.5, z: 46, y: 9.6 },
  { x: -36, z: 40, y: 10.4 },
  { x: -37, z: 35, y: 10.8 },
  { x: -37.4, z: 33, y: 10.7 },
  { x: -38.2, z: 31.2, y: 10.5 },
  { x: -39.8, z: 30, y: 10.7 },
  // Shop street, heading west between the shops and the square.
  { x: -42, z: 29.6, y: 11.2 },
  { x: -44, z: 28.8, y: 11.8 },
  { x: -48, z: 28, y: 12.6 },
  { x: -52, z: 27, y: 13.2 },
  { x: -56, z: 25.6, y: 13.8 },
  // Across the square and the paved old-garden site, then the back lane.
  { x: -58.5, z: 24.5, y: 14.4 },
  { x: -59.5, z: 21.5, y: 14.5 },
  { x: -60.5, z: 18.5, y: 14.4 },
  { x: -62, z: 16, y: 14.8 },
  { x: -64, z: 14, y: 15.4 },
  { x: -67, z: 12.5, y: 16.0 },
  { x: -70, z: 11.4, y: 16.4 },
  { x: -73, z: 10.6, y: 16.8 },
  { x: -76, z: 10.2, y: 17.2 },
  // Sweep north-west over the park and the west district, hugging the south
  // edge of the homes row so the ribbon passes north of Casilô's approved
  // parcel (x -136.5..-108.5, z 12..26) instead of slicing through it.
  { x: -84, z: 9, y: 17.6 },
  { x: -93, z: 15.5, y: 17.2 },
  { x: -103, z: 26.5, y: 17.0 },
  { x: -113, z: 31.5, y: 17.0 },
  { x: -122, z: 33.25, y: 17.2 },
  { x: -130, z: 35, y: 16.5 },
  // Roller-coaster crests and troughs on the west skyline.
  { x: -138, z: 43, y: 10.8 },
  { x: -144, z: 53, y: 14.5 },
  { x: -147, z: 63, y: 10.0 },
  { x: -146, z: 73, y: 14.2 },
  { x: -142, z: 81, y: 17.0 },
  { x: -134, z: 83, y: 19.0 },
  { x: -126, z: 82, y: 20.0 },
  ...skySpiral,
  // Stunt drop: straight off the spiral the ribbon falls east (bank left,
  // bank right, barrel roll: rollAt) and dives just off the west edge of the
  // northern mountain island, so no above-sea sample flies over the water
  // south of the island and the frontal mountain view stays clear.
  // A wide, gentle sweep north first: room for a slow bank each way.
  { x: -109, z: 85, y: 32 },
  { x: -99, z: 94, y: 29.5 },
  { x: -96, z: 108, y: 27 },
  { x: -96, z: 124, y: 24.5 },
  { x: -94, z: 140, y: 22 },
  // Over the top of the sweep and south again: a long, slow barrel roll.
  { x: -89, z: 154, y: 19.5 },
  { x: -79, z: 162, y: 17 },
  { x: -68, z: 159, y: 14.5 },
  { x: -62, z: 148, y: 12.5 },
  { x: -60, z: 133, y: 10 },
  { x: -60, z: 118, y: 7.5 },
  { x: -59.5, z: 105, y: 5 },
  { x: -59, z: 99, y: 3.2 },
  { x: -58.2, z: 92, y: 0 },
  { x: -58, z: 85, y: -3.1 },
  { x: -54, z: 82, y: -4.8 },
  // Seabed loop: east along the north side, a wide hairpin, then back west
  // to the beach ramp climb-out.
  { x: -44, z: 81.5, y: -5.8 },
  { x: -30, z: 81.5, y: -6.1 },
  { x: -10, z: 80, y: -6.1 },
  { x: 8, z: 79, y: -6.05 },
  { x: 22, z: 77, y: -6.0 },
  { x: 31, z: 73, y: -5.95 },
  { x: 35, z: 66, y: -5.85 },
  { x: 32, z: 59, y: -5.75 },
  { x: 24, z: 55, y: -5.65 },
  { x: 11, z: 53, y: -5.55 },
  { x: -2, z: 52, y: -5.4 },
  { x: -12, z: 52, y: -5.3 },
  { x: -19, z: 53, y: -5.05 },
  { x: -23, z: 55.5, y: -4.7 },
  // Seabed run west, then climb the stepped beach ramp (BEACH_RAMP below,
  // built in city.ts) at a steady ~23 degrees: the deck follows the ramp
  // surface 0.55 m above it, breaks the surface in the water just off the
  // emerged beach (~1.5 m from land), and reaches the land edge already
  // above the quay top. No below-sea sample is ever under land, and no
  // vertical climb from seabed to land remains.
  { x: -26, z: 56.2, y: -3.7 },
  { x: -28, z: 56.5, y: -2.9 },
  { x: -31, z: 56.3, y: -1.65 },
  { x: -34, z: 56.2, y: -0.4 },
  { x: -36.8, z: 56.6, y: 0.5 },
  // Enter the arena from the east (the left side seen from the main
  // gate) on the arrival line, sweep around the southern bowl floor, and
  // straighten north into a wide 6-box start/finish straight.
  { x: -40.0, z: 56.2, y: 0.5 },
  { x: -44.0, z: 54.2, y: 0.32 },
  { x: -47.2, z: 50.0, y: 0.18 },
  { x: -50.8, z: 46.2, y: 0.08 },
  { x: -55.4, z: 45.8, y: 0.04 },
  { x: -58.4, z: 49.0, y: 0.02 },
  { x: -57.2, z: 53.6, y: 0.02 },
  { x: -55.6, z: 57.8, y: 0.02 },
  { x: -54.5, z: 60.4, y: 0.01 },
]

function segmentLength(a: TrackPoint, b: TrackPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
}

// The shipped loop is driven and drawn through a corner-cut (Chaikin)
// smoothing of the waypoints, so hairpins become wide-radius arcs the
// chair can carve like a racing line instead of snapping heading at each
// vertex. Custom point sets in tests keep the raw polyline behaviour.
function chaikin(points: readonly TrackPoint[], iterations = 4): TrackPoint[] {
  // Smooth the plan view only; heights are re-sampled from the raw loop
  // so roller peaks/valleys and the ground start line keep their designed
  // profile instead of being flattened. Each smoothed point carries the
  // raw planar arc-length parameter of its parent segment through every
  // iteration (0.75/0.25 blends of the parents' parameters), so its
  // height is interpolated at its own lineage position on the raw loop.
  // (The previous whole-loop arc-length-fraction mapping lagged heights
  // behind the plan wherever corners concentrated the shortening —
  // metres of run on the sea descent — which put the driven deck below
  // the beach ramp surface and the waterline crossing far from shore.)
  const planar = (a: TrackPoint, b: TrackPoint) => Math.hypot(b.x - a.x, b.z - a.z)
  const rawCum: number[] = [0]
  for (let i = 0; i < points.length; i++) rawCum.push(rawCum[i] + planar(points[i], points[(i + 1) % points.length]))
  const rawTotal = rawCum[rawCum.length - 1]
  let items = points.map((p, i) => ({ x: p.x, z: p.z, param: rawCum[i] }))
  for (let iter = 0; iter < iterations; iter++) {
    const out: typeof items = []
    for (let i = 0; i < items.length; i++) {
      const a = items[i]
      const b = items[(i + 1) % items.length]
      const bParam = i === items.length - 1 ? rawTotal : b.param
      out.push(
        { x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25, param: a.param * 0.75 + bParam * 0.25 },
        { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75, param: a.param * 0.25 + bParam * 0.75 },
      )
    }
    items = out
  }
  return items.map((p) => {
    const target = Math.max(0, Math.min(rawTotal, p.param))
    let seg = 0
    while (seg < points.length - 1 && rawCum[seg + 1] < target) seg++
    const a = points[seg]
    const b = points[(seg + 1) % points.length]
    const segLen = rawCum[seg + 1] - rawCum[seg]
    const t = segLen > 0 ? Math.max(0, Math.min(1, (target - rawCum[seg]) / segLen)) : 0
    return { x: p.x, y: a.y + (b.y - a.y) * t, z: p.z }
  })
}

const smoothedSources = new WeakSet<readonly TrackPoint[]>()
export function registerSmoothedPath(points: readonly TrackPoint[]): void {
  smoothedSources.add(points)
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
  return points === grandPrixPath || smoothedSources.has(points) ? smoothedPoints(points) : points
}

// Loop length per source path. Recomputing the whole loop on every pointAt was
// the drive loop's hottest per-frame work; a path never changes once built.
const lengthCache = new WeakMap<readonly TrackPoint[], number>()

export function trackLength(points: readonly TrackPoint[] = grandPrixPath): number {
  const cached = lengthCache.get(points)
  if (cached !== undefined) return cached
  const pts = effectivePoints(points)
  let total = 0
  for (let i = 0; i < pts.length; i++) total += segmentLength(pts[i], pts[(i + 1) % pts.length])
  lengthCache.set(points, total)
  return total
}

type ArcTable = { cum: number[]; segs: number[] }
const arcCache = new WeakMap<readonly TrackPoint[], ArcTable>()

function arcTable(incoming: readonly TrackPoint[]): ArcTable {
  const cached = arcCache.get(incoming)
  if (cached) return cached
  const pts = effectivePoints(incoming)
  const cum: number[] = [0]
  const segs: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const seg = segmentLength(pts[i], pts[(i + 1) % pts.length])
    segs.push(seg)
    cum.push(cum[i] + seg)
  }
  const table = { cum, segs }
  arcCache.set(incoming, table)
  return table
}

function walkPointAt(points: readonly TrackPoint[], wrapped: number, out?: TrackSample): TrackSample {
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
      const x = a.x + dx * t
      const y = a.y + dy * t
      const z = a.z + dz * t
      const yaw = Math.atan2(dx, dz)
      if (out) { out.x = x; out.y = y; out.z = z; out.yaw = yaw; return out }
      return { x, y, z, yaw }
    }
    walked += seg
  }
  const first = points[0]
  if (out) { out.x = first.x; out.y = first.y; out.z = first.z; out.yaw = 0; return out }
  return { x: first.x, y: first.y, z: first.z, yaw: 0 }
}

// Position at arc distance s, wrapping around the closed loop. Pass a module
// scratch sample as `out` to keep the per-frame drive loop allocation-free.
export function pointAt(s: number, incoming: readonly TrackPoint[] = grandPrixPath, out?: TrackSample): TrackSample {
  const points = effectivePoints(incoming)
  const length = trackLength(incoming)
  const wrapped = length > 0 ? ((s % length) + length) % length : 0
  const { cum, segs } = arcTable(incoming)
  if (Number.isNaN(cum[cum.length - 1])) return walkPointAt(points, wrapped, out)
  let lo = 1
  let hi = cum.length - 1
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (cum[mid] >= wrapped) hi = mid
    else lo = mid + 1
  }
  const i = Math.max(0, lo - 1)
  const a = points[i]
  const b = points[(i + 1) % points.length]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  const seg = segs[i]
  const walked = cum[i]
  const t = seg > 0 ? Math.max(0, Math.min(1, (wrapped - walked) / seg)) : 0
  const x = a.x + dx * t
  const y = a.y + dy * t
  const z = a.z + dz * t
  const yaw = Math.atan2(dx, dz)
  if (out) { out.x = x; out.y = y; out.z = z; out.yaw = yaw; return out }
  return { x, y, z, yaw }
}

// Scratch samples for pitchAt, so the chase camera never allocates per frame.
const pitchBehind: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const pitchAhead: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }

// Deck pitch at arc distance s (radians, positive nose-up on a climb), sampled
// a few metres either side so a waypoint kink cannot snap the chair.
export function pitchAt(s: number, points: readonly TrackPoint[] = grandPrixPath, span = 3): number {
  const behind = pointAt(s - span, points, pitchBehind)
  const ahead = pointAt(s + span, points, pitchAhead)
  const rise = ahead.y - behind.y
  const run = Math.hypot(ahead.x - behind.x, ahead.z - behind.z)
  return run > 0 ? Math.atan2(rise, run) : 0
}

const camPeakSample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }

// Race camera chases the chair from behind and above, far enough that the
// chair and the wider 6.8 m road around it read on a phone screen.
export const raceCamBack = 6.8
export const raceCamHeight = 3.4
export const raceCamClearance = 1.6

// Race-only field of view: the walking camera swells to ~1.78 rad in portrait
// (102°), which shrinks the chair and fish-eyes the road. A race keeps the
// walking view in landscape and caps it in portrait, leaving a little headroom
// for the boost kick so the racing FOV never exceeds raceFovMax.
export const raceFovCap = 0.975
export const raceFovKickMax = 0.045
export const raceFovMax = 1.02
export function raceFov(walkFov: number, kick = 0): number {
  const capped = Math.min(walkFov, raceFovCap)
  const extra = Math.max(0, Math.min(raceFovKickMax, kick))
  return Math.min(raceFovMax, capped + extra)
}

// Allow extra room around the chair in narrow portrait and short landscape
// views. The wide framing also leaves room for rivals close behind the player.
export function raceChaseBack(aspect: number): number {
  const portrait = Math.min(1.32, Math.max(1, 0.64 / aspect))
  const wide = 1 + 0.40 * wideRaceFraming(aspect)
  return raceCamBack * Math.max(portrait, wide)
}

function wideRaceFraming(aspect: number): number {
  return Math.max(0, Math.min(1, (aspect - 1.6) / 0.56))
}

// Aim lower in short landscape frames so a close rival behind the chair
// stays in view while the road ahead still occupies the top of the frame.
export function raceChaseLookDrop(aspect: number): number {
  return 2.2 * wideRaceFraming(aspect)
}

// Race-camera height at arc distance s: normally chairY + height, but never
// below the highest deck point between the camera (dist behind the chair)
// and the chair, plus clearance. Without this, cresting a rise on the
// roller-coaster sections drops the camera behind the crest and the ribbon
// itself blocks the chair and the road ahead while diving away.
export function chaseCamY(
  s: number,
  dist: number,
  chairY: number,
  points: readonly TrackPoint[] = grandPrixPath,
  height = raceCamHeight,
  clearance = raceCamClearance,
): number {
  const behind = Math.max(0, dist)
  const steps = Math.max(1, Math.ceil(behind))
  let peak = -Infinity
  for (let i = 0; i <= steps; i++) {
    const y = pointAt(s - behind + (behind * i) / steps, points, camPeakSample).y
    if (y > peak) peak = y
  }
  return Math.max(chairY + height, peak + clearance)
}

// Opacity of the ocean surface plane while racing. The chase camera is far
// enough back to be above water while the chair is still under, for metres on
// the dive and much longer on the climb up the beach ramp, and the opaque plane
// would hide the chair and the road. So it is hidden whenever that is so (from
// below it is back-face culled anyway).
export function seaSurfaceAlpha(chairY: number, camY: number): number {
  return chairY < SEA_Y && camY >= SEA_Y ? 0 : 1
}

export type SectorCheckpoint = { sector: number; at: number }

// The race runs as a single section: one checkpoint at the start line and
// sectorAt always reports section 0. No sector timing splits the lap.
export function sectorCheckpoints(points: readonly TrackPoint[] = grandPrixPath, sectors = 1): SectorCheckpoint[] {
  const length = trackLength(points)
  return Array.from({ length: sectors }, (_, sector) => ({ sector, at: (length * sector) / sectors }))
}

// Which sector a wrapped arc distance is in, for lap/sector timing.
//
// A checkpoint's own distance must report its own sector, and it does not
// survive plain arithmetic: `at` is length * sector / sectors, so
// (at / length) * sectors lands a fraction of an ulp under the whole number
// (384.70681911595854 on a 769.41 m lap reads back as sector 0 of 2), and the
// ((s % length) + length) % length wrap spends another two bits of the same
// precision every time it runs, even for an s already inside the lap. Every
// sector boundary was therefore timed one sector late. Wrap without touching
// an in-range s, then treat a distance within `boundaryEpsilon` sectors of a
// boundary as sitting on it. The epsilon is a billionth of a sector (under a
// micrometre of arc here), far below the 0.25 m the track is sampled at.
// A non-finite distance reads as the start line rather than poisoning the HUD
// index, and `sectors = 0` still answers -1 (pinned by invariants.test.ts C17).
export function sectorAt(s: number, points: readonly TrackPoint[] = grandPrixPath, sectors = 1): number {
  const length = trackLength(points)
  if (length <= 0) return 0
  const wrapped = Number.isFinite(s) ? (s >= 0 && s < length ? s : ((s % length) + length) % length) : 0
  const scaled = (wrapped / length) * sectors
  const nearest = Math.round(scaled)
  const boundaryEpsilon = 1e-9
  const index = Math.abs(scaled - nearest) < boundaryEpsilon ? nearest : Math.floor(scaled)
  return Math.min(sectors - 1, index)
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
export function driftLat(lat: number, turn: number, steer: number, dt: number, speed = 12, kick = 0.18, steerRate = 3.6): number {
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

// The racing ribbon is 6.8 m wide, so a racer's centre line leaves the
// street once its lateral offset passes 3.4 m from the track centre.
export const streetHalfWidth = 3.4
export const startBeaconOffset = streetHalfWidth + 0.6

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
// fractions so they stay spread out if the loop is ever edited. None sits
// just past the splashdown (the view is still settling there) or across the
// kite glide corridor heading into the water (both wind lanes and center stay clear).
export const rockFreeAfterSplash = 20
export const rockFreeBeforeSplash = 24
export type RockObstacle = { s: number; lat: number }

export function rockObstacles(points: readonly TrackPoint[] = grandPrixPath): RockObstacle[] {
  const length = trackLength(points)
  const lats = [-1.2, 1.25, -1.25, 0, 1.2, -1.2, 1.25, 0, -1.25, 1.2, -1.25]
  const clearBeforeSplash = points === grandPrixPath
  const clearGlideCorridor = points === grandPrixPath || smoothedSources.has(points)
  let peakS = -1
  if (clearGlideCorridor) {
    let peakY = -Infinity
    for (let s = 0; s <= length; s += 1) {
      const y = pointAt(s, points).y
      if (y > peakY) {
        peakY = y
        peakS = s
      }
    }
  }
  return lats.map((lat, i) => ({ s: length * (0.07 + 0.08 * i), lat }))
    .filter(({ s }) => {
      const y = pointAt(s, points).y
      if (y < SEA_Y && pointAt(s - rockFreeAfterSplash, points).y >= SEA_Y) return false
      if (clearBeforeSplash && y >= SEA_Y && pointAt(s + rockFreeBeforeSplash, points).y < SEA_Y) return false
      // Keep the peak glider run-up, airborne gap, and touchdown deck 100% obstacle-free.
      if (peakS >= 0 && s >= peakS - 35 && s <= peakS + 102) return false
      return true
    })
}

// Is a racer at wrapped lap distance `wrappedS` and lateral offset `lat`
// inside a rock's footprint? Longitudinal window is the rock depth plus
// the chair length; lateral window is rock half-width plus chair half.
export function rockBlocks(wrappedS: number, lat: number, rocks: readonly RockObstacle[], lapLength: number): boolean {
  for (const rock of rocks) {
    const ds = (((wrappedS - rock.s) % lapLength) + lapLength * 1.5) % lapLength - lapLength / 2
    if (Math.abs(ds) < 1.0 && Math.abs(lat - rock.lat) < 0.9) return true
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

export type RaceOutcome = { seconds: number; place: number; total?: number; coins?: number; aborted?: boolean; failed?: boolean; failReason?: string }

// Placement payout awarded at race finish (pickups are paid live via the coin listener).
export function racePlacementPayout(result: RaceOutcome): number {
  if (result.aborted || result.failed || result.seconds <= 0) return 0
  return racePrize(result.place)
}

// A quit mid-lap and a failed walkway build are both aborted: the lobby still
// answers with place 1 and 0 seconds, but neither pays a placement prize nor
// records a 0-second best lap.
export function racePrizeFor(result: RaceOutcome): number {
  if (result.aborted || result.failed || result.seconds <= 0) return 0
  return raceReward(result.place, result.coins ?? 0)
}

export function raceRecorded(result: RaceOutcome): boolean {
  return !result.aborted && !result.failed && result.seconds > 0
}

// Countdown before the Grand Prix starts: whole seconds left (3, 2, 1),
// 0 once the chair may move.
export function countdownSeconds(remainingMs: number, stepMs = 1000): number {
  if (!(remainingMs > 0)) return 0
  return Math.ceil(remainingMs / stepMs)
}

// Touch stick during a race: pushing sideways steers (analog), pushing
// fully up boosts. Boost also stays on while either the keyboard or the
// stick is held.
export function raceStickControls(x: number, y: number): { steer: number; boost: boolean } {
  const steer = Math.max(-1, Math.min(1, Number.isFinite(x) ? x : 0))
  return { steer, boost: Number.isFinite(y) && y >= 0.8 }
}

// Free-driving touch stick mapping for mobile: sideways steers, up accelerates,
// down brakes/reverses, and full up still signals push-off/trick boost.
export function raceDriveControls(x: number, y: number): { steer: number; throttle: number; brake: number; boost: boolean } {
  const steer = Math.max(-1, Math.min(1, Number.isFinite(x) ? x : 0))
  const fy = Number.isFinite(y) ? y : 0
  const throttle = fy > 0.15 ? Math.max(0, Math.min(1, (fy - 0.15) / 0.65)) : 0
  const brake = fy < -0.15 ? Math.max(0, Math.min(1, (-fy - 0.15) / 0.65)) : 0
  return { steer, throttle, brake, boost: fy >= 0.8 }
}

export function boostHeld(keyDown: boolean, padDown: boolean): boolean {
  return keyDown || padDown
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

export function formatRaceClock(seconds: number): string {
  const value = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
  // Round to tenths first so 59.96 carries into 1:00.0 instead of 0:60.0.
  const tenths = Math.round(value * 10)
  const minutes = Math.floor(tenths / 600)
  const rest = tenths % 600
  return `${minutes}:${String(Math.floor(rest / 10)).padStart(2, '0')}.${rest % 10}`
}

export function formatBestTime(best: GrandPrixBest | null): string {
  if (!best) return ''
  return `Vòng ${formatRaceClock(best.lap)} · Tổng ${formatRaceClock(best.total)}`
}

// The race deadlines that share one clock. Pausing records pausedAt; resuming
// shifts every deadline forward by the paused span, so pausing never costs or
// earns race time (same arithmetic the race used before it moved here).
export type RaceClock = {
  pausedAt: number
  lastFrameAt: number
  raceStartAt: number
  lapStartAt: number
  countdownUntil: number
  boostUntil: number
  wobbleUntil?: number
  kiteUntil?: number
  draftBoostUntil?: number
}

export function createRaceClock(): RaceClock {
  return { pausedAt: 0, lastFrameAt: 0, raceStartAt: 0, lapStartAt: 0, countdownUntil: 0, boostUntil: 0, wobbleUntil: 0, kiteUntil: 0, draftBoostUntil: 0 }
}

export function shiftRaceClock(clock: RaceClock, pausedAt: number, now: number): number {
  if (!pausedAt) return 0
  const span = now - pausedAt
  clock.lastFrameAt = now
  if (clock.countdownUntil > 0) clock.countdownUntil += span
  else clock.raceStartAt += span
  clock.lapStartAt += span
  if (clock.boostUntil > 0) clock.boostUntil += span
  if (clock.wobbleUntil && clock.wobbleUntil > 0) clock.wobbleUntil += span
  if (clock.kiteUntil && clock.kiteUntil > 0) clock.kiteUntil += span
  if (clock.draftBoostUntil && clock.draftBoostUntil > 0) clock.draftBoostUntil += span
  return span
}

/** Freeze only still-active offline contact deadlines while the race is paused. */
export function shiftRaceContactDeadlines(
  racers: { wobbleCooldownUntil: number; yieldUntil: number }[],
  pairs: Map<number, number>,
  pausedAt: number,
  now: number,
): void {
  const span = Math.max(0, now - pausedAt)
  for (const racer of racers) {
    if (racer.wobbleCooldownUntil > pausedAt) racer.wobbleCooldownUntil += span
    if (racer.yieldUntil > pausedAt) racer.yieldUntil += span
  }
  for (const [pair, until] of pairs) {
    if (until > pausedAt) pairs.set(pair, until + span)
  }
}

/** Freeze active offline item deadlines without reviving expired ones. */
export function shiftRaceItemDeadlines(
  racers: { itemSpinUntil: number; botItemWaitUntil: number }[],
  peels: { active: boolean; safeUntil: number }[],
  fromAt: number,
  span: number,
): void {
  if (span <= 0) return
  for (const racer of racers) {
    if (racer.itemSpinUntil > fromAt) racer.itemSpinUntil += span
    if (racer.botItemWaitUntil > fromAt) racer.botItemWaitUntil += span
  }
  for (const peel of peels) if (peel.active && peel.safeUntil > fromAt) peel.safeUntil += span
}

export const grandPrixBestKey = bestKey

// Arc distance of the shipped-loop sample nearest to a plan-view point.
function nearestS(x: number, z: number): number {
  let best = 0
  let bestDistance = Infinity
  const length = trackLength()
  const sample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
  for (let s = 0; s < length; s += 0.5) {
    pointAt(s, grandPrixPath, sample)
    const d = Math.hypot(sample.x - x, sample.z - z)
    if (d < bestDistance) { bestDistance = d; best = s }
  }
  return best
}

// Roll of the deck about its own heading (radians) on the drop from the
// spiral to the sea: bank left, bank right, then a full barrel roll (upside
// down half way), level again before the splash.
export const bankRoll = 0.75
let stunt: { banks: number; flip: number; end: number } | undefined
/** Where the deck is cut into slabs from the start line to the lap's end: finer where it turns or twists, so both skins read as one curve. */
export function trackCuts(
  length = trackLength(),
  points: readonly TrackPoint[] = grandPrixPath,
  rollFn: (s: number) => number = rollAt,
): number[] {
  const cuts = [0]
  for (let s = 0; s < length;) {
    const turning = Math.abs(turnDelta(pointAt(s, points).yaw, pointAt(Math.min(length, s + 2), points).yaw))
    s += Math.min(length - s, turning > 0.3 ? 0.5 : turning > 0.1 || rollFn(s) || rollFn(s + 2) ? 1 : 2)
    cuts.push(s)
  }
  return cuts
}

export function rollAt(s: number): number {
  stunt ??= { banks: nearestS(-109, 85), flip: nearestS(-93, 143), end: nearestS(-60, 108) }
  const length = trackLength()
  const at = ((s % length) + length) % length
  if (at <= stunt.banks || at >= stunt.end) return 0
  if (at < stunt.flip) {
    const t = (at - stunt.banks) / (stunt.flip - stunt.banks)
    // One swing each way (negative leans left), faded so the deck never snaps.
    return -bankRoll * Math.sin(t * Math.PI * 2) * Math.min(1, t * 4, (1 - t) * 4)
  }
  // Spin up, hold one steady rate, ease out: the lowest peak spin for the
  // length, so the roll does not turn the stomach.
  const t = (at - stunt.flip) / (stunt.end - stunt.flip)
  const ease = 0.2
  const rate = 1 / (1 - ease)
  const turned = t < ease ? rate * t * t / (2 * ease)
    : t > 1 - ease ? 1 - rate * (1 - t) * (1 - t) / (2 * ease)
      : rate * (t - ease / 2)
  return Math.PI * 2 * turned
}

export function raceCameraEase(elapsedMs: number, durationMs: number, reduced: boolean) {
  if (reduced || durationMs <= 0) return 1
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs))
  return t * t * (3 - 2 * t)
}
