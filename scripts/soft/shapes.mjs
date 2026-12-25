// Distance fields for soft bodies, on top of the player's.
import { blend, caps, cut, ell, grow, lean, rbox, simplify, smin, solid } from '../smooth-solid.mjs'
export { blend, caps, cut, ell, grow, lean, rbox, smin }

/** The same shape on both sides. */
export const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z)
export const moved = (f, a, b, c) => (x, y, z) => f(x - a, y - b, z - c)
/** Turned round x, then y, then z, about `at`. */
export const turnedBy = (f, [rx = 0, ry = 0, rz = 0], at = [0, 0, 0]) => {
  const [a, b, c, d, e, g] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)]
  return (x, y, z) => {
    x -= at[0]; y -= at[1]; z -= at[2]
    let u = x * e + y * g, v = y * e - x * g; x = u; y = v
    u = x * c - z * d; v = x * d + z * c; x = u; z = v
    u = y * a + z * b; v = z * a - y * b
    return f(x + at[0], u + at[1], v + at[2])
  }
}
/** A tube through points [x, y, z, r]. */
export const tube = (k, ...points) => {
  // More than two points make one smooth curve.
  const p = points.length < 3 ? points : points.flatMap((q, i) => i === points.length - 1 ? [q] : [0, 1, 2].map((s) => {
    const u = s / 3, a = points[Math.max(0, i - 1)], b = points[i + 1], c = points[Math.min(points.length - 1, i + 2)]
    return q.map((v, k) => 0.5 * (2 * v + (b[k] - a[k]) * u + (2 * a[k] - 5 * v + 4 * b[k] - c[k]) * u * u + (3 * v - a[k] - 3 * b[k] + c[k]) * u ** 3)).map((v, k) => k === 3 ? Math.max(v, Math.min(q[3], b[3])) : v)
  }))
  return p.length === 2 ? caps(p[0], p[1], p[0][3], p[1][3]) : blend(k, ...p.slice(1).map((q, i) => caps(p[i], q, p[i][3], q[3])))
}
export const slab = (axis, from, to) => axis === 0 ? (x) => Math.max(from - x, x - to) : axis === 1 ? (_x, y) => Math.max(from - y, y - to) : (_x, _y, z) => Math.max(from - z, z - to)
/** The part of a body's own skin inside `where`, in another colour. */
export const patch = (base, where) => Object.assign((x, y, z) => Math.max(base(x, y, z), where(x, y, z)), { base, where })

// Colours the part of a mesh inside `where`. Edges near the line are halved first, down to
// `edge`, and then cut where they cross it, so that the line follows the shape.
function colour(mesh, where, edge, label) {
  const at = mesh.positions.slice(); let faces = []
  for (let i = 0; i < mesh.indices.length; i += 3) faces.push([mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2], mesh.labels[i / 3]])
  const w = [], value = (i) => w[i] ??= where(at[i * 3], at[i * 3 + 1], at[i * 3 + 2]), key = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a
  const add = (a, b, t) => at.push(...[0, 1, 2].map((k) => at[a * 3 + k] + (at[b * 3 + k] - at[a * 3 + k]) * t)) / 3 - 1
  for (let round = 0; round < 12; round++) {
    const mids = new Map(), mid = (a, b) => {
      const id = key(a, b); if (mids.has(id)) return mids.get(id)
      const long = Math.hypot(at[a * 3] - at[b * 3], at[a * 3 + 1] - at[b * 3 + 1], at[a * 3 + 2] - at[b * 3 + 2]); let made = -1
      if (long > edge && Math.min(Math.abs(value(a)), Math.abs(value(b)), Math.abs(where((at[a * 3] + at[b * 3]) / 2, (at[a * 3 + 1] + at[b * 3 + 1]) / 2, (at[a * 3 + 2] + at[b * 3 + 2]) / 2))) < long * 0.6) made = add(a, b, 0.5)
      mids.set(id, made); return made
    }
    const next = []; let split = false
    for (const [a, b, c, l] of faces) {
      const m = [mid(a, b), mid(b, c), mid(c, a)], n = m.filter((v) => v >= 0).length; if (n) split = true
      if (!n) next.push([a, b, c, l])
      else if (n === 3) next.push([a, m[0], m[2], l], [m[0], b, m[1], l], [m[2], m[1], c, l], [m[0], m[1], m[2], l])
      else { const v = [a, b, c], k = n === 1 ? m.findIndex((x) => x >= 0) : (m.findIndex((x) => x < 0) + 1) % 3, [p, q, r] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], x = m[k], y = m[(k + 1) % 3]
        if (n === 1) next.push([p, x, r, l], [x, q, r, l]); else next.push([p, x, r, l], [x, q, y, l], [x, y, r, l]) }
    }
    faces = next; if (!split) break
  }
  // A crossing close to a corner uses the corner.
  for (const [a, b, c] of faces) for (const [p, q] of [[a, b], [b, c], [c, a]]) if (value(p) * value(q) < 0) { const t = w[p] / (w[p] - w[q]); if (t < 0.15) w[p] = 0; else if (t > 0.85) w[q] = 0 }
  const cuts = new Map(), cross = (a, b) => { const id = key(a, b); if (!cuts.has(id)) cuts.set(id, add(a, b, w[a] / (w[a] - w[b]))); return cuts.get(id) }
  const out = { positions: at, indices: [], labels: [] }, put = (a, b, c, l) => { out.indices.push(a, b, c); out.labels.push(l) }
  for (const [a, b, c, l] of faces) {
    const v = [a, b, c], s = v.map((i) => Math.sign(value(i))), sum = s[0] + s[1] + s[2]
    if (!s.includes(1) || !s.includes(-1)) { put(a, b, c, s.includes(-1) || sum === 0 && where(...[0, 1, 2].map((k) => (at[a * 3 + k] + at[b * 3 + k] + at[c * 3 + k]) / 3)) < 0 ? label : l); continue }
    const zero = s.indexOf(0), k = zero >= 0 ? zero : s.indexOf(-Math.sign(sum)), [p, q, r] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], of = (i) => w[i] < 0 ? label : l
    if (zero >= 0) { const x = cross(q, r); put(p, q, x, of(q)); put(p, x, r, of(r)) }
    else { const x = cross(p, q), y = cross(p, r); put(p, x, y, of(p)); put(x, q, r, of(q)); put(x, r, y, of(q)) }
  }
  return out
}
function only(mesh, label) {
  const out = { positions: [], normals: [], indices: [] }, ids = new Map()
  mesh.labels.forEach((l, i) => { if (l === label) for (const v of mesh.indices.slice(i * 3, i * 3 + 3)) {
    if (!ids.has(v)) { ids.set(v, ids.size); out.positions.push(...mesh.positions.slice(v * 3, v * 3 + 3)); out.normals.push(...mesh.normals.slice(v * 3, v * 3 + 3)) }
    out.indices.push(ids.get(v))
  } })
  return out
}

/** Meshes every part with the patches on its skin, then loosens all alike until the model fits `budget` triangles. */
export const meshes = (parts, budget) => meshesWith(solid, (mesh) => mesh, parts, budget)
/** The same with another way to mesh a field, and a last touch for each part. */
export function meshesWith(solid, finish, parts, budget) {
  const owner = parts.map(({ f }, i) => f.base ? parts.findIndex((p) => p.f === f.base) : i)
  const raw = parts.map(({ f, lo, hi, cell, slack }, i) => {
    if (owner[i] !== i) return null
    let mesh = solid(f, lo, hi, cell)
    const mine = parts.map((_, k) => k).filter((k) => k !== i && owner[k] === i)
    if (!mine.length) return mesh
    mesh = simplify(mesh, f, slack * 0.7); mesh = { ...mesh, labels: Array(mesh.indices.length / 3).fill(i) }
    for (const k of mine) mesh = colour(mesh, parts[k].f.where, parts[k].cell, k)
    return mesh
  })
  let made, loose = 1
  for (;;) {
    made = parts.map(({ f, slack }, i) => raw[i] && simplify(raw[i], f, slack * loose))
    if (made.reduce((sum, mesh) => sum + (mesh ? mesh.indices.length / 3 : 0), 0) <= budget || loose > 12) break
    loose *= 1.5
  }
  return parts.map((_, i) => finish(made[owner[i]].labels ? only(made[owner[i]], i) : made[i]))
}
