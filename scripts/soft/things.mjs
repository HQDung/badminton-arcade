// Shuttles, the sunset boat and the safari cars, sculpted by hand: node scripts/soft/things.mjs [name ...]
// Sizes, colours and material names are those of the first models.
import { pack } from './pack.mjs'
import { blend, caps, cut, ell, grow, meshes, mirror, moved, patch, rbox, slab, tube, turnedBy } from './shapes.mjs'

const paint = (...color) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: 0.88 } })
const part = (material, f, lo, hi, cell, slack = cell * 0.08) => ({ material, f, lo, hi, cell, slack })
const above = (y0) => (_x, y) => y0 - y, below = (y0) => (_x, y) => y - y0
// A ring lying flat round y.
const hoop = (y0, r, t) => (x, y, z) => Math.hypot(Math.hypot(x, z) - r, y - y0) - t

/** A feather shuttle, cork down. `s` is its size against the amber one. */
function shuttle(s, cork, shade, thread, vane, quill) {
  const count = 12, step = Math.PI * 2 / count
  // One feather does for all: space is folded round the axis.
  const each = (f) => (x, y, z) => { const a = Math.atan2(z, x), b = a - Math.round(a / step) * step, r = Math.hypot(x, z); return f(r * Math.cos(b), y, r * Math.sin(b)) }
  const lean = (f) => turnedBy(f, [0, 0, -0.255], [0.145, 0.14, 0])
  const blade = each(lean((x, y, z) => {
    // Narrow at the quill, broad and round at the tip, a little cupped, each lapping over the next.
    const t = Math.max(0, Math.min(1, (y - 0.3) / 0.33)), w = 0.03 + 0.05 * Math.sqrt(t), top = Math.hypot(Math.max(0, y - 0.56) / 0.085, z / w), side = y > 0.56 ? (top - 1) * 0.05 : Math.abs(z) - w
    return Math.max(Math.hypot(Math.max(side + 0.006, 0), Math.max(Math.abs(x - 0.145 + z * z * 2.2 + z * 0.16) - 0.004, 0)) - 0.007, 0.27 - y)
  }))
  const stem = each(lean(caps([0.145, 0.1, 0], [0.145, 0.53, 0], 0.0085, 0.005)))
  const head = blend(0.02, cut(0.03, ell([0, 0.0, 0], [0.212, 0.2, 0.212]), below(0.09)), (x, y, z) => Math.max(Math.hypot(x, z) - 0.2, Math.abs(y - 0.04) - 0.055))
  const scale = (f) => (x, y, z) => f(x / s, y / s, z / s) * s, box = (r, a, b) => [[-r * s, a * s, -r * s], [r * s, b * s, r * s]]
  const corky = scale(head), out = [part(cork, corky, ...box(0.24, -0.22, 0.13), 0.014 * s, 0.0007 * s)]
  if (shade) out.push(part(shade, patch(corky, scale(below(-0.135))), ...box(0.24, -0.22, 0.13), 0.012 * s))
  out.push(part(thread, scale(blend(0.006, (x, y, z) => Math.max(Math.hypot(x, z) - 0.158, Math.abs(y - 0.105) - 0.03))), ...box(0.2, 0.05, 0.15), 0.014 * s))
  out.push(part(vane, scale(blade), ...box(0.31, 0.24, 0.68), 0.0125 * s, 0.0016 * s))
  out.push(part(quill, scale((x, y, z) => Math.min(stem(x, y, z), hoop(0.225, 0.169, 0.0065)(x, y, z), hoop(0.3, 0.189, 0.0065)(x, y, z))), ...box(0.27, 0.08, 0.56), 0.0095 * s, 0.0012 * s))
  return out
}

function sailboat() {
  // Beam along the length: a full middle, a fine bow at +z and a rounded stern.
  const beam = (z) => { const t = (z - 0.05) / (z > 0.05 ? 2.05 : 1.78); return Math.abs(t) >= 1 ? 0 : (z > 0.05 ? 1 - Math.abs(t) ** 2.3 : (1 - Math.abs(t) ** 4) ** 0.8) }
  const hull = (x, y, z) => {
    const w = beam(z), rise = z > 0 ? 0.1 * (z / 2) ** 2 : 0.04 * (z / 1.7) ** 2, top = 0.6 + rise, deep = 0.6 * (0.45 + 0.55 * w ** 0.6)
    if (y > top) return Math.max(y - top, 0.02)
    const v = Math.min(1, (top - y) / deep), side = 0.64 * w * Math.sqrt(Math.max(0, 1 - v ** 2.4))
    return Math.max(Math.abs(x) - side, y - top, 0.6 - deep - y + rise) * 0.62
  }
  const lid = (z) => 0.6 + (z > 0 ? 0.1 * (z / 2) ** 2 : 0.04 * (z / 1.7) ** 2)
  const inner = (x, y, z) => { const w = beam(z); return Math.max(Math.abs(x) - 0.64 * w + 0.085, 0.47 - y) * 0.7 }
  const open = (x, y, z) => Math.max(hull(x, y, z), -inner(x, y, z)), all = [[-0.72, -0.04, -1.85], [0.72, 0.8, 2.2]]
  const rim = (x, y, z) => { const w = beam(z), d = Math.abs(x) - 0.61 * w; return (Math.hypot(d * 0.8, y - lid(z) - 0.005) - 0.05) * 0.8 }
  const deck = (x, y, z) => Math.max(Math.abs(x) - 0.64 * beam(z) + 0.07, Math.abs(y - 0.5) - 0.03) * 0.7
  // Cloth hangs between its corners [z, y] and fills to one side.
  const cloth = (points, belly) => {
    const [[a, b], [c, d], [e, f]] = points, hand = Math.sign((c - a) * (f - b) - (d - b) * (e - a))
    const edge = (y, z) => { let far = -1e9; points.forEach(([az, ay], i) => { const [bz, by] = points[(i + 1) % points.length], ez = bz - az, ey = by - ay, l = Math.hypot(ez, ey); far = Math.max(far, hand * ((z - az) * ey - (y - ay) * ez) / l) }); return far }
    return (x, y, z) => { const d = edge(y, z), full = Math.max(0, Math.min(1, -d / 0.45)); return (Math.hypot(Math.max(d + 0.03, 0), Math.max(Math.abs(x - 0.03 - belly * full * (2 - full)) - 0.012, 0)) - 0.02) * 0.8 }
  }
  const main = cloth([[-0.04, 1.16], [-1.52, 1.16], [-0.06, 3.74]], 0.2), jib = cloth([[2.1, 0.98], [0.2, 0.98], [0.14, 3.2]], 0.17)
  const sails = [[main, [[-0.08, 1.05, -1.6], [0.34, 3.82, 0.05]]], [jib, [[-0.08, 0.9, 0.05], [0.3, 3.28, 2.2]]]]
  const flag = (x, y, z) => { const t = -z / 0.42, w = 0.12 * (1 - 0.45 * t); return (Math.hypot(Math.max(Math.abs(y - 3.93) - w, z, -0.42 - z, 0), Math.max(Math.abs(x - 0.035 * Math.sin(t * 5)) - 0.008, 0)) - 0.012) * 0.8 }
  return [
    part('wood warm', open, ...all, 0.052, 0.0035), part('wood dark', patch(open, below(0.17)), ...all, 0.04),
    part('wood dark', rim, [-0.72, 0.5, -1.85], [0.72, 0.8, 2.2], 0.036), part('wood light', deck, [-0.66, 0.42, -1.75], [0.66, 0.56, 2.1], 0.045),
    part('wood light', rbox([0, 0.62, -0.95], [0.3, 0.12, 0.3], 0.05), [-0.36, 0.45, -1.3], [0.36, 0.78, -0.6], 0.045),
    part('wood dark', caps([0, 0.4, 0.06], [0, 3.98, 0.06], 0.068, 0.045), [-0.1, 0.3, -0.05], [0.1, 4.08, 0.17], 0.034),
    part('wood dark', caps([0, 1.08, 0], [0, 1.08, -1.6], 0.042, 0.034), [-0.08, 1, -1.68], [0.08, 1.17, 0.1], 0.028), part('wood dark', caps([0, 0.66, 1.75], [0, 0.84, 2.46], 0.045, 0.03), [-0.08, 0.56, 1.65], [0.08, 0.92, 2.52], 0.028),
    ...sails.flatMap(([f, box]) => [part('sail cream', f, ...box, 0.036, 0.004), part('sail shadow', patch(f, below(1.42)), ...box, 0.04)]),
    part('accent coral', flag, [-0.08, 3.75, -0.48], [0.08, 4.1, 0.04], 0.022),
  ]
}


// --- The other safari cars. Wheels are the stage's own: their arches are cut out of the body here.
/** Room for the wheels: [z, radius] of each axle, from half-width `x` outward. */
const arches = (x, ...axles) => (px, py, pz) => Math.min(...axles.map(([z, r]) => Math.max(Math.hypot(py - 0.46 * r[1], pz - z) - r[0], x - Math.abs(px))))
const without = (k, f, hole) => cut(k, f, (x, y, z) => -hole(x, y, z))
const bars = (r, ...lines) => blend(0.02, ...lines.flatMap((p) => p.slice(1).map((q, i) => caps(p[i], q, r, r))))
/** A lamp: a chrome ring round a bulging glass, facing +z. */
const lamp = (x, y, z, r) => [ell([x, y, z], [r, r, r * 0.55]), (px, py, pz) => Math.hypot(Math.hypot(px - x, py - y) - r, pz - z) - r * 0.17]

function jeep() {
  const shell = (hex) => 'body ' + hex, paintHex = shell('#e0a23c'), cream = shell('#f6efdc'), dark = shell('#2b2624'), leather = shell('#6b4a33'), canvas = shell('#ffe9bf'), stripe = shell('#2f5d3a'), bar = shell('#3a332d')
  const holes = arches(0.6, [1.25, [0.6, 1]], [-1.3, [0.6, 1]])
  const tub = blend(0.1, rbox([0, 0.93, -0.1], [0.94, 0.33, 1.95], 0.16), rbox([0, 1.24, 1.3], [0.84, 0.24, 0.62], 0.16))
  const inside = rbox([0, 1.35, -0.62], [0.8, 0.55, 1.22], 0.12)
  const body = without(0.05, without(0.04, tub, inside), holes)
  const wing = (z) => mirror(cut(0.03, (x, y, q) => Math.hypot(Math.max(Math.abs(x - 0.98) - 0.13, 0), Math.hypot(y - 0.46, q - z) - 0.66) - 0.045, (x, y) => 0.62 - y))
  const seat = (z) => blend(0.06, rbox([0, 1.16, z], [0.72, 0.12, 0.28], 0.09), turnedBy(rbox([0, 1.5, z - 0.3], [0.72, 0.36, 0.09], 0.08), [-0.1, 0, 0], [0, 1.2, z - 0.3]))
  const seam = (z) => (x, y, q) => Math.abs(x) - 0.012
  const top = (x, y, z) => { const sag = 0.1 * (1 - (x / 1.02) ** 2); return (Math.hypot(Math.max(Math.abs(x) - 0.98, 0), Math.max(Math.abs(z + 0.5) - 1.42, 0), Math.max(Math.abs(y - 2.7 - sag) - 0.02, 0)) - 0.035) * 0.9 }
  const all = [[-1.18, 0.5, -2.1], [1.18, 1.6, 2.1]], roofBox = [[-1.06, 2.6, -2.0], [1.06, 2.9, 1.0]]
  const stripes = (x, y, z) => Math.min(...[-1.65, -0.9, -0.15, 0.6].map((c) => Math.abs(z - c) - 0.17))
  const frame = bars(0.038, ...[0.8, -0.5, -1.86].map((z) => [[0.88, 1.15, z], [0.93, 2.7, z]]), [[0.9, 1.92, -1.86], [0.9, 1.92, 0.8]], [[0.93, 2.68, -1.88], [0.93, 2.68, 0.85]])
  const wind = (x, y, z) => cut(0.02, turnedBy(rbox([0, 1.75, 0.86], [0.82, 0.3, 0.035], 0.03), [-0.16, 0, 0], [0, 1.45, 0.86]), (a, b, c) => -turnedBy(rbox([0, 1.75, 0.86], [0.75, 0.23, 0.1], 0.04), [-0.16, 0, 0], [0, 1.45, 0.86])(a, b, c))(x, y, z)
  const wheel = turnedBy((x, y, z) => Math.hypot(Math.hypot(x + 0.36, z - 0.5) - 0.17, y - 1.52) - 0.02, [0.9, 0, 0], [-0.36, 1.52, 0.5]), post = caps([-0.36, 1.52, 0.5], [-0.36, 1.3, 0.8], 0.02, 0.026)
  const grille = (x, y, z) => Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((i) => rbox([i * 0.095, 1.06, 1.86], [0.028, 0.15, 0.05], 0.026)(x, y, z)))
  const lamps = [-1, 1].map((s) => lamp(s * 0.55, 1.08, 1.86, 0.15)), spare = (x, y, z) => { const a = Math.hypot(x, y - 1.18); return Math.hypot(Math.max(Math.abs(a - 0.3) - 0.05, 0), Math.max(Math.abs(z + 2.15) - 0.05, 0)) - 0.07 }
  return [
    part(paintHex, body, ...all, 0.06, 0.005), ...[1.25, -1.3].map((z) => part(paintHex, wing(z), [-1.18, 0.55, z - 0.8], [1.18, 1.2, z + 0.8], 0.05)),
    part(cream, rbox([0, 1.06, 1.83], [0.76, 0.2, 0.05], 0.045), [-0.8, 0.84, 1.75], [0.8, 1.28, 1.9], 0.04), part(dark, grille, [-0.36, 0.88, 1.78], [0.36, 1.24, 1.93], 0.026),
    part(dark, rbox([0, 0.64, 2.0], [0.93, 0.1, 0.07], 0.05), [-0.96, 0.52, 1.9], [0.96, 0.76, 2.1], 0.045), part(dark, rbox([0, 0.64, -2.08], [0.9, 0.09, 0.06], 0.05), [-0.94, 0.52, -2.16], [0.94, 0.76, -2.0], 0.045), part(dark, spare, [-0.44, 0.74, -2.3], [0.44, 1.62, -2.0], 0.045), part(cream, ell([0, 1.18, -2.18], [0.2, 0.2, 0.07]), [-0.23, 0.95, -2.27], [0.23, 1.41, -2.09], 0.035),
    part(dark, wheel, [-0.58, 1.3, 0.3], [-0.14, 1.74, 0.72], 0.028), part(bar, post, [-0.42, 1.26, 0.44], [-0.3, 1.58, 0.86], 0.022), part(bar, wind, [-0.86, 1.4, 0.76], [0.86, 2.1, 1.02], 0.034),
    part(leather, seat(0.35), [-0.76, 1, -0.1], [0.76, 1.9, 0.68], 0.05), part(leather, seat(-1.05), [-0.76, 1, -1.5], [0.76, 1.9, -0.72], 0.05),
    part(bar, mirror(frame), [-1, 1.1, -1.95], [1, 2.76, 0.92], 0.036, 0.004), part(canvas, top, ...roofBox, 0.05, 0.004), part(stripe, patch(top, stripes), ...roofBox, 0.05),
    ...lamps.map(([g, ring], i) => [part(canvas, g, [-0.72 + i * 1.1, 0.9, 1.75], [-0.38 + i * 1.1, 1.26, 1.97], 0.03), part(bar, ring, [-0.74 + i * 1.1, 0.88, 1.8], [-0.36 + i * 1.1, 1.28, 1.92], 0.022)]).flat(),
  ]
}

function buggy() {
  const shell = (hex) => 'body ' + hex, red = shell('#d8492f'), dark = shell('#2b2624'), yellow = shell('#f6d36b'), iron = shell('#5a534d'), cream = shell('#ffe9bf'), bar = shell('#3a332d'), steel = shell('#b9b2a6'), light = shell('#fff3c4')
  const holes = arches(0.56, [1.15, [0.56, 0.9]], [-1.2, [0.74, 1.25]])
  // One flowing tub: a pointed nose, a waist and a square tail.
  const tub = blend(0.24, ell([0, 0.84, 1.25], [0.52, 0.26, 0.72]), rbox([0, 0.8, 0], [0.74, 0.24, 1.0], 0.2), rbox([0, 0.88, -1.15], [0.55, 0.26, 0.55], 0.18)), body = without(0.05, without(0.05, tub, ell([0, 1.28, -0.2], [0.55, 0.52, 0.72])), holes)
  const wing = (x, z, r, w, y) => mirror(cut(0.03, (a, b, c) => Math.hypot(Math.max(Math.abs(a - x) - w, 0), Math.hypot(b - y, c - z) - r) - 0.04, (_a, b) => y + r * 0.42 - b))
  const seat = blend(0.08, rbox([0, 0.88, -0.2], [0.42, 0.12, 0.3], 0.1), turnedBy(rbox([0, 1.35, -0.58], [0.42, 0.46, 0.09], 0.09), [-0.16, 0, 0], [0, 0.9, -0.58]), turnedBy(ell([0, 1.86, -0.68], [0.2, 0.14, 0.09]), [-0.16, 0, 0], [0, 0.9, -0.58]))
  const cage = mirror(bars(0.045, [[0.66, 0.98, 0.72], [0.62, 2.18, 0.24], [0.62, 2.22, -0.86], [0.64, 0.98, -1.0]], [[0.62, 2.22, -0.8], [0.52, 1.05, -1.6]], [[0, 2.2, 0.24], [0.62, 2.18, 0.24]], [[0, 2.22, -0.86], [0.62, 2.22, -0.86]], [[0, 2.22, -0.3], [0.62, 2.2, -0.3]], [[0.67, 1.3, 0.6], [0.64, 1.3, -0.96]]))
  const spoiler = blend(0.02, turnedBy(ell([0, 2.02, -1.85], [1.02, 0.07, 0.32]), [-0.2, 0, 0], [0, 2.02, -1.85]), mirror(rbox([0.98, 2.02, -1.88], [0.035, 0.17, 0.33], 0.03)))
  const engine = blend(0.05, rbox([0, 1.12, -1.4], [0.34, 0.24, 0.3], 0.09), ...[-0.2, 0, 0.2].map((x) => caps([x, 1.32, -1.5], [x, 1.42, -1.5], 0.07, 0.07))), pipes = mirror(tube(0.02, [0.3, 1.1, -1.55, 0.06], [0.4, 1.18, -1.85, 0.065], [0.36, 1.48, -2.12, 0.075], [0.34, 1.62, -2.2, 0.085]))
  const wheel = turnedBy((x, y, z) => Math.hypot(Math.hypot(x, z - 0.32) - 0.16, y - 1.22) - 0.022, [1.05, 0, 0], [0, 1.22, 0.32])
  return [
    part(red, body, [-0.9, 0.45, -1.8], [0.9, 1.35, 2.05], 0.055, 0.005), part(red, wing(0.94, 1.15, 0.54, 0.13, 0.42), [-1.14, 0.6, 0.55], [1.14, 1.06, 1.75], 0.045), part(red, wing(0.94, -1.2, 0.72, 0.15, 0.575), [-1.16, 0.85, -2.0], [1.16, 1.4, -0.4], 0.05),
    part(cream, patch(body, (x, y, z) => Math.max(Math.abs(x) - 0.13, 0.4 - z)), [-0.9, 0.45, -1.8], [0.9, 1.35, 2.05], 0.05), part(dark, seat, [-0.48, 0.7, -0.95], [0.48, 2.06, 0.16], 0.05), part(bar, cage, [-0.76, 0.9, -1.7], [0.76, 2.3, 0.82], 0.04, 0.004), part(yellow, spoiler, [-1.08, 1.8, -2.3], [1.08, 2.24, -1.4], 0.045),
    part(bar, mirror(caps([0.6, 1.95, -1.85], [0.38, 1.1, -1.55], 0.035, 0.035)), [-0.68, 1.02, -1.92], [0.68, 2.0, -1.48], 0.034), part(iron, engine, [-0.4, 0.82, -1.76], [0.4, 1.54, -1.05], 0.045), part(steel, pipes, [-0.52, 1.0, -2.32], [0.52, 1.74, -1.45], 0.036),
    part(iron, bars(0.045, [[-0.44, 0.78, 1.84], [0, 0.76, 2.04], [0.44, 0.78, 1.84]], [[-0.4, 1.0, 1.7], [0, 1.0, 1.94], [0.4, 1.0, 1.7]], [[-0.2, 0.76, 1.96], [-0.2, 1.0, 1.86]], [[0.2, 0.76, 1.96], [0.2, 1.0, 1.86]]), [-0.52, 0.68, 1.6], [0.52, 1.08, 2.12], 0.036), part(dark, wheel, [-0.2, 1.02, 0.12], [0.2, 1.42, 0.52], 0.028), part(bar, caps([0, 1.22, 0.32], [0, 1.02, 0.66], 0.022, 0.028), [-0.05, 0.96, 0.26], [0.05, 1.28, 0.72], 0.022),
    ...[-0.4, 0.4].flatMap((x) => { const [g, ring] = lamp(x, 1.13, 1.52, 0.14); return [part(light, g, [x - 0.17, 0.96, 1.42], [x + 0.17, 1.3, 1.62], 0.03), part(iron, blend(0.02, ring, ell([x, 1.13, 1.46], [0.145, 0.145, 0.13])), [x - 0.19, 0.94, 1.28], [x + 0.19, 1.32, 1.56], 0.03)] }),
  ]
}

function truck() {
  const shell = (hex) => 'body ' + hex, white = shell('#f4f1e8'), dark = shell('#2b2624'), glass = shell('#23323a'), stripe = shell('#2a2523'), iron = shell('#5a534d'), light = shell('#fff3c4')
  const holes = arches(0.66, [1.4, [0.7, 1.15]], [-1.4, [0.7, 1.15]])
  const hull = blend(0.12, rbox([0, 1.5, -0.35], [1.06, 0.76, 1.84], 0.2), rbox([0, 1.25, 1.6], [0.98, 0.5, 0.52], 0.22)), body = without(0.06, hull, holes)
  const cabin = (x, y, z) => { const k = 1 - 0.11 * Math.max(0, Math.min(1, (y - 2.25) / 0.95)); return rbox([0, 2.62, -0.45], [1.0, 0.55, 1.52], 0.24)(x / k, y, (z + 0.45) / k - 0.45) * 0.88 }
  const panes = (x, y, z) => { const side = Math.max(Math.abs(y - 2.72) - 0.25, Math.min(...[-1.42, -0.72, -0.02, 0.62].map((c) => Math.abs(z - c) - 0.29))), front = Math.max(Math.abs(y - 2.72) - 0.27, Math.abs(x) - 0.74, Math.min(1.5, 0.75 - z)), back = Math.max(Math.abs(y - 2.72) - 0.22, Math.abs(x) - 0.6, z + 1.65); return Math.min(Math.max(side, Math.min(0.78 - Math.abs(x), 1)), front, back) }
  // Zebra stripes that lean and taper down the flanks.
  const zebra = (x, y, z) => { const d = Math.min(...Array.from({ length: 6 }, (_, i) => Math.abs(z + 1.95 - i * 0.58 - 0.09 * Math.sin(y * 3.4 + i * 1.3)) - 0.13 * Math.max(0.1, Math.min(1, (y - 0.72) / 0.65)))); return Math.max(d, 0.4 - Math.abs(x), y - 2.2) }
  const all = [[-1.14, 0.6, -2.3], [1.14, 2.4, 2.2]], top = [[-1.06, 2.05, -2.05], [1.06, 3.25, 1.15]]
  const wing = (z) => mirror(cut(0.03, (x, y, q) => Math.hypot(Math.max(Math.abs(x - 1.1) - 0.13, 0), Math.hypot(y - 0.53, q - z) - 0.76) - 0.05, (_x, y) => 0.74 - y))
  const rack = blend(0.02, mirror(bars(0.035, [[0.78, 3.3, -1.75], [0.78, 3.3, 0.8]], ...[-1.6, -0.45, 0.65].map((z) => [[0.78, 3.12, z], [0.78, 3.3, z]]))), ...[-1.75, -1.1, -0.45, 0.2, 0.8].map((z) => bars(0.03, [[-0.78, 3.3, z], [0.78, 3.3, z]])))
  const bull = blend(0.03, mirror(bars(0.055, [[0.62, 0.72, 2.2], [0.62, 1.62, 2.26], [0.5, 1.72, 2.26], [0, 1.74, 2.28]], [[0.62, 1.3, 2.24], [0, 1.3, 2.3]], [[0.62, 1.0, 2.22], [1.0, 1.0, 2.14], [1.02, 1.42, 2.1], [0.62, 1.5, 2.24]]))), bumper = (z) => rbox([0, 0.76, z], [1.04, 0.13, 0.12], 0.08)
  const spare = (x, y, z) => Math.hypot(Math.max(Math.abs(Math.hypot(x, y - 1.62) - 0.34) - 0.06, 0), Math.max(Math.abs(z + 2.3) - 0.05, 0)) - 0.075
  return [
    part(white, body, ...all, 0.07, 0.006), part(stripe, patch(body, zebra), ...all, 0.06), part(white, cabin, ...top, 0.065, 0.006), part(glass, patch(cabin, panes), ...top, 0.055), ...[1.4, -1.4].map((z) => part(dark, wing(z), [-1.32, 0.66, z - 0.92], [1.32, 1.4, z + 0.92], 0.055)),
    part(dark, mirror(rbox([1.02, 0.68, 0], [0.11, 0.055, 0.68], 0.05)), [-1.16, 0.58, -0.72], [1.16, 0.78, 0.72], 0.045), part(dark, bumper(2.12), [-1.08, 0.6, 1.96], [1.08, 0.92, 2.28], 0.05), part(dark, bumper(-2.2), [-1.08, 0.6, -2.36], [1.08, 0.92, -2.04], 0.05), part(dark, rack, [-0.86, 3.05, -1.85], [0.86, 3.37, 0.9], 0.036), part(dark, spare, [-0.52, 1.1, -2.46], [0.52, 2.14, -2.14], 0.05), part(iron, ell([0, 1.62, -2.33], [0.2, 0.2, 0.07]), [-0.23, 1.39, -2.42], [0.23, 1.85, -2.24], 0.04),
    part(iron, bull, [-1.1, 0.64, 2.0], [1.1, 1.82, 2.38], 0.046), part(iron, (x, y, z) => Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((i) => rbox([i * 0.13, 1.34, 2.11], [0.035, 0.16, 0.035], 0.03)(x, y, z))), [-0.46, 1.14, 2.05], [0.46, 1.54, 2.17], 0.03),
    ...[-0.72, 0.72].flatMap((x) => { const [g, ring] = lamp(x, 1.36, 2.09, 0.16); return [part(light, g, [x - 0.19, 1.17, 1.98], [x + 0.19, 1.55, 2.2], 0.032), part(iron, ring, [x - 0.21, 1.15, 2.03], [x + 0.21, 1.57, 2.15], 0.024)] }), ...[-0.45, 0, 0.45].map((x) => part(light, ell([x, 3.42, 0.78], [0.12, 0.11, 0.09]), [x - 0.14, 3.29, 0.67], [x + 0.14, 3.55, 0.89], 0.03)),
  ]
}
function volt() {
  const shell = (hex) => 'body ' + hex, teal = shell('#3fa7a0'), pale = shell('#dff3ef'), glass = shell('#23323a'), yellow = shell('#f6d36b'), copper = shell('#c98a4a'), bulb = shell('#ffe25e')
  const holes = arches(0.62, [1.25, [0.56, 0.9]], [-1.25, [0.56, 0.9]])
  // A round-nosed electric car: full flanks, a drop-shaped cabin and a lip at the tail.
  const flank = blend(0.2, rbox([0, 0.94, 0], [0.95, 0.32, 1.96], 0.26), ell([0, 1.12, 1.0], [0.84, 0.36, 0.98]), ell([0, 1.16, -1.15], [0.84, 0.3, 0.78])), body = without(0.05, flank, holes)
  const cabin = (x, y, z) => { const t = Math.max(0, Math.min(1, (y - 1.3) / 0.9)), k = 1 - 0.2 * t * t; return blend(0.1, rbox([0, 1.66, -0.45], [0.8, 0.52, 1.0], 0.36), ell([0, 1.5, -0.35], [0.8, 0.62, 1.42]))(x / k, y, z) * 0.85 }
  const panes = (x, y, z) => { const h = Math.max(1.36 - y, y - 2.02 + Math.abs(x) * 0.05); return Math.min(Math.max(h, Math.abs(z + 0.42 + (y - 1.4) * 0.12) - 0.47 + Math.max(0, y - 1.7) * 0.25, 0.5 - Math.abs(x)), Math.max(h, Math.abs(x) - 0.6, 0.22 - z), Math.max(h, Math.abs(x) - 0.52, z + 1.2)) }
  const all = [[-1.02, 0.55, -2.05], [1.02, 1.65, 2.08]], top = [[-0.86, 1.15, -1.85], [0.86, 2.3, 1.15]]
  const wing = (z) => mirror(cut(0.03, (x, y, q) => Math.hypot(Math.max(Math.abs(x - 0.96) - 0.1, 0), Math.hypot(y - 0.415, q - z) - 0.57) - 0.04, (_x, y) => 0.58 - y))
  return [
    part(teal, body, ...all, 0.06, 0.005), part(glass, mirror(bars(0.013, [[0.93, 0.8, 0.45], [0.958, 1.05, 0.46], [0.86, 1.3, 0.48]], [[0.93, 0.8, -0.5], [0.958, 1.05, -0.5], [0.86, 1.3, -0.5]])), [-1, 0.74, -0.56], [1, 1.36, 0.54], 0.018), part(teal, cabin, ...top, 0.06, 0.005), part(glass, patch(cabin, panes), ...top, 0.05), ...[1.25, -1.25].map((z) => part(pale, wing(z), [-1.12, 0.52, z - 0.72], [1.12, 1.08, z + 0.72], 0.045)),
    part(pale, mirror(rbox([0.95, 0.66, 0], [0.07, 0.07, 0.6], 0.06)), [-1.06, 0.56, -0.66], [1.06, 0.76, 0.66], 0.04), ...[1.98, -1.98].map((z) => part(pale, rbox([0, 0.72, z], [0.86, 0.1, 0.07], 0.065), [-0.9, 0.58, z - 0.1], [0.9, 0.86, z + 0.1], 0.045)),
    part(pale, mirror(ell([0.6, 1.14, 1.88], [0.2, 0.12, 0.13])), [-0.84, 0.98, 1.7], [0.84, 1.3, 2.05], 0.034), part(yellow, mirror(ell([0.6, 1.1, -1.9], [0.18, 0.08, 0.1])), [-0.82, 1.0, -2.04], [0.82, 1.2, -1.74], 0.034), part(yellow, caps([-0.32, 0.94, 1.98], [0.32, 0.94, 1.98], 0.034, 0.034), [-0.4, 0.88, 1.9], [0.4, 1.0, 2.04], 0.03),
    part(yellow, mirror(caps([0.955, 0.98, -0.6], [0.955, 0.98, 0.6], 0.028, 0.028)), [-1, 0.92, -0.66], [1, 1.04, 0.66], 0.03), part(teal, mirror(blend(0.03, ell([0.98, 1.46, 0.42], [0.09, 0.075, 0.11]), caps([0.8, 1.4, 0.38], [0.95, 1.44, 0.4], 0.025, 0.025))), [-1.1, 1.34, 0.28], [1.1, 1.56, 0.56], 0.034),
    // The shock coil: copper windings round a post, and the bulb on top.
    part(glass, caps([0, 2.15, -0.45], [0, 2.62, -0.45], 0.14, 0.09), [-0.18, 2.05, -0.65], [0.18, 2.74, -0.25], 0.035), ...[[2.26, 0.3], [2.35, 0.265], [2.44, 0.23], [2.53, 0.19], [2.61, 0.15]].map(([y, r]) => part(copper, (x, y1, z) => Math.hypot(Math.hypot(x, z + 0.45) - r, y1 - y) - 0.042, [-r - 0.06, y - 0.06, -0.51 - r], [r + 0.06, y + 0.06, -0.39 + r], 0.028)), part(bulb, ell([0, 2.86, -0.45], [0.18, 0.19, 0.18]), [-0.22, 2.64, -0.68], [0.22, 3.08, -0.22], 0.036),
  ]
}
/** What the booth sells: an apple, a fish, a gas horn, the zebra decoy and running shoes, each group 12 m further along x. */
function goods() {
  const out = [], names = ['fruit', 'fish', 'air', 'zebra', 'shoes'], bases = new Map()
  // A patch lies on the very surface it colours, so that surface is moved only once.
  const along = (f, by) => { if (f.base) return patch(along(f.base, by), moved(f.where, by, 0, 0)); if (!bases.has(f)) bases.set(f, moved(f, by, 0, 0)); return bases.get(f) }
  const add = (group, hex, f, lo, hi, cell, slack) => { const by = names.indexOf(group) * 12; out.push(part(`${group} ${hex}`, along(f, by), [lo[0] + by, lo[1], lo[2]], [hi[0] + by, hi[1], hi[2]], cell, slack)) }
  // An apple: broad shoulders, a hollow at the stalk and another below, a leaf.
  const apple = (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), t = Math.max(-1, Math.min(1, (y - 0.18) / 0.19)), wide = (0.2 + 0.02 * t) * (1 + 0.025 * Math.cos(a * 5)); return blend(0.05, () => (Math.hypot(r / wide, (y - 0.18 + 0.1 * Math.exp(-r * r / 0.009) * Math.sign(y - 0.18)) / 0.18) - 1) * 0.16)(x, y, z) }
  add('fruit', '#e0453a', apple, [-0.25, -0.03, -0.25], [0.25, 0.42, 0.25], 0.018, 0.001)
  add('fruit', '#6b4a2e', caps([0, 0.27, 0], [0.025, 0.43, 0.01], 0.013, 0.018), [-0.05, 0.22, -0.05], [0.07, 0.48, 0.06], 0.012)
  add('fruit', '#5b8a3a', turnedBy(ell([0.11, 0.41, 0.01], [0.095, 0.014, 0.05]), [0, 0.4, 0.32], [0.02, 0.4, 0]), [-0.03, 0.34, -0.1], [0.24, 0.52, 0.12], 0.012)
  // A fish: a slim body, a forked tail, fins, a pale belly and gills.
  const slim = (x, y, z) => Math.max(z - 0.296, whole(x, y, z)), whole = (x, y, z) => { const t = (z + 0.3) / 0.62, k = t <= 0 || t >= 1 ? 0.02 : Math.sin(Math.PI * t ** 0.72) ** (t > 0.4 ? 0.55 : 0.85); return t < -0.1 || t > 1.1 ? Math.hypot(x, y - 0.17, z - (t < 0 ? -0.3 : 0.32)) : (Math.hypot(x / (0.085 * k + 0.005), (y - 0.17) / (0.125 * k + 0.007)) - 1) * (0.06 * k + 0.014) }
  const tail = cut(0.015, (x, y, z) => { const d = -0.27 - z, h = 0.03 + d * 0.72; return Math.max(Math.abs(x) - 0.013, Math.abs(y - 0.17) - h, -d, d - 0.2) }, (_x, y, z) => -0.4 - z - Math.abs(y - 0.17) * 0.7)
  add('fish', '#7fb6c9', slim, [-0.13, 0, -0.36], [0.13, 0.34, 0.37], 0.016, 0.0009)
  add('fish', '#a9d3de', patch(slim, (x, y, z) => y - 0.135 - 0.012 * Math.sin(z * 9)), [-0.13, 0, -0.36], [0.13, 0.34, 0.37], 0.016)
  add('fish', '#5f97ab', blend(0.012, tail, (x, y, z) => Math.max(Math.abs(x) - 0.011, Math.hypot((z + 0.0) / 0.15, (y - 0.27) / 0.09) - 1 > 0 ? 0.05 : -0.05, 0.25 - y), mirror(turnedBy(ell([0.1, 0.11, 0.07], [0.012, 0.035, 0.075]), [0.4, -0.45, 0], [0.09, 0.12, 0.11]))), [-0.17, -0.03, -0.5], [0.17, 0.4, 0.2], 0.013)
  add('fish', '#ffffff', mirror(ell([0.052, 0.195, 0.2], [0.018, 0.028, 0.028])), [-0.09, 0.15, 0.15], [0.09, 0.24, 0.25], 0.009)
  add('fish', '#1d1712', mirror(ell([0.064, 0.196, 0.205], [0.012, 0.016, 0.016])), [-0.09, 0.16, 0.17], [0.09, 0.23, 0.24], 0.007)
  // A gas horn: a can with rolled rims, a valve, and a trumpet with a wide open mouth.
  const can = blend(0.03, (x, y, z) => Math.max(Math.hypot(x, z) - 0.19, Math.abs(y - 0.32) - 0.27), ell([0, 0.58, 0], [0.18, 0.09, 0.18]))
  add('air', '#d8492f', can, [-0.23, 0, -0.23], [0.23, 0.72, 0.23], 0.024, 0.0012)
  add('air', '#f7f3e8', patch(can, (x, y) => Math.abs(y - 0.33 - 0.03 * Math.sin(Math.atan2(x, 1) * 5)) - 0.075), [-0.23, 0.2, -0.23], [0.23, 0.48, 0.23], 0.024)
  add('air', '#d9d4c8', (x, y, z) => Math.min(hoop(0.05, 0.188, 0.018)(x, y, z), hoop(0.585, 0.183, 0.016)(x, y, z)), [-0.23, 0.01, -0.23], [0.23, 0.63, 0.23], 0.017)
  add('air', '#2b2624', blend(0.02, caps([0, 0.62, 0], [0, 0.8, 0], 0.075, 0.06), rbox([0, 0.8, -0.06], [0.05, 0.028, 0.1], 0.02)), [-0.1, 0.52, -0.2], [0.1, 0.9, 0.1], 0.018)
  const flare = (z) => 0.05 + 0.19 * Math.max(0, Math.min(1, (z - 0.02) / 0.52)) ** 2.1
  add('air', '#f6d36b', (x, y, z) => { const r = Math.hypot(x, y - 0.88), w = flare(z); return Math.max((r - w) * 0.75, -0.05 - z, z - 0.54, Math.min((w - 0.036 - r) * 0.75, z - 0.2)) }, [-0.29, 0.6, -0.08], [0.29, 1.17, 0.58], 0.016, 0.0009)
  // The decoy: a blow-up zebra on a red foot.
  const horse = blend(0.13, ell([0, 1.22, -0.02], [0.41, 0.42, 0.72]), caps([0, 1.35, 0.48], [0, 2.12, 0.82], 0.28, 0.19), caps([0, 2.16, 0.86], [0, 2.03, 1.24], 0.2, 0.145), mirror(caps([0.24, 1.0, 0.42], [0.25, 0.32, 0.44], 0.17, 0.135)), mirror(caps([0.24, 1.0, -0.46], [0.25, 0.32, -0.48], 0.18, 0.135))), body = [[-0.55, 0.15, -0.9], [0.55, 2.5, 1.5]]
  const bands = (x, y, z) => { const up = Math.max(0, Math.min(1, (y - 1.4) / 0.25)) * Math.max(0, Math.min(1, (z - 0.3) / 0.2)), low = y < 0.85, v = low ? y * 1.0 : (z + 0.05 * Math.sin(y * 5)) * (1 - up) + y * up; return z > 1.06 && y > 1.7 ? 1 : Math.abs(((v + 9) / 0.24) % 1 - 0.5) * 0.24 - 0.052 }
  add('zebra', '#d8492f', rbox([0, 0.12, 0], [0.5, 0.12, 0.72], 0.11), [-0.55, -0.03, -0.78], [0.55, 0.28, 0.78], 0.06, 0.003)
  add('zebra', '#f4f1e8', horse, ...body, 0.05, 0.003)
  add('zebra', '#2a2523', patch(horse, (x, y, z) => Math.min(bands(x, y, z), 1.2 - z)), ...body, 0.05)
  add('zebra', '#1d1712', (x, y, z) => Math.min(mirror(ell([0.165, 2.22, 1.0], [0.035, 0.05, 0.05]))(x, y, z), caps([0, 1.75, 0.42], [0, 2.38, 0.74], 0.05, 0.065)(x, y, z), caps([0, 1.42, -0.7], [0, 0.95, -0.9], 0.035, 0.07)(x, y, z)), [-0.24, 0.84, -1.0], [0.24, 2.5, 1.1], 0.034)
  add('zebra', '#fffaf0', mirror(turnedBy(ell([0.12, 2.42, 0.8], [0.055, 0.13, 0.05]), [0, 0, -0.25], [0.12, 2.32, 0.8])), [-0.26, 2.24, 0.7], [0.26, 2.6, 0.92], 0.03)
  // Running shoes: a sole that lifts at the toe, a low upper with an open collar, a side stripe, laces.
  const pair = (f) => (x, y, z) => f(Math.abs(x) - 0.22, y, z)
  const foot = (z) => 0.1 + 0.032 * Math.sin((z + 0.2) * 3.6), lift = (z) => Math.max(0, z - 0.2) ** 2 * 0.5
  const plan = (x, z, w) => { const d = Math.hypot(Math.max(0, Math.abs(z) - 0.31), 0); return Math.hypot(Math.max(0, Math.abs(x) - foot(z) * w + 0.09), d) - 0.09 }
  const sole = (x, y, z) => { const h = Math.abs(y - 0.06 - lift(z)) - 0.05; return Math.hypot(Math.max(plan(x, z, 1.12) + 0.03, 0), Math.max(h + 0.03, 0)) - 0.03 }
  const hollow = (f) => (x, y, z) => -f(x, y, z)
  const mouth = ell([0, 0.5, -0.17], [0.078, 0.2, 0.15])
  const upper = cut(0.03, blend(0.09, (x, y, z) => { const top = 0.33 - Math.max(0, z + 0.08) * 0.44, q = y - lift(z); return Math.hypot(Math.max(plan(x, z, 1) + 0.09, 0), Math.max(Math.abs(q - top / 2 - 0.03) - top / 2 + 0.06, 0)) - 0.09 }, caps([0, 0.24, -0.24], [0, 0.37, -0.27], 0.115, 0.1)), hollow(mouth))
  const shoe = pair(upper), both = [[-0.4, -0.02, -0.46], [0.4, 0.56, 0.5]]
  add('shoes', '#ffffff', pair(sole), ...both, 0.022, 0.0012)
  add('shoes', '#3f7bb8', shoe, ...both, 0.02, 0.001)
  add('shoes', '#f6d36b', patch(shoe, (_x, h, q) => Math.max(Math.min(Math.abs(q + 0.03 - (h - 0.2) * 0.7), Math.abs(q + 0.13 - (h - 0.2) * 0.7)) - 0.024, 0.13 - h, h - 0.29)), ...both, 0.02)
  add('shoes', '#23436b', patch(shoe, pair(grow(mouth, 0.012))), ...both, 0.02)
  add('shoes', '#fffaf0', pair((x, y, z) => Math.min(...[0, 1, 2, 3].map((i) => { const q = 0.0 + i * 0.062, h = 0.39 - i * 0.026; return caps([-0.055, h - 0.008, q], [0.055, h - 0.008, q], 0.012, 0.012)(x, y, z) }))), ...both, 0.014)
  return out
}
const colours = (...hexes) => Object.fromEntries(hexes.map((hex) => [hex.includes(' ') ? hex : 'body ' + hex, paint(...[1, 3, 5].map((i) => parseInt(hex.slice(-7).slice(i, i + 2), 16) / 255))]))

const models = {
  'court/amber-shuttle': [() => shuttle(1, 'amber', 'amber shade', 'dark collar', 'ivory', 'inner feathers'), 5200, { amber: paint(0.88, 0.376, 0.07), 'amber shade': paint(0.485, 0.119, 0.03), 'dark collar': paint(0.044, 0.024, 0.04), ivory: paint(1, 0.904, 0.73), 'inner feathers': paint(0.337, 0.376, 0.474) }],
  'court/shuttle': [() => shuttle(0.36, 'lime cork', undefined, 'ivory feathers', 'ivory feathers', 'ivory feathers'), 3000, { 'lime cork': paint(0.57, 0.83, 0.085), 'ivory feathers': paint(0.86, 0.93, 0.7) }],
  'club/sunset-sailboat': [sailboat, 6500, { 'wood dark': paint(0.2, 0.1, 0.05), 'wood warm': paint(0.42, 0.21, 0.09), 'wood light': paint(0.62, 0.36, 0.16), 'sail cream': paint(0.94, 0.89, 0.78), 'sail shadow': paint(0.68, 0.74, 0.84), 'accent coral': paint(0.76, 0.22, 0.14) }],
  'safari/jeep': [jeep, 9000, colours('#e0a23c', '#f6efdc', '#2b2624', '#6b4a33', '#ffe9bf', '#2f5d3a', '#3a332d')],
  'safari/buggy': [buggy, 9000, colours('#d8492f', '#2b2624', '#f6d36b', '#5a534d', '#ffe9bf', '#3a332d', '#b9b2a6', '#fff3c4')],
  'safari/truck': [truck, 9000, colours('#f4f1e8', '#2b2624', '#23323a', '#2a2523', '#5a534d', '#fff3c4')],
  'safari/goods': [goods, 9000, colours(...new Set(goods().map(({ material }) => material)))],
  'safari/volt': [volt, 9000, colours('#3fa7a0', '#dff3ef', '#23323a', '#f6d36b', '#c98a4a', '#ffe25e')],
}
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(models)) {
  const [parts, budget, materials] = models[name], list = parts(), made = meshes(list, budget)
  pack(name.replace('/', '/soft/') + '.glb', [{ name: name.split('/')[1], surfaces: list.map(({ material }, i) => ({ material, positions: made[i].positions, normals: made[i].normals, indices: made[i].indices })) }], materials, 'scripts/soft/things.mjs')
}
