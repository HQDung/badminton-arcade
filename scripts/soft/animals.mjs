// The safari's animals as smooth bodies: node scripts/soft/animals.mjs [name ...]
// Sizes and joints are the ones in src/safariParts.ts, so an animal walks, stands and is
// seen just as its blocks did. Animals face +z with their feet on y = 0. Surfaces are named
// "<group> <colour>" and the groups stand 12 m apart along x, as in the Forma models.
import { pack, rgb } from './pack.mjs'
import { blend, caps, cut, ell, meshes, mirror, patch, tube, turnedBy } from './shapes.mjs'

const spread = 12, groups = ['body', 'one', 'two', 'trunk', 'fan'], dark = '#1d1712', gleam = '#ffffff'
const any = (...f) => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)))
const both = (...f) => (x, y, z) => Math.max(...f.map((g) => g(x, y, z)))
// The first point of a skin met on the way from `at` along `way`.
function skin(f, at, way) {
  const p = [...at], l = Math.hypot(...way)
  for (let i = 0; i < 200; i++) { const d = f(...p); if (d < 0.0005) break; for (let k = 0; k < 3; k++) p[k] += way[k] / l * Math.min(d, 0.05) * 0.7 }
  return p
}

function make({ body: [w, h, l], leg: [lh, lw], skull: [sw, sh, sl], rise = 0, lean: ahead = 0, biped, coat, limbs = coat,
  chest = 1, hips = 1, belly = 1, hump = 0, neck = 0.34, muzzle = [0.7, 0.32, 0.16], ears, ear = coat, tail, feet = 'paw', hoof = '#3a2f2a', nose = '#2b2220',
  paint = [], legPaint = [], extra = () => [], eyeAt = [0.12, 0.2], eyeSize = 0.085, bend = 1, noLegs, headTilt = 0 }) {
  const size = Math.max(l, (lh + h) * 0.8), top = lh + h, mid = lh + h / 2, out = []
  const add = (group, hex, f, lo, hi, cell = size / 42, slack = size * 0.0042) => out.push({ group, hex, f, lo, hi, cell, slack })
  const H = [0, top - h * 0.25 + rise, l / 2 + ahead + sl * 0.28]
  // ---- Trunk, neck and head as one skin ----
  const torso = blend(h * 0.35,
    ell([0, mid + h * 0.02, l * 0.2], [w * 0.5 * chest, h * 0.54 * chest, l * 0.31]), ell([0, mid, -l * 0.21], [w * 0.5 * hips, h * 0.52 * hips, l * 0.3]),
    ell([0, mid - h * 0.04, 0], [w * 0.5 * belly, h * 0.48 * belly, l * 0.42]), ...(hump ? [ell([0, top - h * 0.12, l * 0.2], [w * 0.3, hump, l * 0.2])] : []))
  const [mLong, mWide, mDrop] = muzzle
  const cranium = ell([0, H[1], H[2]], [sw * 0.5, sh * 0.5, sl * 0.42])
  const snout = tube(0.02, [0, H[1] - sh * mDrop * 0.6, H[2] + sl * 0.12, sw * mWide * 1.12], [0, H[1] - sh * mDrop, H[2] + sl * mLong - sw * mWide * 0.8, sw * mWide])
  const headRaw = blend(sh * 0.22, cranium, snout), head = headTilt ? turnedBy(headRaw, [headTilt, 0, 0], H) : headRaw
  const neckF = tube(h * 0.2, [0, top - h * 0.42, l * 0.27, h * neck], [0, H[1] - rise * 0.45 - h * 0.02, l * 0.5 + ahead * 0.42 - l * 0.04, (h * neck + sw * 0.36) / 2], [0, H[1] - sh * 0.1, H[2] - sl * 0.12, sw * 0.38])
  const whole = blend(Math.min(sh * 0.3, 0.16), blend(h * 0.22, torso, neckF), head)
  const lo = [-w * 0.62 - 0.04, Math.min(lh * 0.7, lh - 0.05), -l * 0.62], hi = [w * 0.62 + 0.04, Math.max(H[1] + sh * 0.6, top + (hump || 0) + 0.1), H[2] + sl * 1.05]
  const ctx = { w, h, l, lh, lw, sw, sh, sl, top, mid, H, whole, head, torso, neck: neckF, add, size, lo, hi, tipZ: H[2] + sl * mLong, tipY: H[1] - sh * mDrop, any, both }
  add('body', coat, whole, lo, hi)
  for (const [hex, where] of paint.map((p) => p(ctx))) add('body', hex, patch(whole, where), lo, hi, size / 26)
  // ---- Face ----
  const r = sw * eyeSize, e = skin(whole, [sw, H[1] + sh * eyeAt[0], H[2] + sl * eyeAt[1]], [-1, 0, 0])
  add('body', dark, mirror(ell([e[0] - r * 0.25, e[1], e[2]], [r * 0.62, r * 1.05, r])), [-e[0] - r, e[1] - r * 1.2, e[2] - r * 1.2], [e[0] + r, e[1] + r * 1.2, e[2] + r * 1.2], r / 2.6, r * 0.08)
  add('body', gleam, mirror(ell([e[0] + r * 0.28, e[1] + r * 0.42, e[2] + r * 0.32], [r * 0.2, r * 0.3, r * 0.3])), [-e[0] - r, e[1], e[2] - r], [e[0] + r, e[1] + r, e[2] + r], r / 5, r * 0.06)
  if (nose) {
    const n = skin(whole, [0, H[1] - sh * mDrop + sw * mWide * 0.5, H[2] + sl * 2], [0, 0, -1]), q = sw * mWide * 0.42
    add('body', nose, ell([0, n[1], n[2] - q * 0.2], [q, q * 0.66, q * 0.6]), [-q, n[1] - q, n[2] - q], [q, n[1] + q, n[2] + q], q / 3, q * 0.06)
  }
  if (ears) {
    const [kind, tall, wide = tall * 0.6, dx = 0.34, dz = -0.05] = ears, at = [sw * dx, H[1] + sh * 0.36, H[2] + sl * dz]
    const shape = kind === 'round' ? ell([at[0] + wide * 0.2, at[1] + tall * 0.42, at[2]], [wide * 0.5, tall * 0.5, tall * 0.22])
      : kind === 'side' ? turnedBy(ell([at[0] + tall * 0.42, at[1], at[2]], [tall * 0.55, wide * 0.5, tall * 0.16]), [0, 0.25, -0.15], at)
        : turnedBy(blend(0.01, ell([at[0], at[1] + tall * 0.35, at[2]], [wide * 0.5, tall * 0.42, tall * 0.18]), caps([at[0], at[1] + tall * 0.5, at[2]], [at[0], at[1] + tall * 0.95, at[2]], wide * 0.28, 0.008)), [0, 0, kind === 'point' ? -0.22 : -0.5], at)
    const f = mirror(shape), box = [[-at[0] - tall * 1.1, at[1] - tall * 0.6, at[2] - tall * 0.5], [at[0] + tall * 1.1, at[1] + tall * 1.2, at[2] + tall * 0.6]]
    add('body', ear, f, ...box, tall / 9, tall * 0.014)
  }
  // ---- Tail ----
  if (tail) {
    const [points, tint = coat, brush, brushTint = tint] = tail, start = [0, top - h * 0.2, -l * 0.46]
    const p = points.map(([y, z, r0]) => [0, start[1] + y, start[2] + z, r0]), ys = p.map((q) => q[1]), zs = p.map((q) => q[2]), m = Math.max(...p.map((q) => q[3]))
    add('body', tint, tube(0.03, ...p), [-m, Math.min(...ys) - m, Math.min(...zs) - m], [m, Math.max(...ys) + m, Math.max(...zs) + m], Math.max(m / 3, size / 70), size * 0.003)
    if (brush) { const q = p.at(-1); add('body', brushTint, ell([0, q[1] - brush * 0.35, q[2]], [brush * 0.42, brush, brush * 0.42]), [-brush, q[1] - brush * 1.5, q[2] - brush], [brush, q[1] + brush, q[2] + brush], brush / 5, brush * 0.03) }
  }
  // ---- Legs: a full thigh inside the body, a slim shin, a foot ----
  const x = w / 2 - lw / 2
  if (!noLegs) for (const sx of [-1, 1]) for (const sz of biped ? [0] : [-1, 1]) {
    const group = sx * (sz || 1) === 1 ? 'one' : 'two', z = sz * (l / 2 - lw * 0.75), back = sz <= 0, X = sx * x * 0.94, k = bend * lh * (back ? 0.12 : 0.03), r0 = lw * 0.5
    const upper = Math.min(h * 0.36, lh * 0.5 + r0), hip = [X * 0.9, lh + upper * 0.3, z - sz * l * 0.03]
    const shin = feet === 'hoof' ? 0.52 : feet === 'pad' ? 0.86 : 0.7
    const leg = biped
      ? tube(lw, [X, lh + 0.02, 0, r0 * 1.6], [X, lh * 0.52, -k * 0.5, r0 * 0.85], [X, 0.06, 0, r0 * 0.8])
      : blend(lw * 0.5, ell(hip, [r0 * (back ? 1.35 : 1.2), upper, r0 * (back ? 1.9 : 1.5)]),
        tube(lw * 0.4, [X, lh * 0.95, z + (back ? k : 0), r0 * 1.12], [X, lh * 0.48, z - k, r0 * shin * 1.12], [X, Math.min(0.07, lw * 0.4), z, r0 * shin]))
    const pad = feet === 'hoof' ? caps([X, 0.035, z + r0 * 0.12], [X, lw * 0.34, z], r0 * 0.78, r0 * 0.6)
      : feet === 'pad' ? caps([X, 0.03, z], [X, lw * 0.25, z], r0 * 1.02, r0 * 0.9) : ell([X, lw * 0.22, z + r0 * 0.4], [r0 * 0.98, lw * 0.3, r0 * 1.35])
    const flat = (f) => cut(lw * 0.06, f, (_x, y) => -y)
    const lo2 = [X - lw * 1.1, 0, z - lw * 1.2 - k], hi2 = [X + lw * 1.1, lh + upper * 1.4, z + lw * 1.3 + k], cell = Math.max(lw / 7.5, size / 75)
    const joined = feet === 'hoof' ? flat(leg) : flat(blend(lw * 0.2, leg, pad))
    if (feet === 'bird') {
      const claw = (a) => caps([X, 0.03, 0], [X + Math.sin(a) * lw * 1.5, 0.018, Math.cos(a) * lw * 2.1], lw * 0.26, lw * 0.14)
      add(group, limbs, flat(blend(lw * 0.2, leg, claw(0), claw(0.7), claw(-0.7), claw(3.1))), [X - lw * 1.8, 0, -lw * 2.4], [X + lw * 1.8, lh + lw, lw * 2.5], lw / 4.5, lw * 0.05)
    } else add(group, limbs, joined, lo2, hi2, cell, size * 0.0035)
    if (feet === 'hoof') add(group, hoof, flat(pad), [X - lw, 0, z - lw], [X + lw, lw, z + lw], lw / 6, lw * 0.02)
    for (const [hex, where] of legPaint.map((p) => p({ ...ctx, X, z, back }))) add(group, hex, patch(joined, where), lo2, hi2, lw / 3.6)
  }
  extra(ctx)
  return out
}

// ---- Markings ----
// Bands round the body that taper towards the belly and lean with it.
const stripes = (hex, count, width, from, to, y0) => (c) => {
  const step = (to - from) / count
  return [hex, (x, y, z) => { const u = z - from + 0.35 * Math.abs(x) * step * 3 * Math.sin(y * 9), k = Math.round(u / step - 0.5), d = Math.abs(u - (k + 0.5) * step), taper = Math.max(0, Math.min(1, (y - y0) / (c.top - y0))); return k < 0 || k >= count ? 0.1 : Math.max((d - step * width * (0.3 + 0.7 * taper)) * 0.8, (0.16 + 0.12 * (k & 1) - taper) * 0.4) }]
}
// Spots at a jittered grid over the flanks and back.
const spots = (hex, step, r, ring = 0) => (c) => [hex, (x, y, z) => {
  let best = 1
  const v = Math.atan2(x, y - c.mid) * c.w * 0.55, i = Math.round(v / step), j = Math.round(z / step)
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
    const s = Math.sin(a * 12.9 + b * 78.2) * 43758.5, t = s - Math.floor(s), d = Math.hypot(v - (a + (t - 0.5) * 0.5 + (b & 1) * 0.5) * step, z - (b + (t * 7 % 1 - 0.5) * 0.5) * step) - r * (0.75 + 0.5 * t)
    if (d < best) best = d
  }
  return Math.max(ring ? Math.abs(best + ring) - ring : best, c.lh + c.h * 0.2 - y, z - c.l * 0.44)
}]
const belly = (hex, up = 0.3) => (c) => [hex, (x, y, z) => Math.max(y - c.lh - c.h * up + Math.abs(z) * 0.1, Math.abs(z) - c.l * 0.4)]
const face = (hex, at = 0.42) => (c) => [hex, ell([0, c.tipY - c.sh * 0.06, c.tipZ], [c.sw * 0.5, c.sh * 0.42, c.sl * at])]
const wholeHead = (hex, back = 0.15) => (c) => [hex, (_x, y, z) => (c.H[2] - c.sl * back - z) * 0.9 - (y - c.H[1]) * 0.3]
const horn = (c, hex, ...points) => { const xs = points.map((p) => p[0]), m = Math.max(...points.map((p) => p[3])); c.add('body', hex, mirror(tube(0.01, ...points)), [-Math.max(...xs) - m, Math.min(...points.map((p) => p[1])) - m, Math.min(...points.map((p) => p[2])) - m], [Math.max(...xs) + m, Math.max(...points.map((p) => p[1])) + m, Math.max(...points.map((p) => p[2])) + m], Math.max(m / 2.4, 0.014), 0.0022) }
const cord = (len, r) => [[0, 0, r * 1.3], [-len * 0.35, -0.12, r], [-len, -0.1, r * 0.8]]
const catTail = (len, r) => [[0, 0.02, r * 1.2], [-len * 0.35, -len * 0.3, r], [-len * 0.45, -len * 0.7, r], [-len * 0.2, -len, r * 0.85]]
const shapeOf = (c, hex, f, lo, hi, cell, slack) => c.add('body', hex, f, lo, hi, cell, slack)

const cat = { feet: 'paw', muzzle: [0.62, 0.3, 0.16], ears: ['round', 0.17, 0.17, 0.32, -0.08], chest: 0.98, hips: 0.95, belly: 0.88, neck: 0.36 }
const bear = { feet: 'paw', muzzle: [0.82, 0.27, 0.16], ears: ['round', 0.17, 0.18, 0.34, -0.12], neck: 0.42, chest: 1, hips: 1.05, eyeSize: 0.055 }
const tiger = (coat, ink, noseTint) => ({ ...cat, coat, body: [0.68, 0.66, 1.6], leg: [0.66, 0.24], skull: [0.56, 0.52, 0.5], nose: noseTint, tail: [catTail(0.95, 0.06), coat, 0.09, ink],
  paint: [belly('#fff3df', 0.24), face('#fff3df', 0.5), stripes(ink, 8, 0.27, -0.72, 0.62, 0.72), (c) => [ink, c.both((x, y, z) => Math.min(Math.abs(Math.abs(x) - 0.2 - (y - c.H[1]) * 0.2) - 0.022, Math.max(Math.abs(y - c.H[1] - 0.17 - Math.abs(x) * 0.25) - 0.016, Math.abs(x) - 0.12)), (_x, y, z) => Math.max(z - c.H[2] - 0.1, c.H[2] - 0.14 - z, c.H[1] - 0.12 - y))]],
  legPaint: [(c) => [ink, c.both((_x, y) => Math.abs((y / 0.17 % 1) - 0.5) * 0.17 - 0.026, (_x, y) => 0.24 - y, (x) => 0.02 - Math.abs(x) + Math.abs(c.X))]] })

export const animals = {
  voi: { coat: '#8d9399', body: [1.7, 1.7, 2.7], leg: [1.35, 0.55], skull: [1.15, 1.15, 0.95], neck: 0.34, muzzle: [0.6, 0.24, 0.32], feet: 'pad', nose: null, eyeSize: 0.045, eyeAt: [0.02, 0.24], tail: [cord(1, 0.05), '#8d9399', 0.12, '#4c4f54'], bend: 0.4,
    legPaint: [(c) => ['#e6dcc6', c.both((_x, y) => Math.abs(y - 0.05) - 0.045, (x, _y, z) => Math.abs(Math.sin(Math.atan2(x - c.X, z - c.z) * 4)) * 0.12 - 0.075, (_x, _y, z) => c.z + 0.1 - z)]],
    extra: (c) => {
      const flap = turnedBy((x, y, z) => { const u = x - 0.98, v = y - 2.62, r = Math.hypot(u / 0.52, (v < 0 ? v / 0.72 : v / 0.56)); return Math.max((r - 1) * 0.5, Math.abs(z - 1.42 + u * u * 0.35 - 0.05 * Math.sin(v * 5)) - 0.035 - 0.03 * Math.max(0, 1 - r)) }, [0, -0.42, 0], [0.55, 2.6, 1.42])
      shapeOf(c, '#7d838a', mirror(flap), [-1.7, 1.75, 0.9], [1.7, 3.3, 2.2], 0.055, 0.009)
      horn(c, '#f6efdc', [0.34, 2.12, 2.0, 0.085], [0.42, 1.88, 2.4, 0.075], [0.4, 1.86, 2.75, 0.05], [0.34, 1.98, 2.98, 0.018])
      c.add('trunk', '#8d9399', blend(0.05, caps([0, 0.02, 0], [0, -0.6, 0], 0.185, 0.17), caps([0, -0.2, 0], [0, -0.22, 0], 0.19), caps([0, -0.44, 0], [0, -0.46, 0], 0.185)), [-0.22, -0.8, -0.22], [0.22, 0.24, 0.22], 0.05, 0.007)
    } },
  huou: { coat: '#e9b25f', limbs: '#e2a24b', body: [0.8, 0.95, 1.6], leg: [2, 0.22], rise: 2.1, lean: 0.5, skull: [0.38, 0.38, 0.72], neck: 0.3, muzzle: [0.72, 0.25, 0.16], feet: 'hoof', hoof: '#5b3a26', ears: ['side', 0.24, 0.11, 0.36, -0.1], tail: [cord(0.75, 0.035), '#e2a24b', 0.12, '#5b3a26'],
    paint: [face('#f1cf96', 0.36), (c) => { const cells = []; for (let i = 0; i < 150; i++) { const a = i * 0.7548777 * Math.PI * 2, t = (i * 0.5698403) % 1, neck = i % 5 < 2; cells.push(neck ? [Math.sin(a) * 0.24, 2.75 + t * 1.85, 0.62 + t * 0.62 + Math.cos(a) * 0.24] : [Math.sin(a) * 0.42, 2.48 + Math.cos(a) * 0.48, -0.78 + t * 1.5]) } return ['#a8622e', (x, y, z) => { let p = 9, q = 9; for (const o of cells) { const d = Math.hypot(x - o[0], y - o[1], z - o[2]); if (d < p) { q = p; p = d } else if (d < q) q = d } return Math.max(0.045 - (q - p), 2.2 - y, y - 4.62) }] }],
    extra: (c) => { horn(c, '#c98a48', [0.09, c.H[1] + 0.12, c.H[2] - 0.05, 0.035], [0.1, c.H[1] + 0.36, c.H[2] - 0.1, 0.03]); horn(c, '#5b3a26', [0.1, c.H[1] + 0.36, c.H[2] - 0.1, 0.045], [0.1, c.H[1] + 0.4, c.H[2] - 0.105, 0.042]); shapeOf(c, '#8a4f28', cut(0.01, (x, y, z) => Math.max(c.neck(x, y + 0.02, z + 0.07), Math.abs(x) - 0.03), (_x, y, z) => c.neck(0, y, z) * -1 - 0.02), [-0.05, 2.7, 0.2], [0.05, 4.8, 1.4], 0.03, 0.004) } },
  vang: { coat: '#f7f4ec', body: [0.62, 0.7, 1.35], leg: [0.85, 0.17], rise: 0.5, lean: 0.25, skull: [0.3, 0.38, 0.62], muzzle: [0.78, 0.29, 0.2], neck: 0.36, feet: 'hoof', hoof: '#2a2523', ears: ['leaf', 0.18, 0.1, 0.3, -0.15], ear: '#f7f4ec', tail: [cord(0.6, 0.035), '#f7f4ec', 0.12, '#2a2523'],
    paint: [stripes('#2a2523', 9, 0.25, -0.66, 0.5, 0.86), (c) => ['#2a2523', c.both((_x, y, z) => Math.abs((((y - 1.35) * 0.9 + (z - 0.6) * 0.45) / 0.125 % 1 + 1) % 1 - 0.5) * 0.125 - 0.03, (_x, y, z) => Math.max(0.42 - z, 1.38 - y, z - c.H[2] - 0.16))], face('#2a2523', 0.28)], legPaint: [(c) => ['#2a2523', c.both((_x, y) => Math.abs((y / 0.13 % 1) - 0.5) * 0.13 - 0.028, (_x, y) => 0.16 - y)]],
    extra: (c) => shapeOf(c, '#2a2523', tube(0.03, [0, c.top + 0.08, 0.42, 0.03], [0, c.top + 0.34, 0.68, 0.055], [0, c.H[1] + 0.2, c.H[2] - 0.12, 0.05], [0, c.H[1] + 0.2, c.H[2] + 0.02, 0.02]), [-0.06, 1.45, 0.35], [0.06, c.H[1] + 0.3, c.H[2] + 0.1], 0.024, 0.004) },
  dadieu: { coat: '#2c2726', limbs: '#d9a58c', biped: true, body: [0.7, 0.62, 0.95], leg: [1.1, 0.13], rise: 1.05, lean: 0.2, skull: [0.24, 0.24, 0.3], muzzle: [0.95, 0.2, 0.12], neck: 0.16, feet: 'bird', nose: null, eyeSize: 0.12, belly: 1.05,
    paint: [(c) => ['#d9a58c', (_x, y, z) => Math.max(1.62 - y, 0.2 - z)], (c) => ['#e58a3c', (_x, _y, z) => c.H[2] + 0.1 - z]],
    extra: (c) => { shapeOf(c, '#f4f1e8', blend(0.05, ell([0, 1.5, -0.52], [0.22, 0.2, 0.2]), ell([0, 1.62, -0.66], [0.16, 0.16, 0.16]), ell([0, 1.45, -0.7], [0.14, 0.13, 0.14])), [-0.25, 1.25, -0.9], [0.25, 1.85, -0.3], 0.04, 0.006); shapeOf(c, '#3a3432', mirror(blend(0.03, ell([0.33, 1.44, -0.02], [0.07, 0.2, 0.34]), ell([0.3, 1.38, -0.3], [0.06, 0.13, 0.2]))), [-0.42, 1.2, -0.52], [0.42, 1.66, 0.34], 0.036, 0.005) } },
  sutu: { ...cat, coat: '#d99a45', body: [0.72, 0.68, 1.5], leg: [0.68, 0.24], skull: [0.55, 0.52, 0.55], tail: [catTail(0.9, 0.045), '#d99a45', 0.11, '#7a4420'], paint: [belly('#efc98a', 0.22), face('#f2d9a6', 0.42)], ears: ['round', 0.17, 0.17, 0.36, 0.1],
    extra: (c) => { const locks = [ell([0, c.H[1] - 0.03, c.H[2] - 0.2], [0.46, 0.46, 0.2])]; for (let i = 0; i < 15; i++) { const a = i / 15 * Math.PI * 2; locks.push(ell([Math.sin(a) * 0.4, c.H[1] - 0.04 + Math.cos(a) * 0.4, c.H[2] - 0.16], [0.125, 0.125, 0.15])); if (i % 2) locks.push(ell([Math.sin(a) * 0.36, c.H[1] - 0.12 + Math.cos(a) * 0.38, c.H[2] - 0.38], [0.14, 0.15, 0.18])) } locks.push(ell([0, c.H[1] - 0.46, c.H[2] - 0.28], [0.22, 0.24, 0.2])); shapeOf(c, '#8a4f26', blend(0.045, ...locks), [-0.6, c.H[1] - 0.76, c.H[2] - 0.62], [0.6, c.H[1] + 0.56, c.H[2] + 0.05], 0.045, 0.007) } },
  tegiac: { coat: '#8a8580', body: [1.15, 1.05, 2.1], leg: [0.75, 0.36], skull: [0.66, 0.66, 0.95], muzzle: [0.92, 0.3, 0.2], neck: 0.4, hump: 0.2, feet: 'pad', ears: ['leaf', 0.26, 0.15, 0.32, -0.2], nose: null, eyeSize: 0.05, tail: [cord(0.55, 0.045), '#8a8580', 0.07, '#5c5853'], bend: 0.5,
    extra: (c) => { shapeOf(c, '#efe6d2', any(tube(0.03, [0, c.tipY + 0.12, c.tipZ - 0.12, 0.12], [0, c.tipY + 0.42, c.tipZ + 0.02, 0.075], [0, c.tipY + 0.72, c.tipZ - 0.05, 0.02]), tube(0.03, [0, c.tipY + 0.24, c.tipZ - 0.42, 0.085], [0, c.tipY + 0.5, c.tipZ - 0.4, 0.018])), [-0.13, c.tipY, c.tipZ - 0.55], [0.13, c.tipY + 0.78, c.tipZ + 0.12], 0.032, 0.004) } },
  hama: { coat: '#8b6f78', limbs: '#77606a', body: [1.25, 1.05, 2.05], leg: [0.45, 0.36], skull: [0.82, 0.72, 0.7], muzzle: [0.95, 0.42, 0.18], neck: 0.44, belly: 1.08, feet: 'pad', ears: ['round', 0.14, 0.13, 0.32, -0.12], ear: '#a98790', nose: null, eyeSize: 0.05, eyeAt: [0.3, 0.12], tail: [cord(0.25, 0.05)], paint: [belly('#b18f98', 0.3), face('#a98790', 0.42)],
    extra: (c) => shapeOf(c, '#4a383f', mirror(ell([0.13, c.tipY + 0.31, c.tipZ - 0.13], [0.045, 0.028, 0.045])), [-0.2, c.tipY + 0.25, c.tipZ - 0.2], [0.2, c.tipY + 0.37, c.tipZ], 0.016, 0.002) },
  honghac: { coat: '#ff9aa2', limbs: '#e8707c', biped: true, body: [0.32, 0.34, 0.6], leg: [0.95, 0.06], rise: 0.75, lean: 0.12, skull: [0.17, 0.18, 0.2], muzzle: [0.4, 0.3, 0.1], neck: 0.01, feet: 'bird', nose: null, eyeSize: 0.1, custom: true },
  casau: { coat: '#5b7342', limbs: '#4b6136', body: [0.8, 0.38, 1.9], leg: [0.24, 0.24], skull: [0.52, 0.28, 1.15], muzzle: [0.9, 0.24, 0.12], neck: 0.5, nose: null, eyeSize: 0.075, eyeAt: [0.42, 0.02], ears: null, paint: [belly('#c9cf9a', 0.3)],
    tail: [[[-0.12, 0.25, 0.19], [-0.16, -0.5, 0.15], [-0.2, -1.1, 0.085], [-0.24, -1.65, 0.02]]],
    extra: (c) => { const f = []; for (let i = 0; i < 15; i++) { const z = 0.85 - i * 0.21, y = z > -0.9 ? c.top - 0.015 : c.top - 0.12 - (-0.9 - z) * 0.19, r = z > -0.9 ? 0.07 : 0.06; f.push(caps([0.09 - (z < -1 ? 0.06 : 0), y - 0.03, z], [0.09 - (z < -1 ? 0.07 : 0), y + 0.075, z - 0.05], r, 0.008)); if (z > -0.8) f.push(caps([0.23, y - 0.05, z - 0.08], [0.24, y + 0.03, z - 0.12], 0.06, 0.008)) } shapeOf(c, '#46592f', mirror(any(...f)), [-0.32, 0.2, -2.25], [0.32, 0.75, 0.95], 0.032, 0.005)
      const teeth = []; for (let i = 0; i < 8; i++) { const z = c.H[2] + 0.2 + i * 0.1, p = skin(c.whole, [0.5, c.tipY - 0.01, z], [-1, 0, 0]); teeth.push(caps([p[0] - 0.005, p[1] + 0.015, z], [p[0] + 0.008, p[1] - 0.05, z], 0.02, 0.004)) } shapeOf(c, '#f6efdc', mirror(any(...teeth)), [-0.3, c.tipY - 0.1, c.H[2] + 0.12], [0.3, c.tipY + 0.06, c.tipZ + 0.1], 0.0125, 0.002)
      shapeOf(c, '#5b7342', mirror(ell([0.12, c.H[1] + 0.12, c.H[2]], [0.075, 0.06, 0.09])), [-0.22, c.H[1] + 0.04, c.H[2] - 0.12], [0.22, c.H[1] + 0.2, c.H[2] + 0.12], 0.025, 0.003) } },
  khi: { coat: '#8a5a35', limbs: '#7a4d2c', body: [0.36, 0.42, 0.5], leg: [0.36, 0.13], skull: [0.4, 0.38, 0.32], muzzle: [0.62, 0.27, 0.2], neck: 0.36, ears: ['round', 0.15, 0.13, 0.44, -0.02], ear: '#e8bd94', nose: '#8d5a44', eyeAt: [0.08, 0.42], tail: [[[0, 0, 0.04], [0.05, -0.2, 0.038], [0.35, -0.3, 0.035], [0.55, -0.18, 0.032], [0.5, -0.06, 0.03]], '#7a4d2c'], paint: [(c) => ['#e8bd94', any(mirror(ell([0.075, c.H[1] + 0.045, c.H[2] + 0.12], [0.1, 0.1, 0.09])), ell([0, c.tipY, c.tipZ], [0.14, 0.1, 0.13]))], belly('#c99a6c', 0.3)] },
  ho: tiger('#e8873a', '#2a2523', '#c96a5c'),
  heovoi: { coat: '#33302f', body: [0.7, 0.7, 1.35], leg: [0.5, 0.2], skull: [0.4, 0.42, 0.55], muzzle: [1.02, 0.24, 0.22], neck: 0.4, belly: 1.04, hips: 1.05, feet: 'pad', ears: ['round', 0.13, 0.12, 0.32, -0.12], ear: '#33302f', nose: '#55504e', tail: [cord(0.08, 0.04)], paint: [(c) => ['#f1ece0', (_x, y, z) => Math.max(z - 0.12 - 0.05 * Math.sin(y * 6), -0.72 - z, 0.4 - y)]],
    extra: (c) => shapeOf(c, '#33302f', tube(0.03, [0, c.tipY + 0.05, c.tipZ - 0.16, 0.095], [0, c.tipY - 0.03, c.tipZ + 0.03, 0.075], [0, c.tipY - 0.13, c.tipZ + 0.08, 0.058]), [-0.1, c.tipY - 0.2, c.tipZ - 0.27], [0.1, c.tipY + 0.16, c.tipZ + 0.16], 0.025, 0.004) },
  gautruc: { ...bear, coat: '#f7f3ea', limbs: '#25211f', body: [0.95, 0.85, 1.15], leg: [0.4, 0.34], skull: [0.74, 0.64, 0.55], ear: '#25211f', muzzle: [0.72, 0.22, 0.16], belly: 1.06, eyeSize: 0.045, tail: [cord(0.06, 0.07)], paint: [(c) => ['#25211f', (_x, y, z) => Math.abs(z - 0.3 + (y - c.mid) * 0.1) - 0.15], (c) => ['#25211f', mirror(turnedBy(ell([0.17, c.H[1] + 0.055, c.H[2] + 0.16], [0.08, 0.105, 0.2]), [0, 0, 0.5], [0.17, c.H[1] + 0.055, c.H[2]]))]], eyeAt: [0.1, 0.24] },
  nai: { coat: '#b9743f', body: [0.46, 0.52, 1.05], leg: [0.8, 0.12], rise: 0.45, lean: 0.18, skull: [0.26, 0.28, 0.46], muzzle: [0.74, 0.25, 0.16], neck: 0.32, belly: 0.92, feet: 'hoof', ears: ['side', 0.19, 0.1, 0.32, -0.12], tail: [cord(0.12, 0.05), '#ffffff'], paint: [face('#f1dcc0', 0.24), belly('#f1dcc0', 0.24), spots('#f1dcc0', 0.17, 0.026)],
    extra: (c) => { const y = c.H[1] + 0.1, z = c.H[2] - 0.06; horn(c, '#7b5534', [0.06, y, z, 0.026], [0.13, y + 0.2, z - 0.1, 0.022], [0.27, y + 0.4, z - 0.08, 0.018], [0.25, y + 0.6, z + 0.02, 0.008]); horn(c, '#7b5534', [0.13, y + 0.2, z - 0.1, 0.019], [0.12, y + 0.34, z + 0.06, 0.008]); horn(c, '#7b5534', [0.27, y + 0.4, z - 0.08, 0.017], [0.38, y + 0.52, z - 0.1, 0.008]) } },
  canhcut: { coat: '#262b33', limbs: '#f0a03a', biped: true, body: [0.42, 0.62, 0.36], leg: [0.12, 0.14], skull: [0.32, 0.28, 0.3], custom: true },
  gautrang: { ...bear, coat: '#fbf8ee', limbs: '#efeadb', body: [0.95, 0.88, 1.8], leg: [0.62, 0.34], skull: [0.5, 0.48, 0.7], tail: [cord(0.08, 0.06)], ears: ['round', 0.13, 0.13, 0.34, -0.12] },
  denui: { coat: '#e9e2d2', body: [0.5, 0.56, 0.95], leg: [0.58, 0.15], rise: 0.2, skull: [0.3, 0.34, 0.42], muzzle: [0.78, 0.27, 0.2], neck: 0.4, feet: 'hoof', ears: ['side', 0.17, 0.09, 0.36, -0.08], tail: [cord(0.1, 0.045)], paint: [belly('#cfc6b2', 0.2)],
    extra: (c) => { const y = c.H[1] + 0.13, z = c.H[2] - 0.05; horn(c, '#5b4c3e', [0.07, y, z, 0.05], [0.1, y + 0.24, z - 0.09, 0.042], [0.14, y + 0.4, z - 0.27, 0.03], [0.17, y + 0.42, z - 0.46, 0.01]); shapeOf(c, '#d6cdb9', tube(0.02, [0, c.tipY - 0.05, c.tipZ - 0.14, 0.045], [0, c.tipY - 0.2, c.tipZ - 0.13, 0.035], [0, c.tipY - 0.29, c.tipZ - 0.1, 0.01]), [-0.06, c.tipY - 0.33, c.tipZ - 0.22], [0.06, c.tipY + 0.02, c.tipZ - 0.04], 0.02, 0.003) } },
  gaunau: { ...bear, coat: '#6d4529', body: [0.95, 0.9, 1.65], leg: [0.58, 0.33], skull: [0.6, 0.55, 0.6], hump: 0.16, tail: [cord(0.08, 0.06)], paint: [face('#b98b5e', 0.36)] },
  lacda: { coat: '#cf9a5b', body: [0.72, 0.8, 1.5], leg: [1.15, 0.2], rise: 0.75, lean: 0.55, skull: [0.34, 0.34, 0.6], muzzle: [0.78, 0.29, 0.18], neck: 0.27, belly: 0.94, feet: 'pad', ears: ['round', 0.11, 0.09, 0.36, -0.16], tail: [cord(0.55, 0.035), '#cf9a5b', 0.09, '#8a5e33'], paint: [face('#e6c08c', 0.34)],
    extra: (c) => { for (const z of [-0.34, 0.32]) shapeOf(c, '#bd8849', blend(0.05, ell([0, 1.98, z], [0.24, 0.34, 0.27]), ell([0, 2.24, z - 0.02], [0.13, 0.16, 0.15])), [-0.26, 1.62, z - 0.3], [0.26, 2.45, z + 0.3], 0.045, 0.006) } },
  cay: { coat: '#c79a68', biped: true, body: [0.2, 0.5, 0.18], leg: [0.12, 0.08], skull: [0.2, 0.18, 0.24], custom: true },
  trau: { coat: '#4b4a4d', body: [0.95, 0.92, 1.7], leg: [0.62, 0.27], skull: [0.5, 0.5, 0.66], muzzle: [0.84, 0.32, 0.2], neck: 0.42, hump: 0.12, feet: 'hoof', hoof: '#2b2a2c', ears: ['side', 0.27, 0.13, 0.4, -0.02], nose: '#2c2b2d', eyeSize: 0.06, tail: [cord(0.7, 0.035), '#4b4a4d', 0.09, '#2b2a2c'], paint: [face('#6b686b', 0.34)],
    extra: (c) => horn(c, '#cfc6b4', [0.18, c.H[1] + 0.17, c.H[2] - 0.08, 0.085], [0.5, c.H[1] + 0.2, c.H[2] - 0.18, 0.075], [0.82, c.H[1] + 0.32, c.H[2] - 0.34, 0.05], [0.9, c.H[1] + 0.56, c.H[2] - 0.44, 0.012]) },
  cuu: { coat: '#3a332f', limbs: '#3a332f', body: [0.6, 0.55, 0.85], leg: [0.42, 0.14], skull: [0.3, 0.34, 0.42], rise: 0.1, lean: 0.14, muzzle: [0.78, 0.27, 0.2], feet: 'hoof', ears: ['side', 0.2, 0.1, 0.32, 0.02], ear: '#3a332f', nose: '#1f1a18', eyeSize: 0.09,
    extra: (c) => { const puffs = [ell([0, 0.75, 0], [0.4, 0.36, 0.5])]; for (let i = 0; i < 46; i++) { const u = 1 - 2 * (i + 0.5) / 46, a = i * 2.39996, r = Math.sqrt(1 - u * u); puffs.push(ell([Math.sin(a) * r * 0.36, 0.76 + u * 0.32, Math.cos(a) * r * 0.46], [0.115, 0.115, 0.115])) } puffs.push(ell([0, c.H[1] + 0.17, c.H[2] - 0.04], [0.13, 0.09, 0.12]), ell([0, 0.86, -0.56], [0.09, 0.11, 0.1])); shapeOf(c, '#fbf5e6', blend(0.022, ...puffs), [-0.52, 0.3, -0.7], [0.52, c.H[1] + 0.3, 0.66], 0.042, 0.0065) } },
  saola: { coat: '#7d5233', limbs: '#4c3325', body: [0.5, 0.56, 1.1], leg: [0.72, 0.14], rise: 0.35, lean: 0.2, skull: [0.27, 0.3, 0.46], muzzle: [0.78, 0.27, 0.16], neck: 0.33, feet: 'hoof', hoof: '#2b211c', ears: ['side', 0.17, 0.09, 0.34, -0.1], tail: [cord(0.25, 0.04), '#f4ead8'], paint: [face('#f4ead8', 0.2), (c) => ['#f4ead8', c.any((x, y, z) => Math.max(Math.abs(y - c.H[1] - 0.075) - 0.013, c.H[2] - 0.02 - z, z - c.H[2] - 0.2), (x, y, z) => Math.max(Math.abs(y - c.H[1] + 0.05 + (z - c.H[2]) * 0.2) - 0.014, c.H[2] - 0.06 - z, z - c.H[2] - 0.16))]], legPaint: [(c) => ['#f4ead8', (_x, y) => Math.abs(y - 0.1) - 0.028]],
    extra: (c) => horn(c, '#2b211c', [0.06, c.H[1] + 0.1, c.H[2] - 0.05, 0.03], [0.09, c.H[1] + 0.42, c.H[2] - 0.25, 0.024], [0.12, c.H[1] + 0.7, c.H[2] - 0.5, 0.008]) },
  vooc: { coat: '#8d9095', limbs: '#a8432c', body: [0.36, 0.44, 0.48], leg: [0.4, 0.13], skull: [0.36, 0.36, 0.28], muzzle: [0.6, 0.25, 0.18], neck: 0.36, ears: ['round', 0.1, 0.09, 0.44, 0], ear: '#3a3738', nose: '#7b4a35', eyeAt: [0.08, 0.42], eyeSize: 0.09, tail: [[[0, 0, 0.035], [0.12, -0.2, 0.034], [-0.1, -0.42, 0.036], [-0.55, -0.48, 0.045]], '#f7f4ea'], paint: [(c) => ['#e9b27a', ell([0, c.H[1] - 0.01, c.H[2] + 0.16], [0.145, 0.14, 0.14])], (c) => ['#3a3738', c.both((_x, y, z) => c.H[1] + 0.1 - y + (z - c.H[2]) * 0.3, (_x, _y, z) => c.H[2] - 0.2 - z)], (c) => ['#b5562f', (x, y, z) => Math.abs(y - c.H[1] + 0.21 + (z - c.H[2]) * 0.4) - 0.03]],
    extra: (c) => { const f = []; for (let i = -4; i <= 4; i++) f.push(caps([i * 0.034, c.tipY - 0.05, c.tipZ - 0.09 - Math.abs(i) * 0.014], [i * 0.047, c.tipY - 0.15 + Math.abs(i) * 0.016, c.tipZ - 0.06 - Math.abs(i) * 0.02], 0.028, 0.008)); shapeOf(c, '#f7f4ea', blend(0.012, ...f), [-0.24, c.tipY - 0.2, c.tipZ - 0.2], [0.24, c.tipY + 0.01, c.tipZ + 0.02], 0.017, 0.0025) } },
  tete: { coat: '#9b7449', limbs: '#7b5a39', body: [0.5, 0.42, 0.8], leg: [0.2, 0.16], skull: [0.24, 0.22, 0.42], muzzle: [1, 0.18, 0.16], neck: 0.4, ears: ['round', 0.09, 0.08, 0.34, -0.12], ear: '#7b5a39', eyeSize: 0.1, tail: [[[-0.02, 0.1, 0.17], [-0.12, -0.3, 0.13], [-0.22, -0.7, 0.07], [-0.24, -0.98, 0.02]], '#8a6640'], paint: [face('#b99468', 0.5), (c) => ['#c39a66', (x, y, z) => { const v = Math.atan2(x, y - c.mid) * 0.24 / 0.105, row = z / 0.1 + 0.8 * Math.abs(v - Math.round(v)); return Math.max((Math.abs(row - Math.round(row)) - 0.17) * 0.09, z - 0.34, c.lh + 0.1 - y) }], belly('#d8b98c', 0.28)] },
  gaudo: { ...cat, coat: '#c4552a', limbs: '#33231f', body: [0.46, 0.42, 0.74], leg: [0.26, 0.17], skull: [0.44, 0.36, 0.32], neck: 0.42, ears: ['point', 0.17, 0.16, 0.34, -0.05], ear: '#fff3e2', nose: '#33231f', eyeAt: [0.06, 0.4], eyeSize: 0.065, tail: [[[-0.02, 0.05, 0.08], [0, -0.18, 0.115], [0.06, -0.42, 0.12], [0.14, -0.6, 0.08]]], paint: [(c) => ['#fff3e2', any(ell([0, c.tipY - 0.01, c.tipZ], [0.11, 0.075, 0.12]), mirror(ell([0.15, c.H[1] + 0.005, c.H[2] + 0.09], [0.05, 0.06, 0.09])), mirror(ell([0.085, c.H[1] + 0.11, c.H[2] + 0.12], [0.035, 0.022, 0.05])))], (c) => ['#33231f', (_x, y, z) => Math.max(y - c.lh - 0.1, Math.abs(z) - 0.34)]],
    extra: (c) => { const y = c.top - c.h * 0.2, z0 = -c.l * 0.46; shapeOf(c, '#f0a566', both((x, yy, z) => tube(0.03, [0, y - 0.02, z0 + 0.05, 0.085], [0, y, z0 - 0.18, 0.12], [0, y + 0.06, z0 - 0.42, 0.125], [0, y + 0.14, z0 - 0.6, 0.085])(x, yy, z), (_x, _y, z) => Math.abs(((z0 - z) / 0.17 % 1 + 1) % 1 - 0.5) * 0.17 - 0.032, (_x, _y, z) => z - z0 + 0.1), [-0.15, y - 0.16, z0 - 0.72], [0.15, y + 0.25, z0], 0.021, 0.003) } },
  hotrang: tiger('#fbf8f1', '#8b7568', '#f3b7b0'),
  cong: { coat: '#1f62b8', limbs: '#8d7a62', biped: true, body: [0.36, 0.36, 0.62], leg: [0.42, 0.07], rise: 0.5, lean: 0.12, skull: [0.17, 0.18, 0.2], custom: true },
  chuottui: { coat: '#b97845', limbs: '#a4663a', biped: true, body: [0.52, 0.86, 0.5], leg: [0.42, 0.18], rise: 0.22, lean: 0.06, skull: [0.27, 0.28, 0.42], custom: true },
  ruabien: { coat: '#6fa27a', limbs: '#6fa27a', body: [1, 0.36, 1.15], leg: [0.12, 0.3], skull: [0.3, 0.26, 0.36], custom: true },
  haicau: { coat: '#76808c', body: [0.62, 0.52, 1.2], leg: [0.14, 0.24], rise: 0.28, lean: 0.1, skull: [0.4, 0.38, 0.4], custom: true },
  rongdat: { coat: '#77684f', limbs: '#5f523e', body: [0.62, 0.42, 1.6], leg: [0.32, 0.22], skull: [0.36, 0.28, 0.72], muzzle: [0.9, 0.29, 0.1], neck: 0.42, belly: 1.05, nose: null, eyeSize: 0.075, eyeAt: [0.22, 0.12], paint: [belly('#97875f', 0.26), spots('#5f523e', 0.2, 0.035)], tail: [[[-0.08, 0.25, 0.19], [-0.14, -0.4, 0.14], [-0.24, -1, 0.08], [-0.28, -1.65, 0.018]]],
    extra: (c) => shapeOf(c, '#e8604a', any(caps([0, c.tipY - 0.04, c.tipZ - 0.08], [0, c.tipY - 0.05, c.tipZ + 0.2], 0.016), mirror(caps([0, c.tipY - 0.05, c.tipZ + 0.2], [0.05, c.tipY - 0.03, c.tipZ + 0.32], 0.014, 0.004))), [-0.08, c.tipY - 0.1, c.tipZ - 0.1], [0.08, c.tipY + 0.02, c.tipZ + 0.36], 0.011, 0.0018) },
  ruadat: { coat: '#8b8168', limbs: '#8b8168', body: [0.8, 0.4, 1.05], leg: [0.34, 0.3], rise: 0.12, lean: 0.24, skull: [0.27, 0.26, 0.36], muzzle: [0.6, 0.32, 0.12], neck: 0.3, feet: 'pad', nose: null, eyeSize: 0.1, tail: [cord(0.12, 0.05)], extra: (c) => shell(c, { y: 0.42, tall: 0.78, wide: 0.6, long: 0.74, base: '#5c5442', plate: '#83785f', rim: '#4b4435' }) },
  okapi: { coat: '#6b3826', limbs: '#f3ece0', body: [0.6, 0.7, 1.3], leg: [0.95, 0.18], rise: 0.75, lean: 0.4, skull: [0.32, 0.34, 0.6], muzzle: [0.78, 0.27, 0.18], neck: 0.32, feet: 'hoof', hoof: '#33211b', ears: ['side', 0.26, 0.14, 0.34, -0.1], tail: [cord(0.5, 0.03), '#6b3826', 0.07, '#33211b'], paint: [face('#d9c4ae', 0.5), (c) => ['#f3ece0', both((_x, y) => Math.abs(((y / 0.13) % 1) - 0.5) * 0.13 - 0.026, (_x, y, z) => z + 0.42 + (y - 1.1) * 0.12, (_x, y) => y - c.top + 0.12)]], legPaint: [(c) => ['#4c2a20', c.both((_x, y) => Math.abs(((y / 0.14) % 1) - 0.5) * 0.14 - 0.034, (_x, y) => 0.5 - y)]],
    extra: (c) => horn(c, '#4c2a20', [0.08, c.H[1] + 0.12, c.H[2] - 0.04, 0.032], [0.1, c.H[1] + 0.27, c.H[2] - 0.1, 0.018]) },
  baotuyet: { ...cat, coat: '#d9dce0', body: [0.6, 0.56, 1.4], leg: [0.5, 0.24], skull: [0.46, 0.44, 0.42], nose: '#c98f8a', tail: [[[0, 0.04, 0.09], [-0.18, -0.3, 0.1], [-0.2, -0.7, 0.115], [0.02, -1.05, 0.11], [0.2, -1.15, 0.08]]], paint: [belly('#ffffff', 0.26), face('#ffffff', 0.42), spots('#5b6068', 0.21, 0.06, 0.02)] },
}

// A domed shell of raised plates over a darker one.
function shell(c, { y, tall, wide, long, base, plate, rim, group = 'body', sea = 0 }) {
  const taper = (z) => 1 - sea * Math.max(0, -z / long) ** 2
  const dome = (grow = 0) => (x, yy, z) => { const t = taper(z), v = yy - y, r = Math.hypot(x / (wide * t + grow), v / (v > 0 ? tall + grow : 0.09 + grow), z / (long + grow)); return (r - 1) * Math.min(wide, tall) * 0.7 }
  const lo = [-wide - 0.1, y - 0.15, -long - 0.1], hi = [wide + 0.1, y + tall + 0.08, long + 0.1]
  c.add(group, base, dome(), lo, hi, long / 18, long * 0.008)
  const seeds = [[0, 0], [0, 0.48], [0, -0.48], [0, 0.9], [0, -0.9]]; for (const sx of [-1, 1]) for (const z of [0.25, -0.25, 0.72, -0.72]) seeds.push([sx * 0.5, z]); for (let i = 0; i < 14; i++) seeds.push([Math.sin((i + 0.5) / 14 * Math.PI * 2) * 0.97, Math.cos((i + 0.5) / 14 * Math.PI * 2) * 1.0])
  c.add(group, plate, cut(0.012, dome(0.022), (x, yy, z) => { let p = 9, q = 9; for (const s of seeds) { const d = Math.hypot(x / wide - s[0], z / long - s[1]); if (d < p) { q = p; p = d } else if (d < q) q = d } return (0.055 - (q - p)) * wide * 0.7 }, (_x, yy) => y + 0.05 - yy), lo, hi, long / 26, long * 0.0055)
  c.add(group, rim, (x, yy, z) => { const t = taper(z), r = Math.hypot(x / (wide * t), z / long); return Math.hypot((r - 1) * Math.min(wide, long) * 0.8, (yy - y) * 0.8) - 0.045 }, lo, hi, long / 20, long * 0.006)
}

// ---- Bodies that are not four legs and a neck ----
const custom = {
  honghac({ add }) {
    const neck = tube(0.05, [0, 1.16, 0.2, 0.1], [0, 1.32, 0.36, 0.05], [0, 1.56, 0.3, 0.038], [0, 1.78, 0.2, 0.036], [0, 1.96, 0.28, 0.037], [0, 1.965, 0.36, 0.045])
    const body = blend(0.05, ell([0, 1.12, -0.02], [0.165, 0.175, 0.3]), tube(0.05, [0, 1.14, -0.2, 0.09], [0, 1.08, -0.42, 0.03]), neck, ell([0, 1.96, 0.38], [0.062, 0.066, 0.085]))
    add('body', '#ff9aa2', body, [-0.18, 0.9, -0.48], [0.18, 2.06, 0.5], 0.026, 0.0042)
    add('body', '#ff7d8a', mirror(blend(0.02, ell([0.145, 1.15, -0.02], [0.04, 0.12, 0.22]), ell([0.12, 1.08, -0.22], [0.035, 0.07, 0.15]))), [-0.2, 0.98, -0.4], [0.2, 1.3, 0.22], 0.02, 0.003)
    add('body', '#fff0e6', tube(0.02, [0, 1.945, 0.44, 0.042], [0, 1.915, 0.52, 0.03]), [-0.05, 1.86, 0.38], [0.05, 2, 0.56], 0.013, 0.002)
    add('body', '#2a2523', tube(0.015, [0, 1.912, 0.525, 0.03], [0, 1.85, 0.555, 0.018], [0, 1.81, 0.545, 0.007]), [-0.04, 1.79, 0.48], [0.04, 1.95, 0.59], 0.01, 0.0015)
    add('body', dark, mirror(ell([0.053, 1.98, 0.4], [0.01, 0.014, 0.014])), [-0.07, 1.96, 0.38], [0.07, 2, 0.42], 0.006, 0.0008)
    for (const s of [-1, 1]) add(s > 0 ? 'one' : 'two', '#e8707c', any(tube(0.02, [s * 0.07, 1.02, 0, 0.034], [s * 0.07, 0.52, -0.02, 0.02], [s * 0.07, 0.5, -0.02, 0.028], [s * 0.07, 0.04, 0, 0.017]), cut(0.005, (x, y, z) => Math.max(Math.abs(y - 0.02) - 0.012, Math.hypot(x - s * 0.07, z) - 0.13, Math.abs(x - s * 0.07) - z * 0.6 - 0.02), (_x, y) => -y)), [s * 0.07 - 0.1, 0, -0.06], [s * 0.07 + 0.1, 1.06, 0.15], 0.015, 0.0026)
  },
  canhcut({ add }) {
    const body = blend(0.1, ell([0, 0.4, 0], [0.225, 0.33, 0.2]), ell([0, 0.62, 0.01], [0.17, 0.2, 0.16]), ell([0, 0.84, 0.03], [0.155, 0.15, 0.155]), tube(0.03, [0, 0.16, -0.14, 0.07], [0, 0.07, -0.24, 0.02]))
    const lo = [-0.24, 0.03, -0.28], hi = [0.24, 1.02, 0.24]
    add('body', '#262b33', body, lo, hi, 0.029, 0.004)
    add('body', '#fbfaf4', patch(body, any(ell([0, 0.4, 0.2], [0.165, 0.31, 0.16]), mirror(ell([0.07, 0.845, 0.16], [0.07, 0.085, 0.09])))), lo, hi, 0.021, 0.003)
    add('body', '#f6c14a', patch(body, mirror(ell([0.14, 0.72, 0.07], [0.05, 0.055, 0.05]))), lo, hi, 0.018, 0.0024)
    add('body', '#f0a03a', tube(0.01, [0, 0.82, 0.16, 0.036], [0, 0.805, 0.25, 0.013]), [-0.04, 0.77, 0.12], [0.04, 0.87, 0.27], 0.011, 0.0015)
    add('body', dark, mirror(ell([0.068, 0.872, 0.158], [0.019, 0.025, 0.018])), [-0.1, 0.84, 0.12], [0.1, 0.9, 0.18], 0.008, 0.001)
    add('body', gleam, mirror(ell([0.073, 0.882, 0.173], [0.006, 0.008, 0.006])), [-0.09, 0.87, 0.16], [0.09, 0.895, 0.185], 0.0045, 0.0008)
    add('body', '#262b33', mirror(turnedBy(ell([0.235, 0.47, 0], [0.032, 0.22, 0.085]), [0.1, 0, 0.24], [0.235, 0.66, 0])), [-0.38, 0.2, -0.14], [0.38, 0.75, 0.14], 0.023, 0.0033)
    for (const s of [-1, 1]) { const toe = (a) => caps([s * 0.09, 0.03, 0.02], [s * 0.09 + Math.sin(a) * 0.09, 0.02, 0.02 + Math.cos(a) * 0.14], 0.036, 0.022); add(s > 0 ? 'one' : 'two', '#f0a03a', cut(0.006, blend(0.02, toe(0), toe(0.5), toe(-0.5), caps([s * 0.09, 0.03, 0], [s * 0.09, 0.16, 0], 0.038)), (_x, y) => -y), [s * 0.09 - 0.12, 0, -0.05], [s * 0.09 + 0.12, 0.2, 0.2], 0.0165, 0.0025) }
  },
  cay({ add }) {
    const body = blend(0.05, ell([0, 0.27, -0.01], [0.115, 0.18, 0.11]), ell([0, 0.44, 0], [0.09, 0.15, 0.085]), caps([0, 0.5, 0], [0, 0.63, 0.02], 0.062, 0.062), ell([0, 0.67, 0.035], [0.1, 0.088, 0.1]), caps([0, 0.65, 0.1], [0, 0.64, 0.165], 0.045, 0.024))
    const lo = [-0.13, 0.08, -0.14], hi = [0.13, 0.78, 0.21]
    add('body', '#c79a68', body, lo, hi, 0.018, 0.0028)
    add('body', '#ecd2a8', patch(body, any(ell([0, 0.33, 0.1], [0.075, 0.2, 0.09]), ell([0, 0.635, 0.13], [0.055, 0.035, 0.07]))), lo, hi, 0.0135, 0.002)
    add('body', '#4a372a', patch(body, mirror(ell([0.052, 0.685, 0.105], [0.034, 0.028, 0.04]))), lo, hi, 0.012)
    add('body', '#4a372a', any(ell([0, 0.652, 0.187], [0.013, 0.01, 0.01]), mirror(ell([0.082, 0.735, 0.01], [0.024, 0.027, 0.014]))), lo, hi, 0.0095, 0.0016)
    add('body', dark, mirror(ell([0.055, 0.688, 0.12], [0.012, 0.015, 0.013])), [-0.08, 0.67, 0.1], [0.08, 0.71, 0.14], 0.006, 0.0008)
    add('body', '#b98b5a', any(mirror(tube(0.02, [0.085, 0.5, 0.02, 0.03], [0.105, 0.38, 0.06, 0.024], [0.05, 0.36, 0.12, 0.02])), tube(0.02, [0, 0.15, -0.09, 0.03], [0, 0.05, -0.2, 0.022], [0, 0.03, -0.34, 0.012])), [-0.15, 0.01, -0.37], [0.15, 0.55, 0.16], 0.0145, 0.0024)
    for (const s of [-1, 1]) add(s > 0 ? 'one' : 'two', '#c79a68', cut(0.004, blend(0.02, caps([s * 0.06, 0.16, 0], [s * 0.06, 0.04, 0], 0.045, 0.032), ell([s * 0.06, 0.025, 0.035], [0.034, 0.027, 0.066])), (_x, y) => -y), [s * 0.06 - 0.06, 0, -0.06], [s * 0.06 + 0.06, 0.22, 0.11], 0.013, 0.002)
  },
  cong({ add }) {
    const body = blend(0.06, ell([0, 0.62, -0.02], [0.18, 0.185, 0.32]), tube(0.06, [0, 0.68, 0.16, 0.13], [0, 0.86, 0.3, 0.072], [0, 1.1, 0.33, 0.05], [0, 1.24, 0.36, 0.052]), ell([0, 1.27, 0.38], [0.066, 0.066, 0.082]))
    add('body', '#1f62b8', body, [-0.2, 0.4, -0.38], [0.2, 1.36, 0.5], 0.026, 0.004)
    add('body', '#2f86d8', patch(body, mirror(ell([0.13, 0.66, 0], [0.09, 0.13, 0.26]))), [-0.22, 0.45, -0.3], [0.22, 0.85, 0.3], 0.02, 0.003)
    add('body', '#f4f1e8', patch(body, mirror(any(ell([0.05, 1.3, 0.42], [0.03, 0.009, 0.035]), ell([0.05, 1.25, 0.41], [0.03, 0.01, 0.03])))), [-0.08, 1.2, 0.34], [0.08, 1.34, 0.48], 0.0075, 0.001)
    add('body', dark, mirror(ell([0.058, 1.277, 0.415], [0.011, 0.013, 0.014])), [-0.08, 1.26, 0.39], [0.08, 1.3, 0.44], 0.006, 0.0008)
    add('body', '#d9cdb4', caps([0, 1.262, 0.44], [0, 1.245, 0.51], 0.022, 0.007), [-0.03, 1.22, 0.42], [0.03, 1.29, 0.53], 0.008, 0.001)
    const crest = []; for (let i = -2; i <= 2; i++) { const a = i * 0.3, t = [0, 1.33 + Math.cos(a) * 0.12, 0.35 + Math.sin(a) * 0.12]; crest.push(caps([0, 1.32, 0.36], t, 0.005), ell(t, [0.014, 0.018, 0.018])) }
    add('body', '#7fe0d0', any(...crest), [-0.02, 1.3, 0.22], [0.02, 1.48, 0.5], 0.0085, 0.0014)
    const train = blend(0.05, tube(0.05, [0, 0.66, -0.24, 0.13], [0, 0.56, -0.6, 0.15], [0, 0.44, -1.15, 0.12], [0, 0.4, -1.3, 0.04])); add('body', '#1f8f6a', (x, y, z) => train(x, y * 1.5 - 0.28, z), [-0.2, 0.36, -1.38], [0.2, 0.75, -0.08], 0.03, 0.005)
    const eyesOf = []; for (let i = 0; i < 11; i++) { const z = -0.5 - (i % 6) * 0.14, x = i < 6 ? -0.07 : 0.07; eyesOf.push([x + 0.03 * ((i % 3) - 1), z]) }
    add('body', '#f2c14a', cut(0.004, (x, y, z) => train(x, y * 1.5 - 0.28, z) - 0.01, any(...eyesOf.map(([x, z]) => (a, b, d) => Math.max(Math.hypot(a - x, d - z) - 0.032, 0.42 - b)))), [-0.2, 0.36, -1.38], [0.2, 0.75, -0.3], 0.017, 0.0024)
    // The open fan stands on its root: long feathers, each with an eye.
    const plumes = [], gold = [], blue = [], green = []
    for (let i = 0; i < 15; i++) { const a = (i - 7) * 0.215, n = [Math.sin(a), Math.cos(a)], long = 1.2, z = i % 2 ? 0.012 : -0.012; plumes.push(turnedBy(ell([0, long * 0.5 + 0.04, z], [0.115, long * 0.52, 0.018]), [0, 0, -a])); gold.push(turnedBy(ell([0, long * 0.88, z + 0.012], [0.07, 0.085, 0.016]), [0, 0, -a])); blue.push(turnedBy(ell([0, long * 0.87, z + 0.02], [0.036, 0.046, 0.016]), [0, 0, -a])); if (i % 2) green.push(turnedBy(ell([0, long * 0.56, 0.02], [0.05, 0.07, 0.016]), [0, 0, -a])); void n }
    const lo = [-1.35, -0.05, -0.05], hi = [1.35, 1.35, 0.07]
    add('fan', '#1f8f6a', any(...plumes.filter((_, i) => i % 2)), lo, hi, 0.027, 0.004); add('fan', '#2aa87a', any(...plumes.filter((_, i) => !(i % 2))), lo, hi, 0.027, 0.004)
    add('fan', '#f2c14a', any(...gold, ...green), lo, hi, 0.017, 0.0025); add('fan', '#2350c9', any(...blue), lo, hi, 0.0135, 0.002)
    for (const s of [-1, 1]) { const X = s * 0.09, claw = (a) => caps([X, 0.018, 0], [X + Math.sin(a) * 0.08, 0.012, Math.cos(a) * 0.12], 0.015, 0.007); add(s > 0 ? 'one' : 'two', '#8d7a62', any(tube(0.02, [X, 0.5, -0.02, 0.06], [X, 0.3, -0.01, 0.022], [X, 0.02, 0, 0.019]), claw(0), claw(0.65), claw(-0.65), claw(3.1)), [X - 0.08, 0, -0.14], [X + 0.08, 0.58, 0.14], 0.0125, 0.002) }
  },
  chuottui({ add }) {
    const body = blend(0.12, ell([0, 0.66, -0.08], [0.27, 0.33, 0.29]), ell([0, 1.05, 0.06], [0.19, 0.28, 0.17]), tube(0.06, [0, 1.2, 0.09, 0.12], [0, 1.46, 0.2, 0.085]), ell([0, 1.53, 0.27], [0.125, 0.13, 0.15]), tube(0.03, [0, 1.5, 0.35, 0.082], [0, 1.47, 0.5, 0.05]))
    const lo = [-0.3, 0.3, -0.4], hi = [0.3, 1.7, 0.58]
    add('body', '#b97845', body, lo, hi, 0.036, 0.0055)
    add('body', '#e8c49b', patch(body, any(ell([0, 0.86, 0.26], [0.17, 0.42, 0.18]), ell([0, 1.44, 0.46], [0.085, 0.045, 0.14]))), lo, hi, 0.027, 0.004)
    add('body', '#a4663a', tube(0.1, [0, 0.56, -0.26, 0.19], [0, 0.34, -0.56, 0.12], [0, 0.17, -0.95, 0.075], [0, 0.12, -1.3, 0.03]), [-0.2, 0.05, -1.36], [0.2, 0.78, -0.05], 0.035, 0.0055)
    add('body', '#a4663a', mirror(blend(0.02, tube(0.03, [0.16, 1.12, 0.12, 0.06], [0.21, 0.97, 0.2, 0.046], [0.17, 0.93, 0.36, 0.036]), ell([0.165, 0.915, 0.4], [0.036, 0.034, 0.05]))), [-0.27, 0.86, 0.04], [0.27, 1.2, 0.47], 0.021, 0.0032)
    add('body', '#a4663a', mirror(turnedBy(ell([0.085, 1.78, 0.2], [0.055, 0.18, 0.032]), [0.12, 0, -0.22], [0.075, 1.6, 0.2])), [-0.24, 1.56, 0.1], [0.24, 1.98, 0.3], 0.02, 0.003)
    add('body', '#e8b9a0', mirror(turnedBy(ell([0.087, 1.79, 0.222], [0.032, 0.13, 0.02]), [0.12, 0, -0.22], [0.075, 1.6, 0.2])), [-0.22, 1.6, 0.16], [0.22, 1.96, 0.3], 0.013, 0.002)
    add('body', dark, any(mirror(ell([0.105, 1.56, 0.34], [0.018, 0.027, 0.025])), ell([0, 1.49, 0.545], [0.032, 0.022, 0.02])), [-0.14, 1.46, 0.3], [0.14, 1.6, 0.58], 0.0095, 0.0012)
    for (const s of [-1, 1]) add(s > 0 ? 'one' : 'two', '#a4663a', cut(0.01, blend(0.05, ell([s * 0.19, 0.5, 0.0], [0.12, 0.24, 0.22]), tube(0.04, [s * 0.2, 0.36, 0.12, 0.09], [s * 0.2, 0.16, -0.1, 0.05], [s * 0.2, 0.05, -0.08, 0.045]), tube(0.03, [s * 0.2, 0.045, -0.1, 0.048], [s * 0.21, 0.04, 0.26, 0.052])), (_x, y) => -y), [s * 0.2 - 0.14, 0, -0.26], [s * 0.2 + 0.14, 0.78, 0.36], 0.027, 0.0042)
  },
  ruabien({ add }) {
    shell({ add }, { y: 0.24, tall: 0.36, wide: 0.52, long: 0.64, base: '#3f7f63', plate: '#57987a', rim: '#2f6a50', sea: 0.35 })
    add('body', '#e9dfb6', ell([0, 0.2, 0], [0.44, 0.1, 0.56]), [-0.46, 0.08, -0.58], [0.46, 0.32, 0.58], 0.05, 0.007)
    const head = blend(0.05, tube(0.05, [0, 0.25, 0.5, 0.12], [0, 0.31, 0.72, 0.1]), ell([0, 0.345, 0.82], [0.13, 0.12, 0.17]), caps([0, 0.32, 0.92], [0, 0.3, 0.98], 0.07, 0.045))
    add('body', '#6fa27a', head, [-0.15, 0.12, 0.4], [0.15, 0.48, 1.04], 0.03, 0.0045)
    add('body', '#a9cfa0', patch(head, (_x, y) => y - 0.29), [-0.15, 0.12, 0.4], [0.15, 0.36, 1.04], 0.022, 0.0035)
    add('body', dark, mirror(ell([0.112, 0.38, 0.88], [0.022, 0.03, 0.03])), [-0.15, 0.34, 0.84], [0.15, 0.42, 0.92], 0.01, 0.0013)
    // Long front flippers and short back ones, which paddle as the two pairs of legs.
    const front = turnedBy((x, y, z) => { const u = (x - 0.42) / 0.62; return Math.max((Math.hypot((x - 0.76) / 0.4, (z - 0.38 + u * u * 0.34) / (0.15 - 0.05 * u)) - 1) * 0.12, Math.abs(y - 0.19 + u * 0.05) - 0.032) }, [0, 0, 0]), rear = (x, y, z) => Math.max((Math.hypot((x - 0.42) / 0.15, (z + 0.56 + (x - 0.42) * 0.7) / 0.21) - 1) * 0.13, Math.abs(y - 0.17) - 0.028)
    for (const s of [-1, 1]) { const f = (g) => (x, y, z) => g(x * s, y, z), lo = s > 0 ? [0.3, 0.1, -0.1] : [-1.2, 0.1, -0.1], hi = s > 0 ? [1.2, 0.27, 0.58] : [-0.3, 0.27, 0.58]
      add(s > 0 ? 'one' : 'two', '#6fa27a', f(front), lo, hi, 0.027, 0.004); add(s > 0 ? 'two' : 'one', '#6fa27a', (x, y, z) => rear(-x * s, y, z), s > 0 ? [-0.62, 0.1, -0.84] : [0.22, 0.1, -0.84], s > 0 ? [-0.22, 0.24, -0.3] : [0.62, 0.24, -0.3], 0.024, 0.004) }
  },
  haicau({ add }) {
    const body = blend(0.14, ell([0, 0.36, -0.1], [0.32, 0.27, 0.52]), ell([0, 0.44, 0.3], [0.27, 0.32, 0.27]), tube(0.1, [0, 0.52, 0.42, 0.21], [0, 0.8, 0.56, 0.15]), ell([0, 0.92, 0.65], [0.185, 0.18, 0.2]), tube(0.1, [0, 0.3, -0.45, 0.2], [0, 0.2, -0.85, 0.12], [0, 0.17, -1.1, 0.07]), ell([0, 0.88, 0.83], [0.115, 0.085, 0.09]))
    const lo = [-0.34, 0.04, -1.2], hi = [0.34, 1.14, 0.96]
    add('body', '#76808c', body, lo, hi, 0.04, 0.0062)
    add('body', '#c9cfd6', patch(body, any(ell([0, 0.24, 0.1], [0.24, 0.26, 0.62]), ell([0, 0.86, 0.9], [0.1, 0.07, 0.1]))), lo, hi, 0.03, 0.0045)
    add('body', '#5d6672', patch(body, spots('#5d6672', 0.17, 0.028)({ w: 0.62, mid: 0.4, lh: 0.14, h: 0.8, l: 1.1 })[1]), lo, hi, 0.026, 0.004)
    add('body', dark, any(mirror(ell([0.115, 0.965, 0.79], [0.032, 0.038, 0.03])), ell([0, 0.915, 0.92], [0.034, 0.024, 0.02])), [-0.16, 0.88, 0.74], [0.16, 1.01, 0.96], 0.0125, 0.0016)
    add('body', gleam, mirror(ell([0.125, 0.98, 0.818], [0.008, 0.011, 0.008])), [-0.14, 0.96, 0.8], [0.14, 1, 0.83], 0.006, 0.0008)
    add('body', '#5d6672', mirror(turnedBy(ell([0.13, 0.15, -1.2], [0.1, 0.035, 0.2]), [0, 0.45, 0], [0.05, 0.15, -1.05])), [-0.36, 0.08, -1.44], [0.36, 0.22, -0.96], 0.026, 0.004)
    for (const s of [-1, 1]) add(s > 0 ? 'one' : 'two', '#5d6672', turnedBy(ell([s * 0.4, 0.14, 0.3], [0.24, 0.045, 0.13]), [0, s * 0.3, -s * 0.38], [s * 0.26, 0.2, 0.32]), [s > 0 ? 0.12 : -0.72, -0.02, 0.05], [s > 0 ? 0.72 : -0.12, 0.42, 0.55], 0.028, 0.0045)
  },
}

const wanted = process.argv.slice(2)
for (const [name, spec] of Object.entries(animals)) {
  if (wanted.length && !wanted.includes(name)) continue
  let parts
  if (custom[name]) { parts = []; custom[name]({ add: (group, hex, f, lo, hi, cell, slack) => parts.push({ group, hex, f, lo, hi, cell, slack }) }) } else parts = make(spec)
  const materials = {}
  const all = meshes(parts, parts.length > 14 ? 5200 : 3400)
  // The groups an animal has stand side by side, as groupsOf in safariParts.ts counts them.
  const own = groups.filter((group) => parts.some((part) => part.group === group))
  const surfaces = parts.map(({ group, hex }, i) => {
    const made = all[i], material = `${group} ${hex}`, by = own.indexOf(group) * spread
    if (!made.indices.length) console.warn(name, 'empty', material)
    if (process.env.COUNT) console.log(' ', material, made.indices.length / 3)
    materials[material] ??= { pbrMetallicRoughness: { baseColorFactor: [...rgb(hex), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    return { material, ...made, positions: made.positions.map((v, i) => i % 3 ? v : v + by) }
  })
  pack(`safari/soft/${name}.glb`, [{ name, surfaces }], materials, 'scripts/soft/animals.mjs')
}
