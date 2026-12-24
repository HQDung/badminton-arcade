// Shuttles, the sunset boat and the lamp-seller's car, sculpted by hand: node scripts/soft/things.mjs [name ...]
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

function car() {
  const lower = blend(0.16, rbox([0, 0.95, 0], [0.93, 0.31, 1.95], 0.28), ell([0, 1.2, 1.05], [0.86, 0.34, 0.86])), glass = rbox([0, 1.76, -0.45], [0.76, 0.42, 1.06], 0.3), roof = rbox([0, 2.2, -0.45], [0.8, 0.1, 1.03], 0.095)
  const plate = (y, r) => blend(0.02, caps([0, y, -0.45], [0, y + 0.001, -0.45], 0.03, 0.03), (x, y1, z) => { const a = Math.hypot(x, z + 0.45) - r + 0.04, b = Math.abs(y1 - y); return Math.hypot(Math.max(a, 0), b) - 0.043 })
  const all = [[-1.02, 0.55, -2.05], [1.02, 1.65, 2.08]], shell = (hex) => 'body ' + hex
  return [
    part(shell('#3fa7a0'), lower, ...all, 0.085, 0.006), part(shell('#23323a'), glass, [-0.8, 1.25, -1.55], [0.8, 2.25, 0.65], 0.08), part(shell('#3fa7a0'), roof, [-0.85, 2.05, -1.52], [0.85, 2.35, 0.62], 0.06),
    part(shell('#dff3ef'), rbox([0, 0.72, 0], [0.97, 0.085, 1.99], 0.08), [-1.02, 0.6, -2.05], [1.02, 0.84, 2.05], 0.055),
    ...[-0.6, 0.6].map((x) => part(shell('#dff3ef'), ell([x, 1.14, 1.88], [0.17, 0.11, 0.1]), [x - 0.2, 1, 1.75], [x + 0.2, 1.28, 2.02], 0.035)),
    part(shell('#f6d36b'), caps([-0.68, 0.96, 1.95], [0.68, 0.96, 1.95], 0.045, 0.045), [-0.75, 0.88, 1.86], [0.75, 1.04, 2.03], 0.035), part(shell('#f6d36b'), mirror(caps([0.935, 0.98, -1.25], [0.935, 0.98, 1.25], 0.036, 0.036)), [-1, 0.92, -1.32], [1, 1.04, 1.32], 0.034),
    ...[[2.35, 0.36], [2.45, 0.28], [2.55, 0.2]].map(([y, r]) => part(shell('#c98a4a'), plate(y, r), [-0.42, y - 0.07, -0.87], [0.42, y + 0.07, -0.03], 0.034)),
    part(shell('#ffe25e'), ell([0, 2.76, -0.45], [0.18, 0.19, 0.18]), [-0.22, 2.54, -0.68], [0.22, 2.98, -0.22], 0.036),
  ]
}

const models = {
  'court/amber-shuttle': [() => shuttle(1, 'amber', 'amber shade', 'dark collar', 'ivory', 'inner feathers'), 5200, { amber: paint(0.88, 0.376, 0.07), 'amber shade': paint(0.485, 0.119, 0.03), 'dark collar': paint(0.044, 0.024, 0.04), ivory: paint(1, 0.904, 0.73), 'inner feathers': paint(0.337, 0.376, 0.474) }],
  'court/shuttle': [() => shuttle(0.36, 'lime cork', undefined, 'ivory feathers', 'ivory feathers', 'ivory feathers'), 3000, { 'lime cork': paint(0.57, 0.83, 0.085), 'ivory feathers': paint(0.86, 0.93, 0.7) }],
  'club/sunset-sailboat': [sailboat, 6500, { 'wood dark': paint(0.2, 0.1, 0.05), 'wood warm': paint(0.42, 0.21, 0.09), 'wood light': paint(0.62, 0.36, 0.16), 'sail cream': paint(0.94, 0.89, 0.78), 'sail shadow': paint(0.68, 0.74, 0.84), 'accent coral': paint(0.76, 0.22, 0.14) }],
  'safari/volt': [car, 5000, Object.fromEntries([['3fa7a0', 0.247, 0.655, 0.627], ['dff3ef', 0.875, 0.953, 0.937], ['23323a', 0.137, 0.196, 0.227], ['f6d36b', 0.965, 0.827, 0.42], ['c98a4a', 0.788, 0.541, 0.29], ['ffe25e', 1, 0.886, 0.369]].map(([hex, ...c]) => ['body #' + hex, paint(...c)]))],
}
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(models)) {
  const [parts, budget, materials] = models[name], list = parts(), made = meshes(list, budget)
  pack(name.replace('/', '/soft/') + '.glb', [{ name: name.split('/')[1], surfaces: list.map(({ material }, i) => ({ material, positions: made[i].positions, normals: made[i].normals, indices: made[i].indices })) }], materials, 'scripts/soft/things.mjs')
}
