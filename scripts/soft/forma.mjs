// Reads a .forma source and builds every shape in it again as a soft one: boxes become pebbles,
// cut-outs become cushions, faces lie on the curve of the body and stripes run round it. Names,
// colours, cells and joints stay the ones in the source.
import { readFileSync } from 'node:fs'
import { cut, grow, meshes } from './shapes.mjs'

const assets = new URL('../../src/assets/', import.meta.url)

// ---- The language ----
function parse(text) {
  const source = text.replace(/#(?![0-9a-fA-F]{6}\b).*$/gm, ''), tokens = [...source.matchAll(/\s*("[^"]*"|[A-Za-z_]\w*|\d*\.?\d+(?:[eE][-+]?\d+)?|[=|(),[\]\-+])/gy)].map((m) => m[1])
  let i = 0
  const eat = (t) => { if (tokens[i] !== t) throw new Error(`Expected ${t}, found ${tokens.slice(i, i + 6).join(' ')}`); i++ }
  const list = (end) => { const items = [], named = {}; while (tokens[i] !== end) { if (/^[A-Za-z_]/.test(tokens[i]) && tokens[i + 1] === '=') { const k = tokens[i]; i += 2; named[k] = expression() } else items.push(expression()); if (tokens[i] === ',') i++ } eat(end); return { items, named } }
  const primary = () => {
    const t = tokens[i++]
    if (t === '-') return { n: -primary().n }
    if (t === '+') return primary()
    if (t[0] === '"') return { s: t.slice(1, -1) }
    if (/^[\d.]/.test(t)) return { n: +t }
    if (t === '(') { const { items } = list(')'); return items.length === 1 && tokens[i - 2] !== ',' ? items[0] : { list: items } }
    if (t === '[') return { list: list(']').items }
    if (tokens[i] === '(') { i++; return { call: t, ...list(')') } }
    return { name: t }
  }
  const expression = () => { let left = primary(); while (tokens[i] === '|') { i++; left = { pipe: left, op: primary() } } return left }
  const statements = []
  while (i < tokens.length) { const name = tokens[i++]; eat('='); statements.push([name, expression()]) }
  return statements
}

const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
const times = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)))
const shift = ([x = 0, y = 0, z = 0]) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]
const spin = ([x = 0, y = 0, z = 0]) => {
  const [a, b, c, d, e, f] = [x, y, z].flatMap((v) => [Math.cos(v * Math.PI / 180), Math.sin(v * Math.PI / 180)])
  return times([e, -f, 0, 0, f, e, 0, 0, 0, 0, 1, 0], times([c, 0, d, 0, 0, 1, 0, 0, -d, 0, c, 0], [1, 0, 0, 0, 0, a, -b, 0, 0, b, a, 0]))
}

/** Every solid of the last name in the source: { kind, name, m, mat, ... }. */
/** The solids of the last thing in the file, or of everything it names with `every`. */
export function solids(file, every = false) {
  const names = new Map(), value = (e) => e.n ?? e.s ?? e.list?.map(value)
  const moved = (shape, m) => shape.map((s) => ({ ...s, m: times(m, s.m), cuts: s.cuts.map((c) => ({ ...c, m: times(m, c.m) })) }))
  const run = (e, name) => {
    if (e.pipe) {
      const shape = run(e.pipe, name), { call, items, named } = e.op, args = items.map((v) => v.call || v.name || v.pipe ? v : value(v))
      const spots = () => { const at = named.at && value(named.at); return !at ? [[0, 0, 0]] : Array.isArray(at[0]) ? at : [at] }
      if (call === 'move') return moved(shape, shift(args))
      if (call === 'rot') return moved(shape, spin(args))
      if (call === 'scale') { const [x, y = x, z = x] = Array.isArray(args[0]) ? args[0] : args; return moved(shape, [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]) }
      if (call === 'bevel') return shape.map((s) => ({ ...s, bevel: args }))
      if (call === 'mat') return shape.map((s) => s.mat ? s : { ...s, mat: { name: args[0], color: value(named.color) } })
      if (call === 'add') return [...shape, ...spots().flatMap((at) => moved(run(items[0], name), shift(at)))]
      if (call === 'cut') { const holes = spots().flatMap((at) => moved(run(items[0], name), shift(at))); return shape.map((s) => ({ ...s, cuts: [...s.cuts, ...holes] })) }
      throw new Error(`Unknown step ${call}`)
    }
    if (e.name) { if (!names.has(e.name)) throw new Error(`Unknown name ${e.name}`); return names.get(e.name).map((s) => ({ ...s })) }
    const args = e.items.map(value), { at, z0, axis } = Object.fromEntries(Object.entries(e.named).map(([k, v]) => [k, v.name ?? value(v)]))
    const m = at ? shift(at) : identity, made = (s) => [{ name, m, cuts: [], ...s }]
    if (e.call === 'box') { const [w, d, h] = args; return made({ kind: 'box', half: [w / 2, d / 2, h / 2], m: z0 === undefined ? m : times(m, shift([0, 0, z0 + h / 2])) }) }
    if (e.call === 'extrude2d') return made({ kind: 'sheet', points: args[0], half: [0, 0, (args[2] - args[1]) / 2], m: times(m, shift([0, 0, (args[1] + args[2]) / 2])) })
    if (e.call === 'revolve') return made({ kind: 'turned', points: args[0] })
    if (e.call === 'cyl') { const [r, h] = args; return made({ kind: 'turned', points: [[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]], m: times(m, axis === 'x' ? spin([0, 90, 0]) : axis === 'y' ? spin([90, 0, 0]) : identity) }) }
    if (e.call === 'loft') { const rows = args[0], xs = rows.flatMap(([, p]) => p.map(([x]) => x)), ys = rows.flatMap(([, p]) => p.map(([, y]) => y)), zs = rows.map(([z]) => z), lo = Math.min(...zs), hi = Math.max(...zs), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
      return made({ kind: 'loft', rows: rows.map(([z, p]) => [z - (lo + hi) / 2, p]), points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], half: [0, 0, (hi - lo) / 2], m: times(m, shift([0, 0, (lo + hi) / 2])) }) }
    throw new Error(`Unknown shape ${e.call}`)
  }
  const all = parse(readFileSync(new URL(file, assets), 'utf8')); let last
  for (const [name, e] of all) { last = run(e, name).map((s) => ({ ...s, name: e.name ? s.name : s.name ?? name })); names.set(name, last) }
  return every ? [...names.values()].flat() : last
}

// ---- Soft shapes ----
export const inverse = (m) => {
  const [a, b, c, x, d, e, f, y, g, h, i, z] = m, det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)
  const r = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, 0, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, 0, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det, 0]
  for (const k of [0, 4, 8]) r[k + 3] = -(r[k] * x + r[k + 1] * y + r[k + 2] * z)
  return { r, size: Math.cbrt(Math.abs(det)) }
}
/** Corners give way to curves; `reach` is how far along its sides a corner may be cut. */
function curve(points, reach, open) {
  let p = points
  for (let round = 0; round < 3; round++) p = p.flatMap((q, i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]
    if (open && q[0] <= 1e-6) return [q]
    const to = (o) => { const l = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1, t = Math.min(0.27, reach / l / (round + 1)); return [q[0] + (o[0] - q[0]) * t, q[1] + (o[1] - q[1]) * t] }
    return [to(a), to(b)]
  })
  return p
}
function outline(points) {
  const n = points.length, flatten = new Float64Array(points.flat())
  return (x, y) => {
    let best = Infinity, inside = false
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ax = flatten[i * 2], ay = flatten[i * 2 + 1], ex = flatten[j * 2] - ax, ey = flatten[j * 2 + 1] - ay, wx = x - ax, wy = y - ay, t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1))), dx = wx - ex * t, dy = wy - ey * t
      best = Math.min(best, dx * dx + dy * dy)
      if (ay > y !== ay + ey > y && x < ex * (y - ay) / ey + ax) inside = !inside
    }
    return inside ? -Math.sqrt(best) : Math.sqrt(best)
  }
}
// A flat shape given thickness, its rim rounded over.
const cushion = (flat, h, r) => (x, y, z) => { const a = flat(x, y) + r, b = Math.abs(z) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r }
export function soft(s, { round = 0.62, rim = 0.85, longer } = {}) {
  const { r: m, size } = inverse(s.m); let f
  if (longer) s = { ...s, half: s.half.map((v, k) => v + longer[k]) }
  if (s.kind === 'box') {
    // The two long sides make the face, the short one its thickness.
    const order = [0, 1, 2].sort((a, b) => s.half[b] - s.half[a]), [a, b, c] = order.map((k) => s.half[k]), R = b * round, r = Math.min(c * rim, R || c)
    const flat = (u, v) => { const p = Math.abs(u) - a + R, q = Math.abs(v) - b + R; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - R }, made = cushion(flat, c, r)
    f = (x, y, z) => { const p = [x, y, z]; return made(p[order[0]], p[order[1]], p[order[2]]) }
  } else if (s.kind === 'loft') {
    const rows = s.rows.slice().sort((a, b) => a[0] - b[0]).map(([z, p]) => [z, outline(p)]), h = s.half[2]
    const width = Math.min(...[0, 1].map((k) => Math.max(...s.points.map((p) => p[k])) - Math.min(...s.points.map((p) => p[k])))) / 2, r = Math.min(h, width) * 0.45
    f = (x, y, z) => { let i = 0; while (i < rows.length - 2 && z > rows[i + 1][0]) i++; const [za, fa] = rows[i], [zb, fb] = rows[i + 1], t = Math.max(0, Math.min(1, (z - za) / (zb - za || 1))), a = fa(x, y) * (1 - t) + fb(x, y) * t + r, b = Math.abs(z) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r }
  } else if (s.kind === 'sheet') f = cushion(outline(curve(s.points, 0.1)), s.half[2], s.half[2] * Math.min(rim, 0.7))
  else {
    // A lathe shape: only the corners off the axis are eased.
    const p = curve(s.points, 0.3, true), whole = outline([...p, ...p.slice().reverse().map(([x, y]) => [-x, y])]), closed = s.points.some(([x]) => x < 1e-6) ? whole : outline(p)
    f = (x, y, z) => closed(Math.hypot(x, y), z)
  }
  return (x, y, z) => f(m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]) * size
}
function bounds(s) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], flat = s.points ?? [[-s.half[0], -s.half[1]], [s.half[0], -s.half[1]], [s.half[0], s.half[1]], [-s.half[0], s.half[1]]]
  const corners = s.kind === 'turned' ? flat.flatMap(([r, z]) => Array.from({ length: 12 }, (_, i) => [r * Math.cos(i * Math.PI / 6), r * Math.sin(i * Math.PI / 6), z])) : flat.flatMap(([x, y]) => [[x, y, -s.half[2]], [x, y, s.half[2]]])
  for (const [x, y, z] of corners) for (let k = 0; k < 3; k++) { const v = s.m[k * 4] * x + s.m[k * 4 + 1] * y + s.m[k * 4 + 2] * z + s.m[k * 4 + 3]; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v) }
  return { lo, hi }
}
const straight = (s) => [0, 1, 2].every((k) => [0, 1, 2].filter((c) => Math.abs(s.m[k * 4 + c]) > 1e-4).length === 1)

// Joins many shapes softly, but asks only those near enough to matter.
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4 }
function union(k, list) {
  if (list.length === 1) return list[0].f
  return (x, y, z) => {
    let d = 1e9
    for (const { f, lo, hi } of list) { const a = Math.max(lo[0] - x, x - hi[0], 0), b = Math.max(lo[1] - y, y - hi[1], 0), c = Math.max(lo[2] - z, z - hi[2], 0); if (d < 1e9 && Math.sqrt(a * a + b * b + c * c) * 0.8 > d + k) continue; d = d === 1e9 ? f(x, y, z) : smin(d, f(x, y, z), k) }
    return d
  }
}

// Strings, wires and slim rails: a round bar straight from the numbers, too fine to be meshed from a field.
function bar(s) {
  const long = [0, 1, 2].reduce((a, k) => s.half[k] > s.half[a] ? k : a, 0), [u, v] = [(long + 1) % 3, (long + 2) % 3], sides = 6, out = { positions: [], normals: [], indices: [] }
  const put = (p, n) => { const { m } = s, at = [0, 1, 2].map((r) => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2] + m[r * 4 + 3]), d = [0, 1, 2].map((r) => m[r * 4] * n[0] + m[r * 4 + 1] * n[1] + m[r * 4 + 2] * n[2]), l = Math.hypot(...d); out.normals.push(d[0] / l, d[2] / l, -d[1] / l); return out.positions.push(at[0], at[2], -at[1]) / 3 - 1 }
  const ring = (side, end) => Array.from({ length: sides }, (_, i) => { const a = i / sides * Math.PI * 2, p = [0, 0, 0], n = [0, 0, 0]; p[long] = side * s.half[long]; p[u] = Math.cos(a) * s.half[u] * 1.08; p[v] = Math.sin(a) * s.half[v] * 1.08; if (end) n[long] = side; else { n[u] = Math.cos(a) * s.half[v]; n[v] = Math.sin(a) * s.half[u] } return put(p, n) })
  const [a, b, c, d] = [ring(-1), ring(1), ring(-1, true), ring(1, true)]
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; out.indices.push(a[i], a[j], b[j], a[i], b[j], b[i]); if (i > 1) out.indices.push(c[0], c[i], c[i - 1], d[0], d[i - 1], d[i]) }
  return out
}

/** One item: the solids of a cell, built softly round its largest body. Surfaces come back by material. */
export function item(list, { budget = 1800, body = {}, look = {}, detail = 40, join = 0.05 } = {}) {
  const every = list.map((s) => ({ ...s, ...bounds(s) })), whole0 = Math.max(...[0, 1, 2].map((k) => Math.max(...every.map((s) => s.hi[k])) - Math.min(...every.map((s) => s.lo[k]))))
  const slim = (s) => { const [a, b] = s.half ? s.half.slice().sort((p, q) => p - q) : [1, 1]; return s.kind === 'box' && !s.cuts.length && b < whole0 / 120 && a > 0 }, bars = every.filter(slim), all = every.length > bars.length ? every.filter((s) => !slim(s)) : every, volume = ({ lo, hi }) => (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2])
  const lo = [0, 1, 2].map((k) => Math.min(...all.map((s) => s.lo[k]))), hi = [0, 1, 2].map((k) => Math.max(...all.map((s) => s.hi[k]))), size = Math.max(...hi.map((v, k) => v - lo[k]))
  const main = all.filter((s) => s.kind !== 'sheet' || (s.hi[1] - s.lo[1]) > 0.35).sort((a, b) => volume(b) - volume(a))[0] ?? all.slice().sort((a, b) => volume(b) - volume(a))[0]
  const bodies = all.filter((s) => s.mat.name === main.mat.name && volume(s) > volume(main) * 0.3)
  const shape = (s) => {
    let f = look[s.name]?.shape ? look[s.name].shape(s) : soft(s, bodies.includes(s) ? { round: 0.9, rim: 0.92, ...look.all, ...body } : { ...(s.hi[0] - s.lo[0] < size * 0.24 && s.hi[2] - s.lo[2] < size * 0.24 && { round: 1 }), ...look.all, ...look[s.name] })
    if (s.cuts.length) { const holes = s.cuts.map((c) => soft(c)); const whole = f; f = (x, y, z) => holes.reduce((d, h) => Math.max(d, -h(x, y, z)), whole(x, y, z)) }
    return f
  }
  const near = (s) => ({ f: shape(s), lo: s.lo, hi: s.hi }), skin = union(size * (look.join ?? join), bodies.map(near)), front = Math.min(...bodies.map((s) => s.lo[1])), back = Math.max(...bodies.map((s) => s.hi[1])), mass = { lo: [0, 1, 2].map((k) => Math.min(...bodies.map((s) => s.lo[k]))), hi: [0, 1, 2].map((k) => Math.max(...bodies.map((s) => s.hi[k]))) }
  const base = all.filter((s) => s.mat.name === main.mat.name), whole = union(size * 0.02, base.map(near)), wide = { lo: [0, 1, 2].map((k) => Math.min(...base.map((s) => s.lo[k]))), hi: [0, 1, 2].map((k) => Math.max(...base.map((s) => s.hi[k]))) }
  // How far the soft front lies behind the flat one, as a map over x and z.
  const n = 40, sink = new Float32Array((n + 1) ** 2).fill(NaN), span = [0, 2].map((k) => [wide.lo[k], wide.hi[k] - wide.lo[k]])
  if (!look.flat) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = span[0][0] + span[0][1] * i / n, z = span[1][0] + span[1][1] * j / n, over = base.filter((s) => x >= s.lo[0] && x <= s.hi[0] && z >= s.lo[2] && z <= s.hi[2]), flat = over.length ? Math.min(...over.map((s) => s.lo[1])) : front
    let y = flat - 0.02; for (let t = 0; t < 60 && y < back; t++) { const d = whole(x, y, z); if (d < 0.002) { sink[j * (n + 1) + i] = y - flat; break } y += Math.max(0.003, d * 0.8) }
  }
  if (!look.flat) for (let round = 0; round < n; round++) for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) if (Number.isNaN(sink[j * (n + 1) + i])) { const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => i + a < 0 || i + a > n || j + b < 0 || j + b > n ? NaN : sink[(j + b) * (n + 1) + i + a]).filter((v) => !Number.isNaN(v)); if (near.length) sink[j * (n + 1) + i] = Math.max(...near) }
  const drop = (x, z) => {
    const u = Math.max(0, Math.min(n - 1e-6, (x - span[0][0]) / span[0][1] * n)), v = Math.max(0, Math.min(n - 1e-6, (z - span[1][0]) / span[1][1] * n)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = j * (n + 1) + i
    return Math.min(size * 0.16, (sink[at] * (1 - a) + sink[at + 1] * a) * (1 - b) + (sink[at + n + 1] * (1 - a) + sink[at + n + 2] * a) * b)
  }
  // Crests, crowns and horns stand on the curve of the back.
  const roof = Math.max(...bodies.map((s) => s.hi[2])), dip = Array.from({ length: n + 1 }, (_, i) => { const x = span[0][0] + span[0][1] * i / n; let z = roof + 0.01; for (let t = 0; t < 80 && z > mass.lo[2]; t++) { const d = skin(x, 0, z); if (d < 0.002) return roof - z; z -= Math.max(0.003, d * 0.8) } return NaN })
  const known = dip.map((v, i) => [v, i]).filter(([v]) => !Number.isNaN(v)), settle = (x) => { if (!known.length) return 0; const u = Math.max(known[0][1], Math.min(known.at(-1)[1] - 1e-6, (x - span[0][0]) / span[0][1] * n)), i = Math.floor(u); return Math.min(size * 0.14, dip[i] + ((dip[i + 1] ?? dip[i]) - dip[i]) * (u - i)) }
  const groups = new Map()
  for (const s of all) {
    let f, thin = Math.min(s.hi[0] - s.lo[0], s.hi[1] - s.lo[1], s.hi[2] - s.lo[2])
    const deep = s.hi[1] - s.lo[1], across = !look.flat && s.kind === 'box' && straight(s) && !bodies.includes(s) && s.mat.name !== main.mat.name && s.lo[1] < front + 0.15 * (back - front) && s.hi[1] > back - 0.15 * (back - front) && main.kind === 'box'
      && [0, 2].every((k) => Math.min(s.hi[k], mass.hi[k]) - Math.max(s.lo[k], mass.lo[k]) > (s.hi[k] - s.lo[k]) * 0.5)
    if (bodies.includes(s)) f = shape(s)
    else if (across) {
      // It runs right round the body: a band in the body's own curve.
      const rise = Math.max(size * 0.006, Math.min(size * 0.02, (deep - (back - front)) / 2 + size * 0.006)), c = [0, 2].map((k) => (s.lo[k] + s.hi[k]) / 2), h = [0, 2].map((k) => (s.hi[k] - s.lo[k]) / 2), R = Math.min(...h) * 0.7
      const where = (x, y, z) => { const p = Math.abs(x - c[0]) - h[0] + R, q = Math.abs(z - c[1]) - h[1] + R; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - R }
      f = cut(size * 0.008, grow(skin, rise), where); thin = Math.min(...h)
    } else {
      const own = shape(s), lies = !look.flat && deep < size * 0.2 && s.lo[1] < front + 0.02 && s.hi[1] < front + 0.42 * (back - front) && s.hi[0] > wide.lo[0] && s.lo[0] < wide.hi[0] + size * 0.12 && s.hi[2] > wide.lo[2] && s.lo[2] < wide.hi[2]
      const tall = Math.max(0.1, s.hi[2] - roof)
      const stands = !look.flat && main.kind === 'box' && Math.abs(s.lo[1] + s.hi[1]) < size * 0.1 && Math.abs(s.lo[2] - roof) < size * 0.07 && s.hi[0] > mass.lo[0] && s.lo[0] < mass.hi[0]
      f = stands ? (x, y, z) => own(x, y, z + settle(x) * Math.max(0, Math.min(1, 1 - (z - roof) / tall))) * 0.8 : lies ? (x, y, z) => own(x, y - drop(x, z), z) * 0.86 : own
    }
    const g = groups.get(s.mat.name) ?? { mat: s.mat, fs: [], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], thin: 1e9, solids: [] }
    groups.set(s.mat.name, g); g.fs.push({ f, lo: s.lo.map((v, k) => v - (k === 2 && !look.flat ? size * 0.14 : 0)), hi: s.hi.map((v, k) => v + (k === 1 && !look.flat ? size * 0.17 : 0)) }); g.solids.push(s); g.thin = Math.min(g.thin, thin); for (let k = 0; k < 3; k++) { g.lo[k] = Math.min(g.lo[k], s.lo[k] - (k === 2 && !look.flat ? size * 0.14 : 0)); g.hi[k] = Math.max(g.hi[k], s.hi[k] + (k === 1 && !look.flat ? size * 0.17 : 0)) }
  }
  // glTF space: y up, z towards the viewer.
  const parts = [...groups.values()].map((g) => {
    const f = union(g.mat.name === main.mat.name ? size * (look.join ?? join) * 0.7 : size * 0.008, g.fs), pad = size * 0.03, reach = Math.max(...g.hi.map((v, k) => v - g.lo[k])), cell = Math.max(size / 90, Math.min(size / detail, Math.max(g.thin / 2.6, reach / 60)))
    return { f: (x, y, z) => f(x, -z, y), lo: [g.lo[0] - pad, g.lo[2] - pad, -g.hi[1] - pad], hi: [g.hi[0] + pad, g.hi[2] + pad, -g.lo[1] + pad], cell, slack: cell * 0.07 }
  })
  const made = meshes(parts, budget)
  return [...(all.length < every.length ? bars.map((s) => ({ mat: s.mat, ...bar(s) })) : []), ...[...groups.values()].map((g, i) => ({ mat: g.mat, positions: made[i].positions, normals: made[i].normals, indices: made[i].indices }))]
}
