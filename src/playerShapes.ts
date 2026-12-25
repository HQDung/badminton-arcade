// The player's own body and wardrobe in their real shapes. Everything lies on the same smooth
// head, chest and hips, so a stripe, a pocket or a pair of glasses follows the curve under it.
// The player faces -z; each part sits in the space of the joint that carries it. Pure numbers.
import type { Appearance } from './characterAppearance'
import { bar as tube, pebble as egg, spun as turned } from './itemShapes'
import { shade, type Piece } from './peopleShapes'
import { eggData, loftData, placed, ringData, type Ring } from './roundShapes'
import { sheetData } from './sceneryShapes'

type Section = readonly [y: number, wide: number, deep: number, z: number]
type Body = { rows: readonly Section[]; square: number }
type Point = readonly [x: number, y: number, z: number]
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const sheet = (hex: string, at: (u: number, v: number) => Point, across: number, along: number, thick = 0.008): Piece => ({ hex, shape: sheetData(at, across, along, thick) })

const headForm: Body = { square: 2.1, rows: [[-0.182, 0.05, 0.05, -0.034], [-0.168, 0.085, 0.082, -0.028], [-0.135, 0.124, 0.122, -0.016], [-0.09, 0.148, 0.148, -0.007], [-0.03, 0.163, 0.163, -0.001], [0.04, 0.17, 0.171, 0.002], [0.11, 0.157, 0.16, 0.006], [0.155, 0.12, 0.124, 0.009], [0.18, 0.066, 0.07, 0.011]] }
const chestForm: Body = { square: 2.4, rows: [[-0.03, 0.206, 0.146, 0], [0.06, 0.2, 0.142, 0], [0.17, 0.2, 0.142, 0], [0.28, 0.212, 0.146, 0], [0.37, 0.222, 0.143, 0], [0.43, 0.212, 0.127, 0], [0.468, 0.172, 0.107, -0.003], [0.492, 0.118, 0.09, -0.006], [0.512, 0.084, 0.08, -0.009]] }
const hipForm: Body = { square: 2.4, rows: [[-0.11, 0.15, 0.11, 0], [-0.08, 0.186, 0.13, 0], [-0.03, 0.203, 0.144, 0], [0.05, 0.2, 0.143, 0], [0.12, 0.188, 0.134, 0]] }

/** The section of a body at a height, on a smooth curve through its rows. */
function section({ rows }: Body, y: number): Section {
  const i = Math.max(0, Math.min(rows.length - 2, rows.findIndex((row) => row[0] > y) < 0 ? rows.length - 2 : rows.findIndex((row) => row[0] > y) - 1))
  const [a, b, c, d] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(rows.length - 1, i + 2)]]
  const t = Math.max(0, Math.min(1, (y - b[0]) / (c[0] - b[0]))), h = c[0] - b[0]
  const at = (k: 1 | 2 | 3) => {
    const m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h
    return (2 * t ** 3 - 3 * t * t + 1) * b[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * m1
  }
  return [y, at(1), at(2), at(3)]
}
/** A closed skin round a body from one height to another, `lift` above it. */
const shell = (hex: string, body: Body, y0: number, y1: number, lift = 0, ends: number | readonly [number, number] = 0.15, sides = 24): Piece => {
  const n = Math.max(2, Math.ceil((y1 - y0) / 0.032))
  return { hex, shape: loftData(Array.from({ length: n + 1 }, (_, i): Ring => { const [y, w, d, z] = section(body, y0 + (y1 - y0) * i / n); return [0, y, z, w + lift, d + lift] }), { sides, smooth: 0, square: body.square, ends }) }
}
/** The point of a body at an angle: 0 is the front, a quarter turn the +x side. */
function round(body: Body, a: number, y: number, lift = 0): Point {
  const [, w, d, z] = section(body, y), s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** body.square + Math.abs(c) ** body.square) ** (-1 / body.square)
  return [s * r * (w + lift), y, z - c * r * (d + lift)]
}
/** The front (or the back) of a body at an x. */
function on(body: Body, x: number, y: number, lift = 0, back = false): Point {
  const [, w, d, z] = section(body, y), k = Math.min(0.995, Math.abs(x) / (w + lift))
  return [x, y, z + (back ? 1 : -1) * (1 - k ** body.square) ** (1 / body.square) * (d + lift)]
}
type PatchLook = { lift?: number; round?: number; back?: boolean; thick?: number; lean?: number }
/** A piece of cloth sewn on: its middle, its size, and how round its corners are (0 is square). */
const patch = (hex: string, body: Body, x: number, y: number, w: number, h: number, { lift = 0.005, round: soft = 0, back = false, thick = 0.008, lean = 0 }: PatchLook = {}): Piece =>
  sheet(hex, (u, v) => { const k = soft ? Math.max(0.02, 1 - Math.abs(2 * v - 1) ** (2 / soft)) ** (soft / 2) : 1; return on(body, x + (back ? -1 : 1) * (0.5 - u) * w * k + lean * (v - 0.5), y + (v - 0.5) * h, lift, back) }, Math.max(2, Math.ceil(w / 0.03)), Math.max(soft ? 6 : 1, Math.ceil(h / 0.035)), thick)
/** Cloth that runs round the side of a body, from one angle to another. */
const wrap = (hex: string, body: Body, a0: number, a1: number, y0: number, y1: number, lift = 0.005, thick = 0.008): Piece =>
  sheet(hex, (u, v) => round(body, a1 + (a0 - a1) * u, y0 + (y1 - y0) * v, lift), Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.22)), Math.max(1, Math.ceil((y1 - y0) / 0.035)), thick)
/** A cord, a zip or a lip that follows a body. */
const cord = (hex: string, body: Body, points: readonly (readonly [x: number, y: number])[], r: number, lift = 0.003, back = false, ends = 0.8): Piece =>
  tube(hex, points.map(([x, y]): Ring => [...on(body, x, y, lift, back), r]), { sides: 7, smooth: 3, ends })
/** A button, an eye or a cheek: a flat pebble that faces outward. */
const dab = (hex: string, body: Body, x: number, y: number, w: number, h: number, d: number, lift = 0, sides = 12, roll = 0): Piece => {
  const [px, py, pz] = on(body, x, y, lift), [, wide, deep] = section(body, y)
  return { hex, shape: placed(placed(eggData(w, h, d, sides), 0, 0, 0, [0, 0, roll]), px, py, pz, [0, -Math.atan2(x / wide ** 2, Math.sqrt(Math.max(0, 1 - (x / wide) ** 2)) / deep), 0]) }
}
/** Cloth that hangs and flares in folds, closed all round. */
const flare = (hex: string, top: readonly [y: number, wide: number, deep: number], low: readonly [y: number, wide: number, deep: number], folds: number, deepFold: number, lift = 0): Piece =>
  sheet(hex, (u, v) => {
    const a = -u * Math.PI * 2, out = 1 + deepFold * Math.sin(v * Math.PI / 2) * Math.cos(a * folds), ease = v ** 0.85, s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 2.2 + Math.abs(c) ** 2.2) ** (-1 / 2.2)
    return [s * r * (top[1] + (low[1] - top[1]) * ease + lift) * out, top[0] + (low[0] - top[0]) * v, -c * r * (top[2] + (low[2] - top[2]) * ease + lift) * out]
  }, Math.max(32, folds * 4), 6, 0.012)
const flareHem = (hex: string, top: readonly [number, number, number], low: readonly [number, number, number], folds: number, deepFold: number): Piece => {
  const near = (k: 0 | 1 | 2) => low[k] + (top[k] - low[k]) * (k ? 0.1 : 0.13)
  return sheet(hex, (u, v) => {
    const a = -u * Math.PI * 2, y = near(0) + (low[0] - 0.004 - near(0)) * v, w = near(1) + (low[1] - near(1)) * v + 0.006, d = near(2) + (low[2] - near(2)) * v + 0.006, out = 1 + deepFold * Math.cos(a * folds), s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 2.2 + Math.abs(c) ** 2.2) ** (-1 / 2.2)
    return [s * r * w * out, y, -c * r * d * out]
  }, Math.max(32, folds * 4), 1, 0.012)
}
/** A tied bow with two loops, a knot and two tails; it faces -z. */
const bow = (hex: string, knot: string, size: number, tails = true): Piece[] => [
  ...both((s) => [tube(hex, [[0, 0, 0, size * 0.07, size * 0.05], [s * size * 0.32, size * 0.05, -size * 0.04, size * 0.2, size * 0.1], [s * size * 0.56, size * 0.03, 0, size * 0.23, size * 0.1], [s * size * 0.66, 0, 0, size * 0.13, size * 0.06]].map(([x, y, z, w, d]): Ring => [x, y, z, d, w]), { sides: 9, smooth: 2 }),
    ...(tails ? [tube(hex, [[0, 0, 0, size * 0.09, size * 0.03], [s * size * 0.16, -size * 0.34, -size * 0.02, size * 0.13, size * 0.03], [s * size * 0.27, -size * 0.66, 0, size * 0.15, size * 0.025]], { sides: 7, ends: 0.2 })] : [])]),
  egg(knot, 0, 0, -size * 0.05, size * 0.24, size * 0.27, size * 0.2, undefined, 9),
]
const moved = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))

// --- The head ---
export function playerHead(a: Appearance): Piece[] {
  const skin = a.skin, soft = shade(skin, 0.9), lip = shade(skin, 0.54), hair = a.hairColor, light = shade(hair, 1.22), ink = '#251d28', ivory = '#fff1dd', face = headForm
  const pieces: Piece[] = [shell(skin, face, -0.182, 0.18, 0, 0.35, 28)]
  pieces.push(tube(soft, [[0, 0.012, -0.166, 0.012], [0, -0.022, -0.179, 0.019, 0.016], [0, -0.045, -0.174, 0.024, 0.014]], { sides: 9, smooth: 2 }))
  pieces.push(...both((s) => [
    egg(skin, s * 0.17, -0.012, 0.012, 0.042, 0.092, 0.064, [0, s * 0.35, s * -0.1], 10), egg(soft, s * 0.183, -0.012, 0.002, 0.02, 0.054, 0.034, [0, s * 0.35, s * -0.1], 8),
    dab(blend(skin, '#e8604f', 0.16), face, s * 0.106, -0.056, 0.062, 0.036, 0.01, 0.0005, 12),
  ]))
  for (const s of [-1, 1] as const) pieces.push(...eye(a, s, ink, ivory))
  if (a.freckles) for (const s of [-1, 1]) for (const [x, y] of [[0.072, -0.04], [0.09, -0.052], [0.11, -0.043], [0.128, -0.055]]) pieces.push(dab(shade(skin, 0.72), face, s * x, y, 0.009, 0.008, 0.005, 0.004, 6))
  if (a.beard) {
    // A full beard hugs the jaw from ear to ear and leaves the mouth free.
    const edge = (t: number) => { const s = Math.abs(t); return s < 0.34 ? -0.128 + 0.012 * (s / 0.34) ** 2 : -0.116 + 0.13 * ((s - 0.34) / 0.66) ** 1.3 }
    pieces.push(sheet(hair, (u, v) => { const t = 1 - u * 2, y = edge(t) + (-0.178 - edge(t)) * v; return round(face, t * 1.62, y, 0.006 + 0.014 * Math.sin(Math.PI * Math.min(1, v * 0.62 + 0.12))) }, 22, 6, 0.012))
    pieces.push(egg(hair, 0, -0.168, -0.082, 0.15, 0.05, 0.11, undefined, 12))
  }
  if (a.moustache) pieces.push(...both((s) => [tube(hair, [[0, -0.07, 0.013], [s * 0.03, -0.072, 0.014], [s * 0.058, -0.083, 0.008], [s * 0.07, -0.08, 0.003]].map(([x, y, r]): Ring => [...on(face, x, y, 0.006), r, r * 0.8]), { sides: 8, smooth: 3 })]))
  pieces.push(...mouth(a, a.beard ? 0.004 : 0, lip, ivory))
  pieces.push(...hairdo(a, hair, light), ...headwear(a, ink, ivory), ...eyewear(a, ink))
  return pieces
}
function blend(hex: string, other: string, by: number) {
  const [p, q] = [hex, other].map((h) => parseInt(h.slice(1), 16))
  return '#' + [16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - by) + ((q >> s) & 255) * by).toString(16).padStart(2, '0')).join('')
}
function eye(a: Appearance, s: 1 | -1, ink: string, ivory: string): Piece[] {
  const face = headForm, x = s * (a.eyes === 'wide' ? 0.077 : 0.066), y = 0.008, big = a.eyes === 'bright' ? 1.2 : a.eyes === 'wide' ? 1.08 : 1
  const pieces: Piece[] = []
  if (a.eyes === 'happy' || (a.eyes === 'wink' && s < 0)) pieces.push(cord(ink, face, [[x - 0.03, y - 0.008], [x - 0.018, y + 0.01], [x, y + 0.017], [x + 0.018, y + 0.01], [x + 0.03, y - 0.008]], 0.0062, 0.002))
  else {
    const w = 0.05 * big, h = 0.06 * big, low = a.eyes === 'sleepy'
    pieces.push(dab(ivory, face, x, y, w, h, 0.02, -0.003, 14), dab(a.eyeColor, face, x - s * 0.002, y - 0.002, w * 0.76, h * 0.76, 0.014, 0.0045, 12), dab(ink, face, x - s * 0.002, y - 0.002, w * 0.42, h * 0.46, 0.008, 0.0095, 10),
      dab('#ffffff', face, x + 0.009, y + 0.013, 0.012 * big, 0.014 * big, 0.006, 0.0115, 8), ...(low ? [] : [dab('#ffffff', face, x - 0.008, y - 0.013, 0.006, 0.007, 0.005, 0.0115, 6)]))
    if (low) pieces.push(dab(shade(a.skin, 0.93), face, x, y + 0.017, w * 1.2, h * 0.74, 0.034, 0.001, 12))
    const lid = low ? y + 0.001 : y + h * 0.36
    pieces.push(cord(ink, face, [[x - w * 0.56, lid - h * (low ? 0.02 : 0.2)], [x - w * 0.24, lid + h * (low ? -0.04 : 0.12)], [x + w * 0.24, lid + h * (low ? -0.04 : 0.12)], [x + w * 0.56, lid - h * (low ? 0.02 : 0.2)]], 0.0052, low ? 0.016 : 0.004))
    if (a.gender === 'female') for (const k of [0, 1]) pieces.push(cord(ink, face, [[x + s * w * (0.42 + k * 0.08), lid - h * (low ? 0 : 0.02 + k * 0.14)], [x + s * w * (0.72 + k * 0.06), lid + h * (0.14 - k * 0.14)]], 0.0036, 0.006))
  }
  const b = a.eyes === 'bright' ? 0.069 : 0.061, inner = x - s * 0.029, outer = x + s * 0.033, brow = shade(a.hairColor, 0.92)
  const bend = a.eyebrows === 'arched' ? [0, 0.015, 0.002] : a.eyebrows === 'angled' ? [-0.007, 0.004, 0.012] : a.eyebrows === 'soft' ? [0, 0.005, -0.003] : [0, 0.001, 0]
  const r = a.eyebrows === 'soft' ? 0.0062 : 0.0076
  pieces.push(tube(brow, ([[inner, b + bend[0], r], [x + s * 0.004, b + bend[1], r], [outer, b + bend[2], r * 0.55]] as const).map(([px, py, q]): Ring => [...on(face, px, py, 0.004), q, q]), { sides: 7, smooth: 3 }))
  return pieces
}
function mouth(a: Appearance, lift: number, lip: string, ivory: string): Piece[] {
  const face = headForm, y = -0.094
  if (a.mouth === 'neutral') return [cord(lip, face, [[-0.026, y], [0, y - 0.002], [0.026, y]], 0.0048, lift + 0.002)]
  if (a.mouth === 'smirk') return [cord(lip, face, [[-0.026, y - 0.004], [0, y - 0.006], [0.024, y + 0.002], [0.036, y + 0.013]], 0.0048, lift + 0.002)]
  if (a.mouth === 'open') return [dab(shade(lip, 0.75), face, 0, y - 0.004, 0.056, 0.046, 0.014, lift, 14), dab('#d9686a', face, 0, y - 0.016, 0.036, 0.018, 0.012, lift + 0.003, 10)]
  if (a.mouth === 'grin') {
    const smile = (hex: string, w: number, top: number, drop: number, out: number) => sheet(hex, (u, v) => { const t = 1 - u * 2, up = 0.013 * t * t; return on(face, t * w, y + top + up - v * drop * (1 - t * t * 0.96), lift + out) }, 12, 4, 0.006)
    return [smile(shade(lip, 0.75), 0.046, 0.007, 0.034, 0.004), smile(ivory, 0.04, 0.005, 0.013, 0.0075)]
  }
  return [cord(lip, face, [[-0.036, y + 0.011], [-0.02, y - 0.002], [0, y - 0.006], [0.02, y - 0.002], [0.036, y + 0.011]], 0.0048, lift + 0.002)]
}

/** One lock of hair: thick in the middle and drawn to a point. */
const lock = (hex: string, points: readonly Point[], r: number, tip = 0.25, flat = 0.7): Piece =>
  tube(hex, points.map(([x, y, z], i): Ring => { const t = i / (points.length - 1), k = t < 0.35 ? 0.75 + t * 0.7 : 1 - (t - 0.35) / 0.65 * (1 - tip); return [x, y, z, r * k, r * k * flat] }), { sides: 9, smooth: 3, ends: 0.9 })
function hairdo(a: Appearance, hair: string, light: string): Piece[] {
  const style = a.hair, cap = a.headwear === 'cap'
  if (style === 'bald') return []
  const pieces: Piece[] = [], f = (x: number, y: number, lift = 0.012) => cap ? on(headForm, x, Math.min(y, 0.088), lift * 0.4) : on(headForm, x, y, lift)
  const strand = (hex: string, points: readonly Point[], r: number, tip?: number, flat?: number) => lock(hex, points, cap && points[0][1] > 0.09 ? r * 0.6 : r, tip, flat)
  const nape = (hex: string) => egg(hex, 0, -0.012, 0.062, 0.322, 0.25, 0.246, undefined, 20)
  // Under a cap the locks start lower and the crown lies flat.
  const crown = (y: number) => cap ? Math.min(y, 0.115) : y, back = (z: number) => cap ? Math.min(-0.12, z) : z
  // The hair on the skull: it leaves the brow free in front and comes low in the neck.
  const skull = (hex: string) => egg(hex, 0, cap ? 0.04 : 0.066, 0.028, 0.372, cap ? 0.28 : 0.318, 0.37, [0.2, 0, 0], 22)
  const burns = () => both((s) => [tube(hair, [[s * 0.166, 0.09, -0.032, 0.026, 0.02], [s * 0.168, 0.03, -0.03, 0.02, 0.014], [s * 0.164, -0.024, -0.032, 0.009, 0.008]], { sides: 8, smooth: 2 })])
  if (style === 'undercut') {
    pieces.push(egg(shade(hair, 0.78), 0, 0.055, 0.03, 0.354, 0.29, 0.354, [0.2, 0, 0], 20), nape(shade(hair, 0.78)))
    if (!cap) for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.036, h = 0.055 - Math.abs(i - 3) * 0.008; pieces.push(strand(i % 3 === 1 ? light : hair, [[x * 1.05, 0.108, -0.135], [x * 1.1, 0.178 + h * 0.4, -0.155], [x * 1.05, 0.2 + h, -0.05], [x * 0.9, 0.2 + h * 0.5, 0.07], [x * 0.7, 0.135, 0.16]], 0.037, 0.4, 0.8)) }
    return pieces
  }
  pieces.push(skull(hair), nape(hair))
  const long = ['long', 'long-straight', 'long-curly'].includes(style), female = a.gender === 'female'
  if (style === 'spiky') {
    pieces.push(...burns())
    if (cap) for (const x of [-0.09, -0.02, 0.06]) pieces.push(strand(hair, [[x, 0.13, -0.12], f(x + 0.02, 0.1, 0.016), f(x + 0.035, 0.062, 0.012)], 0.026, 0.1))
    else for (let i = 0; i < 20; i++) {
      // Soft spikes grow out of the whole crown and lean forward a little.
      const t = 1 - (i + 0.5) / 20 * 0.86, q = i * 2.39996, r = Math.sqrt(1 - t * t), n: Point = [Math.cos(q) * r, t, Math.sin(q) * r]
      if (n[2] < -0.5 && t < 0.5) continue
      const root: Point = [n[0] * 0.15, 0.075 + n[1] * 0.12, 0.012 + n[2] * 0.15], far = 0.094 + (i * 7 % 5) * 0.008
      pieces.push(strand(i % 4 === 1 ? light : hair, [root, [root[0] + n[0] * far * 0.5, root[1] + n[1] * far * 0.5 + 0.008, root[2] + n[2] * far * 0.5 - 0.004], [root[0] + n[0] * far, root[1] + n[1] * far + 0.02, root[2] + n[2] * far - 0.018]], 0.056, 0.14, 0.95))
    }
    return pieces
  }
  if (style === 'short-curly' || style === 'long-curly') {
    const n = 34
    for (let i = 0; i < n; i++) {
      const t = 1 - (i + 0.5) / n * 1.12, q = i * 2.39996, r = Math.sqrt(1 - t * t), z = Math.sin(q) * r
      if ((z < -0.35 && t < 0.4) || (cap && t > 0.28)) continue
      const size = 0.088 + (i * 5 % 4) * 0.007
      pieces.push(egg(i % 4 === 2 ? light : hair, Math.cos(q) * r * 0.166, 0.07 + t * 0.142, 0.02 + z * 0.166, size, size * 0.92, size, undefined, 9))
    }
    if (style === 'short-curly') pieces.push(...burns())
    else pieces.push(...both((s) => Array.from({ length: 13 }, (_, i) => {
      const row = Math.floor(i / 3), y = -0.03 - row * 0.068, k = i % 3, size = 0.106 - row * 0.005
      return egg(i % 4 === 1 ? light : hair, s * (0.176 - k * 0.062 + (row % 2) * 0.01), y - (k === 1 ? 0.03 : 0), 0.045 + k * 0.05, size, size, size, undefined, 9)
    })))
    return pieces
  }
  // The fringe, in locks that start on the crown and lie on the forehead.
  const fringe = (roots: readonly number[], reach: (x: number) => readonly [number, number], r = 0.034) => roots.forEach((x, i) => { const [tx, ty] = reach(x); pieces.push(strand(i % 3 === 1 ? light : hair, [[x * (cap ? 0.95 : 0.75), crown(0.185), back(-0.06)], f(x * 0.95 + (tx - x) * 0.35, 0.13, 0.018), f(tx, ty, 0.012)], r, 0.18, 0.55)) })
  if (style === 'short') { fringe([-0.12, -0.075, -0.03, 0.02, 0.07, 0.115], (x) => [x + 0.032, 0.083 - Math.abs(x) * 0.12]); pieces.push(...burns()) }
  else if (style === 'side-part') {
    for (let i = 0; i < 5; i++) pieces.push(strand(i === 2 ? light : hair, [[0.07 - i * 0.008, crown(0.2 - i * 0.004), back(-0.05 + i * 0.022)], [-0.01 - i * 0.012, crown(0.2 - i * 0.006), cap ? -0.165 + i * 0.012 : -0.13 + i * 0.026], f(-0.095 - i * 0.012, 0.125 - i * 0.006, 0.022), f(-0.142 - i * 0.004, 0.068 - i * 0.004, 0.012)], 0.046, 0.25, 0.7))
    pieces.push(strand(hair, [[0.078, crown(0.195), back(-0.05)], f(0.115, 0.13, 0.018), f(0.143, 0.07, 0.01)], 0.036, 0.2, 0.6), ...burns())
  } else if (style === 'ponytail' || style === 'bun') {
    // Combed back tight, with two loose strands by the cheeks.
    if (!cap) for (const x of [-0.1, -0.05, 0, 0.05, 0.1]) pieces.push(strand(x === 0.05 ? light : hair, [f(x, 0.108, -0.02), [x * 1.05, 0.19, -0.07], [x * 0.7, 0.215, 0.05], [x * 0.3, 0.15, 0.17]], 0.03, 0.6, 0.5))
    pieces.push(...both((s) => [strand(hair, [f(s * 0.11, 0.11, 0.008), f(s * 0.148, 0.04, 0.014), f(s * 0.146, -0.045, 0.01), f(s * 0.136, -0.085, 0.006)], 0.016, 0.15)]))
  } else if (style === 'braids' || style === 'pigtails') {
    // A middle parting.
    pieces.push(...both((s) => [0, 1, 2].map((i) => strand(i === 1 ? light : hair, [[s * (cap ? 0.05 : 0.012), crown(0.2 - i * 0.004), back(-0.06 + i * 0.035)], f(s * (0.062 + i * 0.012), 0.142, 0.018), f(s * (0.12 + i * 0.01), 0.088, 0.012), [s * 0.17, 0.04, -0.05 + i * 0.02]], 0.036, 0.4, 0.6))))
  } else if (style === 'long-straight') fringe([-0.125, -0.085, -0.043, 0, 0.043, 0.085, 0.125], (x) => [x * 1.06, 0.066], 0.032)
  else fringe([-0.115, -0.07, -0.02, 0.035, 0.09, 0.125], (x) => [x - 0.024, 0.078 - Math.max(0, -x) * 0.1], 0.036)
  if (style === 'bob' || long) {
    const low = style === 'bob' ? -0.165 : style === 'long' ? -0.33 : -0.43, flick = style === 'long' ? 0.03 : 0
    pieces.push(tube(hair, [[0, 0.09, 0.05, 0.176, 0.13], [0, -0.03, 0.07, 0.186, 0.108], [0, (low - 0.03) * 0.55, 0.088, 0.18, 0.09], [0, low, 0.112 + flick, style === 'bob' ? 0.158 : 0.14, 0.05]], { sides: 20, smooth: 3, square: 2.5, ends: [0.5, 0.35] }))
    pieces.push(...both((s) => [
      tube(hair, [[s * 0.15, 0.12, -0.055, 0.04, 0.05], [s * 0.178, 0.02, -0.052, 0.034, 0.052], [s * 0.176, low * 0.55, -0.045, 0.03, 0.048], [s * (style === 'bob' ? 0.145 : 0.168), Math.max(low, -0.3), -0.05 - flick, 0.014, 0.03]], { sides: 10, smooth: 3 }),
      tube(light, [[s * (cap ? 0.18 : 0.12), crown(0.17), 0.04, 0.012], [s * 0.196, 0.04, 0.03, 0.013], [s * 0.196, low * 0.6, 0.045, 0.011]], { sides: 6, smooth: 3 }),
      ...(long ? [0.4, 0.75, 1].map((k, i) => strand(i === 1 ? light : hair, [[s * 0.12 * k, 0.02, 0.15], [s * 0.13 * k, low * 0.55, 0.172], [s * 0.105 * k, low - 0.03 * k, 0.16 + flick * 1.6]], 0.034, 0.3, 0.7)) : []),
    ]))
  }
  if (style === 'braids') pieces.push(...both((s) => [
    ...Array.from({ length: 6 }, (_, i) => [-1, 1].map((k) => egg((i + (k > 0 ? 1 : 0)) % 3 ? hair : light, s * 0.17 + k * 0.017, -0.045 - i * 0.05, 0.03 + (i % 2 ? 0.008 : -0.004), 0.062 - i * 0.003, 0.07, 0.066 - i * 0.003, [0, 0, k * 0.62], 9))).flat(),
    tube(a.trimColor, [[s * 0.17, -0.337, 0.032, 0.026], [s * 0.17, -0.362, 0.032, 0.026]], { sides: 10, ends: 0.3 }), strand(hair, [[s * 0.17, -0.355, 0.032], [s * 0.174, -0.39, 0.034], [s * 0.18, -0.43, 0.03]], 0.032, 0.1, 0.9),
  ]))
  if (style === 'pigtails') pieces.push(...both((s) => [
    { hex: a.trimColor, shape: placed(ringData(0.034, 0.015, 14), s * 0.186, 0.105, 0.03, [0, 0, s * -1.05]) },
    ...[-0.03, 0, 0.032].map((z, i) => strand(i === 1 ? light : hair, [[s * 0.17, 0.098, 0.03], [s * 0.25, 0.105, 0.03 + z], [s * 0.292, 0.02, 0.03 + z * 1.7], [s * 0.27, -0.09, 0.034 + z * 1.6], [s * 0.292, -0.165, 0.03 + z * 1.2]], 0.052, 0.08, 0.95)),
  ]))
  if (style === 'ponytail') pieces.push({ hex: a.trimColor, shape: placed(ringData(0.036, 0.016, 14), 0, 0.128, 0.2, [1.15, 0, 0]) },
    ...[-1, 0, 1].map((k) => strand(k ? hair : light, [[0, 0.125, 0.18], [k * 0.02, 0.135, 0.252], [k * 0.038, 0.03, 0.3], [k * 0.034, -0.1, 0.276], [k * 0.014, -0.215, 0.305 - Math.abs(k) * 0.01]], 0.058, 0.06, 0.9)))
  if (style === 'bun') {
    const y = cap ? 0.1 : 0.2, z = cap ? 0.225 : 0.13
    pieces.push({ hex: a.trimColor, shape: placed(ringData(0.056, 0.016, 16), 0, y - 0.034, z - 0.022, [0.65, 0, 0]) }, egg(hair, 0, y + 0.012, z + 0.012, 0.16, 0.14, 0.16, undefined, 16),
      tube(light, Array.from({ length: 12 }, (_, i): Ring => { const q = i / 11 * Math.PI * 3.1, r = 0.076 - i * 0.0046; return [Math.cos(q) * r, y + 0.018 + i * 0.0055, z + 0.012 + Math.sin(q) * r, 0.014] }), { sides: 7, smooth: 2 }))
  }
  return pieces
}
function headwear(a: Appearance, ink: string, ivory: string): Piece[] {
  const pieces: Piece[] = [], trim = a.trimColor
  if (a.hairAccessory === 'ribbon') pieces.push(...moved(bow(trim, a.dressTrimColor, 0.17), 0, 0.15, 0.216, [0, Math.PI, 0]))
  if (a.hairAccessory === 'hair-clip') pieces.push(tube(trim, [[...on(headForm, 0.098, 0.118, 0.036), 0.013, 0.01], [...on(headForm, 0.14, 0.09, 0.034), 0.013, 0.01]], { sides: 9 }), ...[0.106, 0.131].map((x) => dab(ivory, headForm, x, 0.12 - (x - 0.098) * 0.7, 0.014, 0.014, 0.01, 0.047, 8)))
  if (a.hairAccessory === 'earrings') pieces.push(...both((s) => [egg(trim, s * 0.186, -0.058, 0.004, 0.02, 0.02, 0.02, undefined, 9), tube(trim, [[s * 0.187, -0.062, 0.004, 0.0035], [s * 0.188, -0.086, 0.004, 0.0035]], { sides: 5 }), turned(a.dressTrimColor, [[0, -0.128], [0.011, -0.12], [0.013, -0.108], [0.006, -0.092], [0, -0.084]], s * 0.188, 0, 0.004, 10)]))
  if (a.headwear === 'cap') {
    const tilt = -0.07, dome: Piece[] = [turned(a.topColor, [[0.196, 0.076], [0.206, 0.08], [0.208, 0.112], [0.2, 0.158], [0.176, 0.204], [0.13, 0.24], [0.066, 0.26], [0, 0.265]], 0, 0, 0, 28), turned(shade(a.topColor, 0.8), [[0.2, 0.074], [0.211, 0.078], [0.212, 0.096], [0.205, 0.1]], 0, 0, 0, 28), egg(trim, 0, 0.265, 0, 0.034, 0.018, 0.034, undefined, 10)]
    for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * Math.PI * 2; dome.push(tube(shade(a.topColor, 0.82), [[0.209, 0.11], [0.2, 0.16], [0.176, 0.206], [0.13, 0.242], [0.066, 0.262], [0.01, 0.266]].map(([r, y]): Ring => [Math.cos(q) * r, y, Math.sin(q) * r, 0.0036]), { sides: 5, smooth: 1 })) }
    dome.push(sheet(trim, (u, v) => { const q = (0.5 - u) * 2.5, out = 0.198 + v * 0.142 * Math.cos(q * 0.98) ** 0.75; return [Math.sin(q) * out, 0.09 - 0.05 * Math.sin(q) ** 2 * (0.4 + v * 0.6) - v * 0.012, -Math.cos(q) * out] }, 18, 5, 0.016))
    dome.push(sheet(ivory, (u, v) => { const x = (0.5 - u) * 0.066, y = 0.132 + (v - 0.5) * 0.05 * Math.sqrt(Math.max(0.03, 1 - (x / 0.034) ** 2)); return [x, y, -Math.sqrt(0.211 ** 2 - x * x) + (y - 0.11) * 0.17] }, 8, 3, 0.008))
    pieces.push(...moved(dome, 0, 0, 0.012, [tilt, 0, 0]))
  }
  if (a.headwear === 'sports-headband') pieces.push(...moved([turned(trim, [[0.19, 0.082], [0.2, 0.082], [0.205, 0.09], [0.205, 0.118], [0.2, 0.126], [0.186, 0.126]], 0, 0, 0, 28), ...both((s) => [turned(a.topColor, [[0.2, s > 0 ? 0.114 : 0.089], [0.2075, s > 0 ? 0.114 : 0.089], [0.2075, s > 0 ? 0.119 : 0.094], [0.2, s > 0 ? 0.119 : 0.094]], 0, 0, 0, 28)])], 0, -0.006, 0.012, [-0.07, 0, 0]))
  if (a.headwear === 'headphones') {
    const top = a.hair === 'spiky' || a.hair === 'undercut' ? 0.285 : a.hair.endsWith('curly') ? 0.275 : 0.246
    pieces.push(tube(ink, [[-0.202, 0.0, 0.012, 0.012, 0.017], [-0.208, 0.09, 0.012, 0.012, 0.02], [-0.15, top - 0.05, 0.012, 0.013, 0.024], [0, top, 0.012, 0.014, 0.027], [0.15, top - 0.05, 0.012, 0.013, 0.024], [0.208, 0.09, 0.012, 0.012, 0.02], [0.202, 0.0, 0.012, 0.012, 0.017]], { sides: 9, smooth: 4 }),
      ...both((s) => moved([turned('#3d3440', [[0, 0], [0.05, 0], [0.058, 0.012], [0.054, 0.026], [0, 0.026]], 0, 0, 0, 18), turned(ink, [[0, 0.02], [0.05, 0.022], [0.054, 0.036], [0.046, 0.054], [0, 0.056]], 0, 0, 0, 18), turned(trim, [[0, 0.054], [0.032, 0.055], [0.028, 0.063], [0, 0.064]], 0, 0, 0, 16)], s * 0.17, -0.014, 0.012, [0, 0, s * -Math.PI / 2])))
  }
  return pieces
}
function eyewear(a: Appearance, ink: string): Piece[] {
  if (a.eyewear === 'none') return []
  const dark = a.eyewear === 'sunglasses', y = 0.006, z = -0.196
  return [
    ...both((s) => {
      const rim: Ring[] = Array.from({ length: 21 }, (_, i) => { const q = i / 20 * Math.PI * 2, c = Math.cos(q), d = Math.sin(q), r = (Math.abs(c) ** 3 + Math.abs(d) ** 3) ** (-1 / 3); return [s * 0.069 + c * r * 0.051, y + d * r * 0.042, z + Math.abs(s * 0.069 + c * r * 0.051) * 0.2, 0.0062] })
      const lens = (hex: string, k: number, out: number) => sheet(hex, (u, v) => { const q = (0.5 - u) * 2, w = (0.5 - v) * -2, x = q * Math.sqrt(1 - w * w * 0.42) * 0.05 * k, t = w * Math.sqrt(1 - q * q * 0.42) * 0.041 * k; return [s * 0.069 + x, y + t, z + Math.abs(s * 0.069 + x) * 0.2 - out] }, 8, 8, 0.005)
      return [tube(ink, rim, { sides: 7, smooth: 1, ends: 0 }), tube(ink, [[s * 0.119, y + 0.02, z + 0.024, 0.0068], [s * 0.166, y + 0.02, z + 0.075, 0.0066], [s * 0.19, y + 0.018, -0.02, 0.006], [s * 0.19, y + 0.002, 0.03, 0.006]], { sides: 7, smooth: 3 }),
        ...(dark ? [lens('#364053', 1, 0), tube('#818c9f', [[s * 0.069 - 0.026, y + 0.004, z + 0.002, 0.004], [s * 0.069 - 0.006, y + 0.025, z + 0.005, 0.004]], { sides: 6 })] : [])]
    }),
    tube(ink, [[-0.02, y + 0.012, z + 0.003, 0.006], [0, y + 0.018, z - 0.001, 0.006], [0.02, y + 0.012, z + 0.003, 0.006]], { sides: 7, smooth: 3 }),
  ]
}

// --- The chest ---
const bareNeck = ['tank', 'off-shoulder', 'camisole', 'halter-top']
/** The skin over the collarbones, for tops and dresses that leave them free. */
export const barePieces = (skin: string, y = 0.33): Piece[] => [shell(skin, chestForm, y, 0.512, -0.003, [0, 0.3])]
export const showsNeck = (a: Appearance, dressOn: boolean) => dressOn ? a.dress !== 'casual-dress' : bareNeck.includes(a.top)

const buttons = (hex: string, x: number, ys: readonly number[], lift = 0.012, size = 0.017) => ys.map((y) => dab(hex, chestForm, x, y, size, size, 0.009, lift, 9))
const crew = (hex: string, r = 0.013): Piece => ({ hex, shape: loftData(neckLoop(0.5, 0.09, 0.082, 0.012).map(([x, y, z]): Ring => [x, y, z, r * 0.75, r]), { sides: 8, smooth: 1, ends: 0 }) })
/** A ring of points round the neck that dips in front. */
function neckLoop(y: number, w: number, d: number, dip: number): Ring[] {
  return Array.from({ length: 25 }, (_, i) => { const q = i / 24 * Math.PI * 2; return [Math.sin(q) * w, y - dip * Math.max(0, -Math.cos(q)) ** 2, Math.cos(q) * d - 0.009, 0.012] })
}
/** A folded collar: two wings that open at the throat. */
const collar = (hex: string, drop = 0.05, wide = 0.034): Piece[] => both((s) => [sheet(hex, (u, v) => {
  const q = (s > 0 ? u : 1 - u) * 2.86, k = (q / 2.86) ** 3, r = 0.084 + v * (wide + 0.022 * k), y = 0.526 - 0.012 * k - v * (0.03 + drop * k)
  return [s * Math.sin(q) * r * 1.05, y, Math.cos(q) * r * (0.94 + v * 0.1) - 0.008]
}, 14, 3, 0.012)])
const straps = (hex: string, x: number, r: number): Piece[] => both((s) => [tube(hex, [[...on(chestForm, s * x, 0.36, 0.002), r, 0.007], [...on(chestForm, s * (x - 0.004), 0.44, 0.003), r, 0.007], [s * (x - 0.012), 0.507, -0.004, r, 0.007], [...on(chestForm, s * (x - 0.004), 0.44, 0.003, true), r, 0.007], [...on(chestForm, s * x, 0.36, 0.002, true), r, 0.007]], { sides: 8, smooth: 3 })])

export function topPieces(a: Appearance): Piece[] {
  const { top: style, topColor: top, trimColor: trim, skin } = a, seam = shade(top, 0.72), ivory = '#fff1dd', line = '#251d28', c = chestForm
  const pieces: Piece[] = []
  const cloth = (y0: number, y1: number, lift = 0.004) => pieces.push(shell(top, c, y0, y1, lift, [0.05, 0.2]))
  const band = (hex: string, y0: number, y1: number, lift = 0.01) => pieces.push(shell(hex, c, y0, y1, lift, 0.12))
  const cropped = style === 'cropped-cardigan' || style === 'crop-top'
  if (style === 'off-shoulder') { cloth(-0.03, 0.385); pieces.push(shell(top, c, 0.31, 0.392, 0.026, 0.3), shell(trim, c, 0.372, 0.392, 0.03, 0.2)); band(seam, -0.034, -0.008) }
  else if (style === 'camisole') { cloth(-0.03, 0.385); pieces.push(...straps(trim, 0.108, 0.012)); band(trim, 0.374, 0.392, 0.007); band(seam, -0.034, -0.012); pieces.push(dab(trim, c, 0, 0.372, 0.03, 0.022, 0.014, 0.012)) }
  else if (style === 'halter-top') { cloth(-0.03, 0.38); band(seam, -0.034, -0.008); pieces.push(...both((s) => [tube(top, [[...on(c, s * 0.1, 0.34, 0.004), 0.034, 0.008], [...on(c, s * 0.07, 0.42, 0.004), 0.022, 0.008], [s * 0.062, 0.5, -0.075, 0.014, 0.008], [s * 0.06, 0.528, 0.02, 0.012, 0.008], [0, 0.522, 0.078, 0.011, 0.008]], { sides: 9, smooth: 3 })])) }
  else if (style === 'tank') { cloth(-0.03, 0.4); band(seam, -0.034, -0.01); pieces.push(...straps(top, 0.112, 0.03), cord(trim, c, [[-0.086, 0.4], [-0.05, 0.372], [0, 0.362], [0.05, 0.372], [0.086, 0.4]], 0.008, 0.008), cord(trim, c, [[-0.086, 0.4], [0, 0.385], [0.086, 0.4]], 0.008, 0.008, true)) }
  else if (cropped) { pieces.push(shell(top, c, 0.16, 0.512, 0.006, [0.1, 0.2])); band(trim, 0.152, 0.18, 0.012); pieces.push(shell(skin, c, -0.04, 0.2, -0.008, 0)) }
  else { cloth(-0.03, 0.512); band(seam, -0.036, -0.006, 0.009) }

  if (style === 'hoodie') {
    const hood = shade(top, 0.86)
    pieces.push(egg(top, 0, 0.462, 0.152, 0.33, 0.19, 0.19, [0.45, 0, 0], 18), egg(hood, 0, 0.516, 0.128, 0.24, 0.1, 0.13, [0.3, 0, 0], 14))
    pieces.push({ hex: top, shape: loftData(Array.from({ length: 17 }, (_, i): Ring => { const q = (i / 16 - 0.5) * 5.2; return [Math.sin(q) * 0.112, 0.5 + 0.018 * Math.cos(q) - 0.045 * Math.max(0, -Math.cos(q)), Math.cos(q) * 0.108 - 0.006, 0.027, 0.024] }), { sides: 9, smooth: 1 }) })
    pieces.push(...both((s) => [cord(ivory, c, [[s * 0.036, 0.436], [s * 0.043, 0.38], [s * 0.04, 0.322]], 0.0055, 0.012), dab(ivory, c, s * 0.04, 0.316, 0.015, 0.026, 0.014, 0.012, 8)]))
    pieces.push(sheet(shade(top, 0.92), (u, v) => on(c, (0.5 - u) * (0.27 - 0.1 * v ** 1.6), 0.035 + v * 0.125, 0.014), 10, 5, 0.012), cord(seam, c, [[-0.086, 0.158], [0, 0.162], [0.086, 0.158]], 0.0045, 0.018), ...both((s) => [cord(seam, c, [[s * 0.132, 0.05], [s * 0.116, 0.11], [s * 0.086, 0.158]], 0.005, 0.018)]))
  } else if (style === 'jacket' || style === 'varsity-jacket') {
    const varsity = style === 'varsity-jacket'
    pieces.push(patch(varsity ? seam : trim, c, 0, 0.232, 0.034, 0.5, { lift: 0.01 }), ...(varsity ? buttons(ivory, 0, [0.03, 0.12, 0.21, 0.3, 0.39], 0.015, 0.02) : [cord(ivory, c, [[0, -0.015], [0, 0.15], [0, 0.3], [0, 0.462]], 0.005, 0.016), dab(ivory, c, 0, 0.43, 0.014, 0.034, 0.012, 0.022, 8)]))
    if (varsity) {
      band(trim, -0.04, 0.004, 0.012); band(top, -0.026, -0.014, 0.0145); pieces.push(crew(trim, 0.022))
      // The club letter on the heart.
      pieces.push(cord(trim, c, [[-0.09, 0.4], [-0.09, 0.36], [-0.09, 0.318]], 0.011, 0.009), cord(trim, c, [[-0.09, 0.4], [-0.12, 0.395], [-0.126, 0.379], [-0.116, 0.363], [-0.09, 0.36]], 0.0095, 0.009), cord(trim, c, [[-0.09, 0.36], [-0.122, 0.355], [-0.13, 0.338], [-0.12, 0.322], [-0.09, 0.318]], 0.0095, 0.009))
    } else pieces.push(...collar(top, 0.03, 0.026), ...both((s) => [cord(seam, c, [[s * 0.1, 0.15], [s * 0.15, 0.095]], 0.007, 0.008), cord(seam, c, [[s * 0.03, 0.4], [s * 0.1, 0.415], [s * 0.18, 0.4]], 0.0035, 0.005)]))
  } else if (style === 'polo') pieces.push(...collar(trim, 0.036), patch(trim, c, 0, 0.405, 0.034, 0.11, { lift: 0.008 }), ...buttons(ivory, 0, [0.376, 0.416], 0.014, 0.014))
  else if (style === 'striped-tee') { for (const y of [0.05, 0.13, 0.21, 0.29, 0.37]) band(trim, y, y + 0.034, 0.0068); pieces.push(crew(seam)) }
  else if (style === 'badminton-jersey') {
    pieces.push(...both((s) => [wrap(trim, c, s > 0 ? 1.02 : -2.12, s > 0 ? 2.12 : -1.02, 0.0, 0.3, 0.0085), cord(trim, c, [[s * 0.09, 0.462], [s * 0.15, 0.4], [s * 0.196, 0.3]], 0.0075, 0.006)]), crew(trim))
    // A small shuttle on the chest and a bar across the back.
    pieces.push(...moved([egg(ivory, 0, -0.02, 0, 0.022, 0.018, 0.012, undefined, 9), ...[-0.4, 0, 0.4].map((t) => tube(ivory, [[Math.sin(t) * 0.01, -0.01, 0, 0.004], [Math.sin(t) * 0.05, 0.034, 0, 0.0075, 0.004]], { sides: 6 }))], ...on(c, 0.085, 0.352, 0.009), [0, -0.12, -0.35]), patch(trim, c, 0, 0.345, 0.2, 0.045, { back: true, round: 0.5, lift: 0.008 }))
  } else if (style === 'long-sleeve') pieces.push(crew(seam), patch(seam, c, -0.1, 0.33, 0.085, 0.09, { round: 0.35, lift: 0.008 }), cord(shade(top, 0.6), c, [[-0.14, 0.372], [-0.1, 0.372], [-0.06, 0.372]], 0.004, 0.013))
  else if (style === 't-shirt') pieces.push(crew(trim, 0.015), patch(ivory, c, 0, 0.27, 0.16, 0.12, { round: 1, lift: 0.008 }), ...moved([egg(top, 0, -0.028, 0, 0.034, 0.028, 0.012, undefined, 10), ...[-0.5, -0.17, 0.17, 0.5].map((t) => tube(top, [[Math.sin(t) * 0.012, -0.014, 0, 0.005], [Math.sin(t) * 0.075, 0.034, 0, 0.009, 0.004]], { sides: 6 }))], ...on(c, 0, 0.272, 0.012)))
  else if (style === 'wrap-top') { pieces.push(cord(seam, c, [[-0.075, 0.47], [-0.03, 0.38], [0.05, 0.25], [0.15, 0.13]], 0.013, 0.006), cord(seam, c, [[0.075, 0.47], [0.04, 0.4], [0.005, 0.345]], 0.013, 0.006)); band(trim, 0.075, 0.118, 0.012); pieces.push(...moved(bow(trim, trim, 0.1), ...on(c, 0.15, 0.1, 0.018), [0, -0.6, 0])) }
  else if (style === 'blouse' || style === 'bow-blouse' || style === 'sailor-blouse') {
    if (style !== 'sailor-blouse') pieces.push(patch(style === 'blouse' ? trim : ivory, c, 0, 0.225, 0.036, 0.46, { lift: 0.008 }), ...buttons(style === 'blouse' ? ivory : trim, 0, [0.06, 0.15, 0.24, 0.33], 0.0135, 0.015), ...both((s) => [cord(seam, c, [[s * 0.1, 0.44], [s * 0.105, 0.3], [s * 0.095, 0.02]], 0.0035, 0.005)]))
    if (style === 'blouse') pieces.push(...collar(trim, 0.055))
    if (style === 'bow-blouse') pieces.push(...collar(trim, 0.03, 0.024), ...moved(bow(trim, seam, 0.15), ...on(c, 0, 0.432, 0.028)))
    if (style === 'sailor-blouse') {
      pieces.push(...collar(trim, 0.09, 0.05), sheet(trim, (u, v) => on(c, (u - 0.5) * 0.24, 0.47 - v * 0.17, 0.014, true), 8, 6, 0.01), ...[0.02, 0.036].map((e) => tube(ivory, ([[-0.12 + e, 0.44], [-0.12 + e, 0.3 + e], [0, 0.3 + e], [0.12 - e, 0.3 + e], [0.12 - e, 0.44]] as const).map(([x, y]): Ring => [...on(c, x, y, 0.021, true), 0.0035]), { sides: 5, smooth: 1 })))
      pieces.push(...moved(bow(ivory, ivory, 0.12), ...on(c, 0, 0.385, 0.024)))
    }
  } else if (style === 'cardigan' || style === 'cropped-cardigan') {
    const low = style === 'cardigan' ? -0.02 : 0.17
    // The V shows the tee underneath; both edges are bound.
    pieces.push(sheet(ivory, (u, v) => on(c, (0.5 - u) * 0.14 * v, 0.33 + v * 0.15, 0.0085), 6, 6, 0.008), ...both((s) => [cord(trim, c, [[s * 0.078, 0.482], [s * 0.046, 0.41], [s * 0.012, 0.33], [s * 0.012, (0.33 + low) / 2], [s * 0.012, low]], 0.0115, 0.0085)]), ...buttons(ivory, 0.013, style === 'cardigan' ? [0.03, 0.11, 0.19, 0.27] : [0.205, 0.255, 0.305], 0.019, 0.017), crew(trim, 0.014))
    pieces.push(...both((s) => [patch(seam, c, s * 0.118, style === 'cardigan' ? 0.11 : 0.235, 0.078, 0.066, { round: 0.3, lift: 0.0085 })]))
  } else if (style === 'crop-top') pieces.push(crew(trim, 0.015), cord(trim, c, [[-0.03, 0.3], [0, 0.27], [0.03, 0.3], [0.016, 0.322], [0, 0.306], [-0.016, 0.322], [-0.03, 0.3]], 0.007, 0.01))
  else if (style === 'sportswear') pieces.push(crew(trim), ...both((s) => [wrap(trim, c, s > 0 ? 1.05 : -2.1, s > 0 ? 2.1 : -1.05, 0, 0.36, 0.0085), wrap(ivory, c, s > 0 ? 1.42 : -1.72, s > 0 ? 1.72 : -1.42, 0, 0.35, 0.0125)]), cord(ivory, c, [[0.07, 0.35], [0.09, 0.33], [0.125, 0.38]], 0.008, 0.007))
  else if (style === 'puff-sleeve') pieces.push(crew(seam, 0.015), ...both((s) => [cord(seam, c, [[s * 0.07, 0.45], [s * 0.085, 0.28], [s * 0.078, 0]], 0.0035, 0.005)]), ...moved(bow(trim, trim, 0.07, false), ...on(c, 0, 0.44, 0.016)))
  else if (style === 'peplum-top') { const t = [0.1, 0.205, 0.147] as const, w = [-0.075, 0.268, 0.21] as const; pieces.push(flare(top, t, w, 9, 0.045), flareHem(trim, t, w, 9, 0.045), crew(trim, 0.014)); band(trim, 0.086, 0.112, 0.012) }
  else if (style === 'cute-sweater') {
    for (const y of [0.045, 0.07, 0.4, 0.425]) band(trim, y, y + 0.012, 0.008)
    pieces.push(crew(seam, 0.02))
    // A little bear on the front.
    pieces.push(...both((s) => [dab(ivory, c, s * 0.056, 0.302, 0.046, 0.046, 0.012, 0.004, 12), dab(trim, c, s * 0.056, 0.302, 0.024, 0.024, 0.01, 0.009, 9)]), dab(ivory, c, 0, 0.238, 0.16, 0.132, 0.02, 0.003, 18), ...both((s) => [dab(line, c, s * 0.03, 0.25, 0.013, 0.017, 0.008, 0.013, 8)]), dab(trim, c, 0, 0.222, 0.05, 0.038, 0.012, 0.012, 12), dab(line, c, 0, 0.23, 0.016, 0.011, 0.008, 0.019, 8), cord(line, c, [[-0.012, 0.215], [0, 0.209], [0.012, 0.215]], 0.0028, 0.019))
  } else if (!bareNeck.includes(style)) pieces.push(crew(seam))
  if (a.backpack) pieces.push(...backpack(line, trim, ivory, style === 'hoodie' ? 0.04 : 0))
  return pieces
}
/** A school bag with a flap, a pocket and two padded straps. */
export const backpack = (hex: string, trim: string, pale: string, out = 0): Piece[] => [
  tube(hex, [[0, 0.06, 0.225 + out, 0.152, 0.082], [0, 0.12, 0.232 + out, 0.166, 0.092], [0, 0.3, 0.23 + out, 0.166, 0.09], [0, 0.42, 0.218 + out, 0.14, 0.072]], { sides: 20, smooth: 3, square: 3.2, ends: [0.3, 0.7] }),
  tube(shade(trim, 0.92), [[0, 0.08, 0.31 + out, 0.112, 0.036], [0, 0.2, 0.314 + out, 0.112, 0.034]], { sides: 18, square: 3.4, ends: 0.35 }), tube(trim, [[-0.1, 0.205, 0.338 + out, 0.011], [0.1, 0.205, 0.338 + out, 0.011]], { sides: 7 }), tube(pale, [[0.05, 0.2, 0.35 + out, 0.006], [0.054, 0.165, 0.354 + out, 0.008]], { sides: 6 }),
  tube(trim, Array.from({ length: 9 }, (_, i): Ring => { const q = i / 8 * Math.PI; return [Math.cos(q) * 0.15, 0.31 + Math.sin(q) * 0.125, 0.262 + out + Math.sin(q) * 0.022, 0.007] }), { sides: 6, smooth: 2 }), tube(shade(hex, 1.5), [[-0.036, 0.448, 0.215 + out, 0.01], [-0.026, 0.496, 0.215 + out, 0.01], [0.026, 0.496, 0.215 + out, 0.01], [0.036, 0.448, 0.215 + out, 0.01]], { sides: 7, smooth: 3 }),
  ...both((s) => [tube(hex, [[s * 0.1, 0.4, 0.17 + out, 0.02, 0.01], [s * 0.118, 0.486, 0.07, 0.024, 0.011], [s * 0.126, 0.5, -0.02, 0.026, 0.012], [...on(chestForm, s * 0.138, 0.42, 0.008), 0.026, 0.012], [...on(chestForm, s * 0.146, 0.3, 0.012), 0.025, 0.012], [...on(chestForm, s * 0.17, 0.18, 0.012), 0.02, 0.01], [...round(chestForm, s * 1.57, 0.11, 0.013), 0.017, 0.009], [s * 0.15, 0.1, 0.16 + out, 0.016, 0.009]].map(([x, y, z, w, d]): Ring => [x, y, z, w, d]), { sides: 9, smooth: 3 }), dab(trim, chestForm, s * 0.147, 0.27, 0.052, 0.02, 0.012, 0.022, 10)]),
]
export function bodicePieces(a: Appearance): Piece[] {
  const dress = a.dressColor, trim = a.dressTrimColor, ivory = '#fff1dd', c = chestForm, style = a.dress
  const high = style === 'casual-dress' ? 0.512 : style === 'elegant-dress' ? 0.4 : 0.41
  const pieces: Piece[] = [shell(dress, c, -0.04, high, 0.005, [0, 0.15]), shell(trim, c, 0.0, 0.032, 0.012, 0.15)]
  if (style === 'summer-dress') pieces.push(...straps(trim, 0.108, 0.013), shell(trim, c, high - 0.02, high + 0.002, 0.009, 0.15), ...buttons(ivory, 0, [0.09, 0.17, 0.25, 0.33], 0.009, 0.02), ...moved(bow(trim, trim, 0.09, false), ...on(c, 0, high - 0.012, 0.018)))
  else if (style === 'elegant-dress') pieces.push(...both((s) => [tube(dress, [[...on(c, s * 0.1, 0.36, 0.005), 0.05, 0.009], [...on(c, s * 0.13, 0.43, 0.005), 0.03, 0.009], [s * 0.122, 0.502, -0.004, 0.022, 0.009], [...on(c, s * 0.115, 0.43, 0.005, true), 0.032, 0.009], [...on(c, s * 0.1, 0.37, 0.005, true), 0.05, 0.009]], { sides: 9, smooth: 3 })]), cord(trim, c, [[-0.1, 0.4], [-0.045, 0.375], [0, 0.352], [0.045, 0.375], [0.1, 0.4]], 0.009, 0.01), cord(trim, c, [[0, 0.35], [0, 0.2], [0, 0.03]], 0.006, 0.008), ...Array.from({ length: 11 }, (_, i) => { const q = (i / 10 - 0.5) * 2.5; return egg('#fff1dd', Math.sin(q) * 0.092, 0.487 - 0.035 * Math.cos(q), -Math.cos(q) * 0.098 - 0.012, 0.018, 0.018, 0.018, undefined, 8) }))
  else if (style === 'sports-dress') pieces.push(...straps(dress, 0.112, 0.032), ...both((s) => [wrap(trim, c, s > 0 ? 1.1 : -2.04, s > 0 ? 2.04 : -1.1, 0.03, 0.36, 0.0095)]), cord(trim, c, [[-0.084, high], [0, high - 0.032], [0.084, high]], 0.008, 0.009), cord(ivory, c, [[0.066, 0.33], [0.084, 0.31], [0.118, 0.36]], 0.008, 0.008))
  else pieces.push(...collar(trim, 0.045), patch(trim, c, 0, 0.36, 0.03, 0.2, { lift: 0.0085 }), ...buttons(ivory, 0, [0.29, 0.35, 0.41], 0.014, 0.014))
  return pieces
}

// --- The arms ---
/** Which cloth covers an arm: down to the elbow, to the wrist, or none. */
export type SleeveLook = { hex: string; bare: boolean; puff: boolean; long: boolean; stripe?: string; seam: string; trim: string }
/** The upper sleeve; its shoulder is the low end. `long` is the length its space is
 * stretched over, or 1 for the balance arm, whose space is not stretched. */
export function sleevePieces({ hex, bare, puff, long: full, stripe, seam, trim }: SleeveLook, long: number): Piece[] {
  // A stretched space squeezes heights, so each height is given in metres and divided by its length.
  const flat = long === 1, y = (metres: number) => (metres - (flat ? 0.106 : 0.0765)) / long, r = bare ? 0.057 : 0.079
  const at = (metres: number, wide: number): Ring => [0, y(metres), 0, wide]
  const ends = flat ? 0.3 : 0.1
  if (bare) return [tube(hex, [at(-0.05, 0.026), at(-0.034, 0.05), at(0, 0.064), at(0.08, 0.058), at(0.2, 0.051), at(0.235, 0.047)], { sides: 14, smooth: 2, ends })]
  if (puff) return [
    tube(hex, [at(-0.07, 0.04), at(-0.045, 0.078), at(0.01, 0.108), at(0.07, 0.112), at(0.125, 0.09), at(0.15, 0.066)], { sides: 18, smooth: 3, ends }),
    ...Array.from({ length: 9 }, (_, i) => { const q = i / 9 * Math.PI * 2; return tube(seam, [[-0.045, 0.079], [0.01, 0.1085], [0.07, 0.1125], [0.125, 0.0905]].map(([m, w]): Ring => [Math.cos(q) * w, y(m), Math.sin(q) * w, 0.0028]), { sides: 5, smooth: 3 }) }),
    tube(trim, [at(0.143, 0.069), at(0.17, 0.069)], { sides: 18, ends }),
  ]
  return [
    tube(hex, [at(-0.062, 0.03), at(-0.045, 0.057), at(-0.01, 0.079), at(0.06, r + 0.003), at(0.14, full ? 0.072 : r - 0.004), at(full ? (flat ? 0.285 : 0.262) : 0.206, full ? 0.062 : r - 0.002)], { sides: 16, smooth: 2, ends: [ends, 0.05] }),
    ...(full ? [] : [tube(seam, [at(0.19, r + 0.0025), at(0.21, r + 0.0025)], { sides: 16, ends: 0.05 })]), ...(stripe ? [0.06, 0.125].map((m) => tube(stripe, [at(m, r + 0.0055 - m * 0.02), at(m + 0.03, r + 0.0045 - m * 0.02)], { sides: 16, ends: 0.05 })) : []),
  ]
}
/** A long sleeve's lower half from the elbow (-0.5) to its cuff at the wrist (0.5). */
export const cuffPieces = (hex: string, cuff: string): Piece[] => [
  egg(hex, 0, -0.5, 0, 0.128, 0.56, 0.128, undefined, 14), tube(hex, [[0, -0.5, 0, 0.063], [0, -0.1, 0, 0.062], [0, 0.24, 0, 0.056], [0, 0.34, 0, 0.054]], { sides: 14, smooth: 2, ends: 0 }),
  tube(cuff, [[0, 0.28, 0, 0.051], [0, 0.31, 0, 0.058], [0, 0.41, 0, 0.056], [0, 0.44, 0, 0.049]], { sides: 14, smooth: 1, ends: 0 }),
]
/** The round of an elbow, `long` as its space is stretched, and the neck. */
export const elbowPieces = (skin: string, long: number): Piece[] => [egg(skin, 0, 0, 0, 0.106, 0.106 / long, 0.106, undefined, 14)]
export const neckPieces = (skin: string): Piece[] => [tube(skin, [[0, 0.46, -0.008, 0.076], [0, 0.53, -0.014, 0.067], [0, 0.61, -0.018, 0.066]], { sides: 22, smooth: 3, ends: 0 })]
/** An open hand at the end of a forearm: +y runs to the fingers. */
export const handPieces = (skin: string): Piece[] => [
  egg(skin, 0, 0.034, 0, 0.078, 0.098, 0.05, undefined, 12), ...[-0.026, -0.009, 0.009, 0.026].map((x, i) => tube(skin, [[x, 0.055, 0, 0.0125], [x * 1.12, 0.096 + (i === 1 || i === 2 ? 0.006 : 0), 0.006, 0.0118], [x * 1.08, 0.118 + (i === 1 || i === 2 ? 0.009 : 0), 0.018, 0.0098]], { sides: 7, smooth: 2 })),
  tube(skin, [[0.03, 0.014, 0, 0.0145], [0.05, 0.044, 0.008, 0.0135], [0.05, 0.072, 0.014, 0.011]], { sides: 7, smooth: 2 }),
]
/** A fist round a racket grip; the grip runs along y through the middle. */
export const fistPieces = (skin: string): Piece[] => [
  egg(skin, -0.012, -0.004, 0.012, 0.072, 0.092, 0.07, undefined, 12), ...[0, 1, 2, 3].map((i) => tube(skin, [[-0.034, 0.03 - i * 0.021, -0.004, 0.0125], [-0.018, 0.031 - i * 0.021, -0.031, 0.0125], [0.012, 0.031 - i * 0.021, -0.034, 0.0122], [0.029, 0.029 - i * 0.021, -0.012, 0.0105]], { sides: 7, smooth: 2 })),
  tube(skin, [[-0.02, 0.026, 0.026, 0.0145], [0.012, 0.046, 0.02, 0.0135], [0.031, 0.052, -0.004, 0.011]], { sides: 7, smooth: 2 }),
]

// --- The hips and legs ---
const skirtTop = [0.045, 0.208, 0.15] as const
export function hipPieces(a: Appearance): Piece[] {
  const hex = a.bottomColor, hem = shade(hex, 0.7), trim = a.trimColor, style = a.bottom, h = hipForm, pieces: Piece[] = [shell(hex, h, -0.11, 0.12, 0.003, [0.7, 0.1])]
  if (style === 'skirt') { const low = [-0.185, 0.29, 0.262] as const; return [...pieces, flare(hex, skirtTop, low, 12, 0.035), flareHem(hem, skirtTop, low, 12, 0.035), shell(hem, h, 0.03, 0.066, 0.011, 0.15)] }
  if (style === 'sports-shorts' || style === 'long-shorts') return [...pieces, shell(hem, h, 0.045, 0.084, 0.008, 0.15), ...both((s) => [cord('#fff1dd', h, [[s * 0.008, 0.06], [s * 0.022, 0.03], [s * 0.026, -0.012]], 0.0042, 0.013)])]
  const buckle = style === 'jeans' ? trim : '#ead9ae'
  return [...pieces, shell(style === 'leggings' ? hem : shade(hem, 0.72), h, 0.046, 0.082, 0.009, 0.15), ...(style === 'leggings' ? [] : [sheet(buckle, (u, v) => on(h, (0.5 - u) * 0.05, 0.064 + (v - 0.5) * 0.036, 0.016), 3, 2, 0.008), ...[-0.13, -0.07, 0.07, 0.13].map((x) => patch(hex, h, x, 0.064, 0.014, 0.05, { lift: 0.014 })), cord(hem, h, [[0, 0.042], [0.003, -0.02], [0.012, -0.05]], 0.0035, 0.004), ...both((s) => [cord(hem, h, [[s * 0.1, 0.044], [s * 0.128, 0.01], [s * 0.17, -0.004]], 0.004, 0.004)])])]
}
export function skirtPieces(a: Appearance): Piece[] {
  const dress = a.dressColor, trim = a.dressTrimColor, style = a.dress
  const low = style === 'elegant-dress' ? [-0.3, 0.29, 0.285] as const : style === 'sports-dress' ? [-0.2, 0.28, 0.262] as const : style === 'casual-dress' ? [-0.22, 0.285, 0.27] as const : [-0.25, 0.315, 0.29] as const
  const [folds, deep] = style === 'sports-dress' ? [16, 0.03] : style === 'casual-dress' ? [7, 0.03] : style === 'elegant-dress' ? [6, 0.05] : [10, 0.045]
  const pieces = [flare(dress, [0.09, 0.2, 0.143], low, folds, deep), flareHem(trim, [0.09, 0.2, 0.143], low, folds, deep), shell(shade(dress, 0.72), hipForm, -0.11, 0.06, -0.006, 0.6)]
  if (style === 'elegant-dress') pieces.push(shell(trim, hipForm, 0.055, 0.088, 0.014, 0.2), ...moved(bow(trim, trim, 0.15), 0, 0.072, 0.17, [0, Math.PI, 0]))
  return pieces
}
/** A thigh from the hip (-0.5) to the knee (0.5); its space is stretched over about 0.36 m. */
export function thighPieces(a: Appearance, bare: boolean, side = 1): Piece[] {
  const skin = a.skin, hex = a.bottomColor, hem = shade(hex, 0.7), style = a.bottom
  const leg = (r: number, knee: number, tone: string): Piece[] => [tube(tone, [[0, -0.6, 0, r * 0.86], [0, -0.4, 0, r], [0, 0, 0, r * 0.97], [0, 0.5, 0, knee]], { sides: 16, smooth: 2, ends: 0 }), egg(tone, 0, 0.5, 0, knee * 2.03, knee * 5.4, knee * 2.03, undefined, 14)]
  if (bare) return leg(0.0715, 0.0585, skin)
  if (style === 'sports-shorts') return [tube(hex, [[0, -0.62, 0, 0.084], [0, -0.4, 0, 0.096], [0, 0.1, 0, 0.097], [0, 0.36, 0, 0.099]], { sides: 16, smooth: 2, ends: [0, 0] }), tube(hem, [[0, 0.28, 0, 0.1015], [0, 0.37, 0, 0.1025]], { sides: 16, ends: 0 }), ...both((s) => [tube(a.trimColor, [[s * 0.097, -0.35, 0, 0.004, 0.013], [s * 0.099, 0.27, 0, 0.004, 0.013]], { sides: 6, ends: 0 })]), ...leg(0.066, 0.0585, skin)]
  const slim = style === 'leggings', pieces = leg(0.099, slim ? 0.064 : style === 'long-shorts' ? 0.083 : 0.079, hex)
  if (style === 'cargo-pants') pieces.push(...[side].flatMap((s) => [tube(hem, [[s * 0.088, -0.16, 0, 0.026, 0.062], [s * 0.086, 0.18, 0, 0.026, 0.062]], { sides: 14, square: 3.4, ends: 0.3 }), tube(hex, [[s * 0.092, -0.19, 0, 0.028, 0.066], [s * 0.092, -0.09, 0, 0.028, 0.066]], { sides: 14, square: 3.4, ends: 0.2 }), egg('#ead9ae', s * 0.121, -0.12, 0, 0.01, 0.045, 0.018, undefined, 8)]))
  if (style === 'jeans' || style === 'trousers') pieces.push(...both((s) => [tube(hem, [[s * 0.097, -0.4, 0, 0.0035], [s * 0.0945, 0, 0, 0.0035], [s * 0.08, 0.48, 0, 0.0035]], { sides: 5, smooth: 2 })]))
  if (style === 'trousers') pieces.push(tube(hem, [[0, -0.35, -0.097, 0.0032], [0, 0, -0.095, 0.0032], [0, 0.48, -0.079, 0.0032]], { sides: 5, smooth: 2 }))
  return pieces
}
/** A lower leg from the knee (-0.5) to the ankle (0.5), or a sock-high bare one. */
export function calfPieces(a: Appearance, bare: boolean): Piece[] {
  const skin = a.skin, hex = a.bottomColor, hem = shade(hex, 0.7), style = a.bottom
  const flesh = tube(skin, [[0, -0.55, 0, 0.0585], [0, -0.3, 0.004, 0.061], [0, -0.1, 0.007, 0.06], [0, 0.25, 0, 0.047], [0, 0.62, 0, 0.044]], { sides: 14, smooth: 2, ends: 0 })
  if (bare || style === 'sports-shorts') return [flesh]
  const ankle = tube(skin, [[0, 0.1, 0, 0.044], [0, 0.62, 0, 0.044]], { sides: 12, ends: 0 })
  const ring = (y: number, r: number, tone: string, thick = 0.09): Piece => tube(tone, [[0, y - thick / 2, 0, r], [0, y + thick / 2, 0, r]], { sides: 16, ends: 0.05 })
  if (style === 'long-shorts') return [tube(hex, [[0, -0.6, 0, 0.083], [0, -0.3, 0, 0.084], [0, -0.08, 0, 0.086]], { sides: 16, smooth: 2, ends: 0 }), ring(-0.1, 0.0885, hem), flesh]
  if (style === 'leggings') return [tube(hex, [[0, -0.55, 0, 0.064], [0, -0.28, 0.004, 0.065], [0, 0.1, 0, 0.055], [0, 0.42, 0, 0.049]], { sides: 14, smooth: 2, ends: 0 }), ring(0.4, 0.052, a.trimColor, 0.05), ankle]
  if (style === 'flared-trousers') return [tube(hex, [[0, -0.55, 0, 0.079], [0, -0.25, 0, 0.073], [0, 0.1, 0, 0.082], [0, 0.48, 0, 0.114]], { sides: 18, smooth: 2, ends: 0 }), ring(0.47, 0.1155, hem, 0.05), ankle]
  const cuffed = style === 'jeans', end = cuffed ? 0.074 : 0.068
  return [tube(hex, [[0, -0.55, 0, 0.079], [0, -0.2, 0, 0.078], [0, 0.2, 0, 0.074], [0, 0.42, 0, end]], { sides: 16, smooth: 2, ends: 0 }),
    ...(cuffed ? [ring(0.38, 0.081, shade(hex, 1.35), 0.13), ...both((s) => [tube(hem, [[s * 0.079, -0.5, 0, 0.0035], [s * 0.0755, 0.3, 0, 0.0035]], { sides: 5 })])] : style === 'cargo-pants' ? [ring(0.38, end + 0.004, hem, 0.12)] : [ring(0.4, end + 0.002, hem, 0.05), tube(hem, [[0, -0.5, -0.079, 0.0032], [0, 0.4, -0.069, 0.0032]], { sides: 5 })]), ankle]
}

// --- The shoes: a foot stands on y = 0, its toes to -z ---
export function shoePieces(a: Appearance, covered = false): Piece[] {
  // Under long trousers a high shaft stops at the ankle, or it would come out of the cloth.
  const shoe = a.shoeColor, tread = shade(shoe, 0.55), dark = shade(shoe, 0.8), trim = a.trimColor, ivory = '#fff1dd', style = a.shoes, skin = a.skin
  const sole = (hex: string, h = 0.021, grow = 0): Piece => tube(hex, ([[0.082, 0.046], [0.04, 0.066], [-0.04, 0.069], [-0.13, 0.08], [-0.185, 0.07], [-0.21, 0.044]] as const).map(([z, w]): Ring => [0, h, z, w + grow, h]), { sides: 14, smooth: 2, square: 2.6, ends: 0.5 })
  const upper = (hex: string, y = 0.03, low = 0): Piece => tube(hex, ([[0.078, 0.082, 0.042, 0.05], [0.04, 0.09, 0.058, 0.064], [-0.03, 0.082, 0.062, 0.056], [-0.1, 0.064, 0.07, 0.042], [-0.16, 0.054, 0.066, 0.032], [-0.196, 0.046, 0.044, 0.024]] as const).map(([z, h, w, d]): Ring => [0, h + y - 0.03 - low * 0.4, z, w, d - low * 0.4]), { sides: 16, smooth: 2, ends: 0.7 })
  const shaft = (hex: string, to: number, r = 0.056, wide = r): Piece => tube(hex, [[0, 0.09, 0.026, r + 0.006, r + 0.01], [0, 0.13, 0.02, r, r + 0.004], [0, to, 0.013, wide]], { sides: 16, smooth: 3, ends: [0.2, 0.1] })
  const across = (hex: string, z: number, y: number, w: number, r: number, drop = 0.03): Piece => tube(hex, [[-w, y - drop, z, r], [-w * 0.55, y - drop * 0.2, z, r], [0, y, z, r], [w * 0.55, y - drop * 0.2, z, r], [w, y - drop, z, r]], { sides: 7, smooth: 2 })
  const foot: Piece[] = [upper(skin, 0.036, 0.022), shaft(skin, 0.18, 0.043)]
  if (style === 'heels') {
    const pump = (hex: string, up: number, wide: number, deep: number) => tube(hex, ([[0.074, 0.1, 0.04], [0.03, 0.094, 0.05], [-0.04, 0.066, 0.052], [-0.12, 0.036, 0.064], [-0.18, 0.028, 0.048], [-0.212, 0.026, 0.02]] as const).map(([z, y, w]): Ring => [0, y + up, z, w + wide, deep]), { sides: 14, smooth: 2, ends: 0.6 })
    return [pump(tread, -0.012, 0.003, 0.011), pump(shoe, 0.012, 0, 0.026), turned(shoe, [[0, 0], [0.012, 0], [0.01, 0.03], [0.02, 0.075], [0.034, 0.094], [0, 0.094]], 0, 0, 0.066, 12), tube(shoe, [[0, 0.1, 0.062, 0.04, 0.036], [0, 0.142, 0.068, 0.043, 0.02]], { sides: 12 }), tube(skin, [[0, 0.112, 0.034, 0.044, 0.046], [0, 0.1, -0.03, 0.046, 0.03], [0, 0.07, -0.095, 0.05, 0.022]], { sides: 12, smooth: 2 }), shaft(skin, 0.19, 0.042), across(trim, -0.055, 0.125, 0.05, 0.008, 0.045)]
  }
  if (style === 'boots') return [sole(tread, 0.023), upper(shoe, 0.034), tube(shoe, [[0, 0.09, 0.024, 0.062, 0.068], [0, 0.15, 0.016, 0.06, 0.063], ...(covered ? [[0, 0.18, 0.012, 0.055] as Ring] : [[0, 0.26, 0.01, 0.066] as Ring, [0, 0.34, 0.006, 0.07] as Ring])], { sides: 18, smooth: 3, ends: [0.2, 0.05] }), ...(covered ? [] : [tube(dark, [[0, 0.325, 0.006, 0.0735], [0, 0.352, 0.006, 0.0735]], { sides: 18, ends: 0.2 })]), ...(covered ? [0.13] : [0.13, 0.17, 0.21, 0.25]).map((y, i) => tube(trim, [[-0.03, y, -0.047 + i * 0.002, 0.005], [0, y + 0.006, -0.055 + i * 0.002, 0.0055], [0.03, y, -0.047 + i * 0.002, 0.005]], { sides: 6, smooth: 2 })), tube(dark, [[0, 0.034, 0.08, 0.05, 0.026], [0, 0.034, 0.05, 0.06, 0.026]], { sides: 12, ends: 0.4 })]
  if (style === 'strap-flats') return [sole(tread, 0.013), ...foot, tube(shoe, [[0, 0.046, 0.078, 0.044, 0.034], [0, 0.046, 0.03, 0.06, 0.036], [0, 0.04, -0.05, 0.064, 0.03], [0, 0.046, -0.12, 0.073, 0.036], [0, 0.044, -0.17, 0.066, 0.032], [0, 0.038, -0.2, 0.044, 0.024]], { sides: 16, smooth: 2, ends: 0.7 }), across(shoe, -0.035, 0.122, 0.062, 0.0125, 0.062), egg(ivory, 0.05, 0.088, -0.036, 0.022, 0.024, 0.022, undefined, 9), ...moved(bow(trim, trim, 0.055, false), 0, 0.084, -0.142, [0.9, 0, 0])]
  if (style === 'sandals') return [sole(tread, 0.016, 0.003), sole(shade(shoe, 0.8), 0.022, -0.003), ...foot, across(shoe, -0.12, 0.094, 0.07, 0.019, 0.05), across(shoe, -0.05, 0.114, 0.06, 0.015, 0.07), tube(shoe, [[-0.056, 0.05, 0.0, 0.011], [-0.052, 0.1, 0.06, 0.011], [0, 0.112, 0.083, 0.011], [0.052, 0.1, 0.06, 0.011], [0.056, 0.05, 0.0, 0.011]], { sides: 7, smooth: 3 }), egg(ivory, 0.05, 0.088, -0.05, 0.02, 0.022, 0.022, undefined, 8)]
  const sport = style === 'sports-shoes', casual = style === 'casual-shoes', high = style === 'high-tops'
  const pieces = [sole(casual ? tread : ivory, 0.024), ...(casual ? [] : [sole(tread, 0.009, 0.002)]), upper(shoe, 0.036), shaft(casual ? dark : ivory, 0.182, 0.05)]
  if (high) pieces.push(tube(shoe, [[0, 0.1, 0.024, 0.062, 0.068], [0, 0.16, 0.018, 0.06, 0.064], [0, covered ? 0.176 : 0.222, 0.01, covered ? 0.054 : 0.0605]], { sides: 18, smooth: 3, ends: [0.2, 0.15] }), ...(covered ? [] : [tube(trim, [[0, 0.214, 0.014, 0.0625], [0, 0.23, 0.014, 0.0625]], { sides: 18, ends: 0.3 })]), ...both((s) => [egg(ivory, s * 0.061, 0.152, 0.02, 0.014, 0.042, 0.042, undefined, 12)]))
  else pieces.push({ hex: dark, shape: placed(ringData(0.052, 0.012, 18), 0, 0.133, 0.018, [-0.16, 0, 0]) })
  if (casual) pieces.push(across(dark, -0.062, 0.118, 0.054, 0.014, 0.036), across(trim, -0.062, 0.128, 0.03, 0.006, 0.01), tube(dark, [[0, 0.085, -0.14, 0.05, 0.005], [0, 0.07, -0.175, 0.04, 0.005]], { sides: 8 }))
  else {
    pieces.push(...(high ? [0, 1, 2, 3, 4] : [0, 1, 2]).map((i) => { const up = Math.max(0, i - 1.4) * 0.034; return tube(ivory, [[-0.034, 0.1 + i * 0.012 + up, -0.1 + i * 0.021, 0.0055], [0, 0.112 + i * 0.012 + up, -0.1 + i * 0.021 - (i > 2 ? 0.012 : 0), 0.006], [0.034, 0.1 + i * 0.012 + up, -0.1 + i * 0.021, 0.0055]], { sides: 6, smooth: 2 }) }))
    // The toe cap, and the mark along each side.
    pieces.push(tube(high || !sport ? ivory : dark, [[0, 0.046, -0.158, 0.069, 0.031], [0, 0.044, -0.185, 0.056, 0.027], [0, 0.04, -0.203, 0.036, 0.019]], { sides: 14, smooth: 2, ends: [0.05, 0.6] }))
    if (sport) pieces.push(...both((s) => [0, 1, 2].map((i) => tube(trim, [[s * 0.0665, 0.052, 0.01 - i * 0.032, 0.0058], [s * 0.056, 0.1, 0.022 - i * 0.032, 0.0058]], { sides: 6 }))), tube(trim, [[-0.03, 0.09, 0.084, 0.008], [0, 0.092, 0.094, 0.009], [0.03, 0.09, 0.084, 0.008]], { sides: 7, smooth: 2 }))
    else pieces.push(...both((s) => [tube(trim, [[s * 0.066, 0.078, -0.07, 0.006], [s * 0.069, 0.066, -0.035, 0.006], [s * 0.062, 0.094, 0.034, 0.006]], { sides: 6, smooth: 3 })]))
  }
  return pieces
}
