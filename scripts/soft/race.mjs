// The race's items, props, wheelchair and headgear, each in its own real shape: node scripts/soft/race.mjs [items|racers]
// Cells, sizes and colour names are those of src/assets/race/forma/*.forma: four cells a row, 4 m apart; +z is the front.
import { readFileSync } from 'node:fs'
import { eggData, loftData, placed, ringData, turnedData } from '../../src/roundShapes.ts'
import { pack } from './pack.mjs'

const { PI, sin, cos, max, min, hypot, abs } = Math
const on = (name, shape, at = [0, 0, 0], turn) => ({ name, shape: placed(shape, ...at, turn) })
// Rings are [x, y, z, half width, half depth]; for a bar that starts out sideways they are half depth and half height.
const limb = (name, rings, look) => ({ name, shape: loftData(rings, look) })
const egg = (name, x, y, z, w, h, d, turn, sides) => on(name, eggData(w, h, d, sides), [x, y, z], turn)
const turned = (name, profile, at, sides, turn) => on(name, turnedData(profile, sides), at, turn)
const hoop = (name, r, thick, at, sides = 28, turn, around = 7) => on(name, ringData(r, thick, sides, around), at, turn)
// A flat slab with rounded corners, lying in x and z when it is thin in y.
const plate = (name, x, y, z, w, h, d) => limb(name, h < w && h < d ? [[x, y - h * 0.38, z, w / 2, d / 2], [x, y + h * 0.38, z, w / 2, d / 2]] : [[x, y, z - d * 0.42, w / 2, h / 2], [x, y, z + d * 0.42, w / 2, h / 2]], { sides: 20, square: 6, smooth: 0, ends: 0.1 })
const both = (make) => [-1, 1].flatMap(make)
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).flat()
const clamp = (v) => max(0, min(1, v))
/** A bent surface; `at(u, v)` gives its points. A thickness makes it a sheet with two faces; without one it is a closed skin,
 * its outside where u runs clockwise seen from above and v upward. */
function skin(name, at, across, along, thick = 0) {
  const shape = { positions: [], normals: [], uvs: [], indices: [] }, w = across + 1, e = 1e-3
  for (const side of thick ? [1, -1] : [-1]) for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / along, q = max(2 * e, min(1 - 2 * e, v)), p = at(u, v), a = at(u - e, q), b = at(u + e, q), c = at(u, q - e), d = at(u, q + e)
    const s = b.map((x, k) => x - a[k]), t = d.map((x, k) => x - c[k]), n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = hypot(...n) || 1
    for (let k = 0; k < 3; k++) { shape.positions.push(p[k] + n[k] / l * side * thick / 2); shape.normals.push(n[k] / l * side) }
  }
  const back = w * (along + 1)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * w + i, b = a + w
    if (!thick) { shape.indices.push(a, a + 1, b + 1, a, b + 1, b); continue }
    shape.indices.push(a, b + 1, a + 1, a, b, b + 1)
    shape.indices.push(back + a, back + a + 1, back + b + 1, back + a, back + b + 1, back + b)
  }
  return { name, shape }
}
// A turn about the up axis, then a step aside: for parts repeated round a middle.
const around = (list, a, [x, y, z] = [0, 0, 0]) => list.map(({ name, shape }) => ({ name, shape: placed(shape, x, y, z, [0, a, 0]) }))
/** A water-worn stone standing on `y`, its top a little flat. */
const stone = (name, x, y, z, w, h, d, seed) => skin(name, (u, v) => {
  const a = -u * PI * 2, b = v * PI, swell = 1 + 0.07 * sin(a * 2 + seed) + 0.05 * cos(a * 3 + seed * 2.1) * sin(b * 2) + 0.03 * sin(a * 5 + seed * 3)
  const out = sin(b) ** 0.62 * swell, up = -cos(b)
  return [x + sin(a) * out * w / 2, y + h * (0.5 + Math.sign(up) * abs(up) ** 0.8 * 0.5 * (1 + 0.05 * sin(a * 2 + seed))), z + cos(a) * out * d / 2]
}, 22, 12)

const items = {
  // A cold flask: a rounded body with two pressed rings, a ribbed cup for a lid and a bent handle.
  thermos: () => [
    turned('mint', [[0, -0.45], [0.22, -0.45], [0.262, -0.43], [0.28, -0.38], [0.28, -0.3], [0.27, -0.285], [0.28, -0.27], [0.28, 0.16], [0.27, 0.175], [0.28, 0.19], [0.278, 0.26], [0.255, 0.31], [0.225, 0.34], [0.218, 0.44], [0, 0.44]], undefined, 30),
    hoop('ice', 0.222, 0.018, [0, 0.4, 0], 26), turned('gold', [[0, 0.43], [0.235, 0.43], [0.245, 0.445], [0.235, 0.57], [0.215, 0.605], [0.17, 0.62], [0, 0.625]], undefined, 28),
    ...many(16, (i) => { const a = i * PI / 8; return limb('gold', [[cos(a) * 0.241, 0.46, sin(a) * 0.241, 0.011], [cos(a) * 0.234, 0.565, sin(a) * 0.234, 0.01]], { sides: 6 }) }),
    limb('ice', [[0.24, 0.215, 0, 0.045, 0.028], [0.33, 0.21, 0, 0.045, 0.026], [0.375, 0.15, 0, 0.045, 0.026], [0.378, 0.02, 0, 0.045, 0.026], [0.37, -0.11, 0, 0.045, 0.026], [0.325, -0.17, 0, 0.045, 0.026], [0.24, -0.175, 0, 0.045, 0.028]], { sides: 10, square: 2.6 }),
    ...[0.2, -0.17].map((y) => plate('ice', 0.268, y, 0, 0.03, 0.1, 0.13)),
  ],
  // Cork down, twelve feathers lapping round the skirt, two rows of thread.
  shuttlecock: () => {
    const lean = (t) => 0.165 + 0.265 * t
    return [
      turned('coral', [[0, -0.3], [0.08, -0.292], [0.155, -0.262], [0.215, -0.205], [0.25, -0.13], [0.262, -0.04], [0.258, 0.06], [0.235, 0.1], [0, 0.105]], undefined, 26), hoop('cream', 0.257, 0.016, [0, 0.03, 0], 26),
      ...many(12, (i) => around([
        skin('cream', (u, v) => { const s = (u - 0.5) * 2, t = clamp(v), w = (0.05 + 0.095 * t ** 0.6) * (t > 0.78 ? Math.sqrt(max(0.02, 1 - ((t - 0.78) / 0.225) ** 2)) : 1), h = 0.3 + 0.48 * t; return [s * w, h, lean((h - 0.1) / 0.68) - abs(s) ** 2 * 0.022 + s * 0.02] }, 4, 7, 0.014),
        limb('cream', [[0, 0.08, lean(0) - 0.005, 0.014], [0, 0.4, lean(0.44) + 0.004, 0.012], [0, 0.72, lean(0.91) + 0.004, 0.006]], { sides: 6, smooth: 1 }),
      ], i * PI / 6)),
      ...[[0.2, 0.147], [0.29, 0.31]].map(([y, t]) => hoop('coral', lean(t) + 0.004, 0.011, [0, y, 0], 26, undefined, 6)),
    ]
  },
  // Peel dropped on the track: four strips flopping out from the stalk, tips curling back up to show the inside.
  mangoPeel: () => [
    ...many(4, (i) => {
      const long = i % 2 ? 0.52 : 0.58
      const strip = (name, drop, thick) => skin(name, (u, v) => {
        const s = (u - 0.5) * 2, t = clamp(v), w = 0.05 + 0.13 * sin(PI * min(1, t * 0.86 + 0.1)) ** 0.8 * (1 - t ** 6)
        return [s * w, 0.27 - 0.36 * sin(min(1, t * 1.25) * PI / 2) ** 1.5 + max(0, t - 0.68) ** 2 * 1.7 - s * s * w * 0.55 - drop, 0.03 + long * t - max(0, t - 0.85) * 0.25]
      }, 6, 10, thick)
      return around([strip('gold', 0, 0.02), strip('amber', 0.022, 0.018)], i * PI / 2 + 0.2 * sin(i * 2))
    }),
    egg('gold', 0, 0.25, 0, 0.19, 0.13, 0.19, undefined, 14), limb('leaf', [[0, 0.28, 0, 0.034], [0.012, 0.34, 0, 0.022], [0.03, 0.385, 0.01, 0.026]], { sides: 8 }),
    ...many(3, (i) => around([egg('leaf', 0, 0.312, 0.05, 0.045, 0.014, 0.1, [0.25, 0, 0], 8)], i * 2.1)),
  ],
  // A cloth diamond bellied between two canes, with two long tails.
  kiteTow: () => {
    const tip = 25 * PI / 180, at = (x, h, d = 0) => [x, 0.15 + h * cos(tip) - d * sin(tip), h * sin(tip) + d * cos(tip)]
    const wide = (h) => 0.52 * (h > 0.12 ? (0.65 - h) / 0.53 : (h + 0.62) / 0.74), ribbon = (name, x, phase) => skin(name, (u, v) => {
      const t = clamp(v), s = (u - 0.5) * 0.12 * (1 - 0.25 * t); return [x * (0.25 + 0.75 * min(1, t * 2)) + s + 0.03 * sin(t * 7 + phase), -0.4 - 0.36 * t, -0.25 + 0.07 * sin(t * 8 + phase) - 0.12 * t]
    }, 2, 12, 0.012)
    const sail = (u, v) => { const h = -0.62 + 1.27 * clamp(v), s = (u - 0.5) * 2, w = max(0.002, wide(h)); return at(s * w, h, 0.07 * (1 - abs(s) ** 1.6) * clamp(w / 0.2) - 0.02) }
    return [
      skin('coral', sail, 12, 14, 0.018), ...both((s) => [limb('gold', many(3, (i) => [[...at(s * 0.52 * i / 2, 0.65 - 0.53 * i / 2, -0.02), 0.014]]), { sides: 6, smooth: 1 }), limb('gold', many(3, (i) => [[...at(s * 0.52 * (1 - i / 2), 0.12 - 0.74 * i / 2, -0.02), 0.014]]), { sides: 6, smooth: 1 })]),
      limb('gold', [[...at(0, -0.65, -0.02), 0.02], [...at(0, -0.2, 0.05), 0.022], [...at(0, 0.3, 0.05), 0.022], [...at(0, 0.68, -0.02), 0.018]], { sides: 8 }),
      limb('gold', [[...at(-0.52, 0.12, -0.02), 0.018], [...at(-0.2, 0.12, 0.05), 0.02], [...at(0.2, 0.12, 0.05), 0.02], [...at(0.52, 0.12, -0.02), 0.018]], { sides: 8 }),
      ribbon('mint', -0.17, 0), ribbon('ice', 0.17, 1.6), egg('gold', 0, -0.43, -0.265, 0.08, 0.06, 0.07, undefined, 10),
    ]
  },
  // A ping bell: a deep dome with a rolled lip, a cap nut, a clamp under it and a thumb lever.
  bicycleBell: () => [
    turned('gold', [[0, 0.02], [0.33, 0.02], [0.365, 0.03], [0.372, 0.05], [0.358, 0.07], [0.355, 0.12], [0.335, 0.2], [0.285, 0.275], [0.2, 0.33], [0.1, 0.352], [0, 0.356]], undefined, 32),
    turned('amber', [[0, 0.345], [0.07, 0.347], [0.072, 0.368], [0.05, 0.39], [0, 0.398]], undefined, 14), turned('ink', [[0, -0.03], [0.29, -0.03], [0.3, 0], [0.29, 0.025], [0, 0.025]], undefined, 26),
    turned('ink', [[0, -0.12], [0.12, -0.12], [0.135, -0.1], [0.1, -0.03], [0, -0.03]], undefined, 16), hoop('ink', 0.095, 0.032, [0, -0.14, 0], 18, [0, 0, PI / 2]),
    limb('coral', [[0.24, -0.005, 0.02, 0.035, 0.02], [0.38, 0.02, 0.03, 0.036, 0.022], [0.47, 0.075, 0.035, 0.05, 0.024], [0.53, 0.115, 0.035, 0.052, 0.024]], { sides: 12 }),
  ],
  // A cloth purse gathered by a cord, a coin sewn on its front.
  xuPouch: () => {
    const outline = [[0.02, -0.34], [0.24, -0.335], [0.35, -0.25], [0.385, -0.12], [0.37, 0.02], [0.3, 0.14], [0.215, 0.22], [0.215, 0.255], [0.29, 0.33], [0.325, 0.4]]
    const along = (v) => { const t = clamp(v) * 9, i = min(8, Math.floor(t)), u = t - i, a = outline[max(0, i - 1)], b = outline[i], c = outline[i + 1], d = outline[min(9, i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)) }
    return [
      skin('cream', (u, v) => { const a = -u * PI * 2, [r, y] = along(v), f = clamp((v - 0.35) / 0.35), wave = 1 + 0.075 * f * cos(a * 11); return [sin(a) * r * wave, y + 0.018 * clamp((v - 0.8) * 5) * cos(a * 11), cos(a) * r * wave] }, 55, 15, 0.012),
      ...[0.222, 0.256].map((y) => hoop('coral', 0.234, 0.021, [0, y, 0], 24, undefined, 6)), egg('coral', 0, 0.235, 0.25, 0.085, 0.075, 0.07, undefined, 10),
      ...both((s) => [limb('coral', [[0, 0.235, 0.255, 0.014], [s * 0.09, 0.3, 0.275, 0.018], [s * 0.15, 0.25, 0.28, 0.018], [s * 0.08, 0.215, 0.275, 0.016], [0, 0.235, 0.255, 0.014]], { sides: 7 }), limb('coral', [[0, 0.23, 0.26, 0.015], [s * 0.05, 0.14, 0.315, 0.015], [s * 0.075, 0.06, 0.36, 0.021]], { sides: 7 })]),
      turned('gold', [[0, 0], [0.13, 0], [0.142, 0.012], [0.138, 0.034], [0.116, 0.036], [0.108, 0.024], [0, 0.024]], [0, -0.12, 0.38], 24, [PI / 2, 0, 0]), ...both((s) => [plate('gold', s * 0.032, -0.12, 0.407, 0.016, 0.08, 0.014), plate('gold', 0, -0.12 + s * 0.032, 0.407, 0.08, 0.016, 0.014)]),
    ]
  },
  // A ribbed silk lantern between two wooden rims, a tassel under it.
  giftLantern: () => {
    const silk = (h) => 0.2 + 0.275 * max(0, 1 - (h / 0.42) ** 2) ** 0.62
    return [
      skin('coral', (u, v) => { const a = -u * PI * 2, h = -0.41 + 0.82 * clamp(v), r = silk(h) * (1 + 0.028 * (abs(cos(a * 6)) - 0.6) * clamp((0.41 - abs(h)) * 6)); return [sin(a) * r, h, cos(a) * r] }, 48, 14),
      ...many(12, (i) => { const a = (i + 0.5) * PI / 6; return limb('gold', many(7, (j) => { const h = -0.4 + 0.8 * j / 6, r = silk(h) * 0.985; return [[sin(a) * r, h, cos(a) * r, 0.008]] }), { sides: 5, smooth: 1 }) }),
      ...both((s) => turned('gold', [[0, -0.05], [0.2, -0.05], [0.228, -0.035], [0.235, 0], [0.228, 0.035], [0.2, 0.05], [0, 0.05]], [0, s * 0.45, 0], 26)), hoop('gold', 0.052, 0.013, [0, 0.55, 0], 16, [PI / 2, 0, 0]),
      egg('gold', 0, -0.52, 0, 0.09, 0.08, 0.09, undefined, 12), limb('amber', [[0, -0.53, 0, 0.04], [0, -0.575, 0, 0.055], [0, -0.6, 0, 0.045]], { sides: 12 }),
      ...many(9, (i) => { const a = i * PI * 2 / 9; return limb('amber', [[sin(a) * 0.03, -0.58, cos(a) * 0.03, 0.017], [sin(a) * 0.045, -0.68, cos(a) * 0.045, 0.018], [sin(a) * 0.058, -0.775, cos(a) * 0.058, 0.012]], { sides: 5, smooth: 1 }) }),
    ]
  },
  // A mat with a rolled rim and three arrows pointing ahead.
  tailwindStrip: () => [
    plate('sea', 0, 0.025, 0, 1.3, 0.05, 1.4), ...both((s) => [limb('sea', [[s * 0.63, 0.042, -0.66, 0.026], [s * 0.63, 0.042, 0.66, 0.026]], { sides: 8 }), limb('sea', [[-0.6, 0.042, s * 0.68, 0.026], [0.6, 0.042, s * 0.68, 0.026]], { sides: 8 })]),
    ...[[0.36, 'mint'], [0, 'ice'], [-0.36, 'mint']].flatMap(([z, name]) => both((s) => limb(name, [[s * 0.46, 0.06, z + 0.1, 0.062, 0.026], [0, 0.06, z - 0.18, 0.062, 0.026]], { sides: 12, square: 3, ends: 0.9 }))),
  ],
  // Three round-cornered steps, each with a lip and a medal on its front.
  podium: () => [[0, 0.95, 0.9, 0.85, 'gold', 'ice', 'cream'], [-0.9, 0.85, 0.62, 0.8, 'cream', 'ice', 'gold'], [0.9, 0.85, 0.44, 0.8, 'coral', 'ice', 'gold']].flatMap(([x, w, h, d, name, lip, medal]) => {
    const block = (hex, y0, y1, grow) => limb(hex, [[x, y0, 0, w / 2 + grow, d / 2 + grow], [x, y1, 0, w / 2 + grow, d / 2 + grow]], { sides: 40, square: 9, smooth: 0, ends: 0.04 }), front = d / 2, y = h * 0.52, r = min(0.15, h * 0.24)
    return [
      block(name, 0.02, h - 0.05, -0.01), block(name, 0.015, 0.07, 0.014), block(lip, h - 0.03, h + 0.025, x ? 0.006 : 0.02),
      turned(medal, [[0, 0], [r, 0], [r * 1.06, 0.012], [r * 1.02, 0.034], [r * 0.86, 0.036], [r * 0.8, 0.02], [0, 0.02]], [x, y, front - 0.02], 26, [PI / 2, 0, 0]),
      // A five-pointed star, swelling in the middle.
      skin(medal, (u, v) => { const a = u * PI * 2, f = abs(((u * 5) % 1 + 1) % 1 - 0.5) * 2, e = r * 0.72 / (1 + (1 - f) * 1.15), q = clamp(v); return [x + sin(a) * e * (1 - q), y + cos(a) * e * (1 - q), front + 0.002 + 0.024 * q] }, 20, 2),
    ]
  }),
  // A wheel trim: a rolled rim, five split spokes and a hub, turning about x.
  rimGold: () => [
    hoop('gold', 0.3, 0.036, [0, 0, 0], 34, [0, 0, PI / 2], 9), hoop('gold', 0.262, 0.014, [0.03, 0, 0], 30, [0, 0, PI / 2], 6), turned('gold', [[0, -0.05], [0.06, -0.05], [0.075, -0.03], [0.075, 0.03], [0.055, 0.055], [0.03, 0.065], [0, 0.068]], undefined, 18, [0, 0, -PI / 2]),
    ...many(5, (i) => both((s) => { const a = i * PI * 0.4, b = a + s * 0.17, c = a + s * 0.35; return limb('amber', [[0.012, cos(c) * 0.055, sin(c) * 0.055, 0.02, 0.016], [0.02, cos(b) * 0.17, sin(b) * 0.17, 0.018, 0.013], [0.008, cos(b) * 0.275, sin(b) * 0.275, 0.018, 0.015]], { sides: 7 }) })),
  ],
  // A plump round cushion with a lotus on top.
  cushionLotus: () => [
    limb('pink', [[0, 0.012, 0, 0.19, 0.19], [0, 0.035, 0, 0.232, 0.232], [0, 0.066, 0, 0.243, 0.243], [0, 0.097, 0, 0.228, 0.228], [0, 0.118, 0, 0.17, 0.17]], { sides: 36, square: 3.6, ends: 0.05 }),
    { name: 'cream', shape: loopData(40, (a) => { const c = cos(a), s = sin(a), r = 0.245 * (abs(c) ** 3.6 + abs(s) ** 3.6) ** (-1 / 3.6); return [c * r, 0.066, s * r] }, 0.011) },
    ...[[8, 0.115, 0.13, 0.35, 0], [6, 0.07, 0.143, 0.8, 0.4]].flatMap(([n, r, y, up, off]) => many(n, (i) => around([egg('cream', 0, y, r, 0.075, 0.018, 0.125, [-up, 0, 0], 10)], i * PI * 2 / n + off))),
    egg('gold', 0, 0.148, 0, 0.062, 0.035, 0.062, undefined, 12),
  ],
  // A pennant waving from its pole.
  flagBinhMinh: () => {
    const wave = (t) => 0.035 * sin(t * 6) * t, cloth = (u, v) => { const t = clamp(v), s = (u - 0.5) * 2; return [0.02 + 0.47 * t, 0.6 + s * 0.18 * (1 - t * 0.96) - 0.02 * t, wave(t)] }
    return [
      limb('gold', [[0, 0, 0, 0.024], [0, 0.4, 0, 0.022], [0, 0.76, 0, 0.019]], { sides: 10 }), egg('gold', 0, 0.79, 0, 0.065, 0.07, 0.065, undefined, 12), skin('coral', cloth, 6, 14, 0.016),
      ...[0.74, 0.47].map((y) => hoop('gold', 0.027, 0.009, [0, y, 0], 10, undefined, 5)), limb('gold', [[0.02, 0.78, 0, 0.012], [0.02, 0.42, 0, 0.012]], { sides: 6 }), ...both((s) => turned('gold', [[0, 0], [0.05, 0], [0.055, 0.008], [0.03, 0.018], [0, 0.02]], [0.145, 0.595, wave(0.27) + s * 0.006], 14, [s * PI / 2, 0, 0])),
    ]
  },
  bellBrass: () => [
    turned('gold', [[0, 0.005], [0.15, 0.005], [0.17, 0.012], [0.172, 0.028], [0.158, 0.045], [0.142, 0.085], [0.1, 0.13], [0.05, 0.15], [0, 0.153]], undefined, 26), turned('gold', [[0, 0.145], [0.026, 0.148], [0.034, 0.165], [0.022, 0.182], [0, 0.186]], undefined, 12),
    turned('ink', [[0, -0.02], [0.12, -0.02], [0.125, 0], [0.115, 0.01], [0, 0.01]], undefined, 18), limb('ink', [[0, -0.1, 0, 0.036], [0, -0.06, 0, 0.03], [0, -0.01, 0, 0.045]], { sides: 12 }),
  ],
  // Three worn stones piled up with a road cone against them.
  obstacle: () => [
    stone('stoneDark', -0.02, -0.03, 0, 1.0, 0.41, 0.84, 1), stone('stoneMid', -0.07, 0.26, -0.02, 0.76, 0.38, 0.66, 2.6), stone('stoneLight', -0.1, 0.54, -0.04, 0.48, 0.26, 0.42, 4.4), stone('stoneMid', -0.42, -0.02, 0.27, 0.27, 0.17, 0.24, 5.2), stone('stoneLight', 0.12, -0.02, 0.4, 0.19, 0.12, 0.17, 3.1),
    limb('ink', [[0.34, 0.008, 0.18, 0.18, 0.18], [0.34, 0.055, 0.18, 0.17, 0.17]], { sides: 24, square: 5, smooth: 0, ends: 0.1 }),
    turned('coral', [[0, 0.05], [0.15, 0.05], [0.142, 0.08], [0.124, 0.17], [0.036, 0.78], [0.028, 0.815], [0, 0.82]], [0.34, 0, 0.18], 22), ...[[0.26, 0.39], [0.52, 0.61]].map(([a, b]) => { const r = (y) => 0.124 - (y - 0.17) * 0.1443 + 0.005; return turned('cream', [[r(a) - 0.01, a], [r(a), a + 0.004], [r(b), b - 0.004], [r(b) - 0.01, b]], [0.34, 0, 0.18], 22) }),
  ],
}
/** A cord of even thickness closed on itself. */
function loopData(n, at, thick, sides = 6) {
  const shape = { positions: [], normals: [], uvs: [], indices: [] }
  for (let i = 0; i < n; i++) {
    const a = i / n * PI * 2, p = at(a), q = at(a + 0.01), t = [q[0] - p[0], q[2] - p[2]], l = hypot(...t), out = [t[1] / l, -t[0] / l]
    for (let j = 0; j < sides; j++) { const b = j / sides * PI * 2, c = cos(b), s = sin(b); shape.positions.push(p[0] + out[0] * c * thick, p[1] + s * thick, p[2] + out[1] * c * thick); shape.normals.push(out[0] * c, s, out[1] * c) }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = (i + 1) % n * sides + j, d = (i + 1) % n * sides + (j + 1) % sides; shape.indices.push(a, d, c, a, b, d) }
  return shape
}

const racers = {
  // A low sport chair: bent tubes, a dipped seat, a curved back, side guards, two castors in front and a roller behind.
  chairFrame: () => [
    ...both((s) => [
      hoop('rubber', 0.066, 0.024, [s * 0.17, 0.09, 0.38], 14, [0, 0, PI / 2]), turned('alloy', [[0, -0.02], [0.05, -0.02], [0.054, 0], [0.05, 0.02], [0, 0.02]], [s * 0.17, 0.09, 0.38], 14, [0, 0, PI / 2]),
      ...both((q) => limb('alloy', [[s * 0.17 + q * 0.034, 0.09, 0.38, 0.007, 0.018], [s * 0.17 + q * 0.034, 0.17, 0.372, 0.007, 0.022], [s * 0.17 + q * 0.012, 0.2, 0.365, 0.01, 0.024]], { sides: 7 })), turned('alloy', [[0, 0.185], [0.03, 0.185], [0.034, 0.2], [0.03, 0.27], [0, 0.275]], [s * 0.17, 0, 0.36], 12),
      // The frame's long tube runs from the back post along the seat and bends down to the feet.
      limb('team', [[s * 0.225, 0.45, -0.23, 0.021], [s * 0.23, 0.445, 0, 0.022], [s * 0.23, 0.44, 0.19, 0.022], [s * 0.222, 0.41, 0.275, 0.022], [s * 0.21, 0.3, 0.335, 0.021], [s * 0.195, 0.21, 0.4, 0.019]], { sides: 10 }),
      limb('alloy', [[s * 0.225, 0.33, -0.02, 0.017], [s * 0.225, 0.29, 0.16, 0.017], [s * 0.19, 0.25, 0.34, 0.016]], { sides: 8 }), limb('alloy', [[s * 0.21, 0.34, -0.03, 0.017], [s * 0.215, 0.45, -0.16, 0.017]], { sides: 8 }),
      limb('alloy', [[s * 0.21, 0.42, -0.19, 0.018], [s * 0.212, 0.62, -0.205, 0.018], [s * 0.21, 0.8, -0.215, 0.018], [s * 0.21, 0.845, -0.25, 0.017]], { sides: 9 }), limb('rubber', [[s * 0.21, 0.846, -0.235, 0.022], [s * 0.21, 0.84, -0.29, 0.025], [s * 0.21, 0.838, -0.335, 0.024]], { sides: 10 }),
      skin('carbon', (u, v) => { const a = -0.62 + 1.75 * clamp(u), r = 0.17 + 0.155 * clamp(v); return [s * (0.244 + 0.012 * clamp(v)), 0.33 + cos(a) * r, -0.02 - sin(a) * r] }, 14, 3, 0.014),
      limb('carbon', [[s * 0.14, 0.33, -0.06, 0.014], [s * 0.14, 0.22, -0.2, 0.014], [s * 0.14, 0.12, -0.31, 0.014]], { sides: 7 }), ...both((q) => turned('rubber', [[0, -0.014], [0.03, -0.014], [0.036, 0], [0.03, 0.014], [0, 0.014]], [s * 0.14 + q * 0.018, 0.1, -0.325], 12, [0, 0, PI / 2])),
    ]),
    limb('carbon', [[-0.2, 0.19, 0.39, 0.075, 0.014], [0, 0.18, 0.395, 0.08, 0.014], [0.2, 0.19, 0.39, 0.075, 0.014]], { sides: 12, square: 3.4 }), limb('alloy', [[-0.29, 0.33, -0.02, 0.023], [0.29, 0.33, -0.02, 0.023]], { sides: 12 }),
    limb('alloy', [[-0.22, 0.31, 0.16, 0.015], [0.22, 0.31, 0.16, 0.015]], { sides: 8 }), limb('alloy', [[-0.215, 0.44, -0.14, 0.015], [0.215, 0.44, -0.14, 0.015]], { sides: 8 }), limb('alloy', [[-0.14, 0.1, -0.325, 0.01], [0.14, 0.1, -0.325, 0.01]], { sides: 7 }),
    limb('cushion', [[0, 0.5, -0.17, 0.2, 0.034], [0, 0.488, -0.05, 0.213, 0.044], [0, 0.488, 0.08, 0.213, 0.046], [0, 0.498, 0.2, 0.2, 0.034]], { sides: 18, square: 3.2, ends: 0.8 }),
    limb('cushion', [[-0.19, 0.645, -0.185, 0.026, 0.115], [-0.1, 0.64, -0.215, 0.028, 0.13], [0, 0.638, -0.225, 0.028, 0.133], [0.1, 0.64, -0.215, 0.028, 0.13], [0.19, 0.645, -0.185, 0.026, 0.115]], { sides: 18, square: 3.4 }),
    limb('team', [[-0.215, 0.765, -0.19, 0.03, 0.024], [-0.1, 0.772, -0.22, 0.034, 0.026], [0, 0.774, -0.23, 0.034, 0.026], [0.1, 0.772, -0.22, 0.034, 0.026], [0.215, 0.765, -0.19, 0.03, 0.024]], { sides: 12 }),
  ],
  // A tyre, a deep rim, crossing spokes, a hub and the hand ring on the outer (+x) side.
  chairWheel: () => [
    hoop('rubber', 0.312, 0.03, [0, 0, 0], 32, [0, 0, PI / 2], 8), hoop('alloy', 0.272, 0.019, [0, 0, 0], 30, [0, 0, PI / 2], 6), turned('alloy', [[0, -0.046], [0.04, -0.046], [0.048, -0.034], [0.03, -0.018], [0.03, 0.018], [0.048, 0.034], [0.04, 0.046], [0, 0.046]], undefined, 14, [0, 0, -PI / 2]),
    ...many(14, (i) => { const s = i % 2 ? 1 : -1, a = i * PI / 7, b = a + (i % 4 < 2 ? 0.42 : -0.42); return limb('alloy', [[s * 0.03, cos(a) * 0.043, sin(a) * 0.043, 0.0055], [s * 0.004, cos(b) * 0.262, sin(b) * 0.262, 0.0055]], { sides: 4, smooth: 0, ends: 0 }) }),
    hoop('team', 0.282, 0.0145, [0.057, 0, 0], 32, [0, 0, PI / 2], 7), ...many(5, (i) => { const a = i * PI * 0.4; return limb('alloy', [[0.01, cos(a) * 0.27, sin(a) * 0.27, 0.007], [0.055, cos(a) * 0.28, sin(a) * 0.28, 0.007]], { sides: 5, smooth: 0 }) }),
    turned('team', [[0, 0.036], [0.042, 0.036], [0.045, 0.048], [0.036, 0.062], [0, 0.07]], undefined, 16, [0, 0, -PI / 2]),
  ],
  // A cycling cap: six stitched panels, a band and a peak that curves down.
  elderCap: () => [
    skin('team', (u, v) => { const a = -u * PI * 2, b = clamp(v) * PI / 2, r = 0.186 * cos(b) ** 0.8 * (1 - 0.02 * abs(cos(a * 3)) ** 14 * sin(b * 2)); return [sin(a) * r, 0.035 + 0.15 * sin(b), cos(a) * r - 0.012 * sin(b)] }, 36, 9),
    turned('cream', [[0.17, 0.005], [0.188, 0.005], [0.193, 0.016], [0.192, 0.042], [0.184, 0.05]], undefined, 30), egg('cream', 0, 0.187, -0.012, 0.036, 0.02, 0.036, undefined, 10),
    skin('team', (u, v) => { const s = (u - 0.5) * 2, a = s * 0.86, t = clamp(v), r = 0.176 + 0.125 * t * Math.sqrt(max(0, 1 - abs(s) ** 3.2)); return [sin(a) * r, 0.022 + 0.03 * t * (1 - s * s) - 0.045 * t * t - s * s * 0.012 * t, cos(a) * r] }, 16, 5, 0.018),
  ],
  // A cone of palm leaves over bamboo hoops, sewn rim, a ribbon at the back.
  elderNonLa: () => [
    skin('bamboo', (u, v) => { const a = -u * PI * 2, t = clamp(v), r = 0.352 * (1 - t) + 0.004; return [sin(a) * r, -0.01 + 0.255 * t ** 0.94, cos(a) * r] }, 36, 8, 0.012),
    ...many(8, (i) => { const t = (i + 1) / 9; return hoop('bamboo', 0.352 * (1 - t) + 0.007, 0.0045, [0, -0.007 + 0.255 * t ** 0.94, 0], max(12, Math.round(34 * (1 - t))), undefined, 5) }),
    hoop('cream', 0.352, 0.0105, [0, -0.008, 0], 36, undefined, 6), egg('cream', 0, 0.246, 0, 0.034, 0.03, 0.034, undefined, 10),
    ...both((s) => [egg('coral', s * 0.045, 0.092, -0.245, 0.075, 0.045, 0.024, [0.8, 0, s * 0.35], 10), limb('coral', [[0, 0.09, -0.248, 0.012, 0.007], [s * 0.03, 0.045, -0.3, 0.016, 0.007], [s * 0.045, 0.005, -0.345, 0.018, 0.006]], { sides: 7 })]), egg('coral', 0, 0.093, -0.25, 0.034, 0.034, 0.028, undefined, 9),
  ],
  // Hair wound into a bun, with a long pin through it.
  elderBun: () => [
    egg('silver', 0, 0.055, -0.165, 0.2, 0.17, 0.18, undefined, 18), ...many(6, (i) => limb('silver', many(11, (j) => { const t = j / 10, a = i * PI / 3 + t * 3, y = -0.075 + 0.175 * t, r = 0.098 * Math.sqrt(max(0.02, 1 - ((y - 0.012) / 0.095) ** 2)); return [[cos(a) * r, 0.055 + y * 0.9, -0.165 + sin(a) * r * 0.92, 0.004 + 0.018 * sin(PI * t) ** 0.6]] }), { sides: 7 })),
    limb('gold', [[-0.15, 0.03, -0.17, 0.007], [0, 0.077, -0.17, 0.009], [0.15, 0.125, -0.17, 0.011]], { sides: 8 }), egg('coral', 0.165, 0.13, -0.17, 0.05, 0.05, 0.05, undefined, 12), ...many(5, (i) => { const a = i * PI * 0.4; return egg('gold', 0.147, 0.125 + cos(a) * 0.026, -0.17 + sin(a) * 0.026, 0.018, 0.032, 0.032, undefined, 8) }),
  ],
  elderBeret: () => [
    skin('team', (u, v) => { const a = -u * PI * 2, t = clamp(v), p = [[0.165, 0], [0.185, 0.025], [0.222, 0.05], [0.228, 0.08], [0.195, 0.115], [0.12, 0.138], [0.03, 0.143], [0.002, 0.143]], q = min(6, Math.floor(t * 7)), f = t * 7 - q, m = (k) => { const w = [p[max(0, q - 1)], p[q], p[q + 1], p[min(7, q + 2)]].map((e) => e[k]); return 0.5 * (2 * w[1] + (w[2] - w[0]) * f + (2 * w[0] - 5 * w[1] + 4 * w[2] - w[3]) * f * f + (3 * w[1] - w[0] - 3 * w[2] + w[3]) * f ** 3) }, r = m(0) * (1 + 0.05 * sin(a + 0.6) + 0.02 * sin(a * 3) * sin(t * PI)); return [sin(a) * r, m(1) - 0.16 * sin(a) * r * t, cos(a) * r] }, 32, 14),
    hoop('ink', 0.168, 0.013, [0, 0.006, 0], 28, undefined, 6), limb('ink', [[0.004, 0.135, 0, 0.012], [0.01, 0.158, 0, 0.009], [0.02, 0.176, 0, 0.011]], { sides: 7 }),
  ],
  // A folded headband knotted behind, its tails flying.
  elderBandana: () => [
    ...[0.016, 0.037, 0.058].map((y, i) => hoop('team', 0.181 + (i === 1 ? 0.004 : 0), 0.0155, [0, y, 0], 30, [0, 0, (i - 1) * 0.03], 7)), egg('cream', 0, 0.036, -0.2, 0.075, 0.07, 0.055, undefined, 12), limb('cream', [[0, 0.074, -0.2, 0.016], [0.004, 0.036, -0.232, 0.02], [0, -0.002, -0.2, 0.016]], { sides: 8 }),
    ...both((s) => skin('team', (u, v) => { const t = clamp(v), w = 0.03 + 0.028 * t; return [s * (0.015 + 0.1 * t) + (u - 0.5) * 2 * w * 0.75, 0.036 - 0.075 * t + 0.014 * sin(t * 6 + s) + (u - 0.5) * s * w * 0.9, -0.21 - 0.16 * t] }, 3, 9, 0.013)),
  ],
  // A knitted scarf wound twice, two fringed ends blowing back.
  elderScarf: () => {
    const end = (name, s) => {
      const at = (u, v) => { const t = v; return [s * (0.03 + 0.07 * t) + (u - 0.5) * 0.085, 0.025 - 0.12 * t + 0.018 * sin(t * 6 + s), -0.17 - 0.2 * t] }
      return [skin(name, at, 4, 10, 0.028), ...many(5, (i) => limb(name, [[...at(0.08 + i * 0.21, 0.98), 0.0085], [...at(0.05 + i * 0.225, 1.2), 0.006]], { sides: 5, smooth: 0 }))]
    }
    return [
      skin('cream', (u, v) => { const a = u * PI * 2, b = v * PI * 2, k = 0.034 * (1 + 0.1 * cos(b * 3 + a * 6)); return [sin(a) * (0.17 - cos(b) * k), 0.017 + sin(b) * k * 0.9 + 0.006 * sin(a * 2), cos(a) * (0.17 - cos(b) * k)] }, 30, 9),
      skin('cream', (u, v) => { const a = u * PI * 2, b = v * PI * 2, k = 0.028 * (1 + 0.1 * cos(b * 3 - a * 6)); return [sin(a) * (0.162 - cos(b) * k), 0.056 + sin(b) * k * 0.85 - 0.006 * sin(a * 2 + 1), cos(a) * (0.162 - cos(b) * k)] }, 30, 9),
      egg('cream', 0, 0.03, -0.185, 0.085, 0.085, 0.065, undefined, 12), ...end('team', -1), ...end('cream', 1),
    ]
  },
}

const wanted = process.argv.slice(2)
for (const [sheet, list] of [['items', items], ['racers', racers]]) {
  if (wanted.length && !wanted.includes(sheet)) continue
  const spec = JSON.parse(readFileSync(new URL(`../../src/assets/race/kart-${sheet}.json`, import.meta.url), 'utf8')), materials = {}
  if (Object.keys(list).join() !== spec.cells.join()) throw new Error(`${sheet}: cells differ from the Forma spec`)
  const surfaces = spec.cells.flatMap((cell, k) => {
    let count = 0
    const made = list[cell]().flat(9).map(({ name, shape }) => {
      const known = spec.materials.find((m) => m.name === name)
      if (!known || [...shape.positions, ...shape.normals].some((v) => !Number.isFinite(v))) throw new Error(`${cell}: ${name}`)
      materials[name] = { pbrMetallicRoughness: { baseColorFactor: [...known.color, 1], metallicFactor: 0, roughnessFactor: known.roughness } }
      const indices = shape.indices.slice(), step = [k % 4 * 4, -Math.floor(k / 4) * 4, 0]
      // glTF winds the other way round from Babylon.
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
      count += indices.length / 3
      return { material: name, positions: shape.positions.map((v, i) => v + step[i % 3]), normals: shape.normals, indices }
    })
    console.log(cell, count)
    return made
  })
  pack(`race/soft/kart-${sheet}.glb`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/race.mjs')
}
