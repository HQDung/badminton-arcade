// Rackets, the wooden ship, the stage and the furniture, drawn from numbers in their real shapes:
// node scripts/soft/kit.mjs [name ...]
import { item, solids } from './forma.mjs'
import { pack } from './pack.mjs'
import { eggData, loftData, placed, ringData, turnedData } from '../../src/roundShapes.ts'
import { aftBoom, aftGaff, aftMast, aftMastRings, aftSailPoint } from '../../src/courtShipRig.ts'

const paint = (color, roughness = 0.85) => ({ pbrMetallicRoughness: { baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: roughness } })
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)

// ---- Shapes. Everything is in the model's own axes: x right, y up, z to the front. ----
/** The library winds its triangles for the game; a model file wants them the other way round. */
const on = (material, shape, at = [0, 0, 0], turn) => {
  const s = turn || at.some(Boolean) ? placed(shape, ...at, turn) : shape, indices = s.indices.slice()
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  return { material, positions: s.positions, normals: s.normals, indices }
}
/** A box whose edges are truly round. */
export function pillow(w, h, d, r = Math.min(0.06, Math.min(w, h, d) * 0.3), steps = Math.min(w, h, d) < 0.09 ? 1 : 2) {
  if (!r) steps = 0
  const half = [w / 2, h / 2, d / 2], e = Math.min(r, ...half), out = { positions: [], normals: [], uvs: [], indices: [] }
  const line = steps ? Array.from({ length: steps + 1 }, (_, i) => Math.tan((i / steps - 1) * Math.PI / 4)) : [0], marks = [...line.map((v) => [-1, v]), ...line.slice().reverse().map((v) => [1, -v])], n = marks.length
  for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3], base = out.positions.length / 3
    for (const [su, tu] of marks) for (const [sv, tv] of marks) {
      const c = [0, 0, 0], q = [0, 0, 0]; c[axis] = side * (half[axis] - e); c[u] = su * (half[u] - e); c[v] = sv * (half[v] - e); q[axis] = side; q[u] = tu; q[v] = tv
      const l = Math.hypot(...q); for (let k = 0; k < 3; k++) { out.positions.push(c[k] + q[k] / l * e); out.normals.push(q[k] / l) } out.uvs.push(0, 0)
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) { const a = base + i * n + j, b = a + n; out.indices.push(...(side < 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]).slice()) }
  }
  // The game's winding is the other way round from this one.
  for (let i = 0; i < out.indices.length; i += 3) [out.indices[i + 1], out.indices[i + 2]] = [out.indices[i + 2], out.indices[i + 1]]
  return out
}
/** A bent sheet with a front and a back: `at(u, v)` gives its points, u and v from 0 to 1. */
export function cloth(material, at, across, along, thick = 0.02) {
  const p = [], n = [], indices = [], w = across + 1, unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }
  const normal = (u, v) => { const e = 1e-3, a = at(Math.max(0, u - e), v), b = at(Math.min(1, u + e), v), c = at(u, Math.max(0, v - e)), d = at(u, Math.min(1, v + e)), s = b.map((x, k) => x - a[k]), t = d.map((x, k) => x - c[k]); return unit([s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]) }
  for (const side of [1, -1]) for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) { const u = i / across, v = j / along, q = at(u, v), m = normal(u, v); for (let k = 0; k < 3; k++) { p.push(q[k] + m[k] * side * thick / 2); n.push(m[k] * side) } }
  const back = w * (along + 1)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * w + i, b = a + w; indices.push(a, a + 1, b + 1, a, b + 1, b, back + a, back + b + 1, back + a + 1, back + a, back + b, back + b + 1) }
  // The rim gets its own corners, so that it stays crisp.
  const rim = [...Array.from({ length: across }, (_, i) => [i, i + 1]), ...Array.from({ length: along }, (_, j) => [j * w + across, (j + 1) * w + across]), ...Array.from({ length: across }, (_, i) => [along * w + across - i, along * w + across - i - 1]), ...Array.from({ length: along }, (_, j) => [(along - j) * w, (along - j - 1) * w])]
  for (const [a, b] of rim) { const q = [a, b, back + b, back + a].map((i) => p.slice(i * 3, i * 3 + 3)), s = q[1].map((v, k) => v - q[0][k]), t = q[3].map((v, k) => v - q[0][k]), m = unit([s[2] * t[1] - s[1] * t[2], s[0] * t[2] - s[2] * t[0], s[1] * t[0] - s[0] * t[1]]), base = p.length / 3; for (const c of q) { p.push(...c); n.push(...m) } indices.push(base, base + 2, base + 1, base, base + 3, base + 2) }
  return { material, positions: p, normals: n, indices }
}
/** A round bar along a closed or open line of points. */
export function pipe(material, points, r, { closed = false, sides = 8, deep = r } = {}) {
  const n = points.length, unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  if (!closed) return on(material, loftData(points.map((p) => [...p, r, deep]), { sides, smooth: 0, ends: 0.8 }))
  const p = [], normals = [], indices = []
  // A closed ring lies in the plane z = const here, so its second side is always z.
  points.forEach((q, i) => { const a = points[(i + n - 1) % n], b = points[(i + 1) % n], way = unit(b.map((v, k) => v - a[k])), out = cross(way, [0, 0, 1]); for (let s = 0; s < sides; s++) { const t = s / sides * Math.PI * 2, c = Math.cos(t), d = Math.sin(t); for (let k = 0; k < 3; k++) p.push(q[k] + out[k] * c * r + (k === 2 ? d * deep : 0)); normals.push(...unit([out[0] * c / r, out[1] * c / r, d / deep])) } })
  for (let i = 0; i < n; i++) for (let s = 0; s < sides; s++) { const a = i * sides + s, b = i * sides + (s + 1) % sides, c = (i + 1) % n * sides + s, d = (i + 1) % n * sides + (s + 1) % sides; indices.push(a, b, d, a, d, c) }
  // Outwards, whichever way round the points run.
  const v = (i) => p.slice(i * 3, i * 3 + 3), [a, b, c] = indices.slice(0, 3).map(v), f = cross(b.map((x, k) => x - a[k]), c.map((x, k) => x - a[k])), out = normals.slice(indices[0] * 3, indices[0] * 3 + 3)
  if (f[0] * out[0] + f[1] * out[1] + f[2] * out[2] < 0) for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  return { material, positions: p, normals, indices }
}

/** The solids of a Forma source as built things: posts and rails are round, boards have round edges, lathed parts are fine. */
function built(list, { rods = 0.7, plain = 0, sides = 10 } = {}) {
  return list.map((s) => {
    const m = s.m, flip = (p) => [p[0], p[2], -p[1]], put = (shape) => {
      const turn = (l, move) => { const o = []; for (let i = 0; i < l.length; i += 3) { const q = [l[i], l[i + 1], l[i + 2]]; o.push(...flip([0, 1, 2].map((r) => m[r * 4] * q[0] + m[r * 4 + 1] * q[1] + m[r * 4 + 2] * q[2] + (move ? m[r * 4 + 3] : 0)))) } return o }
      const out = on(s.mat.name, shape); return { ...out, positions: turn(out.positions, true), normals: turn(out.normals, false) }
    }
    if (s.kind === 'box') {
      const size = s.half.map((v) => v * 2), long = size.indexOf(Math.max(...size)), [u, v] = [0, 1, 2].filter((k) => k !== long), thin = Math.min(size[u], size[v]) / Math.max(size[u], size[v])
      if (thin > rods && size[long] > Math.max(size[u], size[v]) * 3) {
        const end = (d) => { const p = [0, 0, 0]; p[long] = d * (size[long] / 2 - Math.min(size[u], size[v]) * 0.1); return [...p, size[u] / 2 * 1.06, size[v] / 2 * 1.06] }
        return put(loftData([end(-1), end(1)], { ends: 0.25, sides: Math.max(size[u], size[v]) > 0.3 ? 16 : sides }))
      }
      return put(Math.min(...size) < plain ? pillow(...size, 0) : pillow(...size))
    }
    if (s.kind === 'turned') { const shape = turnedData(s.points.map(([r, z]) => [r, z]), 20); return put({ ...shape, positions: placed(shape, 0, 0, 0, [Math.PI / 2, 0, 0]).positions, normals: placed(shape, 0, 0, 0, [Math.PI / 2, 0, 0]).normals }) }
    throw new Error(`No built shape for ${s.kind}`)
  })
}
const paints = (list) => Object.fromEntries(list.map((s) => [s.mat.name, paint(s.mat.color)]))
const circle = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * Math.PI * 2))

// ---- Rackets: a hoop, a throat, a round shaft, a wound grip and real strings ----
function racket({ x, low, high, z = 0, square = 2.35, frame, throat, shaftTo, shaft, grip, gripFrom, gripTo, strings, trims = [], bumper }) {
  const mid = (low + high) / 2, h = (high - low) / 2, r = 0.0135, at = (a, w = x - r, t = h - r) => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square); return [c * k * w * (1 + 0.05 * Math.min(0, -s)), mid + s * k * t, 0] }
  const out = [pipe(frame, circle(40, (a) => at(a)), r, { closed: true, deep: 0.0165 }), pipe(shaft, [[0, gripTo - 0.01, 0], [0, shaftTo, 0]], 0.0092, { sides: 10 })]
  for (const s of [-1, 1]) out.push(pipe(frame, [[s * 0.004, throat, 0], [s * x * 0.16, throat + (low - throat) * 0.55, 0], at(-Math.PI / 2 + s * 0.5)], 0.0125, { deep: 0.0145 }))
  // The hand holds a wound strip: rounded rings, a flared butt.
  const turns = 9, profile = [[0, gripFrom], [0.021, gripFrom], [0.0285, gripFrom + 0.006], [0.028, gripFrom + 0.02], [0.0235, gripFrom + 0.032]]
  for (let i = 0; i < turns; i++) { const a = gripFrom + 0.034 + (gripTo - gripFrom - 0.05) * i / turns, step = (gripTo - gripFrom - 0.05) / turns; profile.push([0.0225, a], [0.0245, a + step * 0.35], [0.0245, a + step * 0.8]) }
  profile.push([0.02, gripTo - 0.012], [0.0125, gripTo], [0, gripTo]); out.push(on(grip, turnedData(profile, 14)))
  const inside = (c, along) => { let best = 0; for (let i = 0; i < 400; i++) { const [px, py] = at(i / 400 * Math.PI / 2 + (along === 'low' ? -Math.PI / 2 : 0)); if (along === 'x' ? Math.abs(py - c) < h / 120 : Math.abs(px - c) < x / 90) best = Math.max(best, along === 'x' ? px : Math.abs(py - mid)) } return best }
  const wide = 11, tall = 13
  for (let i = 1; i < wide; i++) { const c = (i / wide * 2 - 1) * x * 0.94, t = inside(Math.abs(c), 'high'); if (t > 0.03) out.push(pipe(strings, [[c, mid - inside(Math.abs(c), 'low'), z + 0.0011], [c, mid + t, z + 0.0011]], 0.0021, { sides: 4 })) }
  for (let i = 1; i < tall; i++) { const c = mid + (i / tall * 2 - 1) * h * 0.96; let t = 0; for (let k = 0; k < 720; k++) { const [px, py] = at(k / 720 * Math.PI * 2); if (Math.abs(py - c) < h / 60) t = Math.max(t, px) } if (t > 0.03) out.push(pipe(strings, [[-t, c, z - 0.0011], [t, c, z - 0.0011]], 0.0021, { sides: 4 })) }
  // Coloured lengths of the hoop, a hair thicker than it.
  for (const [material, from, to] of trims) out.push(pipe(material, Array.from({ length: 7 }, (_, i) => at(from + (to - from) * i / 6)), 0.0158, { deep: 0.0188 }))
  if (bumper) out.push(on(bumper, turnedData([[0, gripTo - 0.02], [0.0265, gripTo - 0.018], [0.028, gripTo - 0.006], [0.0245, gripTo + 0.006], [0, gripTo + 0.008]], 14)), on(bumper, turnedData([[0, gripFrom - 0.004], [0.026, gripFrom - 0.003], [0.0305, gripFrom + 0.006], [0.0295, gripFrom + 0.02], [0, gripFrom + 0.022]], 14)))
  return out
}
const side = (a) => [[a - 0.13, a + 0.13], [Math.PI - a - 0.13, Math.PI - a + 0.13]], top = [Math.PI / 2 - 0.36, Math.PI / 2 + 0.36]
const rackets = {
  'court/soft/zinnia-racket': [[0, 0.63, 0.0065], { x: 0.25, low: 0.4, high: 0.86, z: 0.0065, frame: 'racket sea glass', throat: 0.33, shaftTo: 0.36, shaft: 'racket graphite', grip: 'racket plum grip', gripFrom: -0.138, gripTo: 0.13, strings: 'racket ivory strings', trims: [...side(0).map((s) => ['racket shoulder trim', ...s]), ['racket sun trim', ...top]], bumper: 'racket sun trim' },
    { 'racket sea glass': paint([0.05, 0.48, 0.43], 0.67), 'racket shoulder trim': paint([0.97, 0.73, 0.4], 0.66), 'racket graphite': paint([0.055, 0.09, 0.115], 0.72), 'racket ivory strings': paint([0.84, 0.78, 0.64], 0.9), 'racket plum grip': paint([0.3, 0.18, 0.38], 0.83), 'racket sun trim': paint([0.9, 0.46, 0.13], 0.69) }],
  'court/people/soft/kiki-racket': [[0, 0.757, 0], { x: 0.18, low: 0.52, high: 0.95, square: 2, frame: 'rim', throat: 0.42, shaftTo: 0.45, shaft: 'shaft', grip: 'grip', gripFrom: -0.09, gripTo: 0.1, strings: 'strings', trims: side(0).map((s) => ['shoulder', ...s]) },
    { grip: paint([0.245, 0.035, 0.14], 0.9), rim: paint([0.245, 0.035, 0.14], 0.9), shaft: paint([0.05, 0.055, 0.07], 0.9), shoulder: paint([0.75, 0.5, 0.89], 0.9), strings: paint([0.9, 0.82, 0.66], 0.9) }],
  'court/people/soft/bruno-racket': [[0, 0.734, 0], { x: 0.225, low: 0.555, high: 0.911, square: 2.5, frame: 'rim', throat: 0.42, shaftTo: 0.45, shaft: 'shaft', grip: 'grip', gripFrom: -0.09, gripTo: 0.1, strings: 'strings', trims: [['copper', Math.PI / 2 - 0.55, Math.PI / 2 + 0.55]] },
    { grip: paint([0.027, 0.082, 0.37], 0.9), rim: paint([0.027, 0.082, 0.37], 0.9), shaft: paint([0.05, 0.055, 0.07], 0.9), copper: paint([0.69, 0.28, 0.05], 0.9), strings: paint([0.9, 0.82, 0.66], 0.9) }],
}

// ---- The wooden ship: one curved hull with planks that run its whole length ----
function ship() {
  const list = solids('club/forma/wooden-court-ship.forma'), at = (s) => [s.m[3], s.m[7], s.m[11]], out = []
  const ease = (t) => Math.max(0, Math.min(1, t)), lerp = (a, b, t) => a + (b - a) * t
  // `s` runs from the stern (-17.75) to the bow (18.2), as in the Forma file.
  const wide = (s) => s > 8 ? 6.3 * (1 - ease((s - 8) / 10.3) ** 1.9) + 0.09 : s < -9 ? 6.3 * (1 - ease((-s - 9) / 8.95) ** 2.4) + 0.12 : 6.39
  const deck = (s) => s > 9 ? 0.02 + 1.9 * ease((s - 9) / 9.2) ** 2.1 : s < -11 ? 0.46 + 1.35 * ease((-s - 11) / 6.7) ** 1.35 : 0
  const keel = (s) => s > 9 ? lerp(-2.99, -0.2, ease((s - 9) / 9.2) ** 2.3) : s < -10 ? lerp(-2.99, 0.35, ease((-s - 10) / 7.7) ** 1.7) : -2.99
  const stations = [...Array.from({ length: 13 }, (_, i) => -17.75 + 8.75 * (1 - Math.cos(i / 12 * Math.PI / 2))), -6, 0, 5, ...Array.from({ length: 17 }, (_, i) => 8 + 10.2 * Math.sin(i / 16 * Math.PI / 2))]
  // From the rail down to the keel: how far out, and how far down.
  const bands = [[0.955, 0, 'hull_a'], [1, 0.2, 'hull_a'], [0.99, 0.32, 'hull_b'], [0.95, 0.44, 'hull_a'], [0.87, 0.56, 'hull_b'], [0.76, 0.68, 'hull_a'], [0.61, 0.79, 'hull_b'], [0.43, 0.89, 'hull_a'], [0.22, 0.97, 'hull_a'], [0, 1, 'hull_a']]
  const point = (s, k, side) => { const [a, t] = bands[k], top = deck(s) + 0.1; return [side * wide(s) * a, lerp(top, keel(s), t), -s] }
  for (const side of [-1, 1]) for (let k = 0; k < bands.length - 1; k++) {
    const p = [], n = [], indices = [], smooth = (j, kk) => { const a = point(stations[Math.max(0, j - 1)], kk, side), b = point(stations[Math.min(stations.length - 1, j + 1)], kk, side), c = point(stations[j], Math.max(0, kk - 1), side), d = point(stations[j], Math.min(bands.length - 1, kk + 1), side), u = b.map((v, i) => v - a[i]), w = d.map((v, i) => v - c[i]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; return m.map((v) => v / l * -side) }
    stations.forEach((s, j) => { for (const kk of [k, k + 1]) { p.push(...point(s, kk, side)); n.push(...smooth(j, kk)) } })
    for (let j = 0; j < stations.length - 1; j++) { const a = j * 2; indices.push(...(side < 0 ? [a, a + 1, a + 3, a, a + 3, a + 2] : [a, a + 3, a + 1, a, a + 2, a + 3])) }
    out.push({ material: bands[k][2], positions: p, normals: n, indices })
    // A raised strake covers every second seam above the water.
    if (k > 0 && k < 5) out.push(pipe('plank', stations.map((s) => { const q = point(s, k, side); return [q[0] + side * 0.015, q[1], q[2]] }), 0.055, { sides: 6 }))
  }
  // The deck: the main floor flat, the ends following the rail.
  const floor = (from, to, steps, height) => { const p = [], n = [], indices = []; for (let j = 0; j <= steps; j++) { const s = lerp(from, to, j / steps); for (const side of [-1, 1]) { p.push(side * wide(s) * 0.955, height(s), -s); n.push(0, 1, 0) } if (j < steps) { const a = j * 2; indices.push(a, a + 1, a + 3, a, a + 3, a + 2) } } out.push({ material: 'deck', positions: p, normals: n, indices }) }
  floor(-11, 9, 2, () => 0); floor(9, 18.1, 18, deck); floor(-17.7, -11, 16, deck)
  out.push(on('hull_a', pillow(12.1, 0.5, 0.14, 0.05), [0, 0.21, 11]), on('trim', pillow(12.1, 0.09, 0.3, 0.04), [0, 0.47, 11.03]))
  for (const side of [-1, 1]) {
    const edge = (s, up = 0, pull = 0.965) => [side * wide(s) * pull, deck(s) + up, -s], run = (from, to, n, up, pull) => Array.from({ length: n + 1 }, (_, i) => edge(lerp(from, to, i / n), up, pull))
    out.push(pipe('trim', run(-17.7, 18.1, 44, 0.12), 0.13, { sides: 8 }), pipe('end oak', run(9.6, 18.1, 18, 0.27), 0.085, { sides: 8 }), pipe('end oak', run(-17.7, -11.2, 14, 0.27), 0.085, { sides: 8 }))
    out.push(pipe('trim', run(10.3, 16.2, 12, 0.82, 0.95), 0.075), pipe('trim', run(-12.4, -11.2, 3, 0.75, 0.95), 0.075))
    for (const s of [10.3, 11.5, 12.7, 13.9, 15.05, 16.2]) { const a = edge(s, 0.1, 0.95), b = edge(s, 0.86, 0.95); out.push(pipe('trim', [a, b], 0.075)) }
  }
  out.push(pipe('trim', [[0, 1.4, -17.4], [0, 2.1, -18.05], [0, 2.75, -18.25]], 0.2, { sides: 10 }), pipe('end oak', [[0, 2.7, -18.25], [0, 2.86, -18.28]], 0.23, { sides: 10 }), pipe('trim', [[0, 1.5, 17.2], [0, 1.95, 17.75], [0, 2.3, 17.8]], 0.2, { sides: 10 }))
  // Rails, posts and lanterns keep their places; the mast and sails are redrawn below.
  const keep = list.filter((s) => { const [x, y, z] = at(s), [w, d, h] = s.half.map((v) => v * 2); return s.mat.name === 'lantern_core' || s.mat.name === 'trim' && (Math.abs(Math.abs(x) - 6.14) < 0.01 || Math.abs(Math.abs(x) - 5.35) < 0.01 && w < 0.5 || Math.abs(y + 12.35) < 0.06 && z < 1.3) })
  out.push(...built(keep))
  // A slimmer tapered mast offset to starboard leaves the opponent corridor readable.
  out.push(on('mast', loftData(aftMastRings, { sides: 16, smooth: 3, ends: 0.35 })))
  const sail = (z0, z1, top0, y0, y1, belly, u0) => cloth('sail', (u, v) => { const z = lerp(z0, lerp(z1, top0, v), u); return [0.11 + belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.12 + v * 0.8)), lerp(y0, y1, v) + u0 * Math.sin(Math.PI * u) * (1 - v), z] }, 12, 14, 0.05)
  // A smaller gaff sail set inboard reads as folded cloth without crowding the shuttle.
  out.push(cloth('sail', (u, v) => [...aftSailPoint(u, v)], 18, 16, 0.04))
  for (const u of [0.25, 0.5, 0.75]) out.push(pipe('sail_shade', Array.from({ length: 11 }, (_, i) => { const p = aftSailPoint(u, i / 10); return [p[0], p[1], p[2] + 0.035] }), 0.026, { sides: 5 }))
  out.push(sail(10.9, 12.65, 11.4, 1.9, 4.85, 0.25, -0.08))
  out.push(pipe('mast', [aftGaff[0], aftGaff[1]], 0.05, { sides: 8 }), pipe('mast', [aftBoom[0], aftBoom[1]], 0.058, { sides: 8 }))
  out.push(cloth('accent', (u, v) => [aftMast.x - 0.03 - u * 0.85, 10.34 - v * (0.34 - u * 0.1) - Math.sin(u * 5) * 0.04, aftMast.z + 0.04 + Math.sin(u * 5) * 0.06], 8, 2, 0.03))
  return [[{ name: 'forma_mesh', surfaces: out }], { ...paints(list), 'end oak': paint(linear('#d3a166')), sail: paint([0.78, 0.54, 0.34], 0.9), sail_shade: paint([0.46, 0.28, 0.16], 0.9), mast: paint([0.25, 0.105, 0.045], 0.86) }]
}

// ---- The juice stall: a canopy of whole stripes over the counter ----
function stall() {
  const list = solids('club/forma/juice-stand.forma'), out = [], rest = list.filter((s) => s.kind === 'box' && !(s.m[11] > 2.5 && s.half[2] < 0.05 && s.mat.name !== 'stall teal enamel'))
  out.push(...built(rest))
  for (let i = 0; i < 8; i++) {
    const c = -1.12 + i * 0.32
    out.push(cloth(i % 2 ? 'stall vanilla canvas' : 'stall coral paint', (u, v) => {
      const x = c + (u - 0.5) * 0.32, hang = 0.13 + 0.075 * Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)), s = v * 1.2
      return s <= 1 ? [x, 3.13 - s * 0.45 + Math.sin(s * Math.PI) * -0.035, -0.6 + s * 1.32] : [x, 2.68 - (s - 1) / 0.2 * hang, 0.72 + Math.sin((s - 1) / 0.2 * Math.PI / 2) * 0.035]
    }, 8, 18, 0.03))
  }
  const bottle = [[0, 0], [0.056, 0], [0.066, 0.012], [0.066, 0.19], [0.058, 0.214], [0.036, 0.238], [0.034, 0.274], [0, 0.276]], label = [[0.062, 0.067], [0.0695, 0.07], [0.0695, 0.141], [0.062, 0.144]], cap = [[0, 0.268], [0.038, 0.268], [0.041, 0.274], [0.041, 0.29], [0.036, 0.296], [0, 0.297]]
  for (const [x, z, material] of [[0.05, 0.15, 'stall orange peel'], [0.275, 0.22, 'stall coral paint'], [0.5, 0.15, 'stall leaf green'], [0.725, 0.22, 'stall orange peel']]) if (x < 0.7) out.push(on(material, turnedData(bottle, 16), [x, 1.04, z]), on('stall vanilla canvas', turnedData(label, 16), [x, 1.04, z]), on('stall leaf green', turnedData(cap, 14), [x, 1.04, z]))
  for (const [x, y, z] of [[0.74, 1.155, 0.235], [0.885, 1.155, 0.235], [1.03, 1.155, 0.235], [0.8, 1.155, 0.36], [0.95, 1.155, 0.36], [0.815, 1.265, 0.29], [0.955, 1.265, 0.29]]) out.push(on('stall orange peel', eggData(0.142, 0.134, 0.142, 14), [x, y, z]), on('stall leaf green', eggData(0.045, 0.012, 0.026, 8), [x + 0.012, y + 0.068, z], [0, x * 9, 0.2]))
  return [[{ name: 'forma_mesh', surfaces: out }], paints(list)]
}

// ---- Smaller things ----
const seat = () => [[{ name: 'forma_mesh', surfaces: [
  cloth('seat coral', (u, v) => { const x = (u - 0.5) * 0.33 * (1 - 0.1 * (v * 2 - 1) ** 4), t = v * 2; const bowl = -0.018 * Math.cos((u - 0.5) * Math.PI)
    if (t < 1) return [x, 0.05 + bowl - Math.max(0, 0.18 - t) ** 2 * 0.9, 0.195 - t * 0.29]
    const a = Math.min(1, (t - 1) / 0.4) * Math.PI / 2, up = Math.max(0, t - 1.4) / 0.6; return [x, 0.05 + bowl * Math.cos(a) + 0.05 * (1 - Math.cos(a)) + up * 0.17, -0.095 - Math.sin(a) * 0.05 - up * 0.045 - bowl * Math.sin(a) * -1] }, 5, 9, 0.028),
  on('seat coral', loftData([[0, -0.07, 0.02, 0.095, 0.075], [0, 0.02, 0.02, 0.06, 0.06]], { sides: 8, square: 3, ends: 0 }))] }], { 'seat coral': paint([0.72, 0.2, 0.13], 0.84) }]
const planter = () => [[{ name: 'forma_mesh', surfaces: [on('terracotta', loftData([[0, 0.03, 0, 0.4], [0, 0.2, 0, 0.44], [0, 0.41, 0, 0.47]], { sides: 32, square: 5, ends: [0.08, 0], smooth: 2 })), pipe('terracotta', circle(32, (a) => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** (-1 / 5); return [c * k * 0.44, s * k * 0.44, 0] }), 0.06, { closed: true, deep: 0.06 })]
  .map((s, i) => i ? { ...s, positions: s.positions.map((_, j, l) => j % 3 === 0 ? l[j] : j % 3 === 1 ? l[j + 1] + 0.405 : -l[j - 1]), normals: s.normals.map((_, j, l) => j % 3 === 0 ? l[j] : j % 3 === 1 ? l[j + 1] : -l[j - 1]) } : s) }], { terracotta: paint([0.35, 0.17, 0.1], 0.88) }]
const post = () => [[{ name: 'forma_mesh', surfaces: [on('square powder coat', turnedData([[0, 0], [0.172, 0], [0.178, 0.018], [0.168, 0.048], [0.13, 0.072], [0.088, 0.09], [0.074, 0.108], [0.054, 0.128], [0.043, 0.17], [0.04, 1.49], [0.049, 1.515], [0.052, 1.54], [0.038, 1.55], [0, 1.55]], 24))] }], { 'square powder coat': paint([0.68, 0.76, 0.71], 0.87) }]
const bikes = () => { const hoop = (x) => pipe('steel', [[x - 0.68, 0.2, 0], [x - 0.68, 1.75, 0], ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI - i / 10 * Math.PI; return [x + Math.cos(a) * 0.68, 1.76 + Math.sin(a) * 0.62, 0] }), [x + 0.68, 1.75, 0], [x + 0.68, 0.2, 0]], 0.115, { sides: 12 }), foot = (x) => on('steel', turnedData([[0, 0.26], [0.24, 0.26], [0.25, 0.3], [0.2, 0.36], [0.13, 0.4], [0, 0.4]], 16), [x, 0, 0])
  return [[{ name: 'bike-rack', surfaces: [on('base', pillow(6, 0.28, 1.4, 0.1), [0, 0.14, 0]), ...[-1.95, 0, 1.95].flatMap((x) => [hoop(x), foot(x - 0.68), foot(x + 0.68)])] }], { steel: paint([0.13, 0.215, 0.205]), base: paint([0.085, 0.105, 0.1]) }] }
const flood = () => { const lamps = [-0.98, -0.49, 0, 0.49, 0.98]; return [[{ name: 'forma_mesh', surfaces: [...[-1.1, 1.1].map((x) => on('stadium stone', loftData([[x, 0, 0, 0.075], [x, 2.08, 0, 0.06]], { sides: 14, ends: 0 }))), on('stadium ivory', pillow(2.6, 0.48, 0.3, 0.1, 3), [0, 2.26, 0]), ...lamps.flatMap((x) => [on('stadium stone', ringData(0.185, 0.045, 24), [x, 2.26, 0.15], [Math.PI / 2, 0, 0]), on('warm light', eggData(0.34, 0.34, 0.1, 20), [x, 2.26, 0.15])])] }], { 'stadium stone': paint([0.7, 0.7, 0.66], 0.9), 'stadium ivory': paint([0.78, 0.72, 0.6], 0.88), 'warm light': paint([0.95, 0.49, 0.22], 0.52) }] }
function sling() {
  const list = solids('club/forma/zinnia-sling.forma'), out = item(list.filter((s) => s.kind === 'sheet' && s.name !== 'strap'), { budget: 3600, look: { flat: true, join: 0.004, all: { round: 0.42, rim: 0.9 } }, detail: 90 }).map(({ mat, ...s }) => ({ material: mat.name, ...s }))
  // A webbing strap goes round the body, from the foot of the case to its shoulder.
  const strap = [[-0.21, -0.2, 0.15], [-0.285, -0.255, 0.02], [-0.3, -0.255, -0.25], [-0.27, -0.215, -0.52], [-0.15, -0.115, -0.632], [0, 0.01, -0.645], [0.15, 0.135, -0.632], [0.265, 0.235, -0.52], [0.285, 0.26, -0.25], [0.268, 0.25, 0.02], [0.23, 0.215, 0.14]]
  out.push(on('sling webbing', loftData(strap.map(([x, y, z]) => [x, y, z, 0.029, 0.0085]), { sides: 10, square: 4, smooth: 4, ends: 0.2 })))
  const a = -34 * Math.PI / 180, along = (d) => [0.26 - Math.sin(a) * d, 0.26 + Math.cos(a) * d, 0.19]
  out.push(pipe('sling graphite shaft', [along(-0.06), along(0.07)], 0.01, { sides: 10 }))
  const wound = [[0, 0.055], [0.017, 0.055]]; for (let i = 0; i < 9; i++) wound.push([0.0225, 0.062 + i * 0.0245], [0.025, 0.07 + i * 0.0245], [0.025, 0.081 + i * 0.0245]); wound.push([0.022, 0.286], [0, 0.288])
  out.push(on('sling plum grip', turnedData(wound, 14), [0.26, 0.26, 0.19], [0, 0, a]), on('sling sun trim', turnedData([[0, 0.284], [0.026, 0.285], [0.0295, 0.291], [0.028, 0.304], [0, 0.306]], 14), [0.26, 0.26, 0.19], [0, 0, a]))
  return [[{ name: 'forma_mesh', surfaces: out }, { name: 'gripTip', at: [0.429, 0.513, 0.19], surfaces: [] }], paints(list)]
}
// The stage: eased boards, round trusses, lamps that are lamps. Its screens stay as they were drawn.
function stage() {
  const groups = new Map(); for (const s of solids('concert/forma/stage.forma', true)) { const key = s.mat.name.split('_')[0]; groups.set(key, [...(groups.get(key) ?? []), s]) }
  const lamp = (s) => { const [w, , h] = s.half.map((v) => v * 2), top = [s.m[3], s.m[11], -s.m[7]], name = s.mat.name.split('_')[1]; return on(s.mat.name, name === 'ink' ? turnedData([[0, h / 2], [w * 0.3, h / 2], [w * 0.46, h * 0.36], [w * 0.52, h * -0.1], [w * 0.52, -h / 2], [0, -h / 2]], 16) : name === 'rim' ? turnedData([[0, -h / 2], [w * 0.52, -h / 2], [w * 0.56, 0], [w * 0.52, h / 2], [0, h / 2]], 16) : turnedData([[0, -h * 1.1], [w * 0.35, -h * 0.7], [w * 0.5, 0], [w * 0.5, h / 2], [0, h / 2]], 14), top) }
  const nodes = ['Stage', 'LedCenter', 'LedLeft', 'LedRight', 'LedLower', 'LedHeader', 'DeckTrimLed', 'SpeakerL', 'SpeakerR', 'LightRigL', 'LightRigR', 'LightRigTop'].map((name) => {
    const list = groups.get(name), surfaces = name.startsWith('LightRig') ? list.map((s) => Math.abs(s.half[0] / s.half[1] - 1) < 0.35 || s.half[0] < 0.16 ? lamp(s) : built([s], { plain: 0.09, sides: 6 })[0]) : name.startsWith('Led') ? list.map((s) => built([s], { rods: 2, plain: 9 })[0]) : built(list, { plain: 0.09, sides: 6 })
    return { name, at: [0, 0, 0], surfaces: surfaces.map((s) => { const c = list.find((q) => q.mat.name === s.material).mat.color.map((v) => Math.round(v * 255)); return { ...s, material: 'stage', colors: Array.from({ length: s.positions.length / 3 }, () => [...c, 255]).flat() } }) }
  })
  return [nodes, { stage: paint([1, 1, 1]) }]
}
const counter = (name) => () => { const list = solids(name); return [[{ name: 'forma_mesh', surfaces: built(list.filter((s) => s.kind === 'box' || s.kind === 'turned')) }], paints(list)] }

const models = {
  ...Object.fromEntries(Object.entries(rackets).map(([file, [face, look, materials]]) => [file, () => [[{ name: 'forma_mesh', surfaces: racket(look) }, { name: 'face', at: face, surfaces: [] }], materials]])),
  'club/soft/wooden-court-ship': ship, 'club/soft/juice-stand': stall, 'court/soft/spectator-seat': seat, 'club/soft/club-planter': planter, 'court/soft/gear-post': post, 'club/soft/bike-rack': bikes, 'court/soft/stadium-floodlight': flood, 'club/soft/zinnia-sling': sling, 'concert/soft/stage': stage,
  'club/soft/string-counter': counter('club/forma/string-counter.forma'), 'club/soft/string-machine': counter('club/forma/string-machine.forma'), 'club/soft/singles-gate': counter('club/forma/singles-gate.forma'),
}
const wanted = process.argv.slice(2)
for (const [file, make] of Object.entries(models)) if (!wanted.length || wanted.some((w) => file.endsWith(w))) pack(`${file}.glb`, ...make(), 'scripts/soft/kit.mjs')
