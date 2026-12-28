// The arena's stone, steps, rails and seats in their real shapes. Pure numbers, metres.
import { coin } from './buildingShapes'
import { cutData, drumData, loftData, placed, roundedRect, tablet, turnedData, type Ring, type Shape } from './roundShapes'

type Spot = readonly [number, number]
type Point = readonly [number, number, number]

/** Flat and curved faces laid by hand; the corners' normals say which side is out. */
function laid() {
  const shape: Shape = { positions: [], normals: [], uvs: [], indices: [] }
  const face = (points: readonly Point[], normals: readonly Point[]) => {
    const base = shape.positions.length / 3
    points.forEach((p, i) => { shape.positions.push(...p); shape.normals.push(...normals[i]); shape.uvs.push(0, 0) })
    const [a, b, c] = points, n = normals[0], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k])
    const out = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2]
    // The game draws the side whose corners run clockwise.
    for (let i = 1; i < points.length - 1; i++) shape.indices.push(base, base + (out > 0 ? i + 1 : i), base + (out > 0 ? i : i + 1))
  }
  return { shape, face }
}

/** A profile of [out, up] points, counter-clockwise with `out` (+z) to the right, drawn along x for `w` metres: steps, sills and mouldings. */
export function runData(profile: readonly Spot[], w: number): Shape {
  const { shape, face } = laid(), n = profile.length, h = w / 2
  const normal = profile.map(([z, y], i) => { const [q, r] = profile[(i + 1) % n], l = Math.hypot(q - z, r - y) || 1; return [(r - y) / l, (z - q) / l] as const })
  // Bends softer than this are one curve; sharper ones stay an edge.
  const at = (edge: number, corner: number): Point => {
    const [a, b] = [normal[edge], normal[corner]]
    if (a[0] * b[0] + a[1] * b[1] < 0.6) return [0, a[1], a[0]]
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [0, (a[1] + b[1]) / l, (a[0] + b[0]) / l]
  }
  const middle: Spot = [profile.reduce((s, p) => s + p[0], 0) / n, profile.reduce((s, p) => s + p[1], 0) / n]
  profile.forEach(([z, y], i) => {
    const [q, r] = profile[(i + 1) % n], a = at(i, (i + n - 1) % n), b = at(i, (i + 1) % n)
    face([[-h, y, z], [h, y, z], [h, r, q], [-h, r, q]], [a, a, b, b])
    for (const s of [-1, 1]) face([[s * h, middle[1], middle[0]], [s * h, y, z], [s * h, r, q]], [[s, 0, 0], [s, 0, 0], [s, 0, 0]])
  })
  return shape
}
/** The same moulding on both sides of a wall: `half` lists [out, up] from the bottom to the top of its +z side. */
export const bothSides = (half: readonly Spot[]): Spot[] => [...half, ...half.slice().reverse().map(([z, y]): Spot => [-z, y])]

const arch = { sides: 18, foot: -1.9, spring: 0.24, top: 1.62, deep: 0.275 }
/**
 * One bay of the upper arcade, `w` wide and `k` times the usual height, its middle at x = z = 0: a wall with a
 * round-headed opening. `trim` is the pale stone (piers, mouldings, keystone, cornice), `stone` the wall over it.
 */
export function archBay(w: number, k = 1): { stone: Shape[]; trim: Shape[] } {
  const { spring, foot, deep, sides } = arch, half = w / 2, a = w * 0.249, high = arch.top
  const wall = laid(), piers = laid(), y = (v: number) => v * k
  const corner = Math.atan2(high - spring, half)
  const angles = [...Array.from({ length: sides + 1 }, (_, i) => i / sides * Math.PI), corner, Math.PI - corner].sort((p, q) => p - q)
  const inner = (t: number): Spot => [Math.cos(t) * a, spring + Math.sin(t) * a]
  const outer = (t: number): Spot => { const [c, s] = [Math.cos(t), Math.sin(t)], r = Math.min(half / Math.max(1e-6, Math.abs(c)), (high - spring) / Math.max(1e-6, s)); return [c * r, spring + s * r] }
  for (let i = 0; i < angles.length - 1; i++) {
    const [p, q] = [angles[i], angles[i + 1]], [ip, iq, op, oq] = [inner(p), inner(q), outer(p), outer(q)]
    for (const s of [-1, 1]) wall.face([ip, op, oq, iq].map(([x, v]): Point => [x, y(v), s * deep]), Array.from({ length: 4 }, (): Point => [0, 0, s]))
    const [np, nq] = [p, q].map((t): Point => [-Math.cos(t), -Math.sin(t), 0])
    wall.face([[ip[0], y(ip[1]), deep], [iq[0], y(iq[1]), deep], [iq[0], y(iq[1]), -deep], [ip[0], y(ip[1]), -deep]], [np, nq, nq, np])
  }
  const trim: Shape[] = [piers.shape]
  for (const s of [-1, 1] as const) {
    for (const f of [-1, 1]) piers.face([[s * a, y(foot), f * deep], [s * half, y(foot), f * deep], [s * half, y(spring), f * deep], [s * a, y(spring), f * deep]], Array.from({ length: 4 }, (): Point => [0, 0, f]))
    piers.face([[s * a, y(foot), deep], [s * a, y(spring), deep], [s * a, y(spring), -deep], [s * a, y(foot), -deep]], Array.from({ length: 4 }, (): Point => [-s, 0, 0]))
    const wide = half - a + 0.05, x = s * (a - 0.05 + wide / 2)
    // A plinth at the pier's foot, and the band the arch springs from.
    trim.push(placed(runData(bothSides([[0.31, y(foot)], [0.31, y(foot) + 0.2], [0.29, y(foot) + 0.25], [0.27, y(foot) + 0.27]]), wide - 0.02), x, 0, 0))
    trim.push(placed(runData(bothSides([[0.27, y(spring) - 0.13], [0.3, y(spring) - 0.11], [0.31, y(spring) - 0.07], [0.35, y(spring) - 0.03], [0.36, y(spring) + 0.03], [0.34, y(spring) + 0.06], [0.27, y(spring) + 0.08]]), wide), x, 0, 0))
    // The raised ring round the arch, on both faces.
    trim.push(loftData(Array.from({ length: 23 }, (_, i): Ring => { const t = i / 22 * Math.PI; return [Math.cos(t) * (a + 0.085), y(spring + Math.sin(t) * (a + 0.085)), s * deep, 0.075, 0.05] }), { sides: 8, square: 3, ends: 0 }))
  }
  trim.push(loftData([[0, y(spring + a - 0.05), 0, 0.09, 0.35], [0, y(spring + a + 0.3), 0, 0.135, 0.37]], { sides: 20, square: 7, ends: 0.12 }))
  trim.push(runData(bothSides([[0.27, y(high) - 0.13], [0.3, y(high) - 0.11], [0.31, y(high) - 0.04], [0.36, y(high) + 0.02], [0.385, y(high) + 0.08], [0.38, y(high) + 0.12], [0.33, y(high) + 0.14], [0.32, y(high) + 0.25], [0.28, y(high) + 0.29]]), w + 0.02))
  return { stone: [wall.shape], trim }
}

/** A step of a stand: its riser at +z and a rounded nosing over it. */
export const standStep = (w: number, top: number, d: number): { step: Shape; nose: Shape } => ({
  step: runData([[d / 2, 0], [d / 2, top - 0.02], [d / 2 - 0.02, top], [-d / 2, top], [-d / 2, 0]], w),
  nose: runData([[d / 2 - 0.05, top - 0.075], [d / 2 + 0.012, top - 0.075], [d / 2 + 0.03, top - 0.05], [d / 2 + 0.032, top - 0.018], [d / 2 + 0.018, top + 0.004], [d / 2 - 0.004, top + 0.01], [d / 2 - 0.05, top + 0.01]], w),
})
/** Two treads up to the next row, between two blocks of seats. */
export const aisleStep = (w: number, top: number, d: number, rise: number): { step: Shape; nose: Shape }[] => [
  standStep(w, top + 0.004, d),
  (({ step, nose }) => ({ step: placed(step, 0, 0, d / 2 + 0.16), nose: placed(nose, 0, 0, d / 2 + 0.16) }))(standStep(w, top - rise / 2, 0.34)),
]

/** A round stone pier from y0 to y1 with its foot and its head. */
export const stonePier = (y0: number, y1: number, r = 0.24): { shaft: Shape; ends: Shape[] } => ({
  shaft: turnedData([[r * 1.02, y0 + 0.2], [r * 1.02, y0 + 0.9], [r * 0.86, y1 - 0.4]], 26),
  ends: [
    turnedData([[0, y0], [r * 1.5, y0], [r * 1.5, y0 + 0.09], [r * 1.36, y0 + 0.11], [r * 1.42, y0 + 0.15], [r * 1.3, y0 + 0.2], [r * 1.06, y0 + 0.23], [r * 1.02, y0 + 0.28], [0, y0 + 0.28]], 26),
    turnedData([[0, y1 - 0.45], [r * 0.95, y1 - 0.45], [r * 0.98, y1 - 0.42], [r * 0.88, y1 - 0.38], [r * 0.88, y1 - 0.33], [r * 1.02, y1 - 0.27], [r * 1.38, y1 - 0.17], [r * 1.5, y1 - 0.12], [r * 1.5, y1 - 0.02], [r * 1.44, y1], [0, y1]], 26),
  ],
})
/** A flat pier against a wall, on its +z side: [shaft, foot and head]. */
export const pilaster = (y0: number, y1: number, r = 0.15): { shaft: Shape; ends: Shape[] } => ({
  shaft: loftData([[0, y0 + 0.1, 0, r, 0.075], [0, y1 - 0.1, 0, r * 0.94, 0.07]], { sides: 20, square: 6, ends: 0 }),
  ends: [
    loftData([[0, y0, 0, r * 1.3, 0.11], [0, y0 + 0.2, 0, r * 1.3, 0.11], [0, y0 + 0.28, 0, r * 1.05, 0.08]], { sides: 20, square: 6, ends: 0.1 }),
    loftData([[0, y1 - 0.3, 0, r * 0.95, 0.075], [0, y1 - 0.25, 0, r * 1.12, 0.1], [0, y1 - 0.2, 0, r * 1, 0.08], [0, y1 - 0.1, 0, r * 1.35, 0.13], [0, y1, 0, r * 1.4, 0.14]], { sides: 20, square: 6, ends: 0.1 }),
  ],
})
/** An enamel plaque with a worn rim, facing +z. */
export const plaque = (w: number, h: number): Shape[] => [cutData(roundedRect(w, h, h * 0.42, 6), 0.07, 0.025), cutData(roundedRect(w - 0.12, h - 0.1, h * 0.3, 6), 0.11, 0.03)]

/** The front of a balcony, `w` long: a moulded stone band round y = 0, and the round rail that stands on it. */
export const balconyFront = (w: number, posts = Math.max(2, Math.round(w / 1.3) + 1)): { band: Shape; rail: Shape[] } => ({
  band: runData(bothSides([[0.1, -0.2], [0.13, -0.17], [0.13, -0.11], [0.15, -0.08], [0.15, 0.09], [0.19, 0.13], [0.2, 0.17], [0.18, 0.2]]), w),
  rail: [
    loftData([[-w / 2, 0.36, 0.1, 0.045], [w / 2, 0.36, 0.1, 0.045]], { sides: 10, ends: 0.4 }),
    ...Array.from({ length: posts }, (_, i) => placed(turnedData([[0, 0.19], [0.05, 0.19], [0.045, 0.215], [0.022, 0.23], [0.02, 0.34], [0, 0.35]], 10), (i / (posts - 1) - 0.5) * (w - 0.16), 0, 0.1)),
  ],
})
/** The low wall round the court, `w` long, standing on y = 0: the board and its padded top. */
export const courtWall = (w: number): { board: Shape; pad: Shape } => ({
  board: runData(bothSides([[0.075, 0], [0.075, 0.05], [0.055, 0.065], [0.055, 0.27]]), w),
  pad: loftData([[-w / 2, 0.3, 0, 0.09, 0.055], [w / 2, 0.3, 0, 0.09, 0.055]], { sides: 14, square: 2.6, ends: 0.5 }),
})
/** A doorway in a wall facing +z, its foot at y = 0: [the dark opening, the stone round it]. */
export const doorway = (w: number, h: number): { opening: Shape; frame: Shape[] } => ({
  opening: cutData(tablet(w, h, w / 2, 12), 0.05),
  frame: [loftData([[-w / 2 - 0.04, 0, 0.03, 0.06, 0.05], ...Array.from({ length: 13 }, (_, i): Ring => { const t = Math.PI - i / 12 * Math.PI; return [Math.cos(t) * (w / 2 + 0.04), h - w / 2 + Math.sin(t) * (w / 2 + 0.04), 0.03, 0.06, 0.05] }), [w / 2 + 0.04, 0, 0.03, 0.06, 0.05]], { sides: 8, square: 3, ends: 0 })],
})
/** A moulded chair for one place in a stand, its foot at y = 0, facing +z. */
export const standSeat = (x = 0): Shape => loftData([[x, 0.05, 0.21, 0.17, 0.03], [x, 0.045, -0.15, 0.18, 0.034], [x, 0.13, -0.24, 0.18, 0.034], [x, 0.27, -0.28, 0.13, 0.024]], { sides: 8, square: 3, smooth: 1, ends: 0 })
/** A bank of five lamps on two round masts, its foot at y = 0: [steel, glass]. */
export const lampBank = (): { steel: Shape[]; glass: Shape[] } => {
  const at = [-0.98, -0.49, 0, 0.49, 0.98]
  return {
    steel: [...[-1.1, 1.1].map((x) => loftData([[x, 0, 0, 0.075], [x, 2.08, 0, 0.06]], { sides: 12, ends: 0 })), loftData([[-1.3, 2.26, -0.03, 0.12, 0.24], [1.3, 2.26, -0.03, 0.12, 0.24]], { sides: 20, square: 5, ends: 0.3 }), ...at.map((x) => placed(drumData(0.42, 0.12, 0.42, 20), x, 2.26, 0.1, [Math.PI / 2, 0, 0]))],
    glass: at.map((x) => placed(cutData(coin(0.17, 18), 0.05), x, 2.26, 0.17)),
  }
}
