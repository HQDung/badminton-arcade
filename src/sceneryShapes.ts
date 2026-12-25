// The scenery round the club in its real shapes: trees, boats, birds, the lighthouse, roofs.
// Everything stands on y = 0 round x = z = 0 unless it says otherwise. Pure numbers.
import { pebble as egg, bar as tube, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { seenAfar, ringData, placed, type Ring, type Shape } from './roundShapes'

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const spin = (n: number, make: (angle: number, i: number) => Piece[]) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2, i)).flat()

/** A sheet with two faces: `at(u, v)` gives its points, u and v from 0 to 1. */
export function sheetData(at: (u: number, v: number) => readonly [number, number, number], across: number, along: number, thick = 0.02): Shape {
  const shape: Shape = { positions: [], normals: [], uvs: [], indices: [] }
  if (seenAfar()) { across = Math.max(2, Math.ceil(across * 0.45)); along = Math.max(1, Math.ceil(along * 0.5)) }
  const row = across + 1, step = 1e-3
  for (const side of [1, -1]) for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / along, p = at(u, v)
    const a = at(Math.max(0, u - step), v), b = at(Math.min(1, u + step), v), c = at(u, Math.max(0, v - step)), d = at(u, Math.min(1, v + step))
    const s = b.map((x, k) => x - a[k]), t = d.map((x, k) => x - c[k])
    const n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], long = Math.hypot(...n) || 1
    for (let k = 0; k < 3; k++) { shape.positions.push(p[k] + n[k] / long * side * thick / 2); shape.normals.push(n[k] / long * side) }
    shape.uvs.push(0, 0)
  }
  const back = row * (along + 1), quad = (a: number, b: number, c: number, d: number) => shape.indices.push(a, c, b, a, d, c)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * row + i
    quad(a, a + 1, a + row + 1, a + row)
    quad(back + a + 1, back + a, back + a + row, back + a + row + 1)
  }
  const rim = [...Array.from({ length: across }, (_, i) => i), ...Array.from({ length: along }, (_, j) => j * row + across),
    ...Array.from({ length: across }, (_, i) => along * row + across - i), ...Array.from({ length: along }, (_, j) => (along - j) * row)]
  for (let i = 0; i < rim.length; i++) { const a = rim[i], b = rim[(i + 1) % rim.length]; quad(b, a, back + a, back + b) }
  return shape
}
const sheet = (hex: string, at: Parameters<typeof sheetData>[0], across: number, along: number, thick?: number): Piece => ({ hex, shape: sheetData(at, across, along, thick) })

// --- Trees ---
/** A leafy mass: one body, and smaller lobes set into its surface like the clumps of a real crown. */
function crown(x: number, y: number, z: number, r: number, h: number, hexes: readonly string[], seed: number, lobes = 11): Piece[] {
  const pieces = [egg(hexes[0], x, y, z, r * 1.9, h * 1.9, r * 1.9, undefined, 14)]
  for (let i = 0; i < lobes; i++) {
    // Points spread evenly over a ball, a little uneven in size.
    const t = 1 - (i + 0.5) / lobes * 1.75, a = i * 2.39996 + seed, ring = Math.sqrt(Math.max(0, 1 - t * t)), size = r * (0.72 + 0.2 * Math.sin(i * 5.3 + seed * 3))
    const lift = t > 0.45 ? 2 : t > -0.25 ? 1 : 0
    pieces.push(egg(hexes[Math.min(lift, hexes.length - 1)], x + Math.cos(a) * ring * r * 0.72, y + t * h * 0.7, z + Math.sin(a) * ring * r * 0.72, size * 1.25, size * 1.02 * h / r, size * 1.25, [0, a, 0], 10))
  }
  return pieces
}
const trunk = (hex: string, h: number, r: number, bend = 0.08): Piece[] => [
  tube(hex, [[0, -0.05, 0, r * 1.7], [0, h * 0.08, 0, r * 1.15], [bend * 0.6, h * 0.45, 0, r * 0.85], [bend, h, 0, r * 0.62]], { sides: 10, ends: [0.1, 0.4] }),
  ...spin(4, (a) => [tube(hex, [[Math.cos(a + 0.5) * r * 0.5, h * 0.07, Math.sin(a + 0.5) * r * 0.5, r * 0.55], [Math.cos(a + 0.5) * r * 2.1, 0.0, Math.sin(a + 0.5) * r * 2.1, r * 0.26]], { sides: 7 })]),
]
export const roundTree = (): Piece[] => [
  ...trunk('#6b4531', 2.3, 0.17),
  tube('#6b4531', [[0.05, 1.35, 0, 0.085], [0.5, 2.0, 0.16, 0.05]], { sides: 7 }), tube('#6b4531', [[0.04, 1.6, 0, 0.075], [-0.48, 2.2, -0.12, 0.045]], { sides: 7 }),
  ...crown(0.62, 2.25, 0.2, 0.66, 0.5, ['#375c32', '#558241', '#759e48'], 1.2, 9), ...crown(-0.6, 2.38, -0.16, 0.7, 0.54, ['#375c32', '#558241', '#759e48'], 2.9, 9),
  ...crown(0.06, 2.92, 0.02, 0.92, 0.82, ['#558241', '#759e48', '#9eb856'], 0.4, 13),
]
/** Boughs that droop from the trunk in tiers, each with a scalloped hem. */
export const conifer = (): Piece[] => [
  ...trunk('#4f3526', 1.1, 0.13, 0),
  ...([[0.62, 1.02, 0.95, '#214d36'], [1.15, 0.88, 0.92, '#2d6644'], [1.72, 0.71, 0.86, '#3b7b4e'], [2.3, 0.53, 0.78, '#519156'], [2.88, 0.35, 0.86, '#7aa654']] as const).flatMap(([y, r, h, hex], tier) => {
    const n = 40, wave = (i: number) => 0.9 + 0.1 * Math.cos(i / n * Math.PI * 2 * 9 + tier * 1.9)
    return [sheet(hex, (u, v) => { const a = -u * Math.PI * 2, out = r * v ** 0.82 * (v > 0.55 ? 1 + (wave(u * n) - 1) * (v - 0.55) / 0.45 : 1), dip = v > 0.55 ? (wave(u * n) - 0.8) * 0.4 * (v - 0.55) : 0; return [Math.cos(a) * (0.02 + out), y + h * (1 - v) ** 1.15 - dip, Math.sin(a) * (0.02 + out)] }, n, 7, 0.05)]
  }),
]
export const slenderTree = (): Piece[] => [
  ...trunk('#4f3526', 1.0, 0.12, 0),
  { hex: '#2c5b37', shape: turned('#2c5b37', [[0, 0.62], [0.3, 0.68], [0.52, 1.05], [0.58, 1.6], [0.52, 2.4], [0.42, 3.2], [0.26, 4.0], [0.1, 4.6], [0, 4.78]], 0, 0, 0, 16).shape },
  ...Array.from({ length: 26 }, (_, i) => {
    const t = i / 25, y = 0.95 + t * 3.35, r = 0.5 * (1 - t ** 2.2) + 0.05, a = i * 2.39996
    return egg(['#2c5b37', '#457d44', '#62944c', '#89ad54'][Math.min(3, Math.floor(t * 3.2 + (i % 3) * 0.25))], Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8, 0.46 - t * 0.16, 0.74 - t * 0.2, 0.46 - t * 0.16, [Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16], 9)
  }),
]
/** A tuft of grass blades, a hand high. */
export const tuft = (hexes = ['#94b94e', '#58873c', '#c6cf63']): Piece[] => Array.from({ length: 9 }, (_, i) => {
  const a = i * 2.39996, out = 0.03 + (i % 3) * 0.028, h = 0.12 + (i * 5 % 4) * 0.025
  return tube(hexes[i % 3], [[Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02, 0.012, 0.007], [Math.cos(a) * out * 0.7, h * 0.6, Math.sin(a) * out * 0.7, 0.011, 0.006], [Math.cos(a) * out * 1.7, h, Math.sin(a) * out * 1.7, 0.002]], { sides: 5, smooth: 1, ends: 0 })
})
/** A stem with leaves and one open flower; its face looks up and a little to the front. */
export const flower = (petal: string, height = 0.235, heart = '#e5a341', x = 0, z = 0, size = 1): Piece[] => [
  tube('#58873c', [[x, 0, z, 0.009], [x + 0.012, height * 0.5, z, 0.008], [x, height, z, 0.007]], { sides: 5 }),
  ...both((side) => [egg('#6f9c4b', x + side * 0.035, height * 0.38, z, 0.075, 0.012, 0.032, [0, side * 0.5, side * 0.5], 7)]),
  ...spin(6, (a) => [egg(petal, x + Math.cos(a) * 0.04 * size, height + 0.008, z + Math.sin(a) * 0.04 * size, 0.062 * size, 0.017 * size, 0.044 * size, [0, -a, 0.22], 8)]),
  egg(heart, x, height + 0.016, z, 0.042 * size, 0.03 * size, 0.042 * size, undefined, 8),
]

// --- On and over the water ---
/** A small sailing boat, 3.6 long, its bow at +x. */
export const sailboat = (hull = '#a35836', keel = '#5e3322', rim = '#f0cfa0', sail = '#fff5e1', flag = '#e0584d'): Piece[] => {
  const plan = (t: number) => Math.max(0.02, (1 - Math.max(0, t) ** 2.4) * (1 - 0.35 * Math.max(0, -t) ** 2)), rise = (t: number) => 0.7 + 0.22 * Math.max(0, t) ** 2.2 + 0.1 * Math.max(0, -t) ** 2
  const side = (hex: string, from: number, to: number, puff: number) => both((s) => [sheet(hex, (u, v) => {
    const t = u * 2 - 1, k = from + (to - from) * v, w = Math.sin(Math.min(1, k * 1.02) * Math.PI / 2) ** 0.7
    return [t * 1.72 + (t > 0 ? k * 0.16 : -k * 0.04), rise(t) * k + 0.02, s * (0.6 * plan(t) * w + puff)]
  }, 18, 5, 0.03)])
  return [
    ...side(keel, 0, 0.36, 0), ...side(hull, 0.34, 1, 0.006),
    sheet(rim, (u, v) => { const t = u * 2 - 1; return [t * 1.72 + (t > 0 ? 0.14 : -0.03), rise(t) - 0.09, (0.5 - v) * 1.2 * plan(t)] }, 18, 4, 0.03),
    sheet(hull, (u, v) => [-1.755, 0.04 + v * 0.76, (u - 0.5) * 0.8 * Math.sin(Math.min(1, v * 1.02) * Math.PI / 2) ** 0.7], 6, 5, 0.04),
    ...both((s) => [tube(rim, Array.from({ length: 13 }, (_, i): Ring => { const t = i / 6 - 1; return [t * 1.72 + (t > 0 ? 0.16 : -0.04), rise(t) + 0.03, s * (0.6 * plan(t) + 0.01), 0.045] }), { sides: 7, smooth: 1 })]),
    tube('#4a2f22', [[-0.1, 0.5, 0, 0.075], [-0.1, 3.85, 0, 0.04]], { sides: 9 }), tube('#6b4430', [[-0.12, 1.1, 0, 0.045], [-1.52, 1.14, 0.12, 0.035]], { sides: 7 }),
    // The sails fill with wind: broad at the foot, curved to a point.
    sheet(sail, (u, v) => [-0.16 - u * 1.34 * (1 - v) ** 0.86, 1.2 + v * 2.42 + u * (1 - v) * 0.05, 0.34 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.08)) * Math.sin(Math.PI * (0.14 + v * 0.74)) + u * (1 - v) * 0.12], 9, 11, 0.03),
    sheet(shade(sail, 0.95), (u, v) => { const a = 1.62 - v * 1.66, y = 0.98 + v * 2.3; return [-0.04 + u * a, y - u * (1 - v) * 0.02, 0.24 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.14 + v * 0.74))] }, 8, 10, 0.028),
    sheet(flag, (u, v) => [-0.12 - u * 0.62, 3.82 - v * (0.24 - u * 0.2) - u * 0.05 + Math.sin(u * 6) * 0.03, Math.sin(u * 5) * 0.06], 8, 2, 0.02),
    turned('#ffca5c', [[0, 0], [0.07, 0.02], [0.085, 0.1], [0.05, 0.17], [0, 0.18]], -1.5, 0.86, 0, 10), turned('#4a2f22', [[0.075, 0.17], [0.06, 0.2], [0, 0.23]], -1.5, 0.86, 0, 10),
  ]
}
export const buoy = (): Piece[] => [
  turned('#293d50', [[0, -0.2], [0.26, -0.18], [0.35, -0.04], [0.35, 0.08], [0.29, 0.17], [0, 0.17]], 0, 0, 0, 18), turned('#fa523b', [[0.28, 0.15], [0.25, 0.36], [0, 0.36]], 0, 0, 0, 18), turned('#fff5cd', [[0.25, 0.35], [0.2, 0.56], [0, 0.56]], 0, 0, 0, 18), turned('#fa523b', [[0.2, 0.55], [0.14, 0.8], [0.08, 0.83], [0, 0.83]], 0, 0, 0, 18),
  tube('#384858', [[0, 0.8, 0, 0.035], [0, 1.02, 0, 0.03]], { sides: 7 }), turned('#ffcb56', [[0, 1.0], [0.08, 1.02], [0.1, 1.1], [0.075, 1.18], [0, 1.22]], 0, 0, 0, 12), { hex: '#384858', shape: placed(ringData(0.33, 0.045, 18), 0, 0.12, 0) },
]
export const petal = (): Piece[] => [egg('#ffc153', 0, 0, 0, 0.14, 0.022, 0.085, [0, 0, 0.16], 8), egg('#ef8241', 0.055, 0.011, 0, 0.055, 0.016, 0.045, undefined, 7)]
export const butterflyBody = (): Piece[] => [
  tube('#2a2a30', [[0, 0, -0.055, 0.008], [0, 0.002, -0.01, 0.014], [0, 0.004, 0.035, 0.015]], { sides: 7 }), egg('#2a2a30', 0, 0.008, 0.055, 0.028, 0.026, 0.028, undefined, 7),
  ...both((s) => [tube('#2a2a30', [[s * 0.005, 0.015, 0.065, 0.0025], [s * 0.028, 0.035, 0.1, 0.002]], { sides: 4 })]),
]
export const butterflyWings = (hex = '#ffe47a'): Piece[] => both((s) => [
  egg(hex, s * 0.075, 0.012, 0.03, 0.14, 0.009, 0.092, [0, s * -0.42, 0], 10), egg(shade(hex, 0.9), s * 0.056, 0.01, -0.034, 0.1, 0.009, 0.074, [0, s * 0.5, 0], 10),
])
/** A gull on the wing: its body along z, its head at -z. The wings are separate, for the wing beat. */
export const flyingGull = (): Piece[] => [
  tube('#f7fafc', [[0, 0, 0.24, 0.03, 0.02], [0, 0.0, 0.1, 0.075, 0.066], [0, 0.0, -0.06, 0.09, 0.082], [0, 0.04, -0.18, 0.062, 0.06]], { sides: 10 }), egg('#fff5dd', 0, 0.07, -0.23, 0.125, 0.12, 0.14, undefined, 10),
  tube('#f2a649', [[0, 0.062, -0.29, 0.02], [0, 0.048, -0.37, 0.007]], { sides: 6 }), ...both((s) => [egg('#2b2e33', s * 0.052, 0.088, -0.262, 0.02, 0.024, 0.02, undefined, 6)]),
  sheet('#e6f0f5', (u, v) => [(u - 0.5) * (0.09 + v * 0.16), 0.004, 0.2 + v * 0.15 - Math.abs(u - 0.5) * 0.03], 4, 2, 0.014),
]
const wing = (from: number, to: number, hex: string) => both((s) => [sheet(hex, (u, v) => {
  const t = from + (to - from) * u, chord = 0.21 * (1 - t ** 2.6) + 0.012, z = 0.09 * t ** 1.6 - 0.09
  return [s * (0.05 + t * 0.78), 0.03 + 0.1 * Math.sin(t * Math.PI * 0.72) - 0.03 * v * (1 - v), z + (s > 0 ? v : 1 - v) * chord]
}, 7, 3, 0.02)])
export const gullWings = (): Piece[] => [...wing(0, 0.76, '#e6f0f5'), ...wing(0.75, 1, '#39405a')]

// --- Buildings ---
/** The lighthouse on its rock: a tapering round tower with a gallery and a lamp room. Its foot is at y = 0. */
export function lighthouseTower(): Piece[] {
  const cap = '#314151', red = '#df5946', ivory = '#ffebc5', at = (h: number) => 1.9 - h * 0.066, pieces: Piece[] = [turned(cap, [[0, 0], [2.2, 0], [2.2, 0.3], [2.05, 0.48], [0, 0.48]], 0, 0, 0, 32)]
  for (let i = 0; i < 5; i++) { const y = 0.46 + i * 1.65, r = at(i * 1.65), s = at((i + 1) * 1.65); pieces.push(turned(i % 2 ? red : ivory, [[0, y], [r, y], [(r + s) / 2 - 0.02, y + 0.82], [s, y + 1.65], [0, y + 1.65]], 0, 0, 0, 32)) }
  // A round-topped door and small windows that climb the tower.
  const opening = (y: number, w: number, h: number, turn: number, hex = cap, out = 0.015) => { const r = at(y - 0.46) + out; pieces.push({ hex, shape: placed(sheetData((u, v) => { const x = (u - 0.5) * w, top = h - w / 2 + Math.sqrt(Math.max(0, (w / 2) ** 2 - x * x)); return [r - x * x / (2 * r) - v * h * 0.066, y + v * top, -x] }, 10, 6, 0.09), 0, 0, 0, [0, turn, 0]) }) }
  opening(0.48, 0.92, 1.55, 0); opening(0.5, 0.7, 1.36, 0, '#8a5a3b', 0.06)
  for (const [i, turn] of [[1, 0.5], [2, -0.35], [3, 0.4], [4, -0.2]] as const) { opening(0.9 + i * 1.65, 0.5, 0.78, turn); opening(0.98 + i * 1.65, 0.32, 0.6, turn, '#ffd98a', 0.06) }
  const floor = 0.46 + 5 * 1.65
  pieces.push(turned(cap, [[at(8), floor - 0.35], [1.78, floor + 0.06], [1.86, floor + 0.14], [1.86, floor + 0.32], [0, floor + 0.36]], 0, 0, 0, 32), turned(red, [[0, floor + 0.34], [1.2, floor + 0.34], [1.2, floor + 0.6], [1.1, floor + 0.64], [0, floor + 0.64]], 0, 0, 0, 28))
  for (const y of [0.62, 0.92]) pieces.push({ hex: cap, shape: placed(ringData(1.72, 0.055, 32), 0, floor + 0.2 + y - 0.02, 0) })
  pieces.push(...spin(12, (a) => [tube(cap, [[Math.cos(a) * 1.72, floor + 0.3, Math.sin(a) * 1.72, 0.035], [Math.cos(a) * 1.72, floor + 1.12, Math.sin(a) * 1.72, 0.035]], { sides: 6 })]))
  pieces.push(...spin(8, (a) => [tube(cap, [[Math.cos(a) * 1.06, floor + 0.6, Math.sin(a) * 1.06, 0.045], [Math.cos(a) * 1.06, floor + 2.24, Math.sin(a) * 1.06, 0.045]], { sides: 6 })]))
  pieces.push(turned(cap, [[0, floor + 2.18], [1.3, floor + 2.18], [1.42, floor + 2.26], [1.36, floor + 2.38], [0, floor + 2.4]], 0, 0, 0, 28), turned(red, [[0, floor + 2.36], [1.32, floor + 2.36], [1.02, floor + 2.72], [0.56, floor + 3.02], [0.16, floor + 3.18], [0, floor + 3.2]], 0, 0, 0, 28), egg(cap, 0, floor + 3.24, 0, 0.36, 0.34, 0.36), tube(cap, [[0, floor + 3.3, 0, 0.04], [0, floor + 4.1, 0, 0.018]], { sides: 6 }))
  return pieces
}
/** The lamp behind the glass: { y, radius, height } above the foot of the tower. */
export const lighthouseLamp = { y: 0.46 + 5 * 1.65 + 1.42, radius: 0.96, height: 1.5 }

/** A tiled hip roof, its eaves at y = 0, with a slight upward sweep and round ridge tiles. */
export function hipRoof(w: number, d: number, h: number, hex: string, ridge = shade(hex, 1.14)): Piece[] {
  const hw = w / 2, hd = d / 2, rx = Math.max(0, hw - hd), rz = Math.max(0, hd - hw), up = (v: number) => h * (v * 0.86 + 0.14 * v * v), rows = Math.max(5, Math.round(Math.min(hw, hd) / 0.44))
  const corner = (sx: number, sz: number, v: number) => [sx * (hw + (rx - hw) * v), up(v), sz * (hd + (rz - hd) * v)] as const
  const pieces: Piece[] = []
  for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]] as const) {
    // Dark boards under the tiles, so no sky shows between two courses.
    pieces.push(sheet(shade(hex, 0.7), (u, v) => { const [p, q] = [corner(a[0], a[1], v), corner(b[0], b[1], v)]; return [p[0] + (q[0] - p[0]) * u, up(v) - 0.01, p[2] + (q[2] - p[2]) * u] }, 1, 4, 0.04))
    for (let r = 0; r < rows; r++) {
      // Every course of tiles overlaps the one below it.
      const v0 = r / rows, v1 = (r + 1) / rows, p = [corner(a[0], a[1], v0), corner(b[0], b[1], v0), corner(b[0], b[1], v1), corner(a[0], a[1], v1)]
      const long = Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]), waves = Math.max(2, Math.round(long / 0.42))
      pieces.push(sheet(r % 2 ? hex : shade(hex, 0.95), (u, v) => { const lift = (1 - v) * 0.075 + Math.abs(Math.sin(u * waves * Math.PI)) * 0.035; return [0, 1, 2].map((k) => (p[0][k] * (1 - u) + p[1][k] * u) * (1 - v) + (p[3][k] * (1 - u) + p[2][k] * u) * v + (k === 1 ? lift : 0)) as [number, number, number] }, waves * 2, 1, 0.05))
    }
    pieces.push(tube(ridge, [[...corner(a[0], a[1], 0), 0.1], [...corner(a[0], a[1], 0.5), 0.09], [...corner(a[0], a[1], 1), 0.09]].map(([x, y, z, q]) => [x, y + 0.08, z, q] as Ring), { sides: 8 }))
  }
  if (rx + rz > 0.05) pieces.push(tube(ridge, [[-rx, h + 0.08, -rz, 0.11], [rx, h + 0.08, rz, 0.11]], { sides: 10 }))
  pieces.push(egg(ridge, -rx, h + 0.14, -rz, 0.28, 0.3, 0.28), egg(ridge, rx, h + 0.14, rz, 0.28, 0.3, 0.28))
  return pieces
}

// --- By the club ---
/** A bicycle along x, its wheels on y = 0, its handlebar at +x. */
export function bicycle(paint: string, dark = '#334d54', pale = '#d8d4bf'): Piece[] {
  const y = 0.306, wheels = [-0.52, 0.52], bar = (a: readonly number[], b: readonly number[], r: number, hex = paint) => tube(hex, [[a[0], a[1], a[2] ?? 0, r], [b[0], b[1], b[2] ?? 0, r]], { sides: 7 })
  const crank = [-0.03, 0.32], seat = [-0.2, 0.76], head = [0.34, 0.74]
  return [
    ...wheels.flatMap((x) => [
      { hex: dark, shape: placed(ringData(0.28, 0.026, 28), x, y, 0, [Math.PI / 2, 0, 0]) }, { hex: pale, shape: placed(ringData(0.257, 0.011, 28), x, y, 0, [Math.PI / 2, 0, 0]) }, tube(dark, [[x, y, -0.05, 0.022], [x, y, 0.05, 0.022]], { sides: 8 }),
      ...spin(12, (a) => [bar([x, y], [x + Math.cos(a) * 0.255, y + Math.sin(a) * 0.255], 0.0032, pale)]),
      tube(paint, Array.from({ length: 7 }, (_, i): Ring => { const a = (x < 0 ? 0.5 : 0.25) * Math.PI + i / 6 * (x < 0 ? 0.62 : 0.5) * Math.PI; return [x + Math.cos(a) * 0.325, y + Math.sin(a) * 0.325, 0, 0.032, 0.008] }), { sides: 8, smooth: 1 }),
    ]),
    bar(crank, seat, 0.018), bar(crank, head, 0.021), bar(seat, [0.32, 0.79], 0.018), ...both((s) => [bar([-0.52, y, s * 0.04], [-0.03, 0.32, s * 0.03], 0.011), bar([-0.52, y, s * 0.04], [-0.195, 0.73, s * 0.015], 0.01), tube(paint, [[0.345, 0.7, s * 0.02, 0.014], [0.42, 0.5, s * 0.04, 0.013], [0.52, y, s * 0.045, 0.01]], { sides: 7 })]),
    bar([0.325, 0.68], [0.29, 0.97], 0.02), bar(seat, [-0.225, 0.87], 0.013, pale),
    tube(dark, [[-0.35, 0.895, 0, 0.075, 0.022], [-0.24, 0.9, 0, 0.055, 0.024], [-0.1, 0.893, 0, 0.022, 0.018]], { sides: 10 }),
    tube(pale, [[0.2, 0.985, -0.25, 0.011], [0.3, 0.98, -0.17, 0.012], [0.31, 0.975, 0, 0.013], [0.3, 0.98, 0.17, 0.012], [0.2, 0.985, 0.25, 0.011]], { sides: 7 }), ...both((s) => [tube(dark, [[0.22, 0.985, s * 0.24, 0.018], [0.12, 0.982, s * 0.265, 0.018]], { sides: 8 })]),
    { hex: pale, shape: placed(ringData(0.075, 0.01, 18), -0.03, 0.32, 0.045, [Math.PI / 2, 0, 0]) }, ...both((s) => [bar([-0.03, 0.32, s * 0.055], [-0.03 + s * 0.09, 0.32 - s * 0.09, s * 0.07], 0.009, pale), tube(dark, [[-0.03 + s * 0.09, 0.32 - s * 0.09, s * 0.07, 0.03, 0.01], [-0.03 + s * 0.09, 0.32 - s * 0.09, s * 0.14, 0.03, 0.01]], { sides: 8 })]),
    turned('#ffe6b0', [[0, 0], [0.036, 0.008], [0.04, 0.03], [0, 0.045]], 0, 0, 0, 12), ...[],
  ].map((piece, i, all) => i === all.length - 1 ? { ...piece, shape: placed(piece.shape, 0.37, 0.86, 0, [0, 0, -Math.PI / 2]) } : piece)
}
/** Half an orange, cut side to +z, on its flat edge: rind, pith and wedges. 0.95 wide. */
export const orangeHalf = (rind = '#dc6f27', pith = '#fff0d3', pulp = '#f9973e'): Piece[] => {
  const half = (r: number, z: number, thick: number, hex: string, low = 0) => sheet(hex, (u, v) => { const a = Math.PI * (1 - u); return [Math.cos(a) * r * v, low + Math.max(0, Math.sin(a) * r * v), z] }, 20, 3, thick)
  return [half(0.475, 0, 0.07, rind), half(0.43, 0.03, 0.05, pith, 0.012), ...Array.from({ length: 5 }, (_, i) => {
    const a0 = i * Math.PI / 5 + 0.05, a1 = (i + 1) * Math.PI / 5 - 0.05, mid = (a0 + a1) / 2
    return sheet(pulp, (u, v) => { const a = a1 + (a0 - a1) * u, r = 0.03 + v * (0.35 - 0.02 * Math.abs(u - 0.5)); return [Math.cos(a) * r + Math.cos(mid) * 0.02, 0.022 + Math.sin(a) * r + Math.sin(mid) * 0.02, 0.066 + 0.012 * Math.sin(Math.PI * u)] }, 6, 4, 0.03)
  })]
}
/** A reel of string, its axle along y, standing on y = 0. */
export const spool = (r: number, h: number, thread: string, frame = '#334d54'): Piece[] => [
  turned(frame, [[0, 0], [r * 0.95, 0], [r, h * 0.06], [r, h * 0.14], [r * 0.95, h * 0.18], [0, h * 0.18]], 0, 0, 0, 20), turned(frame, [[0, h * 0.82], [r * 0.95, h * 0.82], [r, h * 0.86], [r, h * 0.95], [r * 0.95, h], [r * 0.2, h], [r * 0.2, h * 0.93], [0, h * 0.93]], 0, 0, 0, 20),
  turned(thread, [[r * 0.6, h * 0.16], ...Array.from({ length: 6 }, (_, i) => [[r * 0.72, h * (0.2 + i * 0.1)], [r * 0.77, h * (0.25 + i * 0.1)]] as const).flat(), [r * 0.6, h * 0.84]], 0, 0, 0, 20),
]
