const len = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);
const rbox = (c, h, r) => (x, y, z) => {
  const a = Math.abs(x - c[0]) - h[0] + r, b = Math.abs(y - c[1]) - h[1] + r, d = Math.abs(z - c[2]) - h[2] + r;
  return len(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0) - r;
};
const ell = (c, r) => (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2];
  const k0 = len(a, b, d), k1 = len(a / r[0], b / r[1], d / r[2]);
  return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
};
const caps = (a, b, ra, rb = ra) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = u[0] ** 2 + u[1] ** 2 + u[2] ** 2;
  return (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]];
    const t = Math.max(0, Math.min(1, (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / l));
    return len(p[0] - u[0] * t, p[1] - u[1] * t, p[2] - u[2] * t) - ra - (rb - ra) * t;
  };
};
const blend = (k, ...f) => (x, y, z) => {
  let d = f[0](x, y, z);
  for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k);
  return d;
};
const cut = (k, f, ...by) => (x, y, z) => {
  let d = f(x, y, z);
  for (const b of by) d = smax(d, b(x, y, z), k);
  return d;
};
const grow = (f, r) => (x, y, z) => f(x, y, z) - r;
function solid(f, lo, hi, cell) {
  lo = lo.map((v2) => v2 - 2.5 * cell - 0.02);
  hi = hi.map((v2) => v2 + 2.5 * cell + 0.02);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const ids = new Int32Array(v.length).fill(-1), positions = [], normals = [], indices = [];
  const e = cell * 0.2;
  const g = [0, 0, 0];
  const grad = (x, y, z) => {
    g[0] = f(x + e, y, z) - f(x - e, y, z);
    g[1] = f(x, y + e, z) - f(x, y - e, z);
    g[2] = f(x, y, z + e) - f(x, y, z - e);
    const l = len(g[0], g[1], g[2]) || 1;
    const slope = l / (2 * e);
    g[0] /= l;
    g[1] /= l;
    g[2] /= l;
    return slope;
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0;
    for (let a = 0; a < 3; a++) for (let q = 0; q < 4; q++) {
      const o = [0, 0, 0];
      o[(a + 1) % 3] = q & 1;
      o[(a + 2) % 3] = q >> 1;
      const p = o.slice();
      p[a] = 1;
      const s = v[at(i + o[0], j + o[1], k + o[2])], t = v[at(i + p[0], j + p[1], k + p[2])];
      if (s < 0 === t < 0) continue;
      const m = s / (s - t);
      o[a] = m;
      x += o[0];
      y += o[1];
      z += o[2];
      c++;
    }
    if (!c) continue;
    let px = lo[0] + (i + x / c) * cell, py = lo[1] + (j + y / c) * cell, pz = lo[2] + (k + z / c) * cell;
    for (let r = 0; r < 3; r++) {
      const s = grad(px, py, pz);
      const d = Math.max(-cell * 0.5, Math.min(cell * 0.5, f(px, py, pz) / Math.max(s, 0.4)));
      px -= g[0] * d;
      py -= g[1] * d;
      pz -= g[2] * d;
    }
    grad(px, py, pz);
    ids[at(i, j, k)] = positions.length / 3;
    positions.push(px, py, pz);
    normals.push(g[0], g[1], g[2]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let a = 0; a < 3; a++) {
    const o = [i, j, k];
    o[a]++;
    const s = v[at(i, j, k)] < 0, t = v[at(o[0], o[1], o[2])] < 0;
    if (s === t) continue;
    const u = [0, 0, 0], w = [0, 0, 0];
    u[(a + 1) % 3] = 1;
    w[(a + 2) % 3] = 1;
    const A = ids[at(i, j, k)], B = ids[at(i - u[0], j - u[1], k - u[2])], C = ids[at(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])], D = ids[at(i - w[0], j - w[1], k - w[2])];
    if (s) indices.push(A, B, C, A, C, D);
    else indices.push(A, C, B, A, D, C);
  }
  return { positions, normals, indices };
}
function turned(c, profile, seg = 28, sub = 5) {
  const out = { positions: [], normals: [], indices: [] }, pts = [];
  const g = (i) => profile[Math.max(0, Math.min(profile.length - 1, i))];
  for (let i = 0; i < profile.length - 1; i++) for (let q = 0; q < sub; q++) {
    const u = q / sub, m = (k) => {
      const [a, b, d, e] = [g(i - 1)[k], g(i)[k], g(i + 1)[k], g(i + 2)[k]];
      return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u ** 3);
    };
    pts.push([Math.max(0, m(0)), m(1)]);
  }
  pts.push(profile.at(-1));
  pts.forEach(([r, y], i) => {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = len(dr, dy) || 1;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      out.positions.push(c[0] + x * r, c[1] + y, c[2] + z * r);
      out.normals.push(x * dy / l, -dr / l, z * dy / l);
      if (i && s < seg) {
        const b = i * (seg + 1) + s, w = b - seg - 1;
        out.indices.push(w, b, b + 1, w, b + 1, w + 1);
      }
    }
  });
  return out;
}
export {
  blend,
  caps,
  cut,
  ell,
  grow,
  rbox,
  smax,
  smin,
  solid,
  turned
};

/** Merge vertices while the surface moves less than `slack` metres. Normals come from the field, or are blended with the colours when there is none. */
export function simplify({ positions: p, indices, normals, colors, labels }, f, slack) {
  const own = f ? null : { n: Float64Array.from(normals), c: Float64Array.from(colors) }
  const n = p.length / 3, at = Float64Array.from(p), q = new Float64Array(n * 10), faces = [], around = Array.from({ length: n }, () => new Set()), stamp = new Uint32Array(n), alive = new Uint8Array(n).fill(1)
  const plane = (a, b, c, out) => {
    const ux = at[b * 3] - at[a * 3], uy = at[b * 3 + 1] - at[a * 3 + 1], uz = at[b * 3 + 2] - at[a * 3 + 2], vx = at[c * 3] - at[a * 3], vy = at[c * 3 + 1] - at[a * 3 + 1], vz = at[c * 3 + 2] - at[a * 3 + 2]
    out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx; const l = Math.hypot(out[0], out[1], out[2]); if (l) { out[0] /= l; out[1] /= l; out[2] /= l } return l
  }
  const m = [0, 0, 0], w = [0, 0, 0]
  for (let i = 0; i < indices.length; i += 3) {
    const t = [indices[i], indices[i + 1], indices[i + 2]]; if (labels) t.label = labels[i / 3]; if (!plane(...t, m)) continue
    const d = -(m[0] * at[t[0] * 3] + m[1] * at[t[0] * 3 + 1] + m[2] * at[t[0] * 3 + 2]), k = [m[0] * m[0], m[0] * m[1], m[0] * m[2], m[0] * d, m[1] * m[1], m[1] * m[2], m[1] * d, m[2] * m[2], m[2] * d, d * d]
    for (const v of t) { around[v].add(faces.length); for (let j = 0; j < 10; j++) q[v * 10 + j] += k[j] }
    faces.push(t)
  }
  // The line between two colours holds its course: moving off it costs as much as leaving the surface.
  if (labels) {
    const seen = new Map()
    for (const t of faces) for (let i = 0; i < 3; i++) {
      const a = t[i], b = t[(i + 1) % 3], key = Math.min(a, b) * n + Math.max(a, b), other = seen.get(key)
      if (!other) { seen.set(key, t); continue }
      if (other.label === t.label) continue
      plane(...t, m)
      const e = [0, 1, 2].map(k => at[b * 3 + k] - at[a * 3 + k]), l = Math.hypot(...e) || 1, u = [m[1] * e[2] - m[2] * e[1], m[2] * e[0] - m[0] * e[2], m[0] * e[1] - m[1] * e[0]].map(v => v / l)
      const d = -(u[0] * at[a * 3] + u[1] * at[a * 3 + 1] + u[2] * at[a * 3 + 2]), k = [u[0] * u[0], u[0] * u[1], u[0] * u[2], u[0] * d, u[1] * u[1], u[1] * u[2], u[1] * d, u[2] * u[2], u[2] * d, d * d]
      for (const v of [a, b]) for (let j = 0; j < 10; j++) q[v * 10 + j] += k[j]
    }
  }
  const heap = []
  const push = e => { let i = heap.push(e) - 1; while (i) { const u = (i - 1) >> 1; if (heap[u].cost <= e.cost) break; heap[i] = heap[u]; i = u } heap[i] = e }
  const pop = () => { const top = heap[0], e = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].cost < heap[c].cost) c++; if (heap[c].cost >= e.cost) break; heap[i] = heap[c]; i = c } heap[i] = e } return top }
  const cost = (a, b, x, y, z) => { let s = 0; const k = j => q[a * 10 + j] + q[b * 10 + j]; s = k(0) * x * x + 2 * k(1) * x * y + 2 * k(2) * x * z + 2 * k(3) * x + k(4) * y * y + 2 * k(5) * y * z + 2 * k(6) * y + k(7) * z * z + 2 * k(8) * z + k(9); return Math.max(0, s) }
  const offer = (a, b) => {
    let best = null
    for (const t of [.5, 0, 1]) { const x = at[a * 3] * (1 - t) + at[b * 3] * t, y = at[a * 3 + 1] * (1 - t) + at[b * 3 + 1] * t, z = at[a * 3 + 2] * (1 - t) + at[b * 3 + 2] * t, c = cost(a, b, x, y, z); if (!best || c < best.cost) best = { cost: c, a, b, x, y, z, sa: stamp[a], sb: stamp[b] } }
    if (best.cost < slack * slack) push(best)
  }
  for (const t of faces) for (let i = 0; i < 3; i++) if (t[i] < t[(i + 1) % 3]) offer(t[i], t[(i + 1) % 3])
  const ring = v => { const s = new Set(); for (const i of around[v]) for (const u of faces[i]) if (u !== v) s.add(u); return s }
  while (heap.length) {
    const e = pop(), { a, b } = e
    if (!alive[a] || !alive[b] || stamp[a] !== e.sa || stamp[b] !== e.sb) continue
    const rb = ring(b); let shared = 0; for (const v of ring(a)) if (rb.has(v)) shared++
    if (shared !== 2) continue
    const old = [at[a * 3], at[a * 3 + 1], at[a * 3 + 2], at[b * 3], at[b * 3 + 1], at[b * 3 + 2]], check = []
    for (const v of [a, b]) for (const i of around[v]) { const t = faces[i]; if (t.includes(a) && t.includes(b)) continue; plane(...t, m); check.push(t, ...m) }
    for (const v of [a, b]) { at[v * 3] = e.x; at[v * 3 + 1] = e.y; at[v * 3 + 2] = e.z }
    let ok = true
    for (let i = 0; ok && i < check.length; i += 4) { const l = plane(...check[i], w); ok = l > 1e-9 && w[0] * check[i + 1] + w[1] * check[i + 2] + w[2] * check[i + 3] > .6 }
    if (!ok) { for (let k = 0; k < 3; k++) { at[a * 3 + k] = old[k]; at[b * 3 + k] = old[k + 3] } continue }
    for (const i of around[b]) { const t = faces[i]; if (t.includes(a)) { for (const v of t) if (v !== b) around[v].delete(i); faces[i] = null } else { t[t.indexOf(b)] = a; around[a].add(i) } }
    if (own) for (const [list, w] of [[own.n, 3], [own.c, 3]]) for (let k = 0; k < w; k++) list[a * w + k] = (list[a * w + k] + list[b * w + k]) / 2
    around[b].clear(); alive[b] = 0; stamp[a]++; for (let j = 0; j < 10; j++) q[a * 10 + j] += q[b * 10 + j]
    for (const v of ring(a)) offer(a, v)
  }
  const ids = new Int32Array(n).fill(-1), out = { positions: [], normals: [], indices: [], colors: [], ...(labels && { labels: [] }) }, h = .0006
  for (const t of faces) if (t) for (const v of (labels && out.labels.push(t.label), t)) {
    if (ids[v] < 0) {
      ids[v] = out.positions.length / 3; const x = at[v * 3], y = at[v * 3 + 1], z = at[v * 3 + 2]
      const g = own ? [own.n[v * 3], own.n[v * 3 + 1], own.n[v * 3 + 2]] : [f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)], l = Math.hypot(...g) || 1
      out.positions.push(x, y, z); out.normals.push(...g.map(c => c / l)); if (own) out.colors.push(own.c[v * 3], own.c[v * 3 + 1], own.c[v * 3 + 2])
    }
    out.indices.push(ids[v])
  }
  return out
}
export const lean = (f, lo, hi, cell, slack) => simplify(solid(f, lo, hi, cell), f, slack)
