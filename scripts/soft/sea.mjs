// The creatures and things of the fishing game in their true shapes. A Forma source says which parts a cell
// has, where they are and what colour; this file knows what each part really looks like: a fish's body
// with its belly, a forked tail, a smile, a crown that goes all the way round.
// Axes of a cell: x to the right (a fish swims that way), y up, z to the viewer.
import { eggData, loftData, placed, ringData, turnedData } from '../../src/roundShapes.ts'

const TAU = Math.PI * 2, mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
/** How fine the shapes are: 1 for a thing seen on its own, less for the small fish of a crowd. */
let fine = 1
export const fineness = (q) => { fine = q }
const cuts = (n, least = 3) => n <= least ? n : Math.max(least, Math.round(n * fine))
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l) }
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** A smooth line through [x, y] points: the value at x. */
const through = (points) => (x) => {
  let i = 0; while (i < points.length - 2 && x > points[i + 1][0]) i++
  const [a, b] = [points[i], points[i + 1]], before = points[i - 1] ?? a, after = points[i + 2] ?? b, w = b[0] - a[0], t = clamp((x - a[0]) / w)
  const m = (p, q) => (q[1] - p[1]) / (q[0] - p[0] || 1) * w, u = m(before, b), v = m(a, after)
  return (2 * t ** 3 - 3 * t * t + 1) * a[1] + (t ** 3 - 2 * t * t + t) * u + (3 * t * t - 2 * t ** 3) * b[1] + (t ** 3 - t * t) * v
}
/** The library winds its triangles for the game; a model file wants them the other way round. */
const made = (shape, at = [0, 0, 0], turn) => {
  const s = placed(shape, ...at, turn), indices = s.indices.slice()
  for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  return { positions: s.positions, normals: s.normals, indices }
}
/** Triangles that face along their normals; those without area are left out. */
function wound({ positions: p, normals: n, indices }) {
  const out = []
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3), q = (k) => p.slice(k * 3, k * 3 + 3), u = q(b).map((v, k) => v - p[a * 3 + k]), v = q(c).map((w, k) => w - p[a * 3 + k]), f = cross(u, v)
    if (Math.hypot(...f) < 1e-9) continue
    const s = [0, 1, 2].reduce((t, k) => t + f[k] * (n[a * 3 + k] + n[b * 3 + k] + n[c * 3 + k]), 0)
    out.push(...(s < 0 ? [a, c, b] : [a, b, c]))
  }
  return { positions: p, normals: n, indices: out }
}
/** A sheet of points at(u, v) with normals towards `out(u, v)`; both run from 0 to 1. */
export function sheet(at, across, along, out) {
  across = cuts(across, 8); along = cuts(along)
  const positions = [], normals = [], indices = [], e = 2e-3
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / along, p = at(u, v), a = at(clamp(u - e), v), b = at(clamp(u + e), v), c = at(u, clamp(v - e)), d = at(u, clamp(v + e))
    let n = cross(b.map((q, k) => q - a[k]), d.map((q, k) => q - c[k])); const o = out(u, v, p)
    n = Math.hypot(...n) < 1e-12 ? unit(o) : unit(n); if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) n = n.map((q) => -q)
    positions.push(...p); normals.push(...n)
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const a = j * (across + 1) + i, b = a + across + 1; indices.push(a, a + 1, b + 1, a, b + 1, b) }
  return wound({ positions, normals, indices })
}
export const egg = (x, y, z, w, h, d, sides = 14, turn) => made(eggData(w * 2, h * 2, d * 2, cuts(sides, 7)), [x, y, z], turn)
/** A round bar through points [x, y, z, radius]. */
export const pipe = (points, { sides = 8, smooth = 3, ends = 0.8 } = {}) => made(loftData(points.map(([x, y, z, r, deep = r]) => [x, y, z, r, deep]), { sides: cuts(sides, 5), smooth, ends }))
export const turned = (profile, sides, at, turn) => made(turnedData(profile, cuts(sides, 10)), at, turn)
export const facing = [Math.PI / 2, 0, 0]
/** A ring standing towards the viewer. */
export const hoop = (x, y, z, r, thick, sides = 26) => made(ringData(r, thick, cuts(sides, 12), cuts(9, 6)), [x, y, z], facing)

/** The outline with its corners given way to curves; `cut` is how far each may be cut (0 to 0.5). */
export function curved(points, cut = 0.3, rounds = 3) {
  let p = points
  for (let r = 0; r < rounds; r++) p = p.flatMap((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], t = r ? 0.25 : cut; return [[mix(q[0], a[0], t), mix(q[1], a[1], t)], [mix(q[0], b[0], t), mix(q[1], b[1], t)]] })
  return p
}
/** A fin, a leaf, a star: thick in the middle, thin at the rim. The outline is seen whole from (cx, cy). */
export function dome(points, [cx, cy], thick, place = (x, y, z) => [x, y, z], rows = 4, both = true) {
  if (fine < 1) { rows = cuts(rows, 2); if (fine < 0.7 && points.length > 26) points = points.filter((_, i) => i % 2 === 0) }
  const positions = [], normals = [], indices = [], n = points.length
  for (const side of both ? [1, -1] : [1]) {
    const base = positions.length / 3, at = (i, j) => { const t = j / rows, [x, y] = points[(i + n) % n]; return place(mix(cx, x, t), mix(cy, y, t), side * thick * Math.sqrt(Math.max(0, 1 - t ** 2.4))) }
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) {
      const p = at(i, j), t = j / rows, [x, y] = points[i], l = Math.hypot(x - cx, y - cy) || 1, flat = place(cx, cy, 0), ahead = place(cx, cy, 1).map((v, k) => v - flat[k]), lean = t ** 3 * 0.8
      const out = place(x, y, 0).map((v, k) => (v - flat[k]) / l)
      positions.push(...p); normals.push(...unit(ahead.map((v, k) => v * side * (1 - lean * 0.6) + out[k] * lean)))
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = base + j * n + i, b = base + j * n + (i + 1) % n; indices.push(a, b, b + n, a, b + n, a + n) }
  }
  return wound({ positions, normals, indices })
}
/** Any flat outline given thickness, its rim round and its face flat. */
export function puff(points, half, r, place = (x, y, z) => [x, y, z]) {
  const n = points.length, area = points.reduce((s, [x, y], i) => { const q = points[(i + 1) % n]; return s + x * q[1] - q[0] * y }, 0); if (area < 0) points = points.slice().reverse()
  const inward = points.map((q, i) => { const a = points[(i + n - 1) % n], b = points[(i + 1) % n], u = unit([q[0] - a[0], q[1] - a[1]]), v = unit([b[0] - q[0], b[1] - q[1]]), m = unit([-(u[1] + v[1]), u[0] + v[0]]); return m.map((k) => k / Math.max(0.6, -u[1] * m[0] + u[0] * m[1])) })
  const positions = [], normals = [], indices = [], o = place(0, 0, 0), turn = (v) => { const p = place(...v); return unit(p.map((q, k) => q - o[k])) }, steps = r < 0.07 ? 2 : 3, rows = []
  for (const side of [1, -1]) for (let k = 0; k <= steps; k++) { const a = (side > 0 ? k / steps : 1 - k / steps) * Math.PI / 2; rows.push([r * (1 - Math.cos(a)), side * (half - r + r * Math.sin(a)), Math.cos(a), side * Math.sin(a)]) }
  const ring = ([d, z, out, up]) => { const base = positions.length / 3; points.forEach(([x, y], i) => { positions.push(...place(x + inward[i][0] * d, y + inward[i][1] * d, z)); normals.push(...turn([-inward[i][0] * out, -inward[i][1] * out, up])) }); return base }
  const order = [...rows.slice(0, steps + 1).reverse(), ...rows.slice(steps + 1).reverse()], bases = order.map(ring)
  for (let k = 0; k + 1 < bases.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(bases[k] + i, bases[k] + j, bases[k + 1] + j, bases[k] + i, bases[k + 1] + j, bases[k + 1] + i) }
  // The faces: ears cut off one by one.
  const inner = points, ids = inner.map((_, i) => i), ears = [], turnOf = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  for (let guard = 0; ids.length > 3 && guard < 40000; guard++) {
    const i = guard % ids.length, [a, b, c] = [ids[(i + ids.length - 1) % ids.length], ids[i], ids[(i + 1) % ids.length]], [p, q, s] = [a, b, c].map((k) => inner[k])
    if (turnOf(p, q, s) <= 1e-9) { if (Math.abs(turnOf(p, q, s)) <= 1e-9) { ids.splice(i, 1) } continue }
    if (ids.some((k) => k !== a && k !== b && k !== c && turnOf(p, q, inner[k]) >= 0 && turnOf(q, s, inner[k]) >= 0 && turnOf(s, p, inner[k]) >= 0)) continue
    ears.push([a, b, c]); ids.splice(i, 1)
  }
  if (ids.length === 3) ears.push(ids)
  for (const base of [bases[0], bases.at(-1)]) for (const [a, b, c] of ears) indices.push(base + a, base + b, base + c)
  return wound({ positions, normals, indices })
}

/** A round body from tail to nose. Gives its skin, and where that skin is in front of any point. */
function bodyOf({ x = 0, y = 0, hx, hy, hz, tall, deep = tall, middle = () => 0 }) {
  const height = (t) => hy * Math.max(0, tall(t)), depth = (t) => hz * Math.max(0, deep(t)), line = (t) => y + hy * middle(t), along = (q) => clamp((q - x) / hx / 2 + 0.5)
  const at = (t, a) => [x + hx * (t * 2 - 1), line(t) + height(t) * Math.sin(a), depth(t) * Math.cos(a)]
  const normal = (t, a) => { const e = 1e-3, p = at(clamp(t - e), a), q = at(clamp(t + e), a), r = at(t, a - e), s = at(t, a + e), n = cross(q.map((v, k) => v - p[k]), s.map((v, k) => v - r[k])), o = at(t, a).map((v, k) => v - [x, y, 0][k]); const m = unit(n); return m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0 ? m.map((v) => -v) : m }
  const front = (px, py) => { const t = along(px), h = height(t); return h ? depth(t) * Math.sqrt(Math.max(0, 1 - ((py - line(t)) / h) ** 2)) : 0 }
  // Steps are closer at the two ends, where the outline turns fastest.
  const pace = (u) => (1 - Math.cos(u * Math.PI)) / 2
  const skin = (rows, sides, from = () => 0, to = () => TAU, lift = () => 0) => {
    rows = cuts(rows, 10); sides = cuts(sides, 6)
    const positions = [], normals = [], indices = []
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) { const t = pace(j / rows), a = mix(from(t), to(t), i / sides), p = at(t, a), n = j && j < rows ? normal(t, a) : [j ? 1 : -1, 0, 0], l = lift(t, a, i / sides); positions.push(...p.map((v, k) => v + n[k] * l)); normals.push(...n) }
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const a = j * (sides + 1) + i, b = a + sides + 1; indices.push(a, a + 1, b + 1, a, b + 1, b) }
    return wound({ positions, normals, indices })
  }
  return { x, y, hx, hy, hz, at, normal, front, skin, along, top: (px) => { const t = along(px); return line(t) + height(t) }, bottom: (px) => { const t = along(px); return line(t) - height(t) } }
}
const fishTall = through([[0, 0], [0.012, 0.13], [0.06, 0.25], [0.16, 0.42], [0.32, 0.76], [0.5, 0.985], [0.64, 1.02], [0.78, 0.94], [0.89, 0.74], [0.955, 0.48], [0.99, 0.21], [1, 0]])
const fishDeep = through([[0, 0], [0.012, 0.1], [0.06, 0.18], [0.16, 0.36], [0.32, 0.74], [0.5, 1], [0.64, 1.04], [0.78, 0.96], [0.89, 0.76], [0.955, 0.5], [0.99, 0.22], [1, 0]])
const ball = (t) => Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2))
const boxy = (t) => Math.max(0, 1 - Math.abs(t * 2 - 1) ** 3.4) ** (1 / 2.4)

/** A star of four soft points, a gem, a freckle: something small lying on the skin. */
const onSkin = (body, points, [cx, cy], rise, rows = 3) => dome(points, [cx, cy], rise, (x, y, z) => [x, y, Math.max(body.front(x, y), body.front(cx, cy) - 0.12) + z + 0.012], rows, false)
export const around = (n, make) => Array.from({ length: n }, (_, i) => make(i / n * TAU))
export const oval = (x, y, w, h, n = 18, turn = 0) => around(n, (a) => [x + w * Math.cos(a) * Math.cos(turn) - h * Math.sin(a) * Math.sin(turn), y + w * Math.cos(a) * Math.sin(turn) + h * Math.sin(a) * Math.cos(turn)])
const starOutline = (x, y, r) => around(64, (a) => { const s = r * 1.12 * Math.min(0.94, (Math.abs(Math.cos(a)) ** 0.62 + Math.abs(Math.sin(a)) ** 0.62) ** (-1 / 0.62)); return [x + s * Math.cos(a), y + s * Math.sin(a)] })
/** A crown that goes all the way round, with a ball on every point. */
function crown(x, y, r = 0.33, h = 0.36, points = 5) {
  const wall = (a) => h * (0.46 + 0.54 * Math.abs(Math.cos(a * points / 2 + 0.3)) ** 1.6), spread = (v) => r * (1 + 0.2 * v), tilt = (px, py, pz) => [x + px + py * 0.02, y + py, pz]
  const side = (inside) => sheet((u, v) => { const a = u * TAU, t = v, k = spread(t) - (inside ? 0.05 : 0); return tilt(k * Math.cos(a), wall(a) * t, k * Math.sin(a) * 0.92) }, 60, 4, (u) => { const a = u * TAU, s = inside ? -1 : 1; return [Math.cos(a) * s, 0, Math.sin(a) * s] })
  const rim = sheet((u, v) => { const a = u * TAU, k = spread(1) - 0.05 * v; return tilt(k * Math.cos(a), wall(a) + 0.012 * Math.sin(v * Math.PI), k * Math.sin(a) * 0.92) }, 60, 2, () => [0, 1, 0])
  const band = made(ringData(r + 0.004, 0.04, cuts(28, 12), cuts(7, 6)), [x, y + 0.045, 0])
  const tips = Array.from({ length: points }, (_, i) => { const a = (i * TAU - 0.6) / points, k = spread(1) - 0.02; return egg(x + k * Math.cos(a), y + h + 0.03, k * Math.sin(a) * 0.92, 0.06, 0.06, 0.06, 9) })
  return [side(false), side(true), rim, band, ...tips]
}
/** An open smile, `y` its corners, following the skin. */
const smile = (body, x, y, w = 0.13, h = 0.085, r = 0.027) => pipe(Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1.08 + 0.84 * i / 8), px = x + w * Math.cos(a), py = y + h * Math.sin(a); return [px, py, body.front(px, py) + 0.004, r * (0.55 + 0.45 * Math.sin(i / 8 * Math.PI))] }), { sides: 7, smooth: 1 })
const taper = (points, r0, r1, sides = 8) => pipe(points.map((p, i) => [...p, mix(r0, r1, i / (points.length - 1))]), { sides })

/** A forked tail out of its root at the left end of the body. */
function tail(points, thick, dy = 0) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), left = Math.min(...xs), h = (Math.max(...ys) - Math.min(...ys)) / 2, y = (Math.max(...ys) + Math.min(...ys)) / 2 + dy, w = -0.62 - left
  const half = [[-0.58, 0.075], [-0.7, 0.1], [left + w * 0.45, h * 0.62], [left + w * 0.14, h * 1.02], [left - w * 0.04, h * 0.98], [left + w * 0.06, h * 0.62], [left + w * 0.3, h * 0.2]]
  const line = [...half.map(([x, q]) => [x, y + q]), ...half.slice().reverse().map(([x, q]) => [x, y - q])]
  return dome(curved(line, 0.25, 2), [-0.78, y], thick, undefined, 4)
}
/** The fin on the side: a leaf held a little away from the body. */
function sideFin(points, body, thick) {
  const root = points.reduce((a, p) => p[0] > a[0] ? p : a), centre = [0, 1].map((k) => points.reduce((s, p) => s + p[k], 0) / points.length), z = body.front(root[0] - 0.05, root[1] - 0.08)
  return dome(curved(points, 0.3, 3), centre, thick, (x, y, q) => [x, y, Math.max(z, body.front(x, y) + 0.05) + 0.02 + 0.24 * Math.max(0, root[0] - x) + q], 4)
}

const flat = (s) => { const m = s.m; return s.points.map(([x, y]) => [m[0] * x + m[1] * y + m[3], m[8] * x + m[9] * y + m[11]]) }
/** One cell: its solids in, its surfaces out. `rest` draws the parts nobody here knows. */
export function sculpt(list, cx, cy, rest) {
  const out = [], put = (mat, ...shapes) => { for (const s of shapes.flat()) out.push({ mat, ...s }) }
  const parts = list.map((s) => ({ s, name: s.name, mat: s.mat, x: s.m[3] - cx, y: s.m[11] - cy, z: -s.m[7], ...(s.half && s.kind === 'box' && { w: s.half[0] * Math.hypot(s.m[0], s.m[4], s.m[8]), d: s.half[1], h: s.half[2] }), ...(s.kind === 'sheet' && { points: flat(s).map(([x, y]) => [x - cx, y - cy]), thick: s.half[2] }) }))
  const left = new Set(parts), take = (test) => { const got = [...left].filter(test); for (const p of got) left.delete(p); return got }, named = (...names) => take((p) => names.includes(p.name)), has = (...names) => parts.some((p) => names.includes(p.name))
  // ---- The body everything else sits on ----
  let body, fish = false
  const [trunk] = named('body', 'gbody'), [disc] = named('disc'), [puffed] = named('puff'), [dome0] = named('bellShape')
  const crab = has('legs')
  if (trunk && crab) {
    body = bodyOf({ x: trunk.x, y: trunk.y, hx: 0.86, hy: 0.52, hz: 0.5, tall: ball, middle: () => 0.04 })
    put(trunk.mat, body.skin(20, 26))
  } else if (trunk) {
    fish = true
    const big = trunk.name === 'gbody'; body = bodyOf({ x: trunk.x + 0.02, y: trunk.y, hx: trunk.w * 1.04, hy: trunk.h * (big ? 1 : 1.12), hz: trunk.d * 1.1, tall: fishTall, deep: fishDeep, middle: (t) => 0.1 * (1 - t) ** 3 })
    const [belly] = named('belly'), wide = through([[0, 0], [0.1, 0], [0.3, 0.7], [0.55, 1.02], [0.8, 0.98], [0.94, 0.6], [1, 0]]), b = (t) => Math.max(0, wide(t)) * 0.92
    if (belly) { put(trunk.mat, body.skin(26, 24, (t) => -Math.PI / 2 + b(t), (t) => Math.PI * 1.5 - b(t))); put(belly.mat, body.skin(26, 10, (t) => -Math.PI / 2 - b(t), (t) => -Math.PI / 2 + b(t))) } else put(trunk.mat, body.skin(26, 30))
    body.belly = belly && b
  } else if (disc) { body = bodyOf({ x: disc.x, y: disc.y, hx: 0.85, hy: 0.93, hz: 0.84, tall: ball }); body.z = disc.z; put(disc.mat, body.skin(22, 28).positions ? shift(body.skin(22, 28), 0, 0, disc.z < -0.1 ? disc.z : 0) : []) }
  else if (puffed) { fish = true; body = bodyOf({ x: 0.02, y: 0, hx: 0.86, hy: 0.76, hz: 0.82, tall: through([[0, 0], [0.02, 0.2], [0.1, 0.5], [0.3, 0.9], [0.52, 1.02], [0.75, 0.9], [0.9, 0.62], [0.98, 0.28], [1, 0]]) }); put(puffed.mat, body.skin(24, 28)) }
  else if (dome0) {
    // A bell: open below, its rim turned in, so that it reads as a jellyfish.
    const profile = [[0, 0.9], [0.24, 0.875], [0.46, 0.79], [0.66, 0.64], [0.82, 0.44], [0.92, 0.2], [0.97, -0.02], [0.985, -0.14], [0.93, -0.2], [0.8, -0.16], [0, -0.02]]
    put(dome0.mat, turned(profile.slice().reverse().map(([r, y]) => [r, y + dome0.y]), 34, [dome0.x, 0, 0]))
    body = { front: (x, y) => { const r = through([[-0.2, 0.96], [0, 0.965], [0.2, 0.92], [0.44, 0.82], [0.64, 0.66], [0.79, 0.46], [0.88, 0.22], [0.9, 0.01]])(y - dome0.y); return Math.sqrt(Math.max(0, r * r - x * x)) }, top: () => 0.86 + dome0.y, x: 0 }
    const [fringe] = named('fringe')
    if (fringe) put(fringe.mat, sheet((u, v) => { const a = u * TAU, wave = 0.05 * Math.cos(a * 9), r = 1.03 - 0.03 * v + 0.02 * Math.cos(a * 9); return [r * Math.cos(a), fringe.y + 0.06 - v * (0.17 + wave), r * Math.sin(a)] }, 90, 3, (u) => [Math.cos(u * TAU), 0.1, Math.sin(u * TAU)]), sheet((u, v) => { const a = u * TAU, wave = 0.05 * Math.cos(a * 9), r = 1.015 - 0.03 * v + 0.02 * Math.cos(a * 9); return [r * Math.cos(a), fringe.y + 0.06 - v * (0.17 + wave), r * Math.sin(a)] }, 90, 3, (u) => [-Math.cos(u * TAU), -0.1, -Math.sin(u * TAU)]))
  }
  const deepest = (x, y) => body ? body.front(x, y) : 0

  // ---- Seahorses: one curl from the head to the rolled tail ----
  const [curl] = named('curl')
  if (curl) {
    const heads = named('horseHead'), skin = (heads[0] ?? curl).mat, spine = [[0.06, 0.66, 0.25], [-0.02, 0.42, 0.25], [-0.03, 0.18, 0.29], [0.06, -0.08, 0.3], [0.1, -0.32, 0.25], [0.02, -0.56, 0.2], [-0.08, -0.78, 0.165], [-0.03, -0.98, 0.135], [0.16, -1.07, 0.11], [0.33, -1.0, 0.09], [0.36, -0.85, 0.07], [0.27, -0.77, 0.055], [0.2, -0.82, 0.04]]
    put(curl.mat, pipe(spine.map(([x, y, r]) => [x, y, 0, r, r * 1.02]), { sides: 16, smooth: 3 }))
    // Ridges across the belly.
    for (let i = 1; i < 8; i++) { const [x, y, r] = spine[i], [ax, ay] = spine[i - 1], [bx, by] = spine[i + 1], n = unit([bx - ax, by - ay]); put(curl.mat, pipe(Array.from({ length: 7 }, (_, k) => { const a = mix(-1.25, 1.25, k / 6), o = r * 1.01 * Math.sin(a); return [x - n[1] * o, y + n[0] * o, r * 1.01 * Math.cos(a), 0.028 * Math.cos(a * 0.9)] }), { sides: 6, smooth: 1 })) }
    body = bodyOf({ x: 0.16, y: 0.66, hx: 0.42, hy: 0.33, hz: 0.33, tall: ball })
    put(skin, body.skin(16, 22), pipe([[0.4, 0.6, 0, 0.2], [0.62, 0.55, 0, 0.13], [0.86, 0.52, 0, 0.105], [1.02, 0.515, 0, 0.13]], { sides: 14, smooth: 3 }))
    put('ink', egg(1.13, 0.515, 0.02, 0.012, 0.05, 0.05, 8)); out.at(-1).mat = { name: 'ink', color: [0.02, 0.02, 0.08] }
  }
  const clock = named('chronoNautilus')
  const stalks = parts.filter((p) => p.name === 'stalk')
  const front = (x, y) => clock.length && x > 0.6 ? 0.32 : stalks.some((p) => Math.hypot(p.x - x, p.y - y) < 0.24) ? 0.345 : curl && y < 0.36 ? 0.27 : deepest(x, y)

  // ---- Shrimps and lobsters ----
  const [shell] = named('shellfish')
  if (shell) {
    body = bodyOf({ x: 0.2, y: 0.2, hx: 0.56, hy: 0.42, hz: 0.42, tall: through([[0, 0], [0.03, 0.4], [0.2, 0.84], [0.45, 1], [0.7, 0.9], [0.88, 0.6], [0.97, 0.3], [1, 0]]) })
    put(shell.mat, body.skin(20, 24)); const rings = named('segment')
    ;[[-0.3, 0.16, 0.36, -0.1], [-0.52, 0.06, 0.33, 0.3], [-0.72, -0.08, 0.29, 0.65], [-0.86, -0.27, 0.24, 1.0]].forEach(([x, y, r, turn], i) => put(rings[Math.min(i, rings.length - 1)].mat, egg(x, y, 0, 0.19, r, r, 18, [0, 0, turn])))
    for (const [i, x] of [-0.1, 0.08, 0.26, 0.42].entries()) for (const z of [0.18, -0.18]) put(rings[0].mat, taper([[x, -0.1, z], [x - 0.05, -0.3, z * 1.5], [x + 0.05 - i * 0.02, -0.5, z * 1.7]], 0.045, 0.02, 7))
  }

  // ---- The last five regions ----
  const goby = named('cinderGoby')
  if (goby.length) { body = bodyOf({ x: 0.02, y: 0, hx: 0.94, hy: 0.4, hz: 0.42, tall: through([[0, 0], [0.012, 0.2], [0.06, 0.32], [0.2, 0.62], [0.45, 0.95], [0.7, 1.02], [0.86, 0.9], [0.95, 0.6], [0.99, 0.25], [1, 0]]) }); put(goby[0].mat, body.skin(26, 28)); put(goby[1].mat, onSkin(body, oval(goby[1].x, goby[1].y, 0.13, 0.13), [goby[1].x, goby[1].y], 0.03)) }
  named('ventRidge').forEach((p, i) => put(p.mat, turned([[0, 0], [0.2, 0], [0.16, 0.1], [0.105, 0.22], [0.11, 0.26], [0.07, 0.28], [0.05, 0.2], [0, 0.18]].map(([r, y]) => [r * (i ? 0.85 : 1.1), y * (i ? 0.85 : 1.1)]), 18, [p.x, body.top(p.x) - 0.05, 0], [0, 0, 0.12])))
  const magma = named('magmaCoelacanth')
  if (magma.length) {
    body = bodyOf({ x: 0.02, y: 0, hx: 0.95, hy: 0.54, hz: 0.5, tall: through([[0, 0], [0.012, 0.22], [0.06, 0.36], [0.2, 0.68], [0.45, 0.98], [0.68, 1], [0.85, 0.86], [0.95, 0.56], [0.99, 0.24], [1, 0]]) })
    put(magma[0].mat, body.skin(26, 28)); const plate = magma.find((p) => p.mat.name === 'steel'), lip = magma.find((p) => p.mat.name === 'snow')
    put(plate.mat, sheet((u, v) => { const t = mix(0.72, 0.995, v), a = u * TAU, n = body.normal(t, a), w = t + 0.03 * Math.cos(a * 2) * (1 - v); return body.at(clamp(w), a).map((c, k) => c + n[k] * 0.03) }, 36, 10, (u, v, q) => [q[0] - 0.4, q[1], q[2]]))
    put(lip.mat, pipe(Array.from({ length: 7 }, (_, i) => { const x = mix(0.6, 1.0, i / 6), y = -0.1 - 0.05 * Math.sin(i / 6 * Math.PI); return [x, y, Math.max(0.05, front(Math.min(0.94, x), y) + 0.03), 0.055] }), { sides: 9, smooth: 1 }))
    for (const p of magma.filter((q) => q.mat.name.startsWith('valve'))) put(p.mat, dome(oval(p.x, p.y, 0.13, 0.19, 20), [p.x, p.y], 0.09, (x, y, z) => [x, y, front(p.x, p.y) - 0.01 - Math.max(0, front(p.x, p.y) - front(x, y)) + z], 4, false))
  }
  for (const p of named('magmaTail')) put(p.mat, tail([[-0.7, 0], [-1.42, -0.6], [-1.42, 0.6]], 0.1), dome(curved([[-0.8, 0.1], [-1.3, 0.13], [-1.6, 0], [-1.3, -0.13], [-0.8, -0.1]], 0.25, 2), [-1.15, 0], 0.09))
  const box = named('boxFish')
  if (box.length) {
    body = bodyOf({ x: 0, y: 0, hx: 0.77, hy: 0.56, hz: 0.44, tall: boxy }); put(box[0].mat, body.skin(26, 30)); const steel = box.find((p) => p.mat.name.startsWith('tail')).mat, dot = box.find((p) => p.mat.name === 'snow')
    put(steel, pipe([[-0.66, 0, 0, 0.1], [-0.86, 0, 0, 0.075], [-1.02, 0, 0, 0.07]], { sides: 12 }), dome(curved([[-0.98, 0.08], [-1.12, 0.3], [-1.26, 0.38], [-1.22, 0.1], [-1.2, 0], [-1.22, -0.1], [-1.26, -0.38], [-1.12, -0.3], [-0.98, -0.08]], 0.25, 2), [-1.1, 0], 0.07)); put(dot.mat, hoop(0, 0, body.front(0, 0) + 0.005, 0.1, 0.035, 20))
    put(box[0].mat, dome(curved([[-0.34, 0.42], [-0.44, 0.72], [-0.2, 0.78], [0.08, 0.5], [0, 0.36]], 0.25, 2), [-0.2, 0.52], 0.07))
  }
  if (clock.length) {
    const clay = clock.find((p) => p.mat.name === 'clay').mat, white = clock.find((p) => p.mat.name === 'snow').mat, copper = clock.find((p) => p.mat.name === 'gear copper').mat, silver = clock.find((p) => p.mat.name === 'gear silver')
    // The snout, three short arms, and a cog whose hand can turn.
    put(clay, egg(0.86, -0.14, 0.1, 0.27, 0.24, 0.27, 18), ...[-1, 0, 1].map((k) => taper([[0.98, -0.24 + k * 0.02, 0.1 + k * 0.12], [1.14, -0.4, 0.14 + k * 0.16], [1.16, -0.58, 0.16 + k * 0.2]], 0.07, 0.025))); put(white, pipe([[0.92, -0.26, 0.36, 0.045], [1.1, -0.31, 0.33, 0.05], [1.3, -0.3, 0.26, 0.035]], { sides: 9 }))
    for (const p of clock.filter((q) => q.w && Math.abs(q.w - 0.09) < 0.01 && Math.abs(q.h - 0.09) < 0.01)) put(p === silver ? p.mat : copper, egg(-0.12 + (p.x + 0.12) * 1.08, p.y * 1.08, 0.9, 0.105, 0.105, 0.075, 12))
    put(copper, pipe([[-0.12, 0, 1.0, 0.045], [-0.12, 0.26, 1.0, 0.028]], { sides: 8 }), pipe([[-0.12, 0, 1.01, 0.045], [0.08, -0.1, 1.0, 0.028]], { sides: 8 }), egg(-0.12, 0, 1.0, 0.07, 0.07, 0.05, 12), pipe(Array.from({ length: 30 }, (_, i) => { const a = i * 0.42, r = 0.3 - i * 0.0075; return [-0.12 + r * Math.cos(a), r * Math.sin(a), 0.86, 0.018] }), { sides: 6, smooth: 1 }))
  }
  const banner = named('bannerFish')
  if (banner.length) {
    body = bodyOf({ x: 0.04, y: 0.12, hx: 0.86, hy: 0.86, hz: 0.27, tall: through([[0, 0], [0.012, 0.14], [0.07, 0.3], [0.22, 0.74], [0.42, 1.02], [0.6, 0.94], [0.78, 0.62], [0.9, 0.34], [0.97, 0.19], [1, 0]]), deep: through([[0, 0], [0.012, 0.3], [0.1, 0.5], [0.4, 1], [0.7, 1], [0.92, 0.7], [1, 0]]) })
    put(banner[0].mat, body.skin(28, 28)); const navy = banner.find((p) => p.mat.name === 'navy').mat, veil = banner.find((p) => p.mat.name.startsWith('fin')).mat
    for (const [x, w] of [[-0.3, 0.1], [0.12, 0.09]]) put(navy, sheet((u, v) => { const a = u * TAU, t = clamp(body.along(x + (v * 2 - 1) * w - 0.07 * Math.sin(a)), 0.03, 0.97), n = body.normal(t, a); return body.at(t, a).map((c, k) => c + n[k] * 0.018) }, 60, 6, (u, v, q) => [0, (q[1] - 0.12) / 0.74, q[2] / 0.07]))
    put(veil, taper([[-0.1, 0.86, 0], [-0.22, 1.24, 0], [-0.5, 1.56, 0], [-0.86, 1.74, 0]], 0.13, 0.02, 10), sideFin([[0.1, -0.02], [-0.3, -0.12], [-0.26, -0.36], [0.06, -0.24]], body, 0.04))
  }
  const manta = named('phantomManta')
  if (manta.length) {
    const wing = manta.find((p) => p.mat.name.startsWith('wing')).mat, navy = manta.find((p) => p.mat.name === 'navy').mat, white = manta.find((p) => p.mat.name === 'snow').mat, rope = manta.find((p) => p.mat.name.startsWith('tail')).mat
    body = bodyOf({ x: 0.12, y: 0.03, hx: 0.76, hy: 0.24, hz: 0.3, tall: through([[0, 0], [0.02, 0.2], [0.15, 0.55], [0.45, 0.95], [0.7, 1], [0.88, 0.8], [0.97, 0.4], [1, 0]]) })
    put(navy, body.skin(22, 24), ...[0.26, 0.1].map((z, i) => taper([[0.74, 0.1, z], [0.94, 0.2, z + 0.04], [0.98 - i * 0.06, 0.36, z + 0.02]], 0.075, 0.03)))
    for (const [k, z] of [[1, 0.12], [-1, 0]]) put(wing, dome(curved([[0.66, 0.05 * k], [0.36, 0.32 * k], [-0.14, 0.62 * k], [-0.8, 0.86 * k], [-1.22, 0.86 * k], [-1.04, 0.6 * k], [-0.76, 0.3 * k], [-0.56, 0.04 * k], [0, -0.06 * k]], 0.27, 2), [-0.24, 0.24 * k], 0.09, (x, y, q) => [x, y, z + q]))
    put(rope, taper([[-0.5, 0.02, 0], [-0.95, -0.06, 0], [-1.35, -0.16, 0], [-1.68, -0.1, 0]], 0.06, 0.016)); put(white, pipe([[0.6, 0.2, body.front(0.6, 0.2) + 0.01, 0.03], [0.74, 0.24, 0.22, 0.034], [0.86, 0.24, 0.16, 0.026]], { sides: 8 }))
  }
  const gar = named('scissorGar')
  if (gar.length) {
    const white = gar.find((p) => p.mat.name === 'snow').mat, back = gar.find((p) => p.points)
    body = bodyOf({ x: 0, y: 0, hx: 1.08, hy: 0.27, hz: 0.3, tall: through([[0, 0], [0.01, 0.3], [0.06, 0.45], [0.25, 0.85], [0.55, 1], [0.8, 0.92], [0.93, 0.62], [0.99, 0.25], [1, 0]]) })
    put(gar[0].mat, body.skin(28, 24), taper([[0.92, 0.02, 0], [1.2, 0.02, 0], [1.56, 0.03, 0]], 0.1, 0.02, 10)); put(back.mat, dome(curved([[-0.88, 0.09], [-1.1, 0.24], [-1.46, 0.64], [-1.56, 0.6], [-1.36, 0.14], [-1.18, 0], [-1.36, -0.14], [-1.56, -0.6], [-1.46, -0.64], [-1.1, -0.24], [-0.88, -0.09]], 0.25, 2), [-1.04, 0], 0.08))
    put(white, taper([[0.9, -0.09, 0.05], [1.2, -0.07, 0.03], [1.54, -0.04, 0]], 0.07, 0.016, 9), pipe(Array.from({ length: 11 }, (_, i) => { const x = mix(-0.62, 0.42, i / 10); return [x, 0.02, body.front(x, 0.02) + 0.006, 0.034 * Math.sin((i + 0.6) / 11.2 * Math.PI) ** 0.5] }), { sides: 7, smooth: 1 }))
    put(gar[0].mat, dome(curved([[-0.5, 0.2], [-0.72, 0.5], [-0.5, 0.52], [-0.16, 0.24], [-0.3, 0.12]], 0.25, 2), [-0.44, 0.3], 0.06))
  }
  const storm = named('tempestLeviathan')
  if (storm.length) {
    // A long body with a wave in it; the tail and the spines are parts of their own.
    const spine = [[-1.24, -0.02, 0.1], [-1.0, -0.2, 0.2], [-0.62, -0.32, 0.26], [-0.2, -0.24, 0.29], [0.16, 0, 0.3], [0.5, 0.18, 0.31], [0.86, 0.17, 0.27], [1.14, 0.09, 0.19], [1.3, 0.05, 0.1]]
    put(storm[0].mat, pipe(spine.map(([x, y, r]) => [x, y, 0, r * 0.95, r]), { sides: 20, smooth: 4 })); const near = through(spine.map(([x, y]) => [x, y])), thick = through(spine.map(([x, , r]) => [x, r]))
    body = { x: 0, y: 0, hx: 1.3, front: (x, y) => { const r = thick(clamp(x, -1.24, 1.3)); return 0.95 * Math.sqrt(Math.max(0, r * r - (y - near(clamp(x, -1.24, 1.3))) ** 2)) }, top: (x) => near(x) + thick(x) }
    put(storm[1].mat, pipe([[1.0, -0.02, 0.17, 0.045], [1.16, -0.05, 0.14, 0.05], [1.3, -0.03, 0.08, 0.035]], { sides: 8 }))
  }
  const halo = named('haloGrunt')
  if (halo.length) put(halo[0].mat, hoop(0.02, 0, body.front(0.02, 0) + 0.006, 0.13, 0.03, 24))
  const kraken = named('astralKraken')
  if (kraken.length) {
    const skin = kraken[0].mat, white = kraken.find((p) => p.mat.name === 'snow').mat, limbs = kraken.filter((p) => p.mat.name.startsWith('arms'))
    const r = through([[-0.2, 0.5], [-0.06, 0.74], [0.16, 0.84], [0.42, 0.82], [0.66, 0.66], [0.82, 0.42], [0.9, 0.16], [0.92, 0]]); body = { x: 0, y: 0.3, hx: 0.84, front: (x, y) => 0.5 * Math.sqrt(Math.max(0, r(clamp(y, -0.2, 0.92)) ** 2 - x * x)) / 0.84 * 0.92, top: () => 0.9 }
    const shape = turned([[0, -0.2], ...Array.from({ length: 22 }, (_, i) => { const y = mix(-0.2, 0.92, i / 21); return [r(y), y] })], 34); for (let i = 2; i < shape.positions.length; i += 3) shape.positions[i] *= 0.548
    put(skin, shape); for (const p of kraken.filter((q) => q.mat.name === 'snow')) put(white, dome(curved([[p.x - 0.13, p.y - p.h], [p.x + 0.13, p.y - p.h], [p.x + 0.16, p.y + p.h * 0.3], [p.x, p.y + p.h * 1.15], [p.x - 0.16, p.y + p.h * 0.3]], 0.26, 2), [p.x, p.y], 0.05, (x, y, z) => [x, y, body.front(p.x, p.y) + 0.01 - Math.abs(x) * 0.06 + z]))
    limbs.forEach((p, i) => { const x = p.x + 0.02, k = x < 0 ? -1 : 1, z = i % 2 ? 0.14 : 0.02; put(p.mat, pipe([[x * 0.86, -0.02, z, 0.095], [x, -0.24, z, 0.09], [x + k * 0.03, -0.5, z + 0.03, 0.075], [x + k * 0.05, -0.76, z + 0.04, 0.056], [x + k * 0.15, -0.94, z + 0.04, 0.04], [x + k * 0.24, -0.9, z + 0.04, 0.022]], { sides: 9, smooth: 3 })) })
  }

  const [round] = named('ball')
  if (round) { put(round.mat, egg(0, 0, 0, 0.77, 0.77, 0.77, 34)); body = { front: (x, y) => Math.sqrt(Math.max(0, 0.593 - x * x - y * y)) } }
  // ---- Faces ----
  for (const p of named('eye')) put(p.mat, egg(p.x, p.y, front(p.x, p.y) + 0.005, 0.185, 0.215, 0.085, 18, [clamp(-(p.y - (body?.y ?? 0)) * 0.6, -0.5, 0.5), clamp((p.x - (body?.x ?? 0)) * 0.55, -0.5, 0.5), 0]))
  for (const p of named('glint')) { const z = front(p.x - 0.05, p.y - 0.08) + 0.075; put(p.mat, egg(p.x, p.y, z, 0.07, 0.078, 0.032, 10), egg(p.x - 0.12, p.y - 0.19, z - 0.012, 0.034, 0.036, 0.02, 8)) }
  const mouths = named('smile', 'grin')
  if (mouths.length) { const m = mouths[0]; put(m.mat, smile(body, fish ? m.x - 0.03 : m.x - 0.02, m.y + 0.05)) }
  for (const p of named('cheek')) put(p.mat, onSkin(body, oval(p.x - 0.03, p.y, 0.105, 0.062), [p.x - 0.03, p.y], 0.014))
  for (const p of named('stalk')) put(p.mat, egg(p.x, p.y - 0.02, 0.17, 0.235, 0.26, 0.22, 18))

  // ---- Fins, tails and wings ----
  for (const p of take((q) => q.points && (q.name === 'tail' || q.name === 'ventTail'))) put(p.mat, tail(p.points, p.thick * 0.72))
  for (const p of named('fin')) if (p.points && body) put(p.mat, sideFin(p.points, body, 0.05))
  const base = (points) => points.map(([x, y]) => [x, y < 0.52 && y > 0.3 && body?.top ? body.top(clamp(x, body.x - (body.hx ?? 1) * 0.94, body.x + (body.hx ?? 1) * 0.9)) - 0.09 : y])
  for (const p of named('crest')) { const back = base([[-0.62, 0.42], [0.2, 0.42]]); put(p.mat, dome(curved([back[0], [-0.8, 0.62], [-0.7, 0.86], [-0.34, 0.84], [0.02, 0.66], back[1], [-0.2, 0.3]], 0.28, 2), [-0.32, 0.46], 0.075)) }
  for (const p of named('sharkBody')) { const back = base([[-0.62, 0.42], [0.2, 0.42]]); put(p.mat, dome(curved([back[0], [-0.62, 0.62], [-0.78, 1.16], [-0.6, 1.2], [-0.2, 0.86], [0.06, 0.6], back[1], [-0.2, 0.3]], 0.26, 2), [-0.3, 0.5], 0.09)) }
  for (const p of named('sail')) if (p.points) { const back = base([[-0.72, 0.42], [0.55, 0.42]]); put(p.mat, dome(curved([back[0], [-0.95, 0.9], [-0.98, 1.32], [-0.6, 1.3], [-0.2, 1.1], [0.2, 0.84], back[1], [0, 0.3]], 0.26, 2), [-0.25, 0.6], 0.07)) } else put(p.mat, taper([[0.74, 0, 0], [1.05, 0.02, 0], [1.46, 0.05, 0]], 0.1, 0.022, 10))
  for (const p of named('sturgeon', 'thunderMarlin')) { const tip = Math.max(...p.points.map((q) => q[0])); put(p.mat, taper([[0.66, 0.02, 0], [0.98, 0.04, 0], [tip, 0.07, 0]], p.name === 'sturgeon' ? 0.17 : 0.13, 0.02, 12)) }
  for (const p of named('glacier')) {
    // Plates standing one behind another, the middle one the tallest.
    const dx = p.name === 'glacier' && p.x, dy = p.y
    ;[[-0.52, 0.5, 0.19], [-0.2, 0.78, 0.22], [0.13, 0.52, 0.19], [0.4, 0.36, 0.15]].forEach(([x, h, w]) => { const at = x + dx, foot = p.mat.name.startsWith('fin') ? 0.0 + dy + 0.45 - 0.05 * Math.abs(x) : (body?.top && !curl ? body.top(at) : 0.86) - 0.1; put(p.mat, dome(curved([[at - w, foot], [at - w * 0.62, foot + h * 0.5], [at - w * 0.2, foot + h], [at + w * 0.16, foot + h * 0.96], [at + w * 0.7, foot + h * 0.46], [at + w, foot], [at, foot - 0.06]], 0.24, 2), [at, foot + h * 0.3], 0.085)) })
  }
  for (const p of named('wing')) if (p.points) { const z = body && !curl ? 0.46 : 0.3, dy = p.y; put(p.mat, dome(curved([[-0.08, 0.04], [-0.4, 0.38], [-0.92, 0.82], [-1.2, 0.86], [-1.16, 0.62], [-1.02, 0.4], [-0.72, 0.1], [-0.42, -0.12], [-0.12, -0.18]].map(([x, y]) => [x, y + dy]), 0.27, 2), [-0.5, 0.18 + dy], 0.07, (x, y, q) => [x, y, z + 0.16 * Math.max(0, -x) + q])) }
  for (const p of named('rayWing')) { const right = p.s.m[0] < 0, k = right ? -1 : 1; put(p.mat, dome(curved([[-0.05, 0.34], [-0.62, 0.6], [-1.3, 1.02], [-1.58, 1.08], [-1.5, 0.76], [-1.2, 0.2], [-0.94, -0.36], [-0.62, -0.62], [-0.24, -0.62]], 0.27, 2).map(([x, y]) => [x * k, y]), [-0.66 * k, 0.12], 0.1, (x, y, q) => [x, y, q - 0.1])) }
  for (const p of named('dragon')) for (const [a, l] of [[2.35, 0.86], [2.85, 0.92], [3.3, 0.74]]) put(p.mat, dome(oval(-0.16 + Math.cos(a) * l * 0.56, 0.52 + Math.sin(a) * l * 0.56, l * 0.5, 0.15, 20, a), [-0.16 + Math.cos(a) * l * 0.56, 0.52 + Math.sin(a) * l * 0.56], 0.06))
  const leans = (p, line, r) => put(p.mat, puff(curved(line, 0.2, 2), r, r * 0.8))
  const flash = [[0.0, 0.5], [0.28, 0.5], [0.13, 0.16], [0.34, 0.16], [-0.14, -0.5], [0.0, -0.02], [-0.22, -0.02]]
  for (const p of named('bolt')) {
    if (round) put(p.mat, puff(curved(flash.map(([x, y]) => [x * 1.1, y]), 0.12, 2), 0.05, 0.035, (x, y, q) => [x, y, front(x, y) + 0.01 + q]))
    else { const x0 = shell ? -0.34 : -0.06, foot = shell ? 0.3 : body.top(x0) - 0.14; put(p.mat, puff(curved(flash.map(([x, y]) => [x0 + x * 1.15, foot + (y + 0.5) * 0.92]), 0.12, 2), 0.09, 0.06)) }
  }

  // ---- Feelers, whiskers and lamps: drawn-out things that thin to a point ----
  for (const p of named('whisker')) { const z = (x, y) => Math.max(0.3, front(x, y)); put(p.mat, taper([[0.6, -0.17, z(0.6, -0.17)], [0.92, -0.24, 0.52], [1.14, -0.46, 0.56], [1.24, -0.9, 0.56]], 0.05, 0.016), taper([[0.56, -0.2, z(0.56, -0.2)], [0.76, -0.38, 0.54], [0.84, -0.6, 0.56], [0.8, -0.8, 0.56]], 0.042, 0.014)) }
  const beard = named('beard'); if (beard.length) put(beard[0].mat, taper([[0.62, -0.26, 0.42], [0.86, -0.34, 0.5], [1.04, -0.5, 0.54], [1.08, -0.9, 0.54]], 0.05, 0.016), taper([[0.54, -0.28, 0.44], [0.7, -0.44, 0.52], [0.76, -0.62, 0.54], [0.72, -0.8, 0.54]], 0.042, 0.014))
  for (const p of named('cod')) put(p.mat, taper([[0.6, -0.36, 0.02], [0.6, -0.56, 0.02], [0.53, -0.76, 0.02]], 0.055, 0.02))
  for (const p of named('feelers')) for (const [z, k] of [[0.12, 1], [-0.1, 0.8]]) put(p.mat, taper([[0.5, 0.48, z], [0.72, 0.8 * k + 0.1, z * 1.5], [1.02, 1.04 * k, z * 2], [1.44, 1.0 * k, z * 2.4]], 0.045, 0.014))
  for (const p of named('lure')) if (p.points) put(p.mat, pipe([[-0.18, 0.36, 0, 0.085], [-0.1, 0.84, 0, 0.07], [0.16, 1.18, 0, 0.06], [0.54, 1.28, 0, 0.052], [0.86, 1.14, 0, 0.045], [0.99, 0.92, 0, 0.04]], { sides: 10 })); else put(p.mat, egg(1.0, 0.72, 0, 0.2, 0.22, 0.2, 18))
  const arms = named('tentacle')
  arms.forEach((p, i) => { const top = body ? (dome0 ? -0.06 + dome0.y : -0.5) : 0, x = p.x * 0.88, low = p.y - 0.52, sway = i % 2 ? 0.075 : -0.075; for (const [z, k] of dome0 ? [[0.42, 1], [-0.36, 0.82]] : [[0.3, 1]]) put(p.mat, pipe(Array.from({ length: 7 }, (_, j) => { const t = j / 6; return [x + sway * Math.sin(t * Math.PI * 2.2), mix(top, mix(top, low, k), t), z * (1 - 0.2 * t) * Math.sqrt(Math.max(0.1, 1 - (x / 0.95) ** 2)), 0.085 * (1 - 0.62 * t)] }), { sides: 9, smooth: 2 })) })

  // ---- Crabs ----
  for (const p of named('legs')) { const k = Math.sign(p.x), wide = Math.abs(p.x) > 0.4; put(p.mat, pipe([[p.x * 0.8, -0.26, 0.18, 0.1], [p.x * 1.06 + k * (wide ? 0.1 : 0.05), -0.46, 0.3, 0.085], [p.x * 1.06 + k * (wide ? 0.05 : 0.02), -0.66, 0.3, 0.06], [p.x * 1.0, -0.84, 0.28, 0.022]], { sides: 9 })) }
  for (const p of named('claw')) {
    // Two fingers of unequal size on a round palm.
    const mirrored = p.x < 0 && Math.abs(p.x) > 0.3, k = mirrored ? -1 : 1, z = Math.max(p.z, 0.2), arm = Math.abs(p.x) > 0.6
    if (arm) put(p.mat, taper([[p.x * 0.66, p.y - 0.18, z - 0.06], [p.x * 0.82, p.y - 0.26, z], [p.x, p.y - 0.12, z]], 0.1, 0.12, 10))
    put(p.mat, egg(p.x, p.y - 0.02, z, 0.27, 0.27, 0.2, 18), taper([[p.x - k * 0.14, p.y + 0.08, z], [p.x - k * 0.27, p.y + 0.27, z], [p.x - k * 0.18, p.y + 0.5, z], [p.x - k * 0.03, p.y + 0.56, z]], 0.16, 0.035, 12), taper([[p.x + k * 0.14, p.y + 0.06, z], [p.x + k * 0.3, p.y + 0.2, z], [p.x + k * 0.26, p.y + 0.38, z], [p.x + k * 0.14, p.y + 0.46, z]], 0.13, 0.03, 12))
  }
  if (crab && disc) {
    // A hermit crab's house: a round whorl with a ridge winding in to its tip.
    put(disc.mat, egg(disc.x, disc.y, -0.3, 0.84, 0.88, 0.56, 30), pipe(Array.from({ length: 40 }, (_, i) => { const a = 2.2 + i * 0.3, r = 0.74 - i * 0.0165, x = r * Math.cos(a), y = r * Math.sin(a); return [disc.x + x, disc.y + y, -0.3 + 0.56 * Math.sqrt(Math.max(0, 1 - (x / 0.84) ** 2 - (y / 0.88) ** 2)), 0.05] }), { sides: 7, smooth: 1 }))
  }
  if (crab && !disc) put(trunk.mat, ...[-1, 1].map((k) => egg(k * 0.33, 0.36, 0.2, 0.18, 0.17, 0.2, 14)))
  const anchors = named('anchor')
  if (anchors.length) put(anchors[0].mat, pipe([[0, 0.4, -0.05, 0.07], [0, 0.78, -0.05, 0.07], [0, 1.1, -0.05, 0.065]], { sides: 10 }), pipe([[-0.36, 0.95, -0.05, 0.055], [0, 0.99, -0.05, 0.065], [0.36, 0.95, -0.05, 0.055]], { sides: 9 }), hoop(0, 1.24, -0.05, 0.11, 0.045, 18))
  for (const p of anchors) if (p.mat !== anchors[0].mat) put(p.mat, pipe(Array.from({ length: 11 }, (_, i) => { const x = mix(-0.66, 0.66, i / 10), y = -0.2 - 0.09 * Math.sin(i / 10 * Math.PI); return [x, y, front(x, y) + 0.01, 0.06, 0.05] }), { sides: 9, smooth: 1 }))

  for (const p of named('belly')) {
    if (disc) put(p.mat, onSkin(body, oval(0, -0.5, 0.5, 0.26, 28), [0, -0.5], 0.012, 6))
    else { const b = (t) => 0.95 * Math.sin(clamp((t - 0.06) / 0.9) * Math.PI) ** 0.6; put(p.mat, body.skin(26, 12, (t) => -Math.PI / 2 - b(t), (t) => -Math.PI / 2 + b(t), () => 0.006)) }
  }
  // ---- Little things on the skin ----
  for (const p of named('gem')) {
    const z = front(p.x, p.y), high = has('crown') && Math.abs(p.x) < 0.05 && p.y > 0.6
    if (high) put(p.mat, egg(0.04, body.top(0.04) + 0.14, 0.37, 0.07, 0.085, 0.045, 12))
    else if (z > 0.05 && body && Math.abs(p.z - 0) > 0.2) put(p.mat, onSkin(body, oval(p.x, p.y, 0.095, 0.095, 16), [p.x, p.y], 0.05))
    else { const above = fish && !has('sail') && p.y > 0.55, y = above ? body.top(p.x) + 0.03 : p.y; put(p.mat, egg(p.x, y, above ? 0 : has('sail', 'rayWing') ? 0.05 : p.z, 0.095, 0.095, 0.08, 12)) }
  }
  for (const p of named('dot')) put(p.mat, onSkin(body, oval(p.x, p.y, 0.095, 0.085, 16), [p.x, p.y], 0.03))
  for (const p of named('star')) { const near = body?.front && Math.hypot(p.x, p.y) < 0.75 && front(p.x, p.y) > 0.1, line = starOutline(p.x, p.y, near ? 0.3 : 0.34); put(p.mat, near ? dome(line, [p.x, p.y], 0.06, (x, y, z) => [x, y, front(p.x, p.y) + 0.035 - (Math.abs(x - p.x) + Math.abs(y - p.y)) * 0.12 + z], 4) : dome(line, [p.x, p.y], 0.075, (x, y, z) => [x, y, p.z + z], 4)) }
  for (const p of named('crown')) put(p.mat, ...crown(0.04, (body.top?.(0.04) ?? 0.45) - 0.07, disc ? 0.36 : 0.33, 0.44))
  for (const p of named('spike')) {
    if (p.x < -0.6) { put(p.mat, taper([[-0.5, 0.3, 0.46], [-0.62, 0.4, 0.62]], 0.1, 0.015, 9)); continue }
    const up = p.y > 0 ? 1 : -1, y = up > 0 ? body.top(p.x) : body.bottom(p.x), lean = (p.x - body.x) * 0.35
    put(p.mat, taper([[p.x, y - 0.05 * up, 0], [p.x + lean * 0.3, y + 0.07 * up, 0], [p.x + lean * 0.6, y + 0.2 * up, 0]], 0.115, 0.014, 10))
  }
  const strips = named('stripe', 'bar', 'wrasse', 'salmon')
  for (const p of strips) {
    const over = p.name === 'wrasse' || p.name === 'salmon'
    if (over) { put(p.mat, bandOver(body, p.x, Math.min(p.w, 0.7) * 1.05, 0.95)); continue }
    const w = p.w * 1.05, b = body.belly ?? (() => 0)
    put(p.mat, sheet((u, v) => { const t0 = body.along(p.x), a = mix(-Math.PI / 2 + b(t0) + 0.02, Math.PI * 1.5 - b(t0) - 0.02, u), q = clamp(t0 + ((v * 2 - 1) * w + 0.05 * Math.sin(a)) / body.hx / 2, 0.02, 0.98), n = body.normal(q, a); return body.at(q, a).map((c, k) => c + n[k] * 0.018) }, 48, 8, (u, v, q) => [0, q[1] - body.y, q[2]]))
  }
  for (const p of named('spots')) put(p.mat, bandOver(body, p.x, p.w * 1.1, p.x < 0 ? 1.15 : 0.85))
  function bandOver(b, x, w, reach) { return sheet((u, v) => { const a = u * TAU, r = v, t = clamp(b.along(x + w * r * Math.cos(a)), 0.03, 0.97), q = Math.PI / 2 + reach * r * Math.sin(a), n = b.normal(t, q); return b.at(t, q).map((c, k) => c + n[k] * 0.016) }, 32, 5, (u, v, q) => [0, q[1] - b.y + 0.01, q[2]]) }

  // ---- Jaws and teeth ----
  for (const p of named('jaw', 'mudKing')) put(p.mat, pipe(Array.from({ length: 9 }, (_, i) => { const a = mix(-0.25, 0.9, i / 8), x = mix(0.2, body.x + body.hx * 0.97, Math.sin(clamp((a + 0.25) / 1.15) * Math.PI / 2)), y = p.y + 0.09 + 0.02 * i / 8; return [x, y, Math.max(0.04, front(Math.min(x, body.x + body.hx * 0.93), y) + 0.03) * (i === 8 ? 0.25 : 1), 0.075 + 0.045 * Math.sin(i / 8 * Math.PI)] }), { sides: 12, smooth: 2 }))
  for (const p of named('maw')) { const jaw = bodyOf({ x: 0.2, y: -0.4, hx: 0.66, hy: 0.27, hz: 0.5, tall: boxy }); put(p.mat, jaw.skin(16, 22)); left.forEach((q) => { if (q.name === 'teeth') q.jaw = jaw }) }
  for (const p of named('teeth')) {
    const y0 = disc ? -0.3 : p.jaw ? -0.23 : -0.27, x0 = disc ? -0.4 : p.jaw ? -0.26 : -0.2, x1 = disc ? 0.4 : 0.68, z = (x, y) => Math.max(front(x, y), p.jaw ? p.jaw.front(x, y) : 0)
    put(p.mat, pipe(Array.from({ length: 9 }, (_, i) => { const x = mix(x0, x1, i / 8), y = y0 - (disc ? 0.06 * Math.sin(i / 8 * Math.PI) : 0.02 * Math.sin(i / 8 * Math.PI)); return [x, y, z(x, y) + 0.01, 0.036] }), { sides: 7, smooth: 1 }), ...Array.from({ length: 5 }, (_, i) => { const x = mix(x0 + 0.07, x1 - 0.07, i / 4), y = y0 - (disc ? 0.05 : 0.02), q = z(x, y) + 0.02; return taper([[x, y, q], [x + 0.01, y - 0.08, q + 0.02], [x + 0.02, y - (i % 2 ? 0.15 : 0.2), q + 0.01]], 0.07, 0.012, 9) }))
  }

  // ---- The disco shark ----
  const visor = named('visor')[0]
  if (visor) {
    const band = (x0, x1, y, h, lift, n = 12) => sheet((u, v) => { const x = mix(x0, x1, u), k = Math.min(1, Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 6))), q = y + h * (v * 2 - 1) * (0.35 + 0.65 * k); return [x, q, front(x, q) + lift * Math.sin(v * Math.PI) ** 0.4 * k + 0.004] }, n * 2, 8, () => [0.2, 0, 1])
    put(visor.mat, band(-0.27, 0.72, 0.11, 0.155, 0.07)); const neon = named('neon')
    put(neon[0].mat, band(-0.42, 0.78, 0.31, 0.04, 0.055), ...[0.43, -0.03].map((x) => egg(x, 0.12, front(x, 0.12) + 0.075, 0.055, 0.09, 0.02, 12, [0, 0, -0.3])))
  }

  // ---- What lies on the sea floor, and the tools ----
  const boots = named('boot'), soles = named('sole')
  if (boots.length) {
    const m = boots[0].mat, s = soles[0].mat, turn = (points) => pipe(points, { sides: 24, smooth: 3, ends: 0.5 })
    put(m, turn([[-0.34, 0.74, 0, 0.44, 0.42], [-0.33, 0.5, 0, 0.41, 0.4], [-0.33, 0.1, 0, 0.39, 0.38], [-0.34, -0.24, 0, 0.42, 0.4], [-0.31, -0.5, 0, 0.47, 0.42]]), egg(-0.06, -0.44, 0, 0.62, 0.32, 0.4, 26), egg(0.52, -0.5, 0, 0.44, 0.3, 0.42, 26))
    // The shaft is open: a rolled rim with the dark inside it.
    put(s, made(ringData(0.4, 0.075, cuts(28, 12), cuts(10, 6)), [-0.34, 0.78, 0]), turned([[0, 0], [0.37, 0]], 24, [-0.34, 0.79, 0]))
    put(s, sheet((u, v) => { const a = u * TAU, x = Math.cos(a), k = 1 - 0.1 * Math.cos(a * 2), waist = 1 - 0.16 * Math.exp(-((x + 0.1) ** 2) * 12), r = v < 0.5 ? 1 : 1; return [0.1 + 0.9 * x * r, -0.8 + (v - 0.5) * 0.16, 0.47 * Math.sin(a) * k * waist * r] }, 44, 2, (u) => [Math.cos(u * TAU), 0, Math.sin(u * TAU)]))
    for (const y of [-0.88, -0.72]) put(s, sheet((u, v) => { const a = u * TAU, x = Math.cos(a), k = 1 - 0.1 * Math.cos(a * 2), waist = 1 - 0.16 * Math.exp(-((x + 0.1) ** 2) * 12); return [0.1 + 0.9 * x * v, y + (y < -0.8 ? 0 : 0), 0.47 * Math.sin(a) * k * waist * v] }, 44, 2, () => [0, y < -0.8 ? -1 : 1, 0]))
    // Two creases and a strap with its buckle, so that it reads as worn rubber.
    put(s, pipe(Array.from({ length: 9 }, (_, i) => { const a = mix(-1.5, 1.5, i / 8); return [-0.34 + 0.415 * Math.sin(a), 0.3, 0.405 * Math.cos(a), 0.035] }), { sides: 7, smooth: 1 }), hoop(-0.1, 0.3, 0.38, 0.07, 0.022, 14))
    put(m, pipe(Array.from({ length: 7 }, (_, i) => { const a = mix(-1.1, 1.1, i / 6); return [0.13 + 0.05 * Math.cos(a), -0.24 + 0.1 * Math.cos(a), 0.36 * Math.sin(a) + 0.02, 0.03] }), { sides: 7, smooth: 1 }))
  }
  const [orb] = named('orb')
  if (orb) {
    const [cap] = named('cap'), spark = named('spark'), alert = named('alert')
    put(orb.mat, egg(0, -0.08, 0, 0.94, 0.92, 0.94, 36)); put(cap.mat, turned([[0, 0.72], [0.3, 0.72], [0.31, 0.78], [0.29, 0.94], [0.25, 0.97], [0, 0.97]], 24), pipe([[0, 0.92, 0, 0.05], [0.02, 1.06, 0, 0.045], [-0.05, 1.16, 0, 0.042], [0.0, 1.26, 0, 0.04]], { sides: 8 }))
    put(spark[0].mat, dome(around(32, (a) => { const k = Math.abs(Math.cos(a * 4)) ** 1.6, r = 0.12 + 0.15 * k; return [r * Math.cos(a), 1.37 + r * Math.sin(a)] }), [0, 1.37], 0.09))
    put(alert[0].mat, pipe([[0, 0.42, 0.79, 0.135, 0.06], [0, 0.16, 0.9, 0.12, 0.06], [0, -0.16, 0.93, 0.075, 0.05]], { sides: 14 }), egg(0, -0.5, 0.84, 0.12, 0.12, 0.06, 16))
  }
  const [wood] = named('wood')
  if (wood) {
    const lids = named('lid'), straps = named('strap'), trims = named('trim'), [lock] = named('lock'), box = (x, y, z, w, h, d, r) => puff(curved([[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [a + x, b + y]), clamp(r / Math.min(w, h), 0.05, 0.4), 2), d, 0.05, (a, b, c) => [a, b, c + z])
    const drawn = (y0, bulge, r, grow) => (u, v) => { const a = mix(0, Math.PI, u); return [mix(-1, 1, v) * r, y0 + (0.52 + grow) * Math.sin(a) * bulge, -(0.68 + grow) * Math.cos(a)] }
    put(wood.mat, box(0, -0.4, 0, 1.0, 0.46, 0.66, 0.08))
    // A barrel lid with its two round ends, planks marked by the straps that go over it.
    const lid = drawn(0.14, 1.36, 1.02, 0)
    put(lids[0].mat, sheet(lid, 24, 2, (u, v, p) => [0, p[1] - 0.1, p[2]]), ...[-1, 1].map((k) => sheet((u, v) => { const a = u * Math.PI; return [k * 1.02, 0.14 + 0.52 * 1.36 * Math.sin(a) * v, -0.68 * Math.cos(a) * v] }, 24, 3, () => [k, 0, 0])), box(0, 0.14, 0, 1.02, 0.03, 0.67, 0.01))
    for (const x of [-0.72, 0.72]) {
      // Straps on the lid belong to the lid, so that they open with it.
      const over = (r) => (u, v) => { const a = mix(0, Math.PI, u); return [x + (v - 0.5) * 0.2, 0.14 + (0.52 * 1.36 + r) * Math.sin(a), -(0.68 + r) * Math.cos(a)] }
      put({ ...lids[0].mat, name: 'lid strap', color: straps[0].mat.color }, sheet(over(0.035), 24, 1, (u, v, p) => [0, p[1] - 0.1, p[2]]), ...[-1, 1].map((k) => sheet((u, v) => { const a = u * Math.PI, r = mix(-0.02, 0.035, v); return [x + k * 0.1, 0.14 + (0.52 * 1.36 + r) * Math.sin(a), -(0.68 + r) * Math.cos(a)] }, 24, 1, () => [k, 0, 0])))
      put(straps[0].mat, box(x, -0.4, 0, 0.105, 0.475, 0.7, 0.02))
    }
    put(trims[0].mat, box(0, 0.05, 0, 1.04, 0.065, 0.7, 0.03), dome(curved([[-0.21, 0.13], [0.21, 0.13], [0.23, -0.1], [0, -0.3], [-0.23, -0.1]], 0.28, 2), [0, -0.04], 0.07, (x, y, z) => [x, y, 0.72 + z])); put(lock.mat, egg(0, -0.02, 0.785, 0.055, 0.055, 0.025, 12), pipe([[0, -0.03, 0.79, 0.03], [0, -0.15, 0.785, 0.04]], { sides: 8 }))
  }
  const [shield] = named('shield'), crosses = named('cross')
  if (shield) {
    const line = curved([[0, 1.02], [0.5, 0.86], [0.94, 0.8], [0.98, 0.3], [0.84, -0.3], [0.46, -0.84], [0, -1.16], [-0.46, -0.84], [-0.84, -0.3], [-0.98, 0.3], [-0.94, 0.8], [-0.5, 0.86]], 0.25, 2)
    put(shield.mat, dome(line, [0, 0], 0.27, undefined, 6), pipe([...line, line[0]].filter((_, i) => i % 2 === 0).map(([x, y]) => [x * 0.97, y * 0.97, 0.03, 0.055]), { sides: 8, smooth: 1 }))
    const m = crosses[0].mat, arm = 0.13, plus = [[-arm, 0.5], [arm, 0.5], [arm, arm], [0.5, arm], [0.5, -arm], [arm, -arm], [arm, -0.5], [-arm, -0.5], [-arm, -arm], [-0.5, -arm], [-0.5, arm], [-arm, arm]]
    put(m, puff(curved(plus.map(([x, y]) => [x, y + 0.04]), 0.14, 2), 0.06, 0.05, (x, y, z) => [x, y, 0.27 - (x * x + y * y) * 0.1 + z]))
  }
  const dial = named('dial')[0]
  if (dial) {
    const rims = named('rim'), hands = named('hands')
    put(rims[0].mat, turned([[0, -0.2], [0.8, -0.22], [0.94, -0.16], [1, -0.02], [0.98, 0.14], [0.9, 0.23], [0.81, 0.24], [0.78, 0.16], [0, 0.16]], 40, [0, 0, 0], facing), turned([[0, 0.94], [0.12, 0.95], [0.12, 1.08], [0.2, 1.1], [0.21, 1.24], [0.17, 1.28], [0, 1.28]], 18), hoop(0, 1.33, 0, 0.17, 0.035, 20))
    put(dial.mat, turned([[0, 0.17], [0.79, 0.17], [0.79, 0.18], [0.4, 0.215], [0, 0.225]], 36, [0, 0, 0], facing))
    put(hands[0].mat, pipe([[0, -0.08, 0.28, 0.05], [0, 0.56, 0.27, 0.036]], { sides: 8 }), pipe([[-0.06, 0, 0.3, 0.055], [0.42, 0.02, 0.29, 0.042]], { sides: 8 }), egg(0, 0, 0.29, 0.085, 0.085, 0.05, 12))
    put({ name: 'mask', color: [0.05, 0.03, 0.09] }, ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU, r = 0.66; return egg(r * Math.cos(a), r * Math.sin(a), 0.195, i % 3 ? 0.03 : 0.05, i % 3 ? 0.03 : 0.05, 0.02, 8) }))
  }
  const [magnet] = named('magnet'), poles = named('poles')
  if (magnet) { const [m, p] = horseshoe(0.72, -0.24, 0.62, 0.25); put(magnet.mat, m); put(poles[0].mat, ...p) }
  const [tyre] = named('tire'), studs = named('stud')
  if (tyre) {
    put(tyre.mat, turned([[0.5, -0.27], [0.62, -0.32], [0.84, -0.32], [1.0, -0.25], [1.06, -0.12], [1.07, 0], [1.06, 0.12], [1.0, 0.25], [0.84, 0.32], [0.62, 0.32], [0.5, 0.27], [0.47, 0], [0.5, -0.27]], 44, [0, 0, 0], facing))
    // Tread blocks round the outside, a raised line on the wall.
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; for (const k of [-1, 1]) put(tyre.mat, egg(1.04 * Math.cos(a + k * 0.06), 1.04 * Math.sin(a + k * 0.06), k * 0.13, 0.085, 0.075, 0.13, 7, [0, 0, a])) }
    put({ name: 'reflectors', color: studs[0].mat.color.map((v) => v * 0.42) }, hoop(0, 0, 0.315, 0.62, 0.02, 40))
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.39; put(studs[0].mat, egg(0.78 * Math.cos(a), 0.78 * Math.sin(a), 0.315, 0.075, 0.075, 0.035, 12)) }
  }
  const [can] = named('can'), bands = named('band')
  if (can) {
    // A dented food tin: ribs, a rolled rim, the lid bent open.
    const dent = (shape) => { for (let i = 0; i < shape.positions.length; i += 3) { const [x, y, z] = shape.positions.slice(i, i + 3), k = 0.16 * Math.exp(-((y - 0.12) ** 2) * 14 - ((x - 0.36) ** 2) * 7) * (z > 0 ? 1 : 0); shape.positions[i + 2] = z - k; shape.positions[i] = x + 0.05 * Math.sin(y * 2) } return shape }
    const ribs = [[0, -0.84]]; for (let i = 0; i <= 28; i++) { const y = mix(-0.84, 0.84, i / 28); ribs.push([0.67 + (Math.abs(y) < 0.62 && Math.abs(y) > 0.2 ? 0.018 * Math.cos(y * 38) : 0), y]) }
    put(can.mat, dent(turned(ribs, 40))); put(bands[0].mat, dent(made(ringData(0.68, 0.055, cuts(40, 12), cuts(9, 6)), [0, 0.86, 0])), dent(made(ringData(0.68, 0.055, cuts(40, 12), cuts(9, 6)), [0, -0.86, 0])), dent(turned([[0.675, -0.15], [0.7, -0.13], [0.7, 0.13], [0.675, 0.15]], 40)), dent(turned([[0, 0.8], [0.64, 0.8]], 32)), turned([[0, 0], [0.62, 0], [0.62, 0.035], [0.5, 0.05], [0, 0.05]], 32, [-0.42, 1.18, -0.12], [0, 0, 0.95]))
  }
  const mantle = named('mantle')
  if (mantle.length) {
    const m = mantle[0].mat, r = (y) => through([[-0.42, 0.42], [-0.26, 0.66], [0, 0.8], [0.3, 0.84], [0.62, 0.82], [0.92, 0.7], [1.16, 0.46], [1.28, 0.18], [1.3, 0]])(y), face = (x, y) => Math.sqrt(Math.max(0, r(y) ** 2 * 0.86 - x * x * 0.86))
    put(m, turned([[0, -0.4], ...Array.from({ length: 25 }, (_, i) => { const y = mix(-0.4, 1.3, i / 24); return [r(y), y] })], 36, [0, 0, 0])); for (let i = 2, p = out.at(-1).positions; i < p.length; i += 3) p[i] *= 0.927
    const [mask] = named('mask'), pupils = named('pupil'), [snout] = named('snout'), curve = named('arm')
    put(mask.mat, sheet((u, v) => { const a = mix(-1.45, 1.45, u), h = 0.25 * (0.72 + 0.28 * Math.cos(a * 2.1)) , y = 0.33 + h * (v * 2 - 1), q = r(y) + 0.035 * Math.sin(v * Math.PI) ** 0.4; return [q * Math.sin(a), y, q * 0.927 * Math.cos(a) + 0.004] }, 36, 8, (u) => [Math.sin(mix(-1.4, 1.4, u)), 0, 1]))
    for (const p of pupils) put(p.mat, egg(p.x, 0.34, face(p.x, 0.34) + 0.035, 0.115, 0.15, 0.05, 16))
    put(snout.mat, hoop(0, -0.1, face(0, -0.1) + 0.02, 0.1, 0.045, 18)); put(m, ...[[-0.3, 0.86], [0.12, 0.98], [0.38, 0.8]].map(([x, y]) => onSkin({ front: face }, oval(x, y, 0.09, 0.07), [x, y], 0.03)))
    // Eight arms under the head: thick at the root, curling up at the tip, suckers on the ones in front.
    const legs = [[-0.86, 0.05, -1], [-0.46, 0.42, -1], [0, 0.52, 1], [0.46, 0.42, 1], [0.86, 0.05, 1], [-0.62, -0.38, -1], [0.62, -0.38, 1]]
    for (const [x, z, k] of legs) {
      const line = [[x * 0.52, -0.2, z * 0.66, 0.2], [x * 0.82, -0.44, z * 0.95, 0.175], [x * 0.98, -0.7, z * 1.12, 0.14], [x + k * 0.06, -0.92, z * 1.16, 0.11], [x + k * 0.2, -1.0, z * 1.14, 0.085], [x + k * 0.29, -0.9, z * 1.1, 0.06], [x + k * 0.25, -0.8, z * 1.06, 0.035]]
      put(curve[0].mat, pipe(line, { sides: 12, smooth: 3 })); if (z > 0) for (const [px, py, pz, q] of line.slice(1, 5)) put({ ...curve[0].mat, name: 'arms pale', color: [1, 0.72, 0.72] }, egg(px, py, pz + q * 0.9, q * 0.36, q * 0.36, 0.03, 8))
    }
  }
  // ---- The nine tools ----
  const bells = named('bell')
  if (bells.length) { const g = bells[0].mat, f = bells[1].mat; put(g, turned([[0, 0.62], [0.2, 0.62], [0.36, 0.56], [0.47, 0.42], [0.52, 0.2], [0.58, -0.04], [0.7, -0.24], [0.86, -0.38], [0.92, -0.45], [0.9, -0.5], [0.82, -0.5], [0.7, -0.4], [0, -0.36]], 40), made(ringData(0.875, 0.05, cuts(40, 12), cuts(9, 6)), [0, -0.45, 0])); put(f, egg(0, -0.6, 0, 0.17, 0.17, 0.17, 16), hoop(0, 0.76, 0, 0.13, 0.055, 20)) }
  const lenses = named('lens'), hoops = named('ring')
  if (lenses.length) { put(lenses[0].mat, turned([[0, -0.03], [0.44, -0.02], [0.44, 0.02], [0.3, 0.06], [0, 0.085]], 32, [0, 0, 0], facing)); put(lenses[1].mat, pipe([[0.5, -0.5, 0, 0.1], [0.62, -0.62, 0, 0.13], [0.86, -0.86, 0, 0.12], [1.0, -1.0, 0, 0.14]], { sides: 14 })) }
  const gears = list.some((s) => s.mat.name.startsWith('gear'))
  for (const p of hoops) if (gears) put(p.mat, turned([[0.36, -0.07], [0.58, -0.07], [0.6, 0], [0.58, 0.07], [0.36, 0.07], [0.34, 0], [0.36, -0.07]], 36, [p.x, p.y, p.z], facing)); else if (has('sinker') || round) put(p.mat, round ? made(ringData(0.52, 0.085, cuts(34, 12), cuts(9, 6)), [p.x, p.y, p.z]) : hoop(p.x, p.y + 0.02, p.z, 0.32, 0.095, 28)); else put(p.mat, hoop(p.x, p.y, p.z, lenses.length ? 0.5 : crab ? 0.42 : 0.41, lenses.length ? 0.105 : 0.1, 32))
  const floats = named('floatBuoy')
  if (floats.length) { put(floats[0].mat, turned([[0.76, -0.17], [0.785, -0.15], [0.795, 0], [0.785, 0.15], [0.76, 0.17]], 36)); put(floats[1].mat, pipe([[0, 0.7, 0, 0.1], [0, 0.95, 0, 0.065], [0, 1.2, 0, 0.055]], { sides: 12 }), pipe([[0, -0.7, 0, 0.1], [0, -0.95, 0, 0.065], [0, -1.2, 0, 0.05]], { sides: 12 })) }
  const pins = named('pin'); if (pins.length) put(pins[0].mat, taper([[0, 0.12, 0], [0, -0.5, 0], [0, -1.1, 0]], 0.095, 0.03, 12), pipe([[-0.46, -0.12, 0, 0.07], [0, -0.12, 0, 0.1], [0.46, -0.12, 0, 0.07]], { sides: 12 }))
  const knots = named('knot'); if (knots.length) put(knots[0].mat, ...[-1, 1].map((k) => pipe([[k * 0.05, -0.05, 0.1, 0.13, 0.1], [k * 0.22, -0.36, 0.1, 0.13, 0.09], [k * 0.34, -0.66, 0.08, 0.14, 0.08], [k * 0.52, -0.94, 0.06, 0.12, 0.06]], { sides: 12 })), egg(0, 0.05, 0.12, 0.2, 0.2, 0.17, 18))
  const weights = named('sinker'); if (weights.length) { put(weights[0].mat, turned([[0, -0.86], [0.66, -0.86], [0.76, -0.8], [0.79, -0.68], [0.72, -0.44], [0.58, -0.1], [0.44, 0.14], [0.3, 0.27], [0, 0.31]], 36)); put(weights[1].mat, made(ringData(0.745, 0.035, cuts(40, 12), cuts(8, 6)), [0, -0.56, 0])) }
  const keys = named('key'); if (keys.length) put(keys[0].mat, pipe([[-0.18, 0, 0, 0.1], [0.4, 0, 0, 0.095], [1.16, 0, 0, 0.095]], { sides: 14 }), pipe([[0.52, -0.05, 0, 0.085], [0.52, -0.42, 0, 0.085]], { sides: 12 }), pipe([[1.0, -0.05, 0, 0.085], [1.0, -0.42, 0, 0.085]], { sides: 12 }), made(ringData(0.1, 0.035, cuts(18, 12), cuts(8, 6)), [-0.08, 0, 0], [0, 0, Math.PI / 2]))
  const flags = named('flag')
  if (flags.length) {
    put(flags[0].mat, pipe([[-0.61, -1.12, 0, 0.075], [-0.61, 0, 0, 0.075], [-0.61, 1.08, 0, 0.07]], { sides: 12 }), egg(-0.61, 1.17, 0, 0.12, 0.12, 0.12, 14))
    const cloth = (side) => (u, v) => { const notch = 0.2 * (1 - Math.abs(v * 2 - 1)) * ease(clamp((u - 0.6) / 0.4)), x = -0.55 + u * (1.72 - notch), z = 0.12 * Math.sin(u * 5.2) * u; return [x, mix(1.0, 0, v) + 0.1 * Math.sin(u * 4.6) * u - u * 0.06, z + side * 0.03] }
    put(flags[1].mat, ...[1, -1].map((k) => sheet(cloth(k), 22, 10, () => [0, 0, k]))); for (const o of out) if (o.mat.name.includes('sun')) for (let i = 2; i < o.positions.length; i += 3) o.positions[i] += -0.02
  }

  return { out, left: [...left].map((p) => p.s) }
}
const shift = (s, x, y, z) => { for (let i = 0; i < s.positions.length; i += 3) { s.positions[i] += x; s.positions[i + 1] += y; s.positions[i + 2] += z } return s }
/** A horseshoe magnet: the bend and its two bright ends. */
export function horseshoe(r, y, up, thick) {
  const bend = [...Array.from({ length: 4 }, (_, i) => [-r, mix(up, y + 0.1, i / 3)]), ...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 12); return [r * Math.cos(a), y + r * Math.sin(a)] }), ...Array.from({ length: 4 }, (_, i) => [r, mix(y + 0.1, up, i / 3)])]
  return [pipe(bend.map(([x, q]) => [x, q, 0, thick, thick]), { sides: 18, smooth: 1, ends: 0 }), [-r, r].map((x) => made(turnedData([[0, up - 0.02], [thick * 1.03, up - 0.02], [thick * 1.03, up + 0.34], [thick * 0.86, up + 0.42], [0, up + 0.43]], 24), [x, 0, 0]))]
}
