// Melts block models into smooth ones without touching their design: every face is divided where
// it has to bend and drawn onto the softened skin of the whole item. Colours, moving parts, cells
// and rigs stay as they are. node scripts/soft/melt.mjs [name...]
import { pack } from './pack.mjs'
import { boxOf, read } from './read.mjs'
import { rider, singer } from './stars.mjs'

const key = (p) => p.map((v) => Math.round(v * 2e4)).join()

/** Pieces whose boxes touch belong to one item. */
function clusters(pieces) {
  const spans = pieces.map(({ faces }) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const f of faces) for (const p of f) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]) } return { lo, hi } })
  const parent = pieces.map((_, i) => i), find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  for (let i = 0; i < pieces.length; i++) for (let j = 0; j < i; j++) if ([0, 1, 2].every((k) => spans[i].lo[k] < spans[j].hi[k] + 0.002 && spans[j].lo[k] < spans[i].hi[k] + 0.002)) parent[find(i)] = find(j)
  const groups = new Map()
  pieces.forEach((piece, i) => { const root = find(i); groups.set(root, [...(groups.get(root) ?? []), { piece, ...spans[i] }]) })
  return [...groups.values()].map((list) => ({ pieces: list.map((l) => l.piece), lo: [0, 1, 2].map((k) => Math.min(...list.map((l) => l.lo[k]))), hi: [0, 1, 2].map((k) => Math.max(...list.map((l) => l.hi[k]))) }))
}

/** How full space is round an item, softened at several widths. */
function field({ pieces, lo, hi }, grid) {
  const size = Math.max(...hi.map((v, k) => v - lo[k])), h = size / grid, pad = 10
  const from = lo.map((v) => v - pad * h), n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + pad * 2), [nx, ny, nz] = n
  const full = new Float32Array(nx * ny * nz), hits = Array.from({ length: nx * ny }, () => [])
  for (const { faces } of pieces) for (const [a, b, c] of faces) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area) < 1e-12) continue
    const span = (k) => [Math.max(0, Math.floor((Math.min(a[k], b[k], c[k]) - from[k]) / h - 1)), Math.min(n[k] - 1, Math.ceil((Math.max(a[k], b[k], c[k]) - from[k]) / h))], [x0, x1] = span(0), [y0, y1] = span(1)
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      // Off the lattice a little, so that a ray never runs along an edge.
      const x = from[0] + (i + 0.5013) * h, y = from[1] + (j + 0.4987) * h
      const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area, v = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area, w = 1 - u - v
      if (u >= 0 && v >= 0 && w >= 0) hits[j * nx + i].push([(u * a[2] + v * b[2] + w * c[2] - from[2]) / h, area > 0 ? -1 : 1])
    }
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const list = hits[j * nx + i].sort((p, q) => p[0] - q[0]); let depth = 0
    list.forEach(([z, sign], m) => { depth += sign; const next = list[m + 1]?.[0]; if (depth <= 0 || next === undefined) return
      for (let k = Math.floor(z); k <= Math.min(nz - 1, Math.floor(next)); k++) full[i + nx * (j + ny * k)] += Math.max(0, Math.min(next, k + 1) - Math.max(z, k)) })
  }
  for (let i = 0; i < full.length; i++) if (full[i] > 1) full[i] = 1
  const step = [1, nx, nx * ny], blur = (src, r) => {
    let at = src
    for (let axis = 0; axis < 3; axis++) for (let pass = 0; pass < 2; pass++) {
      const out = new Float32Array(at.length), s = step[axis], m = n[axis], w = 2 * r + 1
      for (let q = 0; q < at.length; q++) {
        if (Math.floor(q / s) % m) continue
        let sum = 0; for (let t = 0; t <= r && t < m; t++) sum += at[q + t * s]
        for (let t = 0; t < m; t++) { out[q + t * s] = sum / w; if (t + r + 1 < m) sum += at[q + (t + r + 1) * s]; if (t - r >= 0) sum -= at[q + (t - r) * s] }
      }
      at = out
    }
    return at
  }
  // Two box passes of radius r spread by about sqrt((w*w - 1) / 6).
  const levels = [1, 2, 3, 5, 8].map((r) => ({ sigma: Math.sqrt(((2 * r + 1) ** 2 - 1) / 6) * h, data: blur(full, r) }))
  const sample = (data, p) => {
    const g = [0, 1, 2].map((k) => Math.max(0, Math.min(n[k] - 1.001, (p[k] - from[k]) / h - 0.5))), b = g.map(Math.floor), [u, v, w] = g.map((q, k) => q - b[k]), o = b[0] + nx * (b[1] + ny * b[2]), z = nx * ny
    const l = (q) => (data[q] * (1 - u) + data[q + 1] * u) * (1 - v) + (data[q + nx] * (1 - u) + data[q + nx + 1] * u) * v
    return l(o) * (1 - w) + l(o + z) * w
  }
  return { h, size, full, levels, sample }
}

/** A small square patch, such as an eye or a spot, is drawn as a round one. */
function rounded(piece, size) {
  const box = piece.faces.length < 40 && boxOf(piece); if (!box) return piece
  const order = [0, 1, 2].sort((a, b) => box.half[a] - box.half[b]), [t, u, v] = order.map((k) => ({ axis: box.axes[k], half: box.half[k] }))
  if (v.half * 2 > size * 0.3 || v.half > u.half * 1.7 || t.half > u.half * 0.9) return piece
  const sides = 14, at = (a, side, r = 1) => box.centre.map((c, k) => c + side * t.half * t.axis[k] + r * Math.cos(a) * u.half * u.axis[k] * 1.06 + r * Math.sin(a) * v.half * v.axis[k] * 1.06), faces = []
  const hand = u.axis[0] * (v.axis[1] * t.axis[2] - v.axis[2] * t.axis[1]) + u.axis[1] * (v.axis[2] * t.axis[0] - v.axis[0] * t.axis[2]) + u.axis[2] * (v.axis[0] * t.axis[1] - v.axis[1] * t.axis[0])
  const add = (a, b, c) => faces.push(hand > 0 ? [a, b, c] : [a, c, b])
  for (let i = 0; i < sides; i++) {
    const a = i / sides * Math.PI * 2, b = (i + 1) % sides / sides * Math.PI * 2
    add(at(0, 1, 0), at(a, 1), at(b, 1)); add(at(0, -1, 0), at(b, -1), at(a, -1))
    add(at(a, -1), at(b, -1), at(b, 1)); add(at(a, -1), at(b, 1), at(a, 1))
  }
  return { ...piece, faces, from: faces.map(() => piece.from[0]), paint: piece.paint && faces.map(() => piece.paint[0]) }
}

function melt(cluster, { grid = 56, soft = 0.3, most = 0.075, iso = 0.46, fine = 0.011, duck = false }) {
  const reach = Math.max(...cluster.hi.map((v, k) => v - cluster.lo[k]))
  cluster.pieces = cluster.pieces.map((piece) => rounded(piece, reach))
  const f = field(cluster, grid), points = [], ids = new Map(), faces = []
  const id = (p) => { const k = key(p); if (!ids.has(k)) ids.set(k, points.push(p) - 1); return ids.get(k) }
  cluster.pieces.forEach((piece, owner) => { piece.faces.forEach((t, i) => faces.push([...t.map(id), owner, i])) })
  const flat = (a, b, c) => { const u = points[b].map((v, k) => v - points[a][k]), w = points[c].map((v, k) => v - points[a][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map((v) => v / l) }
  // How thick the item is under each corner: thin fins and blades stay as thin as they were.
  const thick = [], under = (p, n) => { let t = f.h * 0.6; while (t < f.size * 0.3 && f.sample(f.full, p.map((v, k) => v - n[k] * t)) > 0.45) t += f.h * 0.5; return t }
  for (const [a, b, c] of faces) { const n = flat(a, b, c), mid = [0, 1, 2].map((k) => (points[a][k] + points[b][k] + points[c][k]) / 3); for (const v of [a, b, c]) { const p = points[v].map((q, k) => q * 0.8 + mid[k] * 0.2); thick[v] = Math.min(thick[v] ?? 1e9, under(p, n)) } }
  // A trim thinner than the field can see keeps its own shape: only round and plump pieces melt.
  let room = 0, area = 0
  for (const [a, b, c] of faces) { const n = flat(a, b, c), u = points[b].map((v, k) => v - points[a][k]), w = points[c].map((v, k) => v - points[a][k]), s = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; area += s; room += s * (n[0] * points[a][0] + n[1] * points[a][1] + n[2] * points[a][2]) / 3 }
  const thin = cluster.pieces.length === 1 && 2 * Math.abs(room) / area < f.h * 1.5
  const made = []
  const place = (v) => {
    if (made[v]) return made[v]
    if (thin) return made[v] = { p: points[v], n: undefined }
    const sigma = Math.min(thick[v] * soft, f.size * most), top = f.levels.findIndex((l) => l.sigma >= sigma), hi = f.levels[top < 0 ? f.levels.length - 1 : top], lo = f.levels[Math.max(0, (top < 0 ? f.levels.length : top) - 1)]
    const t = hi === lo ? 1 : Math.max(0, Math.min(1, (sigma - lo.sigma) / (hi.sigma - lo.sigma))), wide = lo.sigma * (1 - t) + hi.sigma * t
    const at = (p) => f.sample(lo.data, p) * (1 - t) + f.sample(hi.data, p) * t, e = f.h * 0.7
    let p = points[v].slice(), n = [0, 0, 0], slope = 0, buried = false
    for (let round = 0; round < 7; round++) {
      n = [0, 1, 2].map((k) => { const a = p.slice(), b = p.slice(); a[k] -= e; b[k] += e; return at(a) - at(b) }); slope = Math.hypot(...n); if (slope < 0.02) break
      n = n.map((q) => q / slope)
      if (!round && duck) buried = f.sample(f.full, p.map((q, k) => q + n[k] * f.h * 1.6)) > 0.6
      const move = Math.max(-0.8, Math.min(0.8, (at(p) - iso) / Math.max(0.12, slope / (2 * e) * wide))) * wide
      p = p.map((q, k) => q + n[k] * move)
    }
    const far = Math.hypot(...p.map((q, k) => q - points[v][k])), limit = Math.max(wide * 2.1, f.h)
    // Corners buried inside the item, where nothing shows, stay put.
    if (slope < 0.02) return made[v] = { p: points[v], n: undefined }
    if (far > limit) p = p.map((q, k) => points[v][k] + (q - points[v][k]) * limit / far)
    // What another piece covers ducks under it, so two colours never fight for one skin.
    if (buried) p = p.map((q, k) => q - n[k] * f.size * 0.016)
    return made[v] = { p, n }
  }
  let live = faces
  for (let round = 0; round < 5; round++) {
    const mids = new Map(); let split = false
    const mid = (a, b) => {
      const k = Math.min(a, b) + ',' + Math.max(a, b); if (mids.has(k)) return mids.get(k)
      let m = -1; const long = Math.hypot(...points[a].map((v, q) => v - points[b][q]))
      if (long > f.size * 0.045) {
        const p = points[a].map((v, q) => (v + points[b][q]) / 2), had = ids.get(key(p)), v = had ?? id(p); if (had === undefined) thick[v] = Math.min(thick[a], thick[b]) === thick[a] ? Math.max(thick[a], (thick[a] + thick[b]) / 2) : (thick[a] + thick[b]) / 2
        const x = place(a), y = place(b), z = place(v), off = Math.hypot(...z.p.map((q, i) => q - (x.p[i] + y.p[i]) / 2))
        const bend = x.n && y.n ? x.n[0] * y.n[0] + x.n[1] * y.n[1] + x.n[2] * y.n[2] : 1
        if (off > f.size * fine || (bend < 0.55 && long > f.size * 0.09)) m = v
      }
      mids.set(k, m); return m
    }
    const next = []
    for (const [a, b, c, o, s] of live) {
      const m = [mid(a, b), mid(b, c), mid(c, a)], n = m.filter((v) => v >= 0).length; if (n) split = true
      const add = (...t) => next.push([...t, o, s])
      if (!n) add(a, b, c)
      else if (n === 3) { add(a, m[0], m[2]); add(m[0], b, m[1]); add(m[2], m[1], c); add(m[0], m[1], m[2]) }
      else { const v = [a, b, c], k = n === 1 ? m.findIndex((x) => x >= 0) : (m.findIndex((x) => x < 0) + 1) % 3, [p, q, r] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], x = m[k], y = m[(k + 1) % 3]
        if (n === 1) { add(p, x, r); add(x, q, r) } else { add(p, x, r); add(x, q, y); add(x, y, r) } }
    }
    live = next; if (!split) break
  }
  // Small pieces lie on big ones: a spot, an eye, an ear's lining.
  const bulk = cluster.pieces.map(({ faces }) => [0, 1, 2].reduce((m, k) => { const all = faces.flat().map((q) => q[k]); return m * (Math.max(...all) - Math.min(...all) + 1e-4) }, 1)), top = Math.max(...bulk)
  const lift = bulk.map((v) => f.size * 0.0035 * Math.min(2.2, Math.log10(top / v)))
  return { live, place, flat, lift }
}

/** Melts one model. Every surface lists the source triangle each new triangle came from. */
export function meltModel(from, to, options = {}) {
  const { doc, nodes } = read(from), names = (doc.materials ?? []).map((m, i) => m.name ?? `m${i}`)
  const out = nodes.map((node) => {
    // People wear the square build; only what they ride is melted.
    if (options.people?.[node.name]) return { name: node.name, at: node.translation, children: node.children, surfaces: options.people[node.name] }
    // Surfaces keep the order of the source, so that rigs can still name them by number.
    const surfaces = new Map(node.pieces.map((p) => [p.primitive, { material: names[p.material] ?? 'plain', source: p.primitive, positions: [], normals: [], indices: [], from: [], ...(p.paint && { colors: [] }) }]).sort((a, b) => a[0] - b[0]))
    for (const cluster of (options.alone ? node.pieces.map((p) => clusters([p])[0]) : clusters(node.pieces))) {
      const { live, place, flat, lift } = melt(cluster, options), seen = new Map()
      for (const [a, b, c, owner, source] of live) {
        const piece = cluster.pieces[owner], s = surfaces.get(piece.primitive), paint = piece.paint?.[source].map((v) => Math.round(v))
        const face = flat(a, b, c), tri = [a, b, c].map((v) => {
          const { p, n } = place(v), use = n && n[0] * face[0] + n[1] * face[1] + n[2] * face[2] > -0.2 ? n : face, k = `${owner},${v},${paint ?? ''},${use === n ? '' : face.map((q) => q.toFixed(1))}`
          if (!seen.has(k)) { seen.set(k, s.positions.push(...(n ? p.map((q, i) => q + n[i] * lift[owner]) : p)) / 3 - 1); s.normals.push(...use); if (paint) s.colors.push(...paint) }
          return seen.get(k)
        })
        const [x, y, z] = tri; if (x === y || y === z || x === z) continue
        s.indices.push(...tri); s.from.push(piece.from[source])
      }
    }
    return { name: node.name, at: node.translation, children: node.children, surfaces: [...surfaces.values()] }
  })
  const materials = Object.fromEntries((doc.materials ?? []).map((m, i) => [names[i], m]))
  pack(to, out, Object.keys(materials).length ? materials : { plain: {} }, 'scripts/soft/melt.mjs')
  return out
}

const models = {
  rider: ['club/ninja-lead.glb', 'club/soft/ninja-lead.glb', { grid: 36, alone: true, soft: 0.42, most: 0.16, fine: 0.03, people: rider() }],
  singer: ['concert/singer.glb', 'concert/soft/singer.glb', { people: singer() }],
}
if (process.argv[1]?.endsWith('melt.mjs')) for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(models)) { const t = Date.now(); meltModel(...models[name]); console.log(name, Date.now() - t, 'ms') }
