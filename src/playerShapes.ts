// The player's own body and wardrobe: square, joined, a little worn. Everything lies on the same
// head, chest and hips, so a stripe, a pocket or a pair of glasses follows the plane under it.
// The player faces -z; each part sits in the space of the joint that carries it. Pure numbers.
import { across, cuts, solid, tuft } from './blockShapes'
import type { Appearance } from './characterAppearance'
import { shade, type Piece } from './peopleShapes'
import { placed, type Ring } from './roundShapes'
import { sheetData } from './sceneryShapes'
import { bar as tube, crisp, cutData, depthAt, eggData, loftData, lumpData, pebble as egg, reachOf, ringData, roundedRect, spun as turned } from './squareShapes'

type Section = readonly [y: number, wide: number, deep: number, z: number]
type Body = readonly Section[]
type Point = readonly [x: number, y: number, z: number]
const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const sheet = (hex: string, at: (u: number, v: number) => Point, across: number, along: number, thick = 0.008): Piece => ({ hex, shape: crisp(sheetData(at, across, along, thick)) })

const headForm: Body = [[-0.182, 0.17, 0.158, 0], [-0.15, 0.192, 0.178, 0], [-0.06, 0.2, 0.186, 0], [0.18, 0.2, 0.186, 0]]
const chestForm: Body = [[-0.03, 0.206, 0.142, 0], [0.2, 0.2, 0.139, 0], [0.41, 0.19, 0.13, 0], [0.47, 0.155, 0.11, 0], [0.512, 0.1, 0.09, -0.004]]
const hipForm: Body = [[-0.11, 0.18, 0.125, 0], [-0.075, 0.2, 0.141, 0], [0.05, 0.197, 0.138, 0], [0.12, 0.188, 0.132, 0]]

/** The section of a body at a height, straight from one row to the next. */
function section(rows: Body, y: number): Section {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++
  const [a, b] = [rows[i], rows[i + 1]], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
  return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]
}
/** A closed skin round a body from one height to another, `lift` above it. */
const shell = (hex: string, body: Body, y0: number, y1: number, lift = 0, ends: number | readonly [number, number] = 0.15): Piece => {
  const at = [y0, ...body.map((row) => row[0]).filter((y) => y > y0 + 0.004 && y < y1 - 0.004), y1]
  return { hex, shape: loftData(at.map((h): Ring => { const [y, w, d, z] = section(body, h); return [0, y, z, w + lift, d + lift] }), { ends }) }
}
/** The point of a body at an angle: 0 is the front, a quarter turn the +x side. */
function round(body: Body, a: number, y: number, lift = 0): Point {
  const [, w, d, z] = section(body, y), r = reachOf(w + lift, d + lift, a)
  return [Math.sin(a) * r, y, z - Math.cos(a) * r]
}
/** The front (or the back) of a body at an x. */
function on(body: Body, x: number, y: number, lift = 0, back = false): Point {
  const [, w, d, z] = section(body, y)
  return [x, y, z + (back ? 1 : -1) * depthAt(w + lift, d + lift, x)]
}
/** A plain block with worn edges: its middle and its full size. */
const slab = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: readonly [number, number, number]): Piece => ({ hex, shape: placed(lumpData(w, h, d), x, y, z, turn) })
type PatchLook = { lift?: number; round?: number; back?: boolean; thick?: number; lean?: number }
/** A piece of cloth sewn on: its middle, its size, and how round its corners are (0 is square). */
const patch = (hex: string, body: Body, x: number, y: number, w: number, h: number, { lift = 0.005, round: soft = 0, back = false, thick = 0.008, lean = 0 }: PatchLook = {}): Piece =>
  sheet(hex, (u, v) => { const k = soft ? Math.max(0.02, 1 - Math.abs(2 * v - 1) ** (2 / soft)) ** (soft / 2) : 1; return on(body, x + (back ? -1 : 1) * (0.5 - u) * w * k + lean * (v - 0.5), y + (v - 0.5) * h, lift, back) }, Math.max(2, Math.ceil(w / 0.03)), Math.max(soft ? 6 : 1, Math.ceil(h / 0.035)), thick)
/** Cloth that runs round the side of a body, from one angle to another. */
const wrap = (hex: string, body: Body, a0: number, a1: number, y0: number, y1: number, lift = 0.005, thick = 0.008): Piece =>
  sheet(hex, (u, v) => round(body, a1 + (a0 - a1) * u, y0 + (y1 - y0) * v, lift), Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.22)), Math.max(1, Math.ceil((y1 - y0) / 0.035)), thick)
/** A cord, a zip or a lip that follows a body. */
const cord = (hex: string, body: Body, points: readonly (readonly [x: number, y: number])[], r: number, lift = 0.003, back = false, ends = 0.8): Piece =>
  tube(hex, points.map(([x, y]): Ring => [...on(body, x, y, lift, back), r]), { ends, ...(body === headForm && { smooth: 6 }) })
/** A button, an eye or a cheek: a small flat plate with round corners that faces outward. */
const dab = (hex: string, body: Body, x: number, y: number, w: number, h: number, d: number, lift = 0, _sides = 12, roll = 0): Piece => {
  const [px, py, pz] = on(body, x, y, lift), [, wide, deep] = section(body, y), turn = Math.atan2(depthAt(wide, deep, x - Math.sign(x) * 0.005) - depthAt(wide, deep, x + Math.sign(x) * 0.005), 0.01) * Math.sign(x)
  return { hex, shape: placed(placed(placed(cutData(roundedRect(w, h, Math.min(w, h)), d, d * 0.3), 0, 0, 0, [0, Math.PI, 0]), 0, 0, 0, [0, 0, roll]), px, py, pz, [0, -turn, 0]) }
}
/** Cloth that hangs and flares in folds, closed all round. */
const flare = (hex: string, top: readonly [y: number, wide: number, deep: number], low: readonly [y: number, wide: number, deep: number], folds: number, deepFold: number, lift = 0): Piece =>
  sheet(hex, (u, v) => {
    const a = -u * Math.PI * 2, out = 1 + deepFold * Math.sin(v * Math.PI / 2) * Math.cos(a * folds), ease = v ** 0.85, s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 7 + Math.abs(c) ** 7) ** (-1 / 7)
    return [s * r * (top[1] + (low[1] - top[1]) * ease + lift) * out, top[0] + (low[0] - top[0]) * v, -c * r * (top[2] + (low[2] - top[2]) * ease + lift) * out]
  }, folds * 4, 3, 0.012)
const flareHem = (hex: string, top: readonly [number, number, number], low: readonly [number, number, number], folds: number, deepFold: number): Piece => {
  const near = (k: 0 | 1 | 2) => low[k] + (top[k] - low[k]) * (k ? 0.1 : 0.13)
  return sheet(hex, (u, v) => {
    const a = -u * Math.PI * 2, y = near(0) + (low[0] - 0.004 - near(0)) * v, w = near(1) + (low[1] - near(1)) * v + 0.006, d = near(2) + (low[2] - near(2)) * v + 0.006, out = 1 + deepFold * Math.cos(a * folds), s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 7 + Math.abs(c) ** 7) ** (-1 / 7)
    return [s * r * w * out, y, -c * r * d * out]
  }, folds * 4, 1, 0.012)
}
/** A tied bow with two loops, a knot and two tails; it faces -z. */
const bow = (hex: string, knot: string, size: number, tails = true): Piece[] => [
  ...both((s) => [tube(hex, [[0, 0, 0, size * 0.07, size * 0.05], [s * size * 0.32, size * 0.05, -size * 0.04, size * 0.2, size * 0.1], [s * size * 0.56, size * 0.03, 0, size * 0.23, size * 0.1], [s * size * 0.66, 0, 0, size * 0.13, size * 0.06]].map(([x, y, z, w, d]): Ring => [x, y, z, d, w]), { sides: 9, smooth: 2 }),
    ...(tails ? [tube(hex, [[0, 0, 0, size * 0.09, size * 0.03], [s * size * 0.16, -size * 0.34, -size * 0.02, size * 0.13, size * 0.03], [s * size * 0.27, -size * 0.66, 0, size * 0.15, size * 0.025]], { sides: 7, ends: 0.2 })] : [])]),
  egg(knot, 0, 0, -size * 0.05, size * 0.24, size * 0.27, size * 0.2, undefined, 9),
]
const moved = (pieces: readonly Piece[], x: number, y: number, z: number, turn?: readonly [number, number, number]): Piece[] => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))

// --- The head ---
/** How much lower the club player's own features sit on its face. */
const clubDrop = -0.039
/** On the club player's own face only what was changed is drawn: its face, and each `original` piece, are already there. */
export function playerHead(a: Appearance, onClubFace = false): Piece[] {
  const skin = a.skin, soft = shade(skin, 0.9), lip = shade(skin, 0.54), hair = a.hairColor, light = hair, ink = '#251d28', ivory = '#fff1dd', face = headForm
  const pieces: Piece[] = []
  /** Features sit where the face they are drawn on has them. */
  const place = (features: Piece[]) => pieces.push(...(onClubFace ? moved(features, 0, clubDrop, 0) : features))
  if (!onClubFace) {
    pieces.push(shell(skin, face, -0.182, 0.18, 0, 0.2))
    pieces.push(slab(shade(skin, 0.88), 0, -0.032, -0.193, 0.034, 0.03, 0.026))
    // Long hair lies over the ears.
    const ears = a.hair !== 'bob' && !a.hair.startsWith('long')
    pieces.push(...both((s) => [
      ...(ears ? [slab(skin, s * 0.206, -0.022, 0.012, 0.042, 0.086, 0.068), slab(soft, s * 0.2265, -0.022, 0.008, 0.008, 0.05, 0.036)] : []),
      dab(blend(skin, '#e8604f', 0.4), face, s * 0.136, -0.06, 0.052, 0.028, 0.006, 0.001),
    ]))
  }
  for (const s of [-1, 1] as const) place(eye(a, s, ink, ivory))
  if (a.freckles) for (const s of [-1, 1]) for (const [x, y] of [[0.098, -0.034], [0.12, -0.04], [0.142, -0.032], [0.158, -0.042]]) place([dab(shade(skin, 0.72), face, s * x, y, 0.009, 0.008, 0.005, 0.004, 6)])
  if (a.beard) {
    // A full beard hugs the jaw from ear to ear and leaves the mouth free.
    pieces.push(shell(hair, face, -0.186, -0.128, 0.012, 0.2), ...both((s) => [slab(hair, s * 0.18, -0.075, -0.09, 0.056, 0.13, 0.215), slab(hair, s * 0.206, -0.02, -0.052, 0.02, 0.09, 0.05)]), slab(shade(hair, 1.14), 0, -0.176, -0.17, 0.17, 0.044, 0.07))
  }
  if (a.moustache) place(both((s) => [tube(hair, [[0, -0.066, 0.011], [s * 0.034, -0.068, 0.012], [s * 0.072, -0.084, 0.007]].map(([x, y, r]): Ring => [...on(face, x, y, 0.006), r, r * 0.8]), { sides: 8, smooth: 3 })]))
  if (a.mouth !== 'original') place(mouth(a, a.beard ? 0.004 : 0, lip, ivory))
  // The club player's band covers a fringe the way the wardrobe's own headband does.
  if (a.hair !== 'original') pieces.push(...hairdo(a.headwear === 'original' ? { ...a, headwear: 'sports-headband' } : a, hair, light))
  pieces.push(...headwear(a, ink, ivory))
  place(eyewear(a, ink))
  return pieces
}
function blend(hex: string, other: string, by: number) {
  const [p, q] = [hex, other].map((h) => parseInt(h.slice(1), 16))
  return '#' + [16, 8, 0].map((s) => Math.round(((p >> s) & 255) * (1 - by) + ((q >> s) & 255) * by).toString(16).padStart(2, '0')).join('')
}
function eye(a: Appearance, s: 1 | -1, ink: string, ivory: string): Piece[] {
  const face = headForm, x = s * (a.eyes === 'wide' ? 0.1 : 0.088), y = 0.008, big = a.eyes === 'bright' ? 1.16 : 1, pieces: Piece[] = []
  if (a.eyes === 'original') { /* the club player's own */ }
  else if (a.eyes === 'happy' || (a.eyes === 'wink' && s < 0)) pieces.push(cord(ink, face, [[x - 0.03, y - 0.01], [x - 0.013, y + 0.012], [x + 0.013, y + 0.012], [x + 0.03, y - 0.01]], 0.0068, 0.002))
  else {
    // An upright dark block with a light in its corner; the iris shows at its foot.
    const low = a.eyes === 'sleepy', w = 0.05 * big, h = (low ? 0.034 : 0.076) * big, ey = low ? y - 0.012 : y
    if (a.eyes === 'wide') pieces.push(dab(ivory, face, x, ey, 0.074, 0.074, 0.009, 0))
    pieces.push(dab(ink, face, x, ey, w, h, 0.012, a.eyes === 'wide' ? 0.003 : 0), dab(a.eyeColor, face, x, ey - h * 0.27, w * 0.72, h * 0.3, 0.006, a.eyes === 'wide' ? 0.0075 : 0.0045), dab('#ffffff', face, x + w * 0.2, ey + h * 0.24, w * 0.34, h * 0.28, 0.005, a.eyes === 'wide' ? 0.0088 : 0.0058))
    if (low) pieces.push(dab(shade(a.skin, 0.88), face, x, y + 0.016, w * 1.16, 0.026, 0.014, 0.001))
    if (a.gender === 'female') pieces.push(dab(ink, face, x + s * (a.eyes === 'wide' ? 0.043 : w * 0.62), ey + h * 0.36, w * 0.34, 0.013, 0.01, 0.001, 0, s * 0.35))
  }
  const b = a.eyes === 'bright' ? 0.078 : 0.071, brow = shade(a.hairColor, 0.92), tilt = a.eyebrows === 'angled' ? 0.24 : a.eyebrows === 'soft' ? -0.12 : 0.05
  if (a.eyebrows === 'original') return pieces
  if (a.eyebrows === 'arched') pieces.push(cord(brow, face, [[x - s * 0.032, b - 0.004], [x + s * 0.008, b + 0.011], [x + s * 0.036, b - 0.002]], 0.0075, 0.002))
  else pieces.push(dab(brow, face, x + s * 0.003, b, 0.064, a.eyebrows === 'soft' ? 0.012 : 0.016, 0.012, 0.001, 0, s * tilt))
  return pieces
}
function mouth(a: Appearance, lift: number, lip: string, ivory: string): Piece[] {
  const face = headForm, y = -0.096
  if (a.mouth === 'neutral') return [cord(lip, face, [[-0.026, y], [0, y - 0.002], [0.026, y]], 0.0048, lift + 0.002)]
  if (a.mouth === 'smirk') return [cord(lip, face, [[-0.026, y - 0.004], [0, y - 0.006], [0.024, y + 0.002], [0.036, y + 0.013]], 0.0048, lift + 0.002)]
  if (a.mouth === 'open') return [dab(shade(lip, 0.75), face, 0, y - 0.004, 0.064, 0.046, 0.01, lift), dab('#d9686a', face, 0, y - 0.016, 0.04, 0.018, 0.006, lift + 0.004)]
  if (a.mouth === 'grin') return [dab(shade(lip, 0.75), face, 0, y - 0.004, 0.092, 0.038, 0.01, lift), dab(ivory, face, 0, y + 0.004, 0.076, 0.013, 0.006, lift + 0.004)]
  return [cord(lip, face, [[-0.036, y + 0.011], [-0.018, y - 0.005], [0.018, y - 0.005], [0.036, y + 0.011]], 0.0056, lift + 0.002)]
}

/** One broad lock of hair: a flat bar that narrows to a blunt tip. */
const lock = (hex: string, points: readonly Point[], w: number, tip = 0.6, thick = 0.4): Piece =>
  tube(hex, points.map(([x, y, z], i): Ring => { const t = i / (points.length - 1), k = 1 - (1 - tip) * Math.max(0, t - 0.45) / 0.55; return [x, y, z, w * k, w * thick * (0.6 + 0.4 * k)] }), { ends: 0.4 })
const hairCut = { ...cuts.block, turns: 4 }
type Side = readonly (readonly [z: number, y: number])[]
/** The side view of the hair under the crown, for each length. */
const sides: Record<'short' | 'tight' | 'bob' | 'long' | 'straight', Side> = {
  short: [[-0.078, 0.15], [0.205, 0.15], [0.205, -0.13], [0.178, -0.174], [0.078, -0.174], [0.039, -0.052], [-0.052, -0.01]],
  tight: [[-0.05, 0.15], [0.205, 0.15], [0.205, -0.09], [0.17, -0.134], [0.09, -0.134], [0.034, 0.0]],
  bob: [[-0.078, 0.16], [0.205, 0.16], [0.214, -0.148], [0.174, -0.204], [0.017, -0.204], [-0.078, -0.183], [-0.104, -0.026]],
  long: [[-0.078, 0.16], [0.205, 0.16], [0.23, -0.174], [0.236, -0.36], [0.1, -0.36], [0.044, -0.174], [-0.017, -0.104], [-0.104, -0.026]],
  straight: [[-0.078, 0.16], [0.205, 0.16], [0.222, -0.174], [0.214, -0.45], [0.088, -0.45], [0.05, -0.18], [-0.03, -0.12], [-0.104, -0.026]],
}
/** Hair is one mass: the sides and the crown share one width and one round corner, so no step shows between them. */
function hairdo(a: Appearance, hair: string, light: string): Piece[] {
  const style = a.hair, cap = a.headwear === 'cap', deep = shade(hair, 0.86), pieces: Piece[] = []
  if (style === 'bald') return []
  const full = style === 'bob' || style.startsWith('long'), wide = !full ? 0.432 : cap ? 0.444 : 0.456, back = 0.205
  const mass = (hex: string, side: Side, w = wide) => pieces.push(across(hex, hairCut, side.map(([z, y]) => [z, cap ? Math.min(y, 0.135) : y] as const), w, 0.035, 0.014, [0.11, 0.05]))
  const crown = (hex = hair, w = wide, high = 0.247) => {
    const reach = back + 0.204, z = back / 2 - 0.102
    if (!cap) pieces.push(solid(hex, hairCut, [[0.088, w, reach, 0, z], [0.174, w, reach, 0, z], [high, w - 0.026, reach - 0.03, 0, z]], 0.026, [0.003, 0.04]))
  }
  /** Broad locks over the brow, all in the colour of the hair: [x, how low, width], leaning by `lean`. A cap or a headband covers them. */
  const fringe = (locks: readonly (readonly [number, number, number])[], lean = 0) => pieces.push(...(cap || a.headwear === 'sports-headband' ? [] : locks).map(([x, low, w]) => tuft(hair, hairCut, [[x + lean * 0.8, 0.19, -0.174, w, 0.044], [x, 0.122, -0.205, w, 0.044], [x - lean, low, -0.202, w * (lean ? 0.7 : 0.86), 0.025]])))
  if (style === 'undercut') {
    // Short sides, and a thick top combed back.
    mass(shade(hair, 0.72), sides.short.map(([z, y]) => [Math.min(z, 0.196), y > 0.1 ? 0.175 : y] as const), 0.416)
    if (!cap) pieces.push(solid(hair, hairCut, [[0.13, 0.42, 0.42, 0, -0.008], [0.2, 0.424, 0.426, 0, -0.012], [0.286, 0.38, 0.37, 0, -0.02]], 0.04, [0.012, 0.045]))
    return pieces
  }
  if (style === 'short-curly' || style === 'long-curly') {
    // Full round curls that melt into one cloud, a row over the brow and a row down each side.
    mass(hair, style === 'short-curly' ? sides.short : sides.long); crown()
    const curl = (x: number, y: number, z: number, size: number) => pieces.push(solid(hair, hairCut, [[y - size / 2, size, size, x, z], [y + size / 2, size, size, x, z]], size * 0.24, [size * 0.24, size * 0.24]))
    if (!cap) for (const x of [-0.14, 0, 0.14]) for (const z of [-0.13, 0.005, 0.14]) curl(x, 0.225 + (x === 0 ? 0.022 : 0), z, 0.17)
    if (!cap) for (const x of [-0.156, -0.052, 0.052, 0.156]) curl(x, 0.142, -0.17, 0.118)
    for (const side of [-1, 1]) {
      for (const z of [-0.08, 0.035, 0.15]) if (!cap) curl(side * 0.184, 0.128, z, 0.126)
      if (style === 'long-curly') for (const [i, y] of [0.0, -0.115, -0.23, -0.335].entries()) { curl(side * 0.176, y, 0.12 + i * 0.012, 0.14); curl(side * 0.066, y - 0.03, 0.18, 0.14) }
    }
    return pieces
  }
  if (style === 'spiky') {
    mass(hair, sides.short); crown()
    // Blunt wedges grow out of the crown and lean outward.
    if (!cap) for (const [x, z, tx, ty, tz, w] of [[-0.13, -0.12, -0.19, 0.33, -0.2, 0.14], [0, -0.13, -0.02, 0.37, -0.21, 0.16], [0.13, -0.12, 0.17, 0.33, -0.2, 0.14], [-0.13, 0.03, -0.23, 0.32, 0.03, 0.16], [0, 0, 0, 0.39, 0, 0.18], [0.13, 0.03, 0.23, 0.32, 0.03, 0.16], [-0.09, 0.13, -0.14, 0.33, 0.21, 0.16], [0.09, 0.13, 0.14, 0.33, 0.21, 0.16]] as const)
      pieces.push(tuft(hair, hairCut, [[x, 0.17, z, w, w], [(x + tx) / 2, (0.2 + ty) / 2, (z + tz) / 2, w * 0.86, w * 0.86], [tx, ty, tz, w * 0.4, w * 0.4]]))
    fringe([[-0.12, 0.092, 0.12], [0, 0.088, 0.12], [0.12, 0.092, 0.12]])
    return pieces
  }
  const tied = style === 'ponytail' || style === 'bun'
  mass(hair, style === 'bob' ? sides.bob : style === 'long' ? sides.long : style === 'long-straight' ? sides.straight : tied ? sides.tight : sides.short); crown()
  if (style === 'short') fringe([[0.14, 0.104, 0.113], [0.044, 0.1, 0.113], [-0.061, 0.104, 0.113], [-0.15, 0.106, 0.088]], 0.034)
  else if (style === 'side-part') fringe([[-0.145, 0.102, 0.11], [-0.045, 0.098, 0.13], [0.07, 0.102, 0.12], [0.155, 0.108, 0.08]], -0.05)
  else if (tied) fringe([[-0.14, 0.108, 0.14], [0, 0.112, 0.15], [0.14, 0.108, 0.14]])
  else if (style === 'braids' || style === 'pigtails') fringe([[-0.13, 0.092, 0.15], [-0.03, 0.108, 0.06], [0.03, 0.108, 0.06], [0.13, 0.092, 0.15]])
  else fringe([[-0.15, 0.088, 0.1], [-0.05, 0.092, 0.104], [0.05, 0.088, 0.104], [0.15, 0.092, 0.1]])
  if (style === 'braids') pieces.push(...both((s) => [
    ...Array.from({ length: 5 }, (_, i) => slab(i % 2 ? light : hair, s * (0.214 + (i % 2) * 0.008), -0.03 - i * 0.062, 0.03, 0.084 - i * 0.005, 0.07, 0.084 - i * 0.005, [0, 0, (i % 2 ? 1 : -1) * 0.12])),
    slab(a.trimColor, s * 0.216, -0.338, 0.03, 0.066, 0.03, 0.066), lock(hair, [[s * 0.216, -0.35, 0.03], [s * 0.218, -0.39, 0.03], [s * 0.222, -0.43, 0.026]], 0.034, 0.5, 0.9),
  ]))
  if (style === 'pigtails') pieces.push(...both((s) => [
    slab(a.trimColor, s * 0.232, 0.1, 0.03, 0.03, 0.084, 0.084), tube(hair, [[s * 0.236, 0.1, 0.03, 0.04], [s * 0.29, 0.085, 0.03, 0.062, 0.056], [s * 0.305, -0.04, 0.034, 0.066, 0.06], [s * 0.292, -0.16, 0.03, 0.04]], { ends: 0.6, smooth: 4 }),
    tube(light, [[s * 0.33, 0.06, 0.012, 0.03], [s * 0.35, -0.05, 0.014, 0.034], [s * 0.325, -0.14, 0.014, 0.02]], { ends: 0.4 }),
  ]))
  if (style === 'ponytail') pieces.push(slab(a.trimColor, 0, 0.128, 0.224, 0.1, 0.085, 0.036), tube(hair, [[0, 0.13, 0.225, 0.045], [0, 0.125, 0.285, 0.07, 0.055], [0, 0.0, 0.32, 0.074, 0.058], [0, -0.13, 0.31, 0.064, 0.05], [0, -0.225, 0.318, 0.03]], { ends: 0.6, smooth: 4 }), tube(light, [[0.03, 0.09, 0.348, 0.024, 0.012], [0.034, -0.01, 0.376, 0.026, 0.012], [0.026, -0.12, 0.358, 0.02, 0.01]], { ends: 0.4 }))
  if (style === 'bun') { const y = cap ? 0.05 : 0.232, z = cap ? 0.255 : 0.09; pieces.push(slab(a.trimColor, 0, y + 0.018, z, 0.15, 0.03, 0.15), solid(hair, hairCut, [[y + 0.022, 0.176, 0.17, 0, z], [y + 0.15, 0.17, 0.164, 0, z]], 0.034, [0.03, 0.04])) }
  return pieces
}
function headwear(a: Appearance, ink: string, ivory: string): Piece[] {
  const pieces: Piece[] = [], trim = a.trimColor
  if (a.hairAccessory === 'ribbon') pieces.push(...moved(bow(trim, a.dressTrimColor, 0.19), 0, 0.165, 0.236, [0, Math.PI, 0]))
  if (a.hairAccessory === 'hair-clip') pieces.push(slab(trim, 0.226, 0.112, -0.12, 0.024, 0.044, 0.094), slab(ivory, 0.238, 0.112, -0.12, 0.012, 0.02, 0.034))
  if (a.hairAccessory === 'earrings') pieces.push(...both((s) => [slab(trim, s * 0.236, -0.056, 0.008, 0.02, 0.02, 0.02), slab(trim, s * 0.238, -0.08, 0.008, 0.008, 0.034, 0.008), slab(a.dressTrimColor, s * 0.238, -0.11, 0.008, 0.026, 0.036, 0.026)]))
  if (a.headwear === 'cap') {
    // Two blocks and a flat brim, with a badge on the front.
    const top = a.topColor, seam = shade(top, 0.8)
    pieces.push(...moved([
      slab(seam, 0, 0.09, 0.006, 0.452, 0.034, 0.43), { hex: top, shape: loftData([[0, 0.1, 0.006, 0.222, 0.211], [0, 0.19, 0.008, 0.218, 0.206], [0, 0.25, 0.012, 0.176, 0.164]], { ends: [0, 0.2] }) }, slab(trim, 0, 0.262, 0.012, 0.05, 0.022, 0.05),
      slab(trim, 0, 0.082, -0.275, 0.37, 0.024, 0.17), slab(shade(trim, 0.8), 0, 0.068, -0.262, 0.34, 0.016, 0.14), slab(ivory, 0, 0.152, -0.205, 0.092, 0.062, 0.014),
    ], 0, 0.02, 0, [-0.05, 0, 0]))
  }
  if (a.headwear === 'sports-headband') {
    // Worn over the hair, so no lock breaks through it.
    const [wide, deep] = a.hair === 'bald' ? [0.424, 0.396] : a.hair === 'undercut' ? [0.44, 0.424] : a.hair.endsWith('curly') ? [0.51, 0.49] : [0.456, 0.462]
    pieces.push(slab(trim, 0, 0.13, -0.01, wide, 0.062, deep), slab(a.topColor, 0, 0.13, -0.01, wide + 0.008, 0.016, deep + 0.008))
  }
  if (a.headwear === 'headphones') {
    const top = a.hair === 'spiky' ? 0.37 : a.hair === 'undercut' || a.hair.endsWith('curly') ? 0.305 : a.hair === 'bald' ? 0.2 : 0.257
    pieces.push(tube(ink, [[-0.238, 0.0, 0.012, 0.013, 0.02], [-0.238, top - 0.075, 0.012, 0.013, 0.024], [-0.19, top - 0.01, 0.012, 0.014, 0.027], [0, top + 0.004, 0.012, 0.014, 0.027], [0.19, top - 0.01, 0.012, 0.014, 0.027], [0.238, top - 0.075, 0.012, 0.013, 0.024], [0.238, 0.0, 0.012, 0.013, 0.02]], { ends: 0.2, smooth: 4 }),
      ...both((s) => [slab('#3d3440', s * 0.226, -0.016, 0.012, 0.036, 0.122, 0.118), slab(ink, s * 0.25, -0.016, 0.012, 0.032, 0.108, 0.104), slab(trim, s * 0.268, -0.016, 0.012, 0.012, 0.06, 0.058)]))
  }
  return pieces
}
function eyewear(a: Appearance, ink: string): Piece[] {
  if (a.eyewear === 'none') return []
  const dark = a.eyewear === 'sunglasses', y = 0.006, z = -0.206, r = 0.007, w = 0.056, h = 0.049
  return [
    ...both((s) => [
      ...[-1, 1].flatMap((k) => [slab(ink, s * 0.09 + k * w, y, z, r * 2, h * 2 + r * 2, r * 2), slab(ink, s * 0.09, y + k * h, z, w * 2, r * 2, r * 2)]),
      slab(ink, s * 0.178, y + 0.03, z + 0.004, 0.076, 0.014, 0.012), slab(ink, s * 0.216, y + 0.028, -0.09, 0.013, 0.015, 0.24),
      ...(dark ? [slab('#364053', s * 0.09, y, z, w * 2, h * 2, 0.007), slab('#818c9f', s * 0.09 - 0.022, y + 0.018, z - 0.004, 0.012, 0.042, 0.004, [0, 0, -0.6])] : []),
    ]),
    slab(ink, 0, y + 0.014, z, 0.07, 0.014, 0.012),
  ]
}

// --- The chest ---
const bareNeck = ['tank', 'off-shoulder', 'camisole', 'halter-top']
/** The skin over the collarbones, for tops and dresses that leave them free. */
export const barePieces = (skin: string, y = 0.33): Piece[] => [shell(skin, chestForm, y, 0.512, -0.003, [0, 0.3])]
export const showsNeck = (a: Appearance, dressOn: boolean) => dressOn ? a.dress !== 'casual-dress' : bareNeck.includes(a.top)

const buttons = (hex: string, x: number, ys: readonly number[], lift = 0.012, size = 0.017) => ys.map((y) => dab(hex, chestForm, x, y, size, size, 0.009, lift, 9))
/** The bound edge of a round neck: one even ring that stands a little above the shirt. */
const crew = (hex: string, r = 0.013): Piece => ({ hex, shape: loftData([[0, 0.498, -0.003, 0.098, 0.09], [0, 0.514 + r * 0.9, -0.003, 0.09, 0.082]], { ends: [0, 0.3] }) })
/** A folded collar: two wings that lie on the shoulders and open at the throat. */
const collar = (hex: string, drop = 0.05, wide = 0.034): Piece[] => both((s) => [sheet(hex, (u, v) => {
  const q = (s > 0 ? u : 1 - u) * 2.84, k = (q / 2.84) ** 3, a = s * (Math.PI - q)
  if (v === 0) return [Math.sin(a) * 0.084, 0.54 - 0.014 * k, -Math.cos(a) * 0.076 - 0.003]
  return round(chestForm, a, 0.514 - v * (wide + drop * k), 0.013)
}, 16, 4, 0.012)])
/** The height at which the shoulder reaches out to an x. */
function shoulderAt(x: number) {
  let y = 0.512
  while (y > 0.36 && section(chestForm, y)[1] < x) y -= 0.002
  return y
}
/** Two straps that lie on the skin all the way over the shoulders: the middle and half the width of each, and where they leave the cloth. */
const straps = (hex: string, x: number, r: number, from = 0.38, lift = 0.008): Piece[] => both((s) => [sheet(hex, (u, v) => {
  const w = x + (s > 0 ? 1 : -1) * (0.5 - u) * 2 * r, high = shoulderAt(w), k = Math.abs(v - 0.5) * 2, back = v > 0.5
  if (k > 0.3) return on(chestForm, s * w, from + (high - 0.004 - from) * (1 - (k - 0.3) / 0.7), lift, back)
  const [, , z] = on(chestForm, s * w, high - 0.004, lift, back)
  return [s * w, high + lift, z * k / 0.3]
}, 4, 20, 0.009)])

export function topPieces(a: Appearance): Piece[] {
  const { top: style, topColor: top, trimColor: trim, skin } = a, seam = shade(top, 0.72), ivory = '#fff1dd', line = '#251d28', c = chestForm
  const pieces: Piece[] = []
  const cloth = (y0: number, y1: number, lift = 0.004) => pieces.push(shell(top, c, y0, y1, lift, [0.05, 0.2]))
  const band = (hex: string, y0: number, y1: number, lift = 0.01) => pieces.push(shell(hex, c, y0, y1, lift, 0.12))
  const cropped = style === 'cropped-cardigan' || style === 'crop-top'
  if (style === 'off-shoulder') { cloth(-0.03, 0.385); pieces.push(shell(top, c, 0.31, 0.392, 0.026, 0.3), shell(trim, c, 0.372, 0.392, 0.03, 0.2)); band(seam, -0.034, -0.008) }
  else if (style === 'camisole') { cloth(-0.03, 0.385); pieces.push(...straps(trim, 0.108, 0.013)); band(trim, 0.374, 0.392, 0.007); band(seam, -0.034, -0.012); pieces.push(dab(trim, c, 0, 0.372, 0.03, 0.022, 0.014, 0.012)) }
  else if (style === 'halter-top') { cloth(-0.03, 0.38); band(seam, -0.034, -0.008); pieces.push(...straps(top, 0.092, 0.024), crew(top, 0.012)) }
  else if (style === 'tank') { cloth(-0.03, 0.4); band(seam, -0.034, -0.01); band(trim, 0.386, 0.402, 0.0085); pieces.push(...straps(top, 0.108, 0.026)) }
  else if (cropped) { pieces.push(shell(top, c, 0.16, 0.5, 0.006, [0.1, 0.2])); band(trim, 0.152, 0.18, 0.012); pieces.push(shell(skin, c, -0.04, 0.2, -0.008, 0)) }
  else { cloth(-0.03, 0.5); band(seam, -0.036, -0.006, 0.009) }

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
  const high = style === 'casual-dress' ? 0.5 : style === 'elegant-dress' ? 0.4 : 0.41
  const pieces: Piece[] = [shell(dress, c, -0.04, high, 0.005, [0, 0.15]), shell(trim, c, 0.0, 0.032, 0.012, 0.15)]
  if (style === 'summer-dress') pieces.push(...straps(trim, 0.108, 0.013), shell(trim, c, high - 0.02, high + 0.002, 0.009, 0.15), ...buttons(ivory, 0, [0.09, 0.17, 0.25, 0.33], 0.009, 0.02), ...moved(bow(trim, trim, 0.09, false), ...on(c, 0, high - 0.012, 0.018)))
  else if (style === 'elegant-dress') pieces.push(...straps(dress, 0.106, 0.03), sheet(a.skin, (u, v) => on(c, (0.5 - u) * 0.15 * v, 0.352 + v * 0.062, 0.0095), 6, 4, 0.008), cord(trim, c, [[-0.078, 0.408], [0, 0.35], [0.078, 0.408]], 0.008, 0.0095), cord(trim, c, [[0, 0.35], [0, 0.2], [0, 0.03]], 0.006, 0.008), ...Array.from({ length: 11 }, (_, i) => { const q = (i / 10 - 0.5) * 2.5; return egg('#fff1dd', Math.sin(q) * 0.092, 0.487 - 0.035 * Math.cos(q), -Math.cos(q) * 0.098 - 0.012, 0.018, 0.018, 0.018, undefined, 8) }))
  else if (style === 'sports-dress') pieces.push(...straps(dress, 0.108, 0.028), shell(trim, c, high - 0.016, high + 0.002, 0.0095, 0.12), ...both((s) => [wrap(trim, c, s > 0 ? 1.1 : -2.04, s > 0 ? 2.04 : -1.1, 0.03, 0.36, 0.0095)]), cord(ivory, c, [[0.066, 0.33], [0.084, 0.31], [0.118, 0.36]], 0.008, 0.008))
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
/** The arm under a sleeve, down to a round elbow; `long` is the length its space is stretched over, or 1 with its `half` length. */
export const upperArmPieces = (skin: string, long: number, half: number): Piece[] => [
  tube(skin, [[0, -half, 0, 0.05], [0, half, 0, 0.0495]], { sides: 14, ends: 0 }), egg(skin, 0, half, 0, 0.1, 0.09 / long, 0.1, undefined, 14),
]
/** The forearm from the elbow (-half) to the wrist (half); its top narrows inside the elbow. */
export const forearmPieces = (skin: string, half: number): Piece[] => [tube(skin, [[0, -half * 1.2, 0, 0.032], [0, -half * 1.04, 0, 0.044], [0, -half * 0.8, 0, 0.0488], [0, half * 0.2, 0, 0.046], [0, half * 1.02, 0, 0.0395]], { sides: 14, smooth: 2, ends: 0 })]
export const neckPieces = (skin: string): Piece[] => [tube(skin, [[0, 0.44, -0.004, 0.08, 0.074], [0, 0.62, -0.012, 0.076, 0.07]], { ends: 0 })]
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

// The limbs of the club player's own body, in its resting pose (scripts/build-tun.mjs): straight, short blocks.
export const smallNeck = (skin: string): Piece[] => [tube(skin, [[0, 0.83, 0, 0.08, 0.072], [0, 1.05, 0, 0.08, 0.072]], { ends: 0 })]
/** One arm along -y from its shoulder: the elbow lies at -0.165, the end of the mitten hand at -0.34. */
export const smallArm = (skin: string, side: number, sleeve?: { hex: string; cuff: string }, bare = false): Piece[] => [
  tube(skin, [...(bare ? [[0, 0.045, 0, 0.056] as const, [0, 0.01, 0, 0.064] as const] : []), [0, bare ? -0.07 : -0.1, 0, bare ? 0.06 : 0.05], [0, -0.26, 0, 0.051], [0, -0.285, 0, 0.058], [0, -0.345, 0, 0.056]], { sides: 16, smooth: 3, ends: [bare ? 0.7 : 0, 0.6] }),
  tube(skin, [[side * -0.012, -0.275, -0.046, 0.017], [side * -0.012, -0.31, -0.062, 0.017]], { sides: 10, ends: 0.8 }),
  ...(sleeve ? [tube(sleeve.hex, [[0, -0.1, 0, 0.07], [0, -0.17, 0, 0.068], [0, -0.262, 0, 0.064]], { sides: 16, smooth: 3, ends: 0 }), tube(sleeve.cuff, [[0, -0.244, 0, 0.0675], [0, -0.272, 0, 0.066]], { sides: 16, ends: 0.2 })] : []),
]
/** One straight leg from inside the hips to inside the shoe. */
export function smallLeg(a: Appearance, bare: boolean, side: number): Piece[] {
  const x = side * 0.084, skin = a.skin, hex = a.bottomColor, hem = shade(hex, 0.7), style = a.bottom
  const leg = (tone: string, to: number, r: number, low = r): Piece => tube(tone, [[x, 0.43, 0, r * 0.8], [x, 0.4, 0, r], [x, 0.26, 0, r], [x, to, 0, low]], { sides: 16, smooth: 2, ends: 0 })
  const ring = (tone: string, y0: number, y1: number, r: number, low = r): Piece => tube(tone, [[x, y0, 0, low], [x, y1, 0, r]], { sides: 16, ends: 0.12 })
  const flesh = leg(skin, 0.06, 0.06, 0.056), seam = (dx: number, z: number, to: number): Piece => tube(hem, [[x + dx, 0.38, z, 0.0032], [x + dx, to, z, 0.0032]], { sides: 5 })
  const covered = !bare && ['jeans', 'trousers', 'cargo-pants', 'flared-trousers'].includes(style)
  const shaft: Piece[] = covered ? [] : a.shoes === 'boots' ? [tube(a.shoeColor, [[x, 0.06, 0, 0.066], [x, 0.2, 0, 0.07]], { sides: 18, ends: 0.05 }), ring(shade(a.shoeColor, 0.8), 0.19, 0.215, 0.074)]
    : a.shoes === 'high-tops' ? [tube(a.shoeColor, [[x, 0.06, 0, 0.066], [x, 0.15, 0, 0.066]], { sides: 18, ends: 0.05 }), ring(a.trimColor, 0.14, 0.162, 0.069)] : []
  if (bare) return [flesh, ...shaft]
  if (style === 'sports-shorts') return [flesh, leg(hex, 0.262, 0.079, 0.081), ring(hem, 0.255, 0.28, 0.0835), tube(a.trimColor, [[x + side * 0.08, 0.38, 0, 0.004, 0.013], [x + side * 0.0815, 0.282, 0, 0.004, 0.013]], { sides: 8 }), ...shaft]
  if (style === 'long-shorts') return [flesh, leg(hex, 0.192, 0.079, 0.081), ring(hem, 0.184, 0.21, 0.0835), ...shaft]
  if (style === 'leggings') return [flesh, leg(hex, 0.13, 0.071, 0.063), ring(a.trimColor, 0.125, 0.142, 0.0655), ...shaft]
  if (style === 'flared-trousers') return [tube(hex, [[x, 0.43, 0, 0.062], [x, 0.4, 0, 0.077], [x, 0.25, 0, 0.074], [x, 0.09, 0, 0.096]], { sides: 18, smooth: 4, ends: 0 }), ring(hem, 0.084, 0.108, 0.0955, 0.099)]
  const pieces = [leg(hex, 0.13, 0.079, 0.077)]
  if (style === 'jeans') pieces.push(ring(shade(hex, 1.35), 0.124, 0.166, 0.0815), seam(side * 0.079, 0, 0.146))
  else pieces.push(ring(hem, 0.126, 0.144, 0.08))
  if (style === 'trousers') pieces.push(seam(0, -0.0785, 0.116))
  if (style === 'cargo-pants') pieces.push(slab(hem, x + side * 0.076, 0.262, 0, 0.034, 0.088, 0.092), slab(hex, x + side * 0.078, 0.3, 0, 0.038, 0.03, 0.098), slab('#ead9ae', x + side * 0.098, 0.292, 0, 0.006, 0.014, 0.014))
  return pieces
}

// --- The hips and legs ---
const skirtTop = [0.045, 0.2, 0.14] as const
/** The hips of the club player's own body: straight down to the legs. */
export const smallHips: Body = [[-0.09, 0.196, 0.135, 0], [-0.06, 0.2, 0.139, 0], [0.05, 0.2, 0.139, 0], [0.12, 0.19, 0.132, 0]]
export function hipPieces(a: Appearance, h: Body = hipForm): Piece[] {
  // A long shirt hangs over the waist: the band, belt and strings then sit just under its hem, never through it.
  const under = a.top === 'crop-top' || a.top === 'cropped-cardigan' ? 0 : -0.064
  const hex = a.bottomColor, hem = shade(hex, 0.7), trim = a.trimColor, style = a.bottom, pieces: Piece[] = [shell(hex, h, h[0][0], under ? 0.05 : 0.12, 0.003, [0.7, 0.1])]
  const belt = (hue: string, y0: number, y1: number, lift: number) => shell(hue, h, y0 + under, y1 + under, lift, 0.15)
  if (style === 'skirt') { const low = [-0.185, 0.29, 0.262] as const, top = under ? [skirtTop[0] + under * 0.4, skirtTop[1], skirtTop[2]] as const : [0.05, 0.208, 0.15] as const; return [...pieces, flare(hex, top, low, 12, 0.035), flareHem(hem, top, low, 12, 0.035), belt(hem, 0.03, 0.066, under ? 0.016 : 0.011)] }
  if (style === 'sports-shorts' || style === 'long-shorts') return [...pieces, belt(hem, 0.045, 0.084, 0.008), ...both((s) => [cord('#fff1dd', h, [[s * 0.008, 0.06 + under], [s * 0.022, 0.03 + under], [s * 0.026, -0.012 + under]], 0.0042, 0.013)])]
  const buckle = style === 'jeans' ? trim : '#ead9ae'
  return [...pieces, belt(style === 'leggings' ? hem : shade(hem, 0.72), 0.046, 0.082, 0.009), ...(style === 'leggings' ? [] : [sheet(buckle, (u, v) => on(h, (0.5 - u) * 0.05, 0.064 + under + (v - 0.5) * 0.036, 0.016), 3, 2, 0.008), ...[-0.13, -0.07, 0.07, 0.13].map((x) => patch(hex, h, x, 0.064 + under, 0.014, 0.05, { lift: 0.014 })), cord(hem, h, [[0, 0.042 + under], [0.003, -0.03 + under * 0.5], [0.012, -0.06 + under * 0.4]], 0.0035, 0.004), ...both((s) => [cord(hem, h, [[s * 0.1, 0.044 + under], [s * 0.128, 0.01 + under], [s * 0.17, -0.004 + under]], 0.004, 0.004)])])]
}
export function skirtPieces(a: Appearance): Piece[] {
  const dress = a.dressColor, trim = a.dressTrimColor, style = a.dress
  const low = style === 'elegant-dress' ? [-0.3, 0.29, 0.285] as const : style === 'sports-dress' ? [-0.2, 0.28, 0.262] as const : style === 'casual-dress' ? [-0.22, 0.285, 0.27] as const : [-0.25, 0.315, 0.29] as const
  const [folds, deep] = style === 'sports-dress' ? [16, 0.03] : style === 'casual-dress' ? [7, 0.03] : style === 'elegant-dress' ? [6, 0.05] : [10, 0.045]
  const pieces = [flare(dress, [0.09, 0.2, 0.143], low, folds, deep), flareHem(trim, [0.09, 0.2, 0.143], low, folds, deep), shell(shade(dress, 0.72), hipForm, -0.11, 0.06, -0.006, 0.6)]
  if (style === 'elegant-dress') pieces.push(shell(trim, hipForm, 0.055, 0.088, 0.014, 0.2), ...moved(bow(trim, trim, 0.15), 0, 0.072, 0.17, [0, Math.PI, 0]))
  return pieces
}
/** The top of a thigh narrows inside the hips, so it never shows beside the shirt. */
const thighTop = (r: number): Ring[] => [[0, -0.54, 0, r * 0.62], [0, -0.44, 0, r * 0.86], [0, -0.3, 0, r]]
/** A thigh from the hip (-0.5) to the knee (0.5); its space is stretched over about 0.36 m. */
export function thighPieces(a: Appearance, bare: boolean, side = 1): Piece[] {
  const skin = a.skin, hex = a.bottomColor, hem = shade(hex, 0.7), style = a.bottom
  const leg = (r: number, knee: number, tone: string): Piece[] => [tube(tone, [...thighTop(r), [0, 0, 0, r * 0.97], [0, 0.3, 0, knee * 1.05], [0, 0.5, 0, knee * 0.93]], { sides: 16, smooth: 2, ends: 0 }), egg(tone, 0, 0.5, 0, knee * 1.86, knee * 3.4, knee * 1.86, undefined, 14)]
  if (bare) return leg(0.0715, 0.0585, skin)
  if (style === 'sports-shorts') return [tube(hex, [...thighTop(0.096), [0, 0.1, 0, 0.097], [0, 0.36, 0, 0.099]], { sides: 16, smooth: 2, ends: [0, 0] }), tube(hem, [[0, 0.28, 0, 0.1015], [0, 0.37, 0, 0.1025]], { sides: 16, ends: 0 }), ...both((s) => [tube(a.trimColor, [[s * 0.097, -0.35, 0, 0.004, 0.013], [s * 0.099, 0.27, 0, 0.004, 0.013]], { sides: 6, ends: 0 })]), ...leg(0.066, 0.0585, skin)]
  const slim = style === 'leggings', pieces = leg(0.099, slim ? 0.064 : style === 'long-shorts' ? 0.083 : 0.079, hex)
  if (style === 'cargo-pants') pieces.push(...[side].flatMap((s) => [tube(hem, [[s * 0.088, -0.16, 0, 0.026, 0.062], [s * 0.086, 0.18, 0, 0.026, 0.062]], { sides: 14, square: 3.4, ends: 0.3 }), tube(hex, [[s * 0.092, -0.19, 0, 0.028, 0.066], [s * 0.092, -0.09, 0, 0.028, 0.066]], { sides: 14, square: 3.4, ends: 0.2 }), egg('#ead9ae', s * 0.121, -0.12, 0, 0.01, 0.045, 0.018, undefined, 8)]))
  if (style === 'jeans' || style === 'trousers') pieces.push(...both((s) => [tube(hem, [[s * 0.097, -0.4, 0, 0.0035], [s * 0.0945, 0, 0, 0.0035], [s * 0.08, 0.48, 0, 0.0035]], { sides: 5, smooth: 2 })]))
  if (style === 'trousers') pieces.push(tube(hem, [[0, -0.35, -0.097, 0.0032], [0, 0, -0.095, 0.0032], [0, 0.48, -0.079, 0.0032]], { sides: 5, smooth: 2 }))
  return pieces
}
/** The top of a lower leg: it narrows inside the knee, so no edge steps out when the leg bends. */
const knee = (r: number): Ring[] => [[0, -0.62, 0, r * 0.6], [0, -0.55, 0, r * 0.88], [0, -0.45, 0, r]]
/** A lower leg from the knee (-0.5) to the ankle (0.5), or a sock-high bare one. */
export function calfPieces(a: Appearance, bare: boolean): Piece[] {
  const skin = a.skin, hex = a.bottomColor, hem = shade(hex, 0.7), style = a.bottom
  const covered = !bare && ['jeans', 'trousers', 'cargo-pants', 'flared-trousers'].includes(style)
  // A high shaft belongs to the shin: it leans with the leg, which never comes out of it.
  const high = (from: number, to: number, r: number, wide: number) => [tube(a.shoeColor, [[0, from, 0, wide], [0, (from + to) / 2, 0.003, (r + wide) / 2], [0, to, 0, r]], { sides: 18, smooth: 2, ends: 0.1 })]
  const shaft: Piece[] = covered ? [] : a.shoes === 'boots' ? [...high(-0.16, 0.62, 0.06, 0.071), tube(shade(a.shoeColor, 0.8), [[0, -0.18, 0, 0.0745], [0, -0.1, 0, 0.0745]], { sides: 18, ends: 0.2 })]
    : a.shoes === 'high-tops' ? [...high(0.2, 0.62, 0.058, 0.0605), tube(a.trimColor, [[0, 0.18, 0, 0.063], [0, 0.23, 0, 0.063]], { sides: 18, ends: 0.3 })] : []
  const flesh = tube(skin, [...knee(0.0575), [0, -0.3, 0.004, 0.061], [0, -0.1, 0.007, 0.06], [0, 0.25, 0, 0.047], [0, 0.62, 0, 0.044]], { sides: 14, smooth: 2, ends: 0 })
  if (bare || style === 'sports-shorts') return [flesh, ...shaft]
  const ankle = tube(skin, [[0, 0.1, 0, 0.044], [0, 0.62, 0, 0.044]], { sides: 12, ends: 0 })
  const ring = (y: number, r: number, tone: string, thick = 0.09): Piece => tube(tone, [[0, y - thick / 2, 0, r], [0, y + thick / 2, 0, r]], { sides: 16, ends: 0.05 })
  if (style === 'long-shorts') return [tube(hex, [...knee(0.081), [0, -0.3, 0, 0.084], [0, -0.08, 0, 0.086]], { sides: 16, smooth: 2, ends: 0 }), ring(-0.1, 0.0885, hem), flesh, ...shaft]
  if (style === 'leggings') return [tube(hex, [...knee(0.062), [0, -0.28, 0.004, 0.065], [0, 0.1, 0, 0.055], [0, 0.42, 0, 0.049]], { sides: 14, smooth: 2, ends: 0 }), ring(0.4, 0.052, a.trimColor, 0.05), ankle, ...shaft]
  if (style === 'flared-trousers') return [tube(hex, [...knee(0.077), [0, -0.25, 0, 0.073], [0, 0.1, 0, 0.082], [0, 0.48, 0, 0.114]], { sides: 18, smooth: 2, ends: 0 }), ring(0.47, 0.1155, hem, 0.05), ankle]
  const cuffed = style === 'jeans', end = cuffed ? 0.074 : 0.068
  return [tube(hex, [...knee(0.077), [0, -0.2, 0, 0.078], [0, 0.2, 0, 0.074], [0, 0.42, 0, end]], { sides: 16, smooth: 2, ends: 0 }),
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
  // The bare foot, and a strap that lies on it all the way across.
  const bareFoot: readonly (readonly [z: number, y: number, w: number, d: number])[] = [[0.078, 0.06, 0.036, 0.04], [0.04, 0.066, 0.048, 0.05], [-0.03, 0.062, 0.052, 0.046], [-0.1, 0.05, 0.058, 0.032], [-0.16, 0.044, 0.055, 0.024], [-0.196, 0.04, 0.036, 0.017]]
  const foot: Piece[] = [tube(skin, bareFoot.map(([z, y, w, d]): Ring => [0, y, z, w, d]), { sides: 16, smooth: 2, ends: 0.7 }), shaft(skin, 0.142, 0.043)]
  const strap = (hex: string, z0: number, z1: number, out = 0.007): Piece => tube(hex, [z0, z1].map((z): Ring => {
    let i = 0; while (i < bareFoot.length - 2 && bareFoot[i + 1][0] > z) i++
    const [p, q] = [bareFoot[i], bareFoot[i + 1]], t = (z - p[0]) / (q[0] - p[0]), at = (k: 1 | 2 | 3) => p[k] + (q[k] - p[k]) * t
    return [0, at(1), z, at(2) + out, at(3) + out]
  }), { sides: 16, ends: 0.15 })
  if (style === 'heels') {
    const pump = (hex: string, up: number, wide: number, deep: number) => tube(hex, ([[0.074, 0.1, 0.04], [0.03, 0.094, 0.05], [-0.04, 0.066, 0.052], [-0.12, 0.036, 0.064], [-0.18, 0.028, 0.048], [-0.212, 0.026, 0.02]] as const).map(([z, y, w]): Ring => [0, y + up, z, w + wide, deep]), { sides: 14, smooth: 2, ends: 0.6 })
    return [pump(tread, -0.012, 0.003, 0.011), pump(shoe, 0.012, 0, 0.026), turned(shoe, [[0, 0], [0.012, 0], [0.01, 0.03], [0.02, 0.075], [0.034, 0.094], [0, 0.094]], 0, 0, 0.066, 12), tube(shoe, [[0, 0.1, 0.062, 0.04, 0.036], [0, 0.142, 0.068, 0.043, 0.02]], { sides: 12 }), tube(skin, [[0, 0.112, 0.034, 0.044, 0.046], [0, 0.1, -0.03, 0.046, 0.03], [0, 0.07, -0.095, 0.05, 0.022]], { sides: 12, smooth: 2 }), shaft(skin, 0.15, 0.042), across(trim, -0.055, 0.125, 0.05, 0.008, 0.045)]
  }
  if (style === 'boots') return [sole(tread, 0.023), upper(shoe, 0.034), tube(shoe, [[0, 0.09, 0.024, 0.062, 0.068], [0, 0.15, 0.014, 0.06, 0.063], [0, 0.18, 0.01, 0.052]], { sides: 18, smooth: 3, ends: [0.2, 0.3] }), across(trim, -0.05, 0.128, 0.03, 0.0055, 0.004), across(trim, -0.075, 0.112, 0.03, 0.0055, 0.004), tube(dark, [[0, 0.034, 0.08, 0.05, 0.026], [0, 0.034, 0.05, 0.06, 0.026]], { sides: 12, ends: 0.4 })]
  if (style === 'strap-flats') return [sole(tread, 0.013), ...foot, tube(shoe, [[0, 0.046, 0.082, 0.046, 0.036], [0, 0.046, 0.03, 0.062, 0.036], [0, 0.04, -0.05, 0.066, 0.03], [0, 0.046, -0.12, 0.073, 0.038], [0, 0.044, -0.17, 0.066, 0.034], [0, 0.038, -0.204, 0.044, 0.026]], { sides: 16, smooth: 2, ends: 0.7 }), strap(shoe, -0.024, -0.052), egg(ivory, 0.06, 0.092, -0.038, 0.014, 0.022, 0.022, undefined, 9), ...moved(bow(trim, trim, 0.055, false), 0, 0.09, -0.142, [0.9, 0, 0])]
  if (style === 'sandals') return [sole(tread, 0.016, 0.003), sole(shade(shoe, 0.8), 0.022, -0.003), ...foot, strap(shoe, -0.102, -0.15, 0.008), strap(shoe, -0.03, -0.062, 0.008), strap(shoe, 0.076, 0.04, 0.008), egg(ivory, 0.062, 0.084, -0.046, 0.014, 0.022, 0.022, undefined, 8)]
  const sport = style === 'sports-shoes', casual = style === 'casual-shoes', high = style === 'high-tops'
  const pieces = [sole(casual ? tread : ivory, 0.024), ...(casual ? [] : [sole(tread, 0.009, 0.002)]), upper(shoe, 0.036), shaft(casual ? dark : ivory, 0.146, 0.05)]
  if (high) pieces.push(tube(shoe, [[0, 0.1, 0.024, 0.062, 0.068], [0, 0.16, 0.018, 0.06, 0.064], [0, 0.18, 0.01, 0.052]], { sides: 18, smooth: 3, ends: [0.2, 0.3] }), ...both((s) => [egg(ivory, s * 0.061, 0.152, 0.02, 0.014, 0.042, 0.042, undefined, 12)]))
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
