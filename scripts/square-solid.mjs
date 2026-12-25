// The people's bodies as distance fields: cut from planes that run into each other over a slope, square but one body.
// Scenery and things use smooth-solid.mjs.
import { crisp } from '../src/squareShapes.ts'
import { simplify } from './smooth-solid.mjs'

const len = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
const half = Math.SQRT1_2;
/** The nearer of two solids, with the step between them filled by a round slope. */
const smin = (a, b, k) => { const h = Math.max(k * 1.5 - Math.abs(a - b), 0) / (k * 1.5); return Math.min(a, b) - h * h * h * k * 0.25 };
/** Where three planes meet: a round edge of radius `r` between each two of them, a ball in the corner. */
const meet = (p, q, s, r) => { const a = p + r, b = q + r, c = s + r; return len(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r };
const smax = (a, b, k) => -smin(-a, -b, k);
const rbox = (c, h, r) => {
  const w = Math.min(r, ...h);
  return (x, y, z) => {
    const a = Math.abs(x - c[0]) - h[0], b = Math.abs(y - c[1]) - h[1], d = Math.abs(z - c[2]) - h[2];
    return meet(a, b, d, w);
  };
};
/** A block reaching as far as an egg would, its edges cut well back. */
const ell = (c, r, worn = 0.4) => {
  const [i, j, k] = r.map((v) => 1 / v), xy = 1 / len(i, j), yz = 1 / len(j, k), xz = 1 / len(i, k), xyz = 1 / len(i, j, k);
  return (x, y, z) => {
    x = Math.abs(x - c[0]); y = Math.abs(y - c[1]); z = Math.abs(z - c[2]);
    const a = x * i, b = y * j, d = z * k;
    return Math.max(x - r[0], y - r[1], z - r[2], (a + b - 2 + worn) * xy, (b + d - 2 + worn) * yz, (a + d - 2 + worn) * xz, (a + b + d - 3 + worn * 1.6) * xyz);
  };
};
/** A block of a full size whose sides may lean: `low`, `high`, `fore` and `back` scale its width at the foot, the top, the front (+z)
 * and the rear, and the foot and the top scale its length as well by half as much. `worn` is how far its edges are cut, as a part of the least half size. */
const block = (c, [w, h, d], { low = 1, high = 1, fore = 1, back = 1, worn = 0.2 } = {}) => {
  const [a, b, e] = [w / 2, h / 2, d / 2], k = Math.min(a, b, e) * Math.min(0.9, worn * 1.7);
  const lean = Math.max(Math.abs(1 - low) * a / b, Math.abs(1 - high) * a / b, Math.abs(1 - fore) * a / e, Math.abs(1 - back) * a / e), steep = 1 / Math.sqrt(1 + lean * lean);
  return (x, y, z) => {
    x = Math.abs(x - c[0]); y -= c[1]; z -= c[2];
    const v = Math.max(-1, Math.min(1, y / b)), u = Math.max(-1, Math.min(1, z / e));
    // Broadest a little below the middle, so the sides show two planes.
    const rise = v < 0 ? 1 + (low - 1) * Math.max(0, -v - 0.25) / 0.75 : 1 + (high - 1) * Math.max(0, v - 0.3) / 0.7;
    const run = u > 0 ? 1 + (fore - 1) * u : 1 + (back - 1) * -u;
    const p = (x - a * rise * run) * steep, q = Math.abs(y) - b, r = (Math.abs(z) - e * (1 + (rise - 1) * 0.5)) * steep;
    return meet(p, q, r, k);
  };
};
/** A thin plate w by h, d deep, that faces z: an eye, a cheek, a tooth. Its four corners are round. */
const plate = (c, [w, h, d], round = 0.34) => {
  const r = Math.min(w, h) * round, rim = d * 0.3;
  return (x, y, z) => {
    const a = Math.abs(x - c[0]) - w / 2 + r, b = Math.abs(y - c[1]) - h / 2 + r;
    return meet(len(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r, Math.abs(z - c[2]) - d / 2, -1, rim);
  };
};
/** A square bar from one point to another, its long edges and both ends rounded. */
const caps = (a, b, ra, rb = ra) => {
  let u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = len(...u) || 1e-6;
  u = len(...u) < 1e-6 ? [0, 1, 0] : u.map((v) => v / l);
  const first = Math.abs(u[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0], along = first[0] * u[0] + first[2] * u[2];
  let s = first.map((v, i) => v - u[i] * along);
  const sl = len(...s);
  s = s.map((v) => v / sl);
  const t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
  const slant = 1 / Math.sqrt(1 + ((rb - ra) / l) ** 2);
  return (x, y, z) => {
    x -= a[0]; y -= a[1]; z -= a[2];
    const h = x * u[0] + y * u[1] + z * u[2], p = Math.abs(x * s[0] + y * s[1] + z * s[2]), q = Math.abs(x * t[0] + y * t[1] + z * t[2]);
    const r = ra + (rb - ra) * Math.max(0, Math.min(1, h / l)), out = Math.max(-h - ra * 0.72, h - l - rb * 0.72);
    return meet((p - r) * slant, (q - r) * slant, out, r * 0.45);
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
  const e = cell * 0.01;
  const g = [0, 0, 0];
  const grad = (x, y, z) => {
    g[0] = f(x + e, y, z) - f(x - e, y, z);
    g[1] = f(x, y + e, z) - f(x, y - e, z);
    g[2] = f(x, y, z + e) - f(x, y, z - e);
    const l = len(g[0], g[1], g[2]) || 1;
    g[0] /= l;
    g[1] /= l;
    g[2] /= l;
  };
  // One corner for each cell the surface runs through, put where the planes around it meet, so
  // that an edge comes out as an edge.
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const hits = [];
    for (let a = 0; a < 3; a++) for (let q = 0; q < 4; q++) {
      const o = [0, 0, 0];
      o[(a + 1) % 3] = q & 1;
      o[(a + 2) % 3] = q >> 1;
      const p = o.slice();
      p[a] = 1;
      let s = v[at(i + o[0], j + o[1], k + o[2])], t = v[at(i + p[0], j + p[1], k + p[2])];
      if (s < 0 === t < 0) continue;
      const c = [lo[0] + (i + o[0]) * cell, lo[1] + (j + o[1]) * cell, lo[2] + (k + o[2]) * cell], from = c[a];
      let m0 = 0, m1 = 1, m = s / (s - t);
      for (let r = 0; r < 7; r++) {
        c[a] = from + m * cell;
        const w = f(c[0], c[1], c[2]);
        if (w < 0 === s < 0) { m0 = m; s = w } else { m1 = m; t = w }
        m = r % 2 ? (m0 + m1) / 2 : m0 + (m1 - m0) * s / (s - t || 1);
      }
      c[a] = from + m * cell;
      grad(c[0], c[1], c[2]);
      hits.push([...c, ...g]);
    }
    if (!hits.length) continue;
    const mid = [0, 1, 2].map((q) => hits.reduce((sum, h) => sum + h[q], 0) / hits.length), pull = 0.03;
    let A = pull, B = 0, C = 0, D = pull, E = 0, F = pull, X = 0, Y = 0, Z = 0;
    for (const [x, y, z, p, q, r] of hits) {
      const d = p * (x - mid[0]) + q * (y - mid[1]) + r * (z - mid[2]);
      A += p * p; B += p * q; C += p * r; D += q * q; E += q * r; F += r * r; X += p * d; Y += q * d; Z += r * d;
    }
    const c0 = D * F - E * E, c1 = C * E - B * F, c2 = B * E - C * D, det = A * c0 + B * c1 + C * c2;
    const move = [(c0 * X + c1 * Y + c2 * Z) / det, (c1 * X + (A * F - C * C) * Y + (B * C - A * E) * Z) / det, (c2 * X + (B * C - A * E) * Y + (A * D - B * B) * Z) / det];
    const base = [lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell], point = mid.map((w, q) => Math.max(base[q] - cell * 0.1, Math.min(base[q] + cell * 1.1, w + move[q])));
    grad(...point);
    ids[at(i, j, k)] = positions.length / 3;
    positions.push(...point);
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
export { blend, block, caps, cut, ell, grow, plate, rbox, smin, solid }
/** Flat planes and round edges without steps, for a mesh wound as in a model file. */
export const planes = (mesh) => mesh && crisp(mesh, 1)
export const lean = (f, lo, hi, cell, slack) => planes(simplify(solid(f, lo, hi, cell), f, slack))
