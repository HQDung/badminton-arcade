// A separate endless street run, not tied to the city map: the player starts in
// a garden, then the world builds itself ahead as street, bridge, street...
// Pure layout rules only, no Babylon or DOM imports.

export type StreetKind = 'garden' | 'street' | 'bridge'

export type StreetPiece = {
  index: number
  kind: StreetKind
  z0: number
  z1: number
  width: number
  height: number
}

export const streetRunLevelLength = 100

// The run happens on a road in the sky, so the city stays visible below.
export const skyHeight = 18

// The garden is the first piece; after it the cycle repeats forever.
const gardenLength = 24
const gardenWidth = 16
const cycle: readonly StreetKind[] = ['street', 'bridge', 'street', 'street', 'bridge']
const cycleLengths: Record<StreetKind, number> = { garden: gardenLength, street: 26, bridge: 20 }
const cycleWidths: Record<StreetKind, number> = { garden: gardenWidth, street: 10, bridge: 7 }

function cycleLength(): number {
  return cycle.reduce((total, kind) => total + cycleLengths[kind], 0)
}

export function pieceAt(index: number): StreetPiece {
  if (!Number.isFinite(index) || index < 0) index = 0
  index = Math.floor(index)
  let z0 = 0
  if (index === 0) {
    return { index, kind: 'garden', z0, z1: gardenLength, width: gardenWidth, height: skyHeight }
  }
  const loop = cycleLength()
  const rounds = Math.floor((index - 1) / cycle.length)
  z0 = gardenLength + rounds * loop
  for (let i = 0; i < (index - 1) % cycle.length; i++) z0 += cycleLengths[cycle[i]]
  const kind = cycle[(index - 1) % cycle.length]
  return { index, kind, z0, z1: z0 + cycleLengths[kind], width: cycleWidths[kind], height: skyHeight }
}

export function pieceIndexAt(z: number): number {
  if (z <= gardenLength) return 0
  const loop = cycleLength()
  const rest = z - gardenLength
  const rounds = Math.floor(rest / loop)
  let walked = rounds * loop
  const base = 1 + rounds * cycle.length
  for (let i = 0; i < cycle.length; i++) {
    const length = cycleLengths[cycle[i]]
    if (rest <= walked + length) return base + i
    walked += length
  }
  return base + cycle.length
}

// Indexes whose pieces touch [fromZ, toZ], for building and dropping geometry.
export function piecesBetween(fromZ: number, toZ: number): number[] {
  if (toZ < fromZ) [fromZ, toZ] = [toZ, fromZ]
  const first = pieceIndexAt(Math.max(0, fromZ))
  const last = pieceIndexAt(Math.max(0, toZ))
  const result: number[] = []
  for (let i = first; i <= last; i++) result.push(i)
  return result
}

export type RunLevel = { level: number; fraction: number; nextAt: number }

export function levelProgress(distance: number): RunLevel {
  const safe = Math.max(0, distance)
  const level = Math.floor(safe / streetRunLevelLength) + 1
  return { level, fraction: (safe % streetRunLevelLength) / streetRunLevelLength, nextAt: level * streetRunLevelLength }
}

export function runSpeed(distance: number): number {
  const level = levelProgress(distance).level
  return 10 + Math.min(6, (level - 1) * 0.6)
}

// How far the racer can slide sideways on a piece, leaving a car's width of margin.
export function laneLimit(piece: StreetPiece, carHalfWidth = 0.9): number {
  return Math.max(0.5, piece.width / 2 - carHalfWidth)
}
