// Flat shapes of light that several acts share: a band along a round, and a full ring.
type Point = readonly [x: number, y: number, strength: number]
export type Flat = { points: Point[]; triangles: number[] }

/** A band along a round of this radius, from one angle to another, soft at both edges. `at` is how bright it is along the way, 0 to 1. */
export function arcBand(r: number, from: number, to: number, wide: number, pieces: number, at: (t: number) => number = () => 1): Flat {
  const points: Point[] = [], triangles: number[] = []
  for (let i = 0; i <= pieces; i++) {
    const t = i / pieces, a = from + (to - from) * t, x = Math.cos(a), y = Math.sin(a), s = at(t)
    for (const [k, one] of [[-1, 0], [-0.4, s], [0.4, s], [1, 0]] as const) points.push([x * (r + k * wide), y * (r + k * wide), one])
    if (i < pieces) for (let k = 0; k < 3; k++) { const p = i * 4 + k; triangles.push(p, p + 1, p + 4, p + 1, p + 5, p + 4) }
  }
  return { points, triangles }
}
/** A round patch: full to `core` of its radius, and out at its rim. */
export function patch(r: number, core = 0.4, sides = 28): Flat {
  const on = (i: number, k: number, s: number): Point => [Math.cos(i / sides * Math.PI * 2) * k, Math.sin(i / sides * Math.PI * 2) * k, s]
  return {
    points: [[0, 0, 1], ...Array.from({ length: sides }, (_, i) => on(i, r * core, 0.8)), ...Array.from({ length: sides }, (_, i) => on(i, r, 0))],
    triangles: Array.from({ length: sides }, (_, i) => { const j = (i + 1) % sides; return [0, 1 + i, 1 + j, 1 + i, 1 + sides + i, 1 + sides + j, 1 + i, 1 + sides + j, 1 + j] }).flat(),
  }
}
