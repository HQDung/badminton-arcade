// The cemetery's spirits and little ghosts: square, joined figures (docs/LOOK.md, People) with what they carry in its real shape: node scripts/soft/spirits.mjs [name ...]
// Sizes, joints, moving groups and colour names are those of src/games/cemetery/rendering/cemeterySpiritParts.ts and src/games/cemetery/rendering/cemeteryGhostParts.ts.
// Every surface is named "<group> <colour>", the groups stand 2.5 m apart along x, and all of them face +z.
import { spiritGroups, spiritModels } from '../../src/games/cemetery/rendering/cemeterySpiritParts.ts'
import { ghostGroups, ghostModels } from '../../src/games/cemetery/rendering/cemeteryGhostParts.ts'
import { eggData, loftData, placed, ringData, turnedData } from '../../src/roundShapes.ts'
import * as squared from '../../src/squareShapes.ts'
import { across, block, cuts, solid } from '../../src/blockShapes.ts'
import { pack, rgb } from './pack.mjs'

const { PI, sin, cos, max, min, hypot, abs } = Math
const on = (name, shape, at = [0, 0, 0], turn) => ({ name, shape: placed(shape, ...at, turn) })
// Rings are [x, y, z, half width, half depth]; for a limb that starts out sideways they are half depth and half height.
const limb = (name, rings, look) => ({ name, shape: loftData(rings, look) })
const egg = (name, x, y, z, w, h, d, turn, sides) => on(name, eggData(w, h, d, sides), [x, y, z], turn)
const turned = (name, profile, at, sides, turn) => on(name, turnedData(profile, sides), at, turn)
const both = (make) => [-1, 1].flatMap(make)
const many = (n, make) => Array.from({ length: n }, (_, i) => make(i)).flat()
const mix = (a, b, t) => a + (b - a) * t
/** A thin bent sheet; `at(u, v)` gives its points. */
function sheet(name, at, across, along, thick = 0.016) {
  const shape = { positions: [], normals: [], uvs: [], indices: [] }, w = across + 1, e = 1e-3
  for (const side of [1, -1]) for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = i / across, v = j / along, p = at(u, v), a = at(u - e, v), b = at(u + e, v), c = at(u, v - e), d = at(u, v + e)
    const s = b.map((x, k) => x - a[k]), t = d.map((x, k) => x - c[k]), n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]], l = hypot(...n) || 1
    for (let k = 0; k < 3; k++) { shape.positions.push(p[k] + n[k] / l * side * thick / 2); shape.normals.push(n[k] / l * side) }
  }
  const back = w * (along + 1)
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * w + i, b = a + w
    // Wound the game's way, like the library's own shapes; `file` turns all of them round.
    shape.indices.push(a, b + 1, a + 1, a, b, b + 1, back + a, back + a + 1, back + b + 1, back + a, back + b + 1, back + b)
  }
  return { name, shape }
}
const along = (list, v) => {
  const t = max(0, min(1, v)) * (list.length - 1), i = min(list.length - 2, Math.floor(t)), u = t - i, a = list[max(0, i - 1)], b = list[i], c = list[i + 1], d = list[min(list.length - 1, i + 2)]
  return b.map((q, k) => 0.5 * (2 * q + (c[k] - a[k]) * u + (2 * a[k] - 5 * q + 4 * c[k] - d[k]) * u * u + (3 * q - a[k] - 3 * c[k] + d[k]) * u ** 3))
}
/** Cloth hanging square, in folds, round rings [x, y, z, half width, half depth], the top one first; folds deepen toward the hem. */
const cloth = (name, rings, { folds = 9, deep = 0.09, hem = 0.03, across = folds * 5, rows = 9, turn = 0, even = false } = {}) => sheet(name, (u, v) => {
  const a = -u * PI * 2 + turn, [x, y, z, w, d] = along(rings, v), t = even ? 1 : max(0, v), wave = 1 + deep * t ** 1.4 * cos(a * folds) + deep * 0.4 * t * sin(a * 2 + 1)
  const k = corner(a); return [x + sin(a) * w * wave * k, y + hem * t ** 3 * cos(a * folds + 1.2), z + cos(a) * d * wave * k]
}, across, rows)
// --- The figures themselves: flat planes, smooth round edges, one body ---
const edge = cuts.block
const named = (name, piece) => ({ name, shape: piece.shape })
/** A square bar through its rings, given as for `limb`. */
const bar = (name, rings, look) => ({ name, shape: squared.loftData(rings, look) })
const cube = (name, x, y, z, w, h, d, turn, top = 1, r = Math.min(0.03, Math.min(w, h, d) * 0.22)) => named(name, block(name, edge, [x, y, z], [w, h, d], r, turn, top))
/** One mass through rows [height, full width, full depth, x, z], bottom to top. */
const mass = (name, rows, r = 0.035, ends = [r * 0.7, r * 0.8]) => named(name, solid(name, edge, rows, r, ends))
/** How far a square with worn corners reaches past a circle at angle a. */
const corner = (a) => (abs(sin(a)) ** 9 + abs(cos(a)) ** 9) ** (-1 / 9)
/** A head cut as one block: jaw, brow, nose, ears and eyes, its front toward +z. Sizes follow the first block heads. */
const face = (name, x, y, z, s = 1, { long = 1, tip = 0, ears = true, eyes, w = 1 } = {}) => {
  const put = ({ name: n, shape }) => ({ name: n, shape: placed(placed(shape, 0, 0, 0, [tip, 0, 0]), x, y, z) }), W = s * w, H = s * long
  return [
    mass(name, [[-0.185 * H, 0.2 * W, 0.22 * s, 0, 0.016 * s], [-0.09 * H, 0.29 * W, 0.285 * s, 0, 0.004 * s], [0.17 * H, 0.296 * W, 0.29 * s, 0, 0]], 0.028 * s, [0.02 * s, 0.03 * s]),
    cube(name, 0, 0.056 * H, 0.146 * s, 0.25 * W, 0.034 * H, 0.03 * s), cube(name, 0, -0.012 * H, 0.158 * s, 0.044 * W, 0.082 * H, 0.05 * s, undefined, 0.7),
    ...ears ? both((q) => cube(name, q * 0.158 * W, 0, 0, 0.032 * s, 0.084 * s, 0.06 * s)) : [],
    ...eyes ? both((q) => cube(eyes, q * 0.066 * W, 0.022 * H, 0.146 * s, 0.056 * s, 0.024 * s, 0.018 * s)) : [],
  ].map(put)
}
/** A palm, four fingers and a thumb along the arm's end. */
const hand = (name, [x, y, z], [dx, dy, dz], q, s = 1, spread = 0.5) => {
  const l = hypot(dx, dy, dz), d = [dx / l, dy / l, dz / l], across = abs(d[1]) > 0.7 ? [1, 0, 0] : [d[2], 0, -d[0]]
  const at = (f, c) => [x + d[0] * f * s + across[0] * c * s, y + d[1] * f * s, z + d[2] * f * s + across[2] * c * s]
  return [cube(name, ...at(0.045, 0), 0.084 * s, 0.084 * s, 0.084 * s),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => bar(name, [[...at(0.05, i * 0.02), 0.012 * s], [...at(0.115, i * 0.02 * (1 + spread * 0.6)), 0.011 * s], [...at(0.175 - abs(i) * 0.008, i * 0.02 * (1 + spread)), 0.007 * s]], { sides: 6, smooth: 1 })),
    bar(name, [[...at(0.02, q * 0.03), 0.013 * s], [...at(0.08, q * 0.06), 0.009 * s]], { sides: 6, smooth: 1 })]
}
const hair = (name, strands, thick = 0.03) => strands.map((points, i) => bar(name, points.map(([x, y, z], k) => { const t = k / (points.length - 1), w = thick * (1 - t * 0.75) * (1 + 0.25 * sin(i * 2.3)); return [x, y, z, w, w * 0.6] }), { sides: 7, smooth: 2, ends: 0.4 }))

const spirits = {
  // The ferryman, bent under a very wide straw hat, with a pole twice his height.
  do: () => {
    const plan = [[-1.26, 0.06, 0.4], [-1.06, 0.2, 0.32], [-0.6, 0.38, 0.27], [0, 0.44, 0.26], [0.6, 0.38, 0.27], [1.06, 0.2, 0.33], [1.28, 0.06, 0.43]]
    return [
      sheet('body wood', (u, v) => { const [z, w, top] = along(plan, v), a = (u - 0.5) * PI; return [sin(a) * w, top - (top - 0.02 - (abs(z) / 1.28) ** 3 * 0.2) * max(0, cos(a)) ** 0.7, z] }, 14, 22, 0.035),
      ...both((s) => limb('body wood', plan.map(([z, w, top]) => [s * w, top, z, 0.028, 0.02]), { sides: 7 })),
      ...[-0.72, 0.72].map((z) => limb('body wood', [[-0.33, 0.24, z, 0.09, 0.018], [0.33, 0.24, z, 0.09, 0.018]], { sides: 8, square: 4, ends: 0.2 })), limb('body wood', [[0, 0.07, -0.9, 0.2, 0.02], [0, 0.06, 0, 0.36, 0.02], [0, 0.07, 0.9, 0.2, 0.02]], { sides: 10, square: 3 }),
      cloth('body robe', [[0, 1.24, 0.13, 0.1, 0.09], [0, 1.17, 0.11, 0.25, 0.17], [0, 0.98, 0.09, 0.27, 0.2], [0, 0.74, 0.03, 0.24, 0.19], [0, 0.5, 0, 0.29, 0.23], [0, 0.12, -0.01, 0.36, 0.29]], { folds: 10 }),
      bar('body robe', [[-0.255, 0.75, 0.04, 0.03], [-0.17, 0.745, 0.19, 0.03], [0, 0.74, 0.235, 0.03], [0.17, 0.745, 0.19, 0.03], [0.255, 0.75, 0.04, 0.03]], { sides: 8 }),
      bar('arms robe', [[0.2, 1.13, 0.12, 0.09, 0.1], [0.36, 1.0, 0.18, 0.085, 0.085], [0.4, 1.02, 0.3, 0.095, 0.1]], { ends: 0.2 }), bar('arms robe', [[-0.2, 1.13, 0.12, 0.09, 0.1], [-0.26, 0.88, 0.24, 0.085, 0.085], [0.12, 0.78, 0.38, 0.09, 0.1]], { ends: 0.2 }),
      ...hand('arms skin', [0.41, 1.06, 0.33], [0.05, 0.4, 0.1], -1, 0.9), ...hand('arms skin', [0.27, 0.78, 0.4], [1, 0.05, -0.1], 1, 0.9),
      limb('arms wood', [[0.44, 0.02, 0.36, 0.024], [0.42, 0.9, 0.35, 0.03], [0.425, 1.8, 0.34, 0.028], [0.41, 2.56, 0.33, 0.02]], { sides: 9 }), ...[0.5, 1.35, 1.95].map((y) => turned('arms wood', [[0, -0.02], [0.034, -0.012], [0.034, 0.012], [0, 0.02]], [0.423, y, 0.347], 9)),
      ...face('head skin', 0, 1.4, 0.22, 0.94, { tip: 0.28 }), ...both((s) => cube('head robe', s * 0.056, 1.4, 0.352, 0.04, 0.018, 0.02)),
      bar('head beard', [[0, 1.27, 0.35, 0.06, 0.035], [0, 1.15, 0.39, 0.055, 0.032], [0.012, 1.02, 0.4, 0.028, 0.02], [0, 0.94, 0.39, 0.006]], { sides: 9 }), ...both((s) => bar('head beard', [[s * 0.012, 1.315, 0.385, 0.012], [s * 0.06, 1.29, 0.38, 0.014], [s * 0.085, 1.2, 0.375, 0.005]], { sides: 6 })),
      turned('head hat', [[0, 0.32], [0.04, 0.31], [0.2, 0.19], [0.42, 0.075], [0.6, 0], [0.61, -0.015], [0.58, -0.016], [0.36, 0.07], [0.14, 0.17], [0, 0.2]], [0, 1.5, 0.22], 28, [0.12, 0, 0]),
      ...[[0.2, 0.195], [0.33, 0.12], [0.46, 0.065], [0.6, 0.0]].map(([r, y]) => on('head hat', ringData(r, 0.011, 26, 5), [0, 1.5 + y * 0.99, 0.22 + y * 0.12], [0.12, 0, 0])),
    ]
  },
  // The bell keeper: short, very broad, his head sunk between the shoulders, a striking log in his arms.
  chuong: () => [
    ...both((s) => [bar('body robe', [[s * 0.22, 0.5, 0, 0.17, 0.18], [s * 0.24, 0.26, 0, 0.16, 0.17], [s * 0.25, 0.1, 0, 0.17, 0.18]], { ends: 0.2 }), bar('body skin', [[s * 0.25, 0.05, -0.08, 0.075, 0.05], [s * 0.26, 0.05, 0.08, 0.09, 0.05], [s * 0.28, 0.035, 0.2, 0.07, 0.035]], { sides: 10 })]),
    bar('body robe', [[0, 0.4, 0.02, 0.42, 0.32], [0, 0.62, 0.05, 0.47, 0.36], [0, 0.86, 0.02, 0.5, 0.33], [0, 1.04, -0.03, 0.5, 0.28], [0, 1.18, -0.02, 0.34, 0.22], [0, 1.24, 0.03, 0.17, 0.15]], { sides: 26, ends: 0.3 }),
    cloth('body robe', [[0, 0.62, 0.05, 0.47, 0.36], [0, 0.45, 0.03, 0.5, 0.39], [0, 0.24, 0.02, 0.52, 0.41]], { folds: 11, deep: 0.05, rows: 5 }),
    mass('body trim', [[0.52, 1.05, 0.83, 0, 0.045], [0.62, 1.0, 0.79, 0, 0.045]], 0.05, [0.012, 0.012]), ...both((s) => limb('body trim', [[s * 0.03, 0.57, 0.42, 0.03, 0.015], [s * 0.07, 0.42, 0.45, 0.04, 0.014], [s * 0.08, 0.27, 0.45, 0.045, 0.012]], { sides: 7 })), egg('body trim', 0, 0.57, 0.425, 0.09, 0.09, 0.06),
    limb('body trim', [[-0.4, 1.12, 0.12, 0.03, 0.04], [-0.12, 0.92, 0.34, 0.03, 0.05], [0.2, 0.7, 0.4, 0.03, 0.05]], { sides: 8 }),
    ...both((s) => [bar('arms robe', [[s * 0.44, 1.08, 0, 0.17, 0.17], [s * 0.66, 0.94, 0.03, 0.17, 0.17], [s * 0.76, 0.68, 0.12, 0.15, 0.15], [s * 0.7, 0.52, 0.28, 0.15, 0.13]], { ends: 0.25 }), bar('arms skin', [[s * 0.71, 0.55, 0.24, 0.08, 0.08], [s * 0.66, 0.44, 0.38, 0.07, 0.07]], { ends: 0.6 }),
      cube('arms skin', s * 0.65, 0.41, 0.4, 0.16, 0.17, 0.17), ...[0, 1, 2, 3].map((i) => bar('arms skin', [[s * (0.6 + i * 0.036), 0.46, 0.46, 0.021], [s * (0.6 + i * 0.036), 0.47, 0.53, 0.02], [s * (0.6 + i * 0.036), 0.38, 0.545, 0.016]], { sides: 7, smooth: 1 }))]),
    limb('arms wood', [[-0.95, 0.38, 0.42, 0.095], [-0.4, 0.385, 0.42, 0.1], [0.3, 0.375, 0.42, 0.098], [0.95, 0.38, 0.42, 0.102]], { sides: 14, ends: 0.12 }), ...[-0.84, -0.3, 0.3, 0.84].map((x) => on('arms trim', ringData(0.104, 0.016, 16, 6), [x, 0.38, 0.42], [0, 0, PI / 2])), turned('arms trim', [[0, 0], [0.115, 0], [0.12, 0.03], [0.115, 0.12], [0, 0.13]], [0.93, 0.38, 0.42], 16, [0, 0, -PI / 2]),
    ...face('head skin', 0, 1.32, 0.13, 1.16, { w: 1.12, long: 0.9 }), ...both((s) => egg('head wood', s * 0.074, 1.335, 0.29, 0.04, 0.02, 0.02, undefined, 7)),
    bar('head beard', [[0, 1.19, 0.28, 0.13, 0.05], [0, 1.08, 0.32, 0.12, 0.05], [0, 0.97, 0.36, 0.06, 0.03], [0, 0.92, 0.37, 0.015]], { sides: 12 }), ...both((s) => [bar('head beard', [[s * 0.025, 1.37, 0.312, 0.018], [s * 0.09, 1.39, 0.3, 0.022], [s * 0.16, 1.35, 0.255, 0.008]], { sides: 7 }), bar('head beard', [[s * 0.01, 1.235, 0.325, 0.02], [s * 0.08, 1.215, 0.315, 0.022], [s * 0.13, 1.14, 0.3, 0.007]], { sides: 7 })]),
  ],
  // A paper effigy: flat as a card, arms straight out, painted cheeks and streamers.
  giay: () => {
    const flat = (name, rings, d = 0.02) => bar(name, rings.map(([x, y, w, z = 0]) => [x, y, z, w, d]), { ends: 0.12 })
    const spot = (name, x, y, w, h, z = 0.034) => cube(name, x, y, z, w, h, 0.016)
    return [
      ...both((s) => [flat('body paper', [[s * 0.13, 0.7, 0.08], [s * 0.14, 0.35, 0.065], [s * 0.145, 0.1, 0.06]]), flat('body ink', [[s * 0.145, 0.1, 0.065], [s * 0.17, 0.02, 0.1]], 0.028)]),
      flat('body paper', [[0, 1.46, 0.09], [0, 1.4, 0.2], [0, 1.2, 0.19], [0, 1.03, 0.17], [0, 0.86, 0.25], [0, 0.6, 0.33]], 0.026), flat('body red', [[0, 1.09, 0.185], [0, 1.0, 0.195]], 0.036), flat('body red', [[0, 0.645, 0.325], [0, 0.6, 0.335]], 0.032),
      flat('body gold', [[0, 1.0, 0.035, 0.03], [0, 0.72, 0.055, 0.032], [0, 0.42, 0.07, 0.03]], 0.012), bar('body red', [[-0.13, 1.44, 0.034, 0.014, 0.008], [0.02, 1.26, 0.036, 0.016, 0.008], [0.1, 1.1, 0.036, 0.014, 0.008]], { sides: 6 }),
      ...[1.36, 1.26, 1.16].map((y) => spot('body gold', 0.085, y - 0.02, 0.035, 0.035)), ...many(5, (i) => spot('body gold', (i - 2) * 0.12, 0.75, 0.05, 0.05)),
      ...both((s) => [
        bar('arms paper', [[s * 0.17, 1.34, 0, 0.018, 0.06], [s * 0.5, 1.33, 0, 0.018, 0.07], [s * 0.8, 1.3, 0, 0.018, 0.12]], { sides: 14, square: 4, ends: 0.1 }), bar('arms red', [[s * 0.77, 1.305, 0, 0.026, 0.115], [s * 0.82, 1.3, 0, 0.026, 0.125]], { sides: 14, square: 4, ends: 0.1 }),
        cube('arms paper', s * 0.88, 1.32, 0, 0.12, 0.11, 0.03), ...[-1, 0, 1].map((k) => bar('arms paper', [[s * 0.9, 1.32 + k * 0.03, 0, 0.018, 0.012], [s * 0.99, 1.32 + k * 0.05, 0, 0.013, 0.01]], { sides: 7 })),
        ...[[0.9, 'red', 0.44, 0.036], [0.74, 'gold', 0.34, 0.026], [0.58, 'red', 0.26, 0.02]].map(([x, c, long, w], i) => sheet(`arms ${c}`, (u, v) => [s * x + (u - 0.5) * 2 * w + sin(v * 7 + i) * 0.02 * v, 1.24 - v * long, sin(v * 9 + i * 2) * 0.03 * v], 2, 10, 0.01)),
      ]),
      flat('head paper', [[0, 1.5, 0.08], [0, 1.52, 0.19], [0, 1.6, 0.225], [0, 1.94, 0.23]], 0.034), mass('head ink', [[1.87, 0.49, 0.088], [2.03, 0.47, 0.084]], 0.02), ...both((s) => cube('head ink', s * 0.226, 1.82, 0, 0.05, 0.17, 0.09)), ...[-0.14, -0.05, 0.05, 0.14].map((x, k) => cube('head ink', x, 1.872 - k % 2 * 0.012, 0.036, 0.085, 0.05, 0.02)),
      flat('head red', [[0, 2.03, 0.2], [0, 2.07, 0.21]], 0.045), cube('head red', 0, 2.13, 0, 0.13, 0.13, 0.1), bar('head gold', [[0, 2.17, 0, 0.012], [0.02, 2.24, 0, 0.008]], { sides: 6 }),
      ...both((s) => [spot('head ink', s * 0.09, 1.765, 0.066, 0.028, 0.032), bar('head ink', [[s * 0.05, 1.825, 0.032, 0.008, 0.006], [s * 0.1, 1.842, 0.032, 0.009, 0.006], [s * 0.145, 1.825, 0.03, 0.005, 0.005]], { sides: 6 }), spot('head red', s * 0.135, 1.68, 0.085, 0.085, 0.028), spot('head red', s * 0.018, 1.606, 0.045, 0.034, 0.032)]),
      bar('head ink', [[0, 1.74, 0.034, 0.005], [0.006, 1.68, 0.036, 0.006], [-0.008, 1.665, 0.036, 0.005]], { sides: 6 }),
    ]
  },
  // The tall hat: a stick of shadow under a black cone, its arms reaching the ground.
  non: () => [
    cloth('body shade', [[0, 2.14, 0, 0.06, 0.055], [0, 2.06, -0.01, 0.17, 0.1], [0, 1.8, -0.01, 0.16, 0.11], [0, 1.4, 0, 0.12, 0.095], [0, 0.8, 0, 0.15, 0.12], [0, 0.12, 0, 0.2, 0.16]], { folds: 8, deep: 0.16, hem: 0.09, rows: 14 }), bar('body shade', [[0, 2.25, 0.01, 0.045], [0, 2.05, 0, 0.055]], { sides: 9 }),
    ...both((s) => bar('body shade', [[s * 0.07, 0.4, 0, 0.035], [s * 0.075, 0.1, 0, 0.03], [s * 0.08, 0.03, 0.05, 0.035, 0.03], [s * 0.085, 0.018, 0.17, 0.02, 0.016]], { sides: 8 })),
    ...both((s) => [bar('arms shade', [[s * 0.14, 2.04, 0, 0.05], [s * 0.23, 1.86, 0, 0.044], [s * 0.27, 1.45, -0.03, 0.034], [s * 0.28, 1.16, -0.05, 0.036], [s * 0.295, 0.8, 0.01, 0.028], [s * 0.3, 0.42, 0.04, 0.024]], { sides: 9 }), cube('arms shade', s * 0.302, 0.37, 0.045, 0.08, 0.13, 0.05),
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => bar('arms shade', [[s * 0.302 + i * 0.018, 0.33, 0.045, 0.012], [s * 0.305 + i * 0.03, 0.2, 0.06 + abs(i) * 0.01, 0.011], [s * 0.303 + i * 0.026, 0.06, 0.1, 0.004]], { sides: 6 })), bar('arms shade', [[s * 0.27, 0.36, 0.06, 0.012], [s * 0.225, 0.24, 0.1, 0.005]], { sides: 6 })]),
    ...face('head shade', 0, 2.36, 0.01, 0.82, { long: 1.35, w: 0.84, ears: false }), ...both((s) => cube('head eye', s * 0.045, 2.375, 0.122, 0.044, 0.018, 0.016, [0, 0, s * 0.2])),
    turned('head hat', [[0, 0.44], [0.03, 0.43], [0.1, 0.27], [0.24, 0.12], [0.4, 0.03], [0.52, 0], [0.525, -0.012], [0.4, 0.008], [0.2, 0.09], [0, 0.14]], [0, 2.43, 0], 28), limb('head hat', [[0, 2.82, 0, 0.034], [0.015, 2.94, -0.02, 0.02], [0.05, 3.02, -0.05, 0.004]], { sides: 8 }), ...[[0.24, 0.125], [0.38, 0.04], [0.518, -0.004]].map(([r, y]) => on('head hat', ringData(r, 0.012, 26, 5), [0, 2.43 + y, 0])),
    ...both((s) => bar('head shade', [[s * 0.125, 2.5, 0.01, 0.008], [s * 0.1, 2.25, 0.07, 0.007], [0, 2.09, 0.1, 0.008]], { sides: 5 })),
  ],
  // The one in the well: on all fours, its arms far longer than its legs, its hair to the ground.
  gieng: () => [
    bar('body cloth', [[0, 0.6, -0.56, 0.15, 0.12], [0, 0.7, -0.36, 0.21, 0.155], [0, 0.7, -0.08, 0.17, 0.13], [0, 0.8, 0.16, 0.24, 0.15], [0, 0.84, 0.32, 0.17, 0.12], [0, 0.84, 0.44, 0.075, 0.07]], { sides: 18, ends: 0.4 }), ...many(8, (i) => cube('body skin', 0, [0.835, 0.85, 0.845, 0.845, 0.86, 0.895, 0.935, 0.955][i], -0.44 + i * 0.09, 0.05, 0.045, 0.055)),
    sheet('body cloth', (u, v) => { const a = (u - 0.5) * PI * 1.25, z = 0.2 - v * 0.95; return [sin(a) * (0.24 + v * 0.06) * (1 + 0.08 * sin(v * 9 + u * 14)), 0.72 + cos(a) * 0.17 - v * 0.12 - (abs(u - 0.5) * 2) ** 2 * 0.28 + sin(u * 26) * 0.03 * abs(u - 0.5) * 2, z + sin(u * 19) * 0.05 * v] }, 22, 12),
    ...both((s) => [bar('body cloth', [[s * 0.13, 0.64, -0.42, 0.12, 0.13], [s * 0.3, 0.6, -0.3, 0.1, 0.1], [s * 0.38, 0.56, -0.2, 0.095, 0.095]], { ends: 0.5 }), bar('body skin', [[s * 0.38, 0.56, -0.2, 0.068], [s * 0.39, 0.32, -0.42, 0.056], [s * 0.4, 0.1, -0.62, 0.038]], { sides: 9 }), bar('body skin', [[s * 0.4, 0.06, -0.66, 0.04, 0.045], [s * 0.42, 0.045, -0.54, 0.05, 0.035], [s * 0.44, 0.025, -0.42, 0.04, 0.018]], { sides: 9 })]),
    ...both((s) => [bar('arms cloth', [[s * 0.16, 0.84, 0.2, 0.1], [s * 0.34, 0.9, 0.27, 0.085], [s * 0.46, 0.95, 0.31, 0.085]], { ends: 0.3 }), bar('arms skin', [[s * 0.2, 0.84, 0.24, 0.06], [s * 0.56, 0.99, 0.34, 0.05], [s * 0.78, 0.98, 0.42, 0.05], [s * 0.83, 0.6, 0.55, 0.042], [s * 0.82, 0.14, 0.7, 0.034]], { sides: 10 }), bar('arms skin', [[s * 0.82, 0.12, 0.68, 0.04, 0.045], [s * 0.82, 0.055, 0.78, 0.065, 0.034], [s * 0.82, 0.04, 0.86, 0.06, 0.026]], { sides: 10 }),
      ...[-1.5, -0.5, 0.5, 1.5].map((i) => bar('arms skin', [[s * 0.82 + i * 0.032, 0.045, 0.85, 0.018], [s * 0.82 + i * 0.055, 0.075, 0.95, 0.016], [s * 0.82 + i * 0.07, 0.02, 1.08 - abs(i) * 0.02, 0.007]], { sides: 7 })), bar('arms skin', [[s * 0.76, 0.055, 0.76, 0.018], [s * 0.68, 0.055, 0.83, 0.016], [s * 0.65, 0.02, 0.92, 0.007]], { sides: 7 })]),
    ...face('head skin', 0, 0.83, 0.56, 1, { tip: 0.18 }), cube('head eye', -0.062, 0.85, 0.69, 0.055, 0.05, 0.03), bar('head skin', [[0, 0.84, 0.4, 0.06], [0, 0.82, 0.5, 0.06]], { sides: 9 }),
    bar('head hair', [[0, 0.96, 0.44, 0.13, 0.05], [0, 1.0, 0.5, 0.165, 0.09], [0, 0.985, 0.6, 0.155, 0.08], [0, 0.93, 0.69, 0.1, 0.035]], { sides: 16 }), cube('head hair', 0, 0.86, 0.49, 0.36, 0.34, 0.28),
    ...hair('head hair', many(17, (i) => { const a = (i / 16 - 0.5) * 4.3, r = 0.15, gap = a > -0.62 && a < -0.2; if (gap) return []; const x = sin(a) * r, z = 0.55 + cos(a) * r * 1.05; return [[[x * 0.5, 1.02, 0.55 + cos(a) * 0.06], [x * 1.05, 0.93, z + 0.02], [x * 1.25, 0.62, z + 0.04], [x * 1.3 + 0.02 * sin(i * 3), 0.3, z + 0.03 + 0.02 * sin(i)], [x * 1.45, 0.02 + 0.1 * abs(sin(i * 1.7)), z + 0.06]]] }), 0.04),
  ],
  // The fireflies: no body at all, only motes that together read as a person.
  domdom: () => spiritModels.domdom.parts.map(([group, colour, x, y, z, w], i) => { const d = w * (1 + 0.25 * sin(i * 2.7)); return cube(`${group} ${colour}`, x, y, z, d, d, d) }),
  // The white dress: no feet, a skirt that trails off behind, sleeves past her knees, hair to her waist.
  trang: () => [
    cloth('body dress', [[0, 1.68, 0, 0.055, 0.055], [0, 1.6, -0.005, 0.18, 0.105], [0, 1.44, 0.01, 0.165, 0.125], [0, 1.22, 0, 0.12, 0.095], [0, 1.0, -0.02, 0.18, 0.15], [0, 0.62, -0.12, 0.27, 0.27], [0, 0.26, -0.34, 0.35, 0.44]], { folds: 9, deep: 0.13, hem: 0.05, rows: 18 }),
    bar('body dress', [[0, 1.74, 0.005, 0.05], [0, 1.62, 0, 0.055]], { sides: 10 }), bar('body skin', [[0, 1.82, 0.01, 0.045], [0, 1.68, 0, 0.05]], { sides: 10 }),
    cloth('body fold', [[0, 1.12, -0.01, 0.13, 0.105], [0, 0.8, -0.08, 0.21, 0.19], [0, 0.4, -0.34, 0.27, 0.34], [0, 0.14, -0.8, 0.24, 0.36]], { folds: 7, deep: 0.2, hem: 0.05, turn: 0.4, rows: 12 }),
    ...many(5, (i) => { const x = (i - 2) * 0.12; return sheet('body fold', (u, v) => [x * (1 - v * 0.4) + (u - 0.5) * 0.17 * (1 - v * 0.85) + sin(v * 5 + i * 1.7) * 0.07 * v, 0.3 - v * 0.2 + sin(v * 7 + i) * 0.035, -0.5 - v * (1.15 + 0.2 * sin(i * 2))], 3, 14) }),
    sheet('body dress', (u, v) => [(u - 0.5) * mix(0.2, 0.3, v) + sin(v * 4) * 0.02 * v, 1.28 - v * 0.86, 0.11 + sin(v * PI * 0.5) * 0.1 + cos((u - 0.5) * 3) * 0.02 + sin(u * 9) * 0.012 * v], 8, 12), ...both((s) => bar('body fold', [[0, 1.66, 0.062, 0.01], [s * 0.05, 1.56, 0.1, 0.012], [s * 0.1, 1.4, 0.115, 0.01]], { sides: 6 })),
    ...both((s) => [bar('arms dress', [[s * 0.15, 1.57, 0, 0.066], [s * 0.25, 1.4, 0.02, 0.06], [s * 0.3, 1.18, 0.06, 0.06]], { sides: 11, ends: 0.4 }), cloth('arms dress', [[s * 0.27, 1.32, 0.03, 0.06, 0.06], [s * 0.31, 1.1, 0.07, 0.075, 0.08], [s * 0.335, 0.8, 0.1, 0.1, 0.12], [s * 0.35, 0.5, 0.1, 0.13, 0.17]], { folds: 5, deep: 0.16, hem: 0.05, rows: 9, across: 26 }),
      cloth('arms fold', [[s * 0.33, 0.86, 0.1, 0.075, 0.09], [s * 0.35, 0.62, 0.11, 0.1, 0.12], [s * 0.36, 0.42, 0.1, 0.11, 0.14]], { folds: 5, deep: 0.2, hem: 0.05, rows: 6, turn: 1, across: 24 }), bar('arms skin', [[s * 0.31, 1.1, 0.07, 0.036], [s * 0.335, 0.72, 0.13, 0.028]], { sides: 8 }), ...hand('arms skin', [s * 0.337, 0.7, 0.13], [0, -1, 0.08], -s, 0.95, 0.3)]),
    ...face('head skin', 0, 1.9, 0.01, 0.92, { eyes: 'head eye', long: 1.05 }), mass('head hair', [[2.02, 0.37, 0.35, 0, -0.012], [2.1, 0.35, 0.33, 0, -0.014]], 0.035, [0.01, 0.03]), mass('head hair', [[0.98, 0.3, 0.05, 0, -0.17], [1.3, 0.35, 0.08, 0, -0.17], [2.05, 0.366, 0.12, 0, -0.125]], 0.026),
    // Two curtains of hair parted over the brow, a narrow face between them.
    ...both((s) => [bar('head hair', [[s * 0.03, 2.075, 0.13, 0.035, 0.03], [s * 0.095, 2.02, 0.163, 0.05, 0.022], [s * 0.142, 1.86, 0.15, 0.03, 0.04], [s * 0.158, 1.55, 0.13, 0.034, 0.05], [s * 0.155, 1.2, 0.13, 0.02, 0.026], [s * 0.15, 1.12, 0.13, 0.006]]), cube('head hair', s * 0.172, 1.74, 0.0, 0.05, 0.66, 0.24)]),
    ...many(6, (i) => bar('head hair', [[(i - 2.5) * 0.054, 1.05, -0.17, 0.026, 0.022], [(i - 2.5) * 0.05, 0.92 - (i % 2) * 0.05, -0.18, 0.006]])),
  ],
  // The visitor's own shadow: flat, drawn out like one at dusk, racket held off to one side.
  bong: () => {
    const flat = (name, rings, d = 0.035) => bar(name, rings.map(([x, y, w, deep = d]) => [x, y, 0, w, deep]))
    const wire = (name, a, b, r) => limb(name, [[...a, 0, r], [...b, 0, r]], { sides: 6, smooth: 0 })
    return [
      ...both((s) => [flat('body shade', [[s * 0.15, 1.3, 0.15], [s * 0.21, 0.75, 0.105], [s * 0.23, 0.12, 0.075]]), bar('body edge', [[s * 0.23, 0.07, -0.04, 0.085, 0.06], [s * 0.26, 0.06, 0.06, 0.1, 0.055], [s * 0.29, 0.04, 0.16, 0.08, 0.036]], { sides: 12 })]),
      flat('body shade', [[0, 2.12, 0.1], [0, 2.02, 0.3], [0, 1.8, 0.34], [0, 1.45, 0.26], [0, 1.2, 0.3], [0, 1.08, 0.27]], 0.045), flat('body shade', [[0, 2.25, 0.08], [0, 2.05, 0.1]]),
      flat('arms shade', [[-0.28, 1.98, 0.11], [-0.46, 1.65, 0.085], [-0.54, 1.3, 0.07], [-0.55, 1.06, 0.06]]), cube('arms shade', -0.555, 1.0, 0, 0.17, 0.2, 0.07), bar('arms shade', [[0.26, 1.97, 0, 0.036, 0.11], [0.62, 1.9, 0, 0.035, 0.085], [0.97, 1.98, 0, 0.035, 0.065]], { ends: 0.5, sides: 14 }), cube('arms shade', 1.0, 2.0, 0, 0.17, 0.17, 0.08),
      limb('arms edge', [[1.0, 1.86, 0, 0.034], [1.0, 2.2, 0, 0.03]], { sides: 9 }), limb('arms edge', [[1.0, 2.2, 0, 0.018], [1.0, 2.56, 0, 0.016]], { sides: 7 }), limb('arms edge', [...Array(29)].map((_, i) => { const a = i / 28 * PI * 2; return [1.0 + sin(a) * 0.215, 2.83 - cos(a) * 0.275, 0, 0.024, 0.024] }), { sides: 7, smooth: 1, ends: 0 }),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => { const h = 0.27 * Math.sqrt(1 - (i * 0.055 / 0.21) ** 2); return wire('arms edge', [1 + i * 0.055, 2.83 - h], [1 + i * 0.055, 2.83 + h], 0.005) }), ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const w = 0.21 * Math.sqrt(1 - (i * 0.055 / 0.27) ** 2); return wire('arms edge', [1 - w, 2.83 + i * 0.055], [1 + w, 2.83 + i * 0.055], 0.005) }),
      mass('head shade', [[2.15, 0.4, 0.09], [2.22, 0.5, 0.09], [2.62, 0.52, 0.09]], 0.03), bar('head edge', [[-0.255, 2.5, 0.0, 0.05, 0.035], [0, 2.535, 0.028, 0.03, 0.035], [0.255, 2.5, 0.0, 0.05, 0.035]], { sides: 8 }), ...both((s) => bar('head edge', [[-0.25, 2.5, 0, 0.02, 0.03], [-0.38, 2.44 + s * 0.05, 0, 0.014, 0.036], [-0.5, 2.38 + s * 0.1, 0, 0.01, 0.012]], { sides: 7 })),
      ...many(8, (i) => { const a = (i / 7 - 0.5) * 2.5; return bar('head shade', [[sin(a) * 0.18, 2.44 + cos(a) * 0.18, 0, 0.09, 0.036], [sin(a) * 0.27 + 0.02, 2.44 + cos(a) * 0.27, 0, 0.06, 0.03], [sin(a) * 0.35 + 0.06, 2.45 + cos(a) * (0.33 + 0.04 * sin(i * 2)), 0, 0.008, 0.01]], { sides: 9 }) }),
    ]
  },
  // The hiding child: knee-high, a great round head with two buns, a paper pinwheel held up.
  em: () => [
    ...both((s) => [bar('body skin', [[s * 0.085, 0.24, 0, 0.05], [s * 0.088, 0.09, 0, 0.044]], { sides: 10 }), bar('body hair', [[s * 0.088, 0.035, -0.035, 0.045, 0.034], [s * 0.092, 0.035, 0.04, 0.052, 0.034], [s * 0.095, 0.025, 0.085, 0.036, 0.024]], { sides: 10 })]),
    cloth('body dress', [[0, 0.57, 0, 0.06, 0.055], [0, 0.53, 0, 0.13, 0.1], [0, 0.42, 0, 0.14, 0.12], [0, 0.3, 0, 0.2, 0.17], [0, 0.16, 0, 0.245, 0.21]], { folds: 9, deep: 0.08, hem: 0.012, rows: 10 }), cloth('body trim', [[0, 0.195, 0, 0.236, 0.202], [0, 0.152, 0, 0.253, 0.218]], { folds: 9, deep: 0.08, hem: 0.012, rows: 2, even: true }), egg('body trim', 0, 0.47, 0.12, 0.035, 0.035, 0.02), egg('body trim', 0, 0.4, 0.13, 0.035, 0.035, 0.02),
    bar('arms dress', [[-0.11, 0.5, 0, 0.056], [-0.18, 0.41, 0.03, 0.055], [-0.2, 0.33, 0.07, 0.06]], { sides: 11, ends: 0.3 }), ...hand('arms skin', [-0.2, 0.31, 0.08], [0, -1, 0.3], 1, 0.85), bar('arms dress', [[0.11, 0.5, 0, 0.056], [0.22, 0.49, 0.05, 0.055], [0.31, 0.53, 0.1, 0.062]], { sides: 11, ends: 0.3 }), cube('arms skin', 0.36, 0.55, 0.12, 0.1, 0.1, 0.1), ...[0, 1, 2].map((i) => bar('arms skin', [[0.39, 0.525 + i * 0.026, 0.13, 0.014], [0.385, 0.525 + i * 0.026, 0.165, 0.014], [0.35, 0.525 + i * 0.026, 0.165, 0.011]], { sides: 6 })),
    limb('arms stick', [[0.37, 0.44, 0.125, 0.012], [0.37, 1.34, 0.125, 0.01]], { sides: 7 }),
    ...many(4, (k) => { const a0 = k * PI / 2, c = k % 2 ? 'dress' : 'paper'; return sheet(`arms ${c}`, (u, v) => { const r = 0.2 * v, a = a0 + u * PI / 2 * (1 - 0.35 * v), curl = u * v; return [0.37 + cos(a) * r * (1 - curl * 0.35), 1.34 + sin(a) * r * (1 - curl * 0.35), 0.15 + curl * 0.075] }, 6, 6, 0.008) }), egg('arms trim', 0.37, 1.34, 0.2, 0.05, 0.05, 0.04),
    mass('head skin', [[0.565, 0.3, 0.27, 0, 0.01], [0.64, 0.45, 0.4], [0.95, 0.46, 0.41]], 0.045), cube('head skin', 0, 0.715, 0.208, 0.04, 0.036, 0.034), ...both((s) => cube('head skin', s * 0.238, 0.74, 0, 0.036, 0.085, 0.07)),
    // Hair in one mass: a cap, the back and two locks before the ears, a cut fringe.
    mass('head hair', [[0.89, 0.5, 0.45, 0, -0.012], [1.0, 0.48, 0.43, 0, -0.016]], 0.045), mass('head hair', [[0.63, 0.44, 0.09, 0, -0.19], [0.95, 0.49, 0.12, 0, -0.185]], 0.035), ...both((s) => cube('head hair', s * 0.236, 0.88, -0.03, 0.03, 0.16, 0.36)), ...both((s) => cube('head hair', s * 0.23, 0.76, -0.15, 0.036, 0.24, 0.13)),
    ...many(6, (i) => { const x = (i - 2.5) * 0.073; return bar('head hair', [[x, 0.95, 0.19, 0.038, 0.024], [x, 0.9, 0.215, 0.038, 0.02], [x * 1.02, 0.858 - (i % 2) * 0.014, 0.217, 0.026, 0.012]]) }), ...both((s) => bar('head hair', [[s * 0.222, 0.92, 0.13, 0.026, 0.05], [s * 0.236, 0.78, 0.13, 0.022, 0.044], [s * 0.232, 0.63, 0.13, 0.012, 0.016]])),
    ...both((s) => [cube('head hair', s * 0.2, 1.075, -0.03, 0.19, 0.17, 0.19, [0, 0, -s * 0.16], 0.94), cube('head dress', s * 0.183, 0.995, -0.026, 0.15, 0.036, 0.15, [0, 0, -s * 0.16]), ...[-1, 1].map((q) => cube('head dress', s * 0.24 + q * 0.035, 0.985, 0.055, 0.07, 0.05, 0.03, [0, 0, q * 0.5])),
      cube('head hair', s * 0.1, 0.77, 0.203, 0.08, 0.092, 0.02), cube('head eye', s * 0.1, 0.768, 0.211, 0.052, 0.062, 0.014), cube('head hair', s * 0.1, 0.838, 0.206, 0.075, 0.014, 0.014, [0, 0, -s * 0.1])]),
    bar('head dress', [[-0.026, 0.656, 0.202, 0.006], [0, 0.648, 0.202, 0.008], [0.026, 0.656, 0.202, 0.006]], { sides: 6 }),
  ],
  // The incense seller: small and stooped under a shoulder pole, a full basket at either end.
  nhang: () => [
    ...both((s) => limb('body wood', [[s * 0.09, 0.04, -0.05, 0.045, 0.035], [s * 0.1, 0.035, 0.05, 0.055, 0.032], [s * 0.1, 0.025, 0.13, 0.035, 0.02]], { sides: 9 })),
    cloth('body skirt', [[0, 0.78, 0.02, 0.17, 0.14], [0, 0.62, 0.01, 0.2, 0.17], [0, 0.34, 0, 0.22, 0.19], [0, 0.07, 0, 0.255, 0.22]], { folds: 9, deep: 0.08, rows: 10 }),
    bar('body blouse', [[0, 0.68, 0.02, 0.2, 0.16], [0, 0.84, 0.03, 0.195, 0.15], [0, 1.02, 0.06, 0.22, 0.15], [0, 1.12, 0.08, 0.16, 0.12], [0, 1.2, 0.1, 0.07, 0.07]], { sides: 20, ends: 0.15 }), bar('body skirt', [[0.05, 1.17, 0.18, 0.012, 0.01], [0.1, 1.0, 0.205, 0.012, 0.01], [0.12, 0.7, 0.18, 0.012, 0.01]], { sides: 6 }), ...[1.06, 0.94, 0.82].map((y) => cube('body scarf', 0.1, y, 0.205, 0.03, 0.03, 0.02)),
    limb('arms wood', [[-1.18, 1.2, 0, 0.024, 0.034], [-0.6, 1.262, 0, 0.027, 0.045], [0, 1.275, 0, 0.028, 0.05], [0.6, 1.262, 0, 0.027, 0.045], [1.18, 1.2, 0, 0.024, 0.034]], { sides: 9 }),
    bar('arms blouse', [[0.18, 1.08, 0.06, 0.07], [0.32, 0.98, 0.13, 0.062], [0.33, 1.12, 0.13, 0.062]], { sides: 11, ends: 0.3 }), bar('arms skin', [[0.33, 1.1, 0.13, 0.034], [0.33, 1.19, 0.1, 0.034]], { sides: 8 }), cube('arms skin', 0.33, 1.235, 0.065, 0.085, 0.07, 0.09), ...[0, 1, 2].map((i) => bar('arms skin', [[0.3 + i * 0.03, 1.25, 0.08, 0.014], [0.3 + i * 0.03, 1.315, 0.04, 0.014], [0.3 + i * 0.03, 1.3, -0.03, 0.011]], { sides: 6 })),
    bar('arms blouse', [[-0.18, 1.08, 0.06, 0.07], [-0.29, 0.92, 0.06, 0.06], [-0.31, 0.76, 0.12, 0.066]], { sides: 11, ends: 0.3 }), ...hand('arms skin', [-0.312, 0.75, 0.13], [0, -1, 0.3], 1, 0.9),
    ...both((s) => [
      ...many(4, (i) => { const a = i * PI / 2 + PI / 4; return limb('arms wood', [[s * 1.1, 1.2, 0, 0.007], [s * 1.08 + cos(a) * 0.17, 0.85, sin(a) * 0.17, 0.008], [s * 1.05 + cos(a) * 0.32, 0.5, sin(a) * 0.32, 0.009]], { sides: 5 }) }),
      turned('arms basket', [[0, 0.22], [0.2, 0.22], [0.25, 0.235], [0.29, 0.3], [0.335, 0.46], [0.35, 0.52], [0.33, 0.525], [0.29, 0.4], [0, 0.4]], [s * 1.05, 0, 0], 26), ...[[0.262, 0.255], [0.292, 0.32], [0.312, 0.385], [0.328, 0.45], [0.345, 0.52]].map(([r, y], i) => on('arms basket', ringData(r, i === 4 ? 0.02 : 0.012, 24, 6), [s * 1.05, y, 0])),
      ...many(14, (i) => { const a = i * 2.4, r = 0.05 + 0.2 * Math.sqrt(i / 14), x = s * 1.05 + cos(a) * r, z = sin(a) * r, h = 0.74 + 0.16 * abs(sin(i * 1.9)), lean = 0.18; return [limb('arms stick', [[x, 0.36, z, 0.011], [x + cos(a) * r * lean, h, z + sin(a) * r * lean, 0.009]], { sides: 6, smooth: 0 }), ...i % 2 ? [] : [egg('arms ember', x + cos(a) * r * lean, h + 0.01, z + sin(a) * r * lean, 0.034, 0.042, 0.034, undefined, 7)]] }),
    ]),
    ...face('head skin', 0, 1.34, 0.15, 0.88, { tip: 0.2 }), ...both((s) => cube('head skirt', s * 0.052, 1.345, 0.275, 0.036, 0.016, 0.018)),
    mass('head scarf', [[1.43, 0.34, 0.335, 0, 0.125], [1.52, 0.33, 0.32, 0, 0.115], [1.555, 0.28, 0.27, 0, 0.11]], 0.034, [0.012, 0.02]), mass('head scarf', [[1.13, 0.32, 0.1, 0, 0.0], [1.5, 0.34, 0.13, 0, 0.02]], 0.03), ...both((s) => cube('head scarf', s * 0.15, 1.36, 0.12, 0.035, 0.3, 0.25)), bar('head scarf', [[-0.15, 1.36, 0.17, 0.022, 0.03], [-0.09, 1.465, 0.235, 0.024, 0.026], [0, 1.5, 0.255, 0.024, 0.026], [0.09, 1.465, 0.235, 0.024, 0.026], [0.15, 1.36, 0.17, 0.022, 0.03]], { sides: 8 }), ...both((s) => bar('head scarf', [[s * 0.15, 1.38, 0.15, 0.02, 0.07], [s * 0.14, 1.24, 0.17, 0.02, 0.06], [s * 0.03, 1.145, 0.23, 0.022, 0.03]], { sides: 9 })),
    cube('head scarf', 0, 1.14, 0.24, 0.07, 0.055, 0.05), ...both((s) => bar('head scarf', [[s * 0.01, 1.14, 0.25, 0.018, 0.012], [s * 0.05, 1.05, 0.27, 0.034, 0.01], [s * 0.06, 0.97, 0.265, 0.012, 0.008]], { sides: 7 })), sheet('head scarf', (u, v) => { const a = (u - 0.5) * 2.4; return [sin(a) * (0.16 + v * 0.05), 1.36 - v * 0.34 + (abs(u - 0.5) * 2) ** 2 * 0.12 * v, 0.1 - cos(a) * (0.15 + v * 0.06)] }, 14, 6),
  ],
  // The old scholar: seated behind a low desk, his brush raised, his scroll run out over the ground.
  thay: () => {
    const page = (v) => v < 0.32 ? [0.49, mix(0.44, 0.92, v / 0.32)] : v < 0.52 ? (() => { const t = (v - 0.32) / 0.2; return [0.49 - 0.46 * t ** 1.3, 0.92 + 0.1 * sin(t * PI * 0.5) + 0.04 * t] })() : (() => { const t = (v - 0.52) / 0.48; return [0.03 + 0.012 * sin(t * 12) * (1 - t), 1.06 + t * 0.94] })()
    const stroke = (x, z, w, d, turn = 0) => cube('body ink', x, 0.05, z, w, 0.012, d, [0, turn, 0])
    return [
      bar('body robe', [[-0.56, 0.12, 0.12, 0.13, 0.1], [-0.36, 0.15, 0.18, 0.19, 0.14], [0, 0.15, 0.14, 0.24, 0.13], [0.36, 0.15, 0.18, 0.19, 0.14], [0.56, 0.12, 0.12, 0.13, 0.1]], { sides: 16 }), bar('body robe', [[0, 0.06, -0.1, 0.4, 0.3], [0, 0.2, -0.08, 0.36, 0.27]], { sides: 20, ends: 0.3 }),
      cloth('body robe', [[0, 0.98, -0.01, 0.07, 0.07], [0, 0.9, -0.03, 0.22, 0.14], [0, 0.72, -0.03, 0.24, 0.17], [0, 0.5, -0.05, 0.25, 0.19], [0, 0.28, -0.05, 0.33, 0.26], [0, 0.04, -0.04, 0.5, 0.38]], { folds: 9, deep: 0.07, rows: 12 }), ...both((s) => limb('body trim', [[s * 0.02, 0.96, 0.06, 0.02, 0.014], [s * 0.05, 0.85, 0.115, 0.026, 0.014], [-s * 0.03, 0.66, 0.15, 0.026, 0.014], [-s * 0.06, 0.5, 0.155, 0.024, 0.012]], { sides: 7 })),
      limb('body wood', [[-0.67, 0.42, 0.68, 0.26, 0.028], [0.67, 0.42, 0.68, 0.26, 0.028]], { sides: 12, square: 5, ends: 0.12 }), ...both((s) => [limb('body wood', [[s * 0.67, 0.44, 0.44, 0.028, 0.026], [s * 0.7, 0.465, 0.68, 0.034, 0.03], [s * 0.67, 0.44, 0.92, 0.028, 0.026]], { sides: 7 }), ...[0.48, 0.88].map((z) => limb('body wood', [[s * 0.56, 0.4, z, 0.04], [s * 0.6, 0.24, z + (z > 0.6 ? 0.02 : -0.02), 0.034], [s * 0.55, 0.08, z, 0.028], [s * 0.6, 0.025, z, 0.04, 0.036]], { sides: 9 }))]), limb('body wood', [[-0.55, 0.36, 0.9, 0.014, 0.045], [0, 0.375, 0.9, 0.014, 0.026], [0.55, 0.36, 0.9, 0.014, 0.045]], { sides: 7 }),
      sheet('body paper', (u, v) => { const [y, z] = page(v); return [(u - 0.5) * 0.42, y - 0.03, z] }, 2, 44, 0.01), bar('body paper', [[-0.23, 0.04, 2.02, 0.036], [0.23, 0.04, 2.02, 0.036]], { sides: 12, ends: 0.1 }), ...both((s) => egg('body wood', s * 0.25, 0.04, 2.02, 0.06, 0.05, 0.05, undefined, 8)),
      ...many(8, (i) => { const x = i % 2 ? 0.1 : -0.1, z = 1.17 + Math.floor(i / 2) * 0.2; return [stroke(x, z, 0.12, 0.022, 0.08), stroke(x, z + 0.045, 0.024, 0.11), stroke(x - 0.035, z + 0.075, 0.07, 0.02, 0.7), stroke(x + 0.038, z + 0.075, 0.07, 0.022, -0.7)] }),
      turned('body ink', [[0, 0], [0.09, 0], [0.095, 0.03], [0.085, 0.045], [0.07, 0.03], [0, 0.028]], [0.46, 0.45, 0.66], 18), bar('body ink', [[-0.4, 0.47, 0.6, 0.02], [-0.42, 0.47, 0.78, 0.02]], { sides: 8, square: 4 }),
      bar('arms robe', [[-0.2, 0.88, 0, 0.09], [-0.36, 0.7, 0.1, 0.09, 0.1], [-0.33, 0.6, 0.34, 0.1, 0.12]], { ends: 0.2 }), sheet('arms robe', (u, v) => { const a = u * PI * 2; return [-0.33 + cos(a) * (0.08 + v * 0.03), 0.6 - v * 0.12 - sin(a) * 0.1, 0.3 + v * 0.16 + sin(a) * 0.04] }, 16, 3), ...hand('arms skin', [-0.28, 0.55, 0.45], [0.35, -0.3, 1], 1, 0.9),
      bar('arms robe', [[0.2, 0.88, 0, 0.09], [0.38, 0.76, 0.12, 0.09, 0.1], [0.36, 0.78, 0.36, 0.1, 0.12]], { ends: 0.2 }), cloth('arms robe', [[0.37, 0.8, 0.28, 0.07, 0.12], [0.37, 0.68, 0.3, 0.075, 0.14], [0.37, 0.52, 0.31, 0.06, 0.12]], { folds: 4, deep: 0.12, rows: 5, across: 18 }), bar('arms skin', [[0.36, 0.8, 0.36, 0.036], [0.345, 0.8, 0.46, 0.034]], { sides: 8 }), cube('arms skin', 0.34, 0.8, 0.49, 0.09, 0.09, 0.09), ...[0, 1, 2].map((i) => bar('arms skin', [[0.375, 0.775 + i * 0.026, 0.5, 0.013], [0.36, 0.775 + i * 0.026, 0.545, 0.013], [0.325, 0.775 + i * 0.026, 0.54, 0.01]], { sides: 6 })),
      limb('arms wood', [[0.345, 0.66, 0.53, 0.013], [0.335, 1.08, 0.51, 0.011]], { sides: 8 }), bar('arms ink', [[0.345, 0.67, 0.53, 0.018], [0.346, 0.61, 0.533, 0.021], [0.348, 0.545, 0.537, 0.003]], { sides: 9 }),
      ...face('head skin', 0, 1.14, 0.02, 0.95, { tip: 0.12 }), ...both((s) => [cube('head ink', s * 0.055, 1.14, 0.155, 0.036, 0.016, 0.018), bar('head beard', [[s * 0.02, 1.185, 0.17, 0.01], [s * 0.065, 1.2, 0.16, 0.014], [s * 0.125, 1.165, 0.12, 0.005]], { sides: 6 }), bar('head beard', [[s * 0.008, 1.075, 0.175, 0.01], [s * 0.05, 1.05, 0.17, 0.012], [s * 0.07, 0.95, 0.165, 0.005]], { sides: 6 })]),
      bar('head beard', [[0, 1.015, 0.13, 0.055, 0.03], [0, 0.9, 0.165, 0.05, 0.026], [0.01, 0.78, 0.17, 0.028, 0.018], [0, 0.68, 0.165, 0.005]], { sides: 10 }),
      ...[0, 1, 2].map((i) => named('head turban', { shape: placed(mass('', [[-0.034, 0.385 - i * 0.03, 0.375 - i * 0.03], [0.036, 0.38 - i * 0.03, 0.37 - i * 0.03]], 0.04, [0.014, 0.014]).shape, 0, 1.262 + i * 0.06, -0.002, [(i - 1) * 0.05, 0, (1 - i) * 0.05]) })),
    ]
  },
  // The lantern walk: four small hooded figures in file, the first under a great carp.
  ruoc: () => {
    const star = (c, x, y, z) => [...many(5, (i) => { const a = i * PI * 0.4 + PI / 2, at = (t, r) => [x + cos(t) * r, y + sin(t) * r]; return limb(`arms ${c}`, [[...at(a, 0.02), z, 0.085, 0.06], [...at(a, 0.11), z, 0.055, 0.045], [...at(a, 0.235), z, 0.006, 0.006]], { sides: 8, smooth: 1 }) }), on('arms stick', ringData(0.235, 0.008, 26, 5), [x, y, z], [PI / 2, 0, 0]), egg('arms lamp', x, y, z, 0.1, 0.1, 0.15)]
    const round = (c, x, y, z) => [turned(`arms ${c}`, [[0, -0.15], [0.075, -0.15], [0.14, -0.1], [0.175, 0], [0.14, 0.1], [0.075, 0.15], [0, 0.15]], [x, y, z], 20), ...many(8, (i) => { const a = i * PI / 4; return limb('arms stick', [-0.15, -0.09, 0, 0.09, 0.15].map((h) => { const r = 0.18 * Math.sqrt(max(0.17, 1 - (h / 0.165) ** 2)); return [x + cos(a) * r, y + h, z + sin(a) * r, 0.005] }), { sides: 5 }) }), ...[-1, 1].map((s) => turned('arms stick', [[0, -0.02], [0.085, -0.02], [0.085, 0.02], [0, 0.02]], [x, y + s * 0.16, z], 14)), bar('arms red', [[x, y - 0.18, z, 0.012], [x, y - 0.25, z, 0.022], [x, y - 0.33, z, 0.008]], { sides: 7 })]
    return [
      ...[1.8, 0.6, -0.6, -1.8].flatMap((z, i) => { const s = 1 - i * 0.05; return [
        cloth('body cloak', [[0, 0.88 * s, z, 0.07, 0.07], [0, 0.8 * s, z, 0.15, 0.13], [0, 0.55 * s, z, 0.18, 0.17], [0, 0.06, z, 0.25 * s, 0.24 * s]], { folds: 8, deep: 0.1, rows: 9, turn: i }), ...both((q) => limb('body stick', [[q * 0.075, 0.03, z, 0.038, 0.028], [q * 0.08, 0.026, z + 0.12, 0.036, 0.024]], { sides: 8 })),
        bar('arms cloak', [[0.12, 0.78 * s, z + 0.02, 0.05], [0.24, 0.68 * s, z + 0.08, 0.05], [0.26, 0.74, z + 0.15, 0.052]], { sides: 9, ends: 0.3 }), cube('arms hood', 0.26, 0.76, z + 0.16, 0.075, 0.07, 0.075),
        bar('head hood', [[0, 0.84, z, 0.12, 0.11], [0, 0.92, z, 0.17, 0.165], [0, 1.03, z - 0.01, 0.165, 0.17], [0, 1.14, z - 0.04, 0.105, 0.12], [0.01, 1.25, z - 0.09, 0.05, 0.055], [0.02, 1.31, z - 0.15, 0.012]], { sides: 18, ends: 0.3 }), cube('head cloak', 0, 0.975, z + 0.118, 0.225, 0.25, 0.12), bar('head hood', [...Array(19)].map((_, k) => { const a = k / 18 * PI * 2; return [sin(a) * 0.115, 0.98 - cos(a) * 0.13, z + 0.148 - abs(sin(a)) * 0.02, 0.02, 0.02] }), { sides: 7, smooth: 1, ends: 0 }),
        ...both((q) => cube('head eye', q * 0.05, 0.99, z + 0.172, 0.042, 0.05, 0.02)), limb('arms stick', [[0.26, 0.42, z + 0.16, 0.015], [0.26, i ? 1.64 : 1.95, z + 0.16, 0.012]], { sides: 7 }),
      ] }),
      ...star('red', 0.26, 1.78, 0.76), ...round('lamp', 0.26, 1.78, -0.44), ...star('red', 0.26, 1.78, -1.64),
      bar('arms red', [[0.26, 2.16, 1.44, 0.04, 0.07], [0.26, 2.17, 1.62, 0.1, 0.15], [0.26, 2.17, 1.92, 0.165, 0.235], [0.26, 2.15, 2.2, 0.16, 0.21], [0.26, 2.13, 2.36, 0.13, 0.16]], { sides: 20, ends: 0.3 }), limb('arms lamp', [[0.26, 2.13, 2.33, 0.14, 0.17], [0.26, 2.12, 2.46, 0.11, 0.125], [0.26, 2.11, 2.55, 0.06, 0.06]], { sides: 18, ends: 0.5 }),
      ...many(4, (r) => many(5, (i) => both((q) => { const z = 2.2 - r * 0.15, k = [1, 1.02, 0.86, 0.6][r], a = (i - 2) * 0.5 + (r % 2) * 0.25; return egg('arms lamp', 0.26 + q * cos(a) * 0.158 * k, 2.16 + sin(a) * 0.215 * k, z, 0.022, 0.085 * k, 0.1, [0, 0, q * a], 7) }))),
      ...both((q) => [cube('arms eye', 0.26 + q * 0.115, 2.19, 2.44, 0.05, 0.075, 0.075), cube('arms cloak', 0.26 + q * 0.137, 2.19, 2.45, 0.02, 0.04, 0.04), limb('arms lamp', [[0.26 + q * 0.06, 2.09, 2.54, 0.008], [0.26 + q * 0.13, 2.0, 2.6, 0.007], [0.26 + q * 0.15, 1.9, 2.56, 0.003]], { sides: 5 }),
        sheet('arms lamp', (u, v) => [0.26 + q * (0.15 + v * 0.14), 2.05 - v * 0.1 + sin(u * 14) * 0.012 * v, 2.2 - v * 0.12 + (u - 0.5) * (0.07 + v * 0.17)], 8, 4, 0.012), sheet('arms lamp', (u, v) => [0.26 + sin(u * 6 + v * 3) * 0.025 * v, 2.16 + q * (0.03 + v * (0.08 + u * 0.18)), 1.47 - v * (0.32 - u * 0.12)], 6, 6, 0.012)]),
      sheet('arms lamp', (u, v) => [0.26, 2.37 + max(0, sin(u * PI)) ** 0.6 * 0.15 * v + 0.015 * sin(u * 34) * v, 2.2 - u * 0.52 - v * 0.05], 16, 4, 0.014),
    ]
  },
}

// --- The little ghosts: one round sheet with a hinged head, and what sets each apart ---
/** The sheet every ghost but the lamp shares: a scalloped skirt, stubby arms, a mouth between two halves that close. */
const sheeted = () => {
  const front = 0.487, tooth = (name, x, y, h) => cube(name, x, y, 0.415, 0.1, h, 0.08, undefined, 1, 0.018)
  return [
    cloth('body skin', [[0, 0.68, 0, 0.462, 0.446], [0, 0.5, 0, 0.45, 0.435], [0, 0.3, 0, 0.44, 0.425], [0, 0.05, 0, 0.475, 0.46]], { folds: 8, deep: 0.075, hem: 0.045, rows: 9, across: 64 }), cloth('body shade', [[0, 0.4, 0, 0.41, 0.395], [0, 0.2, 0, 0.41, 0.395], [0, 0.03, 0, 0.43, 0.415]], { folds: 8, deep: 0.09, hem: 0.045, rows: 5, across: 64, turn: PI / 8 }),
    ...both((s) => bar('arms skin', [[s * 0.4, 0.6, 0.12, 0.1, 0.1], [s * 0.53, 0.56, 0.2, 0.1, 0.1], [s * 0.57, 0.54, 0.36, 0.085, 0.09]])),
    mass('jaw skin', [[0.55, 0.88, 0.85], [0.66, 0.97, 0.935], [0.853, 0.98, 0.945]], 0.06, [0.05, 0.008]), mass('mouth mouth', [[0.843, 0.84, 0.8, 0, 0.01], [0.862, 0.84, 0.8, 0, 0.01]], 0.05, [0.004, 0.004]),
    ...[-0.3, -0.1, 0.1, 0.3].map((x) => tooth('mouth tooth', x, 0.885, 0.08)),
    mass('top skin', [[0.853, 0.98, 0.945], [0.98, 1.0, 0.965], [1.22, 0.985, 0.95], [1.42, 0.86, 0.83], [1.5, 0.72, 0.7]], 0.06, [0.008, 0.05]), mass('mouthtop mouth', [[0.841, 0.84, 0.8, 0, 0.01], [0.858, 0.84, 0.8, 0, 0.01]], 0.05, [0.004, 0.004]),
    ...[-0.2, 0, 0.2].map((x) => tooth('mouthtop tooth', x, 0.81, 0.09)),
    ...both((s) => [cube('top blush', s * 0.36, 0.955, front - 0.012, 0.13, 0.065, 0.02), cube('eyes ink', s * 0.215, 1.08, front - 0.004, 0.135, 0.215, 0.03, undefined, 1, 0.028), cube('eyes shine', s * 0.215 - 0.026, 1.135, front + 0.011, 0.054, 0.072, 0.014), cube('eyes shine', s * 0.215 + 0.03, 1.02, front + 0.011, 0.026, 0.032, 0.014)]),
    bar('smile ink', [[-0.07, 0.978, front, 0.012], [-0.035, 0.95, front, 0.014], [0.035, 0.95, front, 0.014], [0.07, 0.978, front, 0.012]], { smooth: 6 }),
  ]
}
const loop = (name, cx, cy, z, w, h, r, sides = 8) => limb(name, [...Array(27)].map((_, i) => { const a = i / 26 * PI * 2; return [cx + sin(a) * w, cy - cos(a) * h, z, r] }), { sides, smooth: 1, ends: 0 })
const ghosts = {
  // White, with a curl on top: the one that stretches and gulps.
  phong: () => [...sheeted(), bar('top shade', [[0, 1.47, 0, 0.09], [0.05, 1.58, 0, 0.066], [0.16, 1.655, 0, 0.05], [0.26, 1.63, 0, 0.036], [0.265, 1.555, 0, 0.022], [0.21, 1.545, 0, 0.008]], { sides: 12 })],
  // Small and peachy, with a bow: it rides on heads.
  dinh: () => [...sheeted(), ...both((s) => [bar('top ribbon', [[s * 0.03, 1.53, 0.28, 0.03, 0.035], [s * 0.13, 1.56, 0.28, 0.05, 0.085], [s * 0.25, 1.575, 0.26, 0.05, 0.115], [s * 0.31, 1.57, 0.25, 0.03, 0.08]], { sides: 12 }), bar('top ribbon', [[s * 0.03, 1.5, 0.29, 0.035, 0.02], [s * 0.1, 1.41, 0.355, 0.05, 0.016], [s * 0.15, 1.31, 0.42, 0.045, 0.014]], { sides: 9 })]), cube('top knot', 0, 1.53, 0.3, 0.11, 0.13, 0.11)],
  // Lilac, with a headband and a racket, and the gravestone it turns into.
  nhai: () => [...sheeted(),
    mass('top ribbon', [[1.16, 1.025, 0.99], [1.255, 1.015, 0.98]], 0.062, [0.014, 0.014]), cube('top ribbon', 0.31, 1.21, -0.5, 0.11, 0.12, 0.08), ...both((s) => bar('top ribbon', [[0.31, 1.21, -0.5, 0.014, 0.03], [0.4, 1.17 + s * 0.05, -0.59, 0.014, 0.05], [0.45, 1.08 + s * 0.09, -0.68, 0.01, 0.035]], { sides: 8 })),
    limb('arms frame', [[0.62, 0.42, 0.36, 0.032], [0.64, 0.62, 0.39, 0.034]], { sides: 10 }), limb('arms frame', [[0.64, 0.62, 0.39, 0.016], [0.66, 0.86, 0.42, 0.016]], { sides: 8 }), loop('arms frame', 0.66, 1.05, 0.42, 0.155, 0.195, 0.018),
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => { const x = i * 0.04, h = 0.19 * Math.sqrt(1 - (x / 0.15) ** 2); return limb('arms string', [[0.66 + x, 1.05 - h, 0.42, 0.0045], [0.66 + x, 1.05 + h, 0.42, 0.0045]], { sides: 5, smooth: 0 }) }), ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const y = i * 0.04, w = 0.15 * Math.sqrt(1 - (y / 0.19) ** 2); return limb('arms string', [[0.66 - w, 1.05 + y, 0.42, 0.0045], [0.66 + w, 1.05 + y, 0.42, 0.0045]], { sides: 5, smooth: 0 }) }),
    limb('disguise stone', [[0, 0.04, 0, 0.62, 0.34], [0, 0.17, 0, 0.6, 0.32], [0, 0.2, 0, 0.55, 0.27]], { sides: 24, square: 6, ends: 0.1, smooth: 1 }), limb('disguise stone', [[0, 0.18, 0, 0.5, 0.2], [0, 0.98, 0, 0.5, 0.2], [0, 1.18, 0, 0.465, 0.198], [0, 1.33, 0, 0.35, 0.19], [0, 1.41, 0, 0.2, 0.175]], { sides: 26, square: 5, ends: 0.25 }),
    limb('disguise carved', [[0, 0.42, 0.198, 0.29, 0.014], [0, 0.9, 0.198, 0.29, 0.014], [0, 1.09, 0.196, 0.24, 0.014], [0, 1.17, 0.194, 0.14, 0.014]], { sides: 18, square: 5, ends: 0.1 }), ...both((s) => egg('disguise ink', s * 0.13, 0.9, 0.212, 0.09, 0.15, 0.024, undefined, 11)), ...[0.68, 0.58].map((y) => limb('disguise stone', [[-0.17, y, 0.21, 0.012], [0.17, y, 0.21, 0.012]], { sides: 6 })),
    ...many(13, (i) => { const a = i * 2.4; return egg('disguise moss', cos(a) * 0.6, 0.05 + 0.03 * abs(sin(i * 3)), sin(a) * 0.33, 0.2 + 0.08 * sin(i), 0.13, 0.17, undefined, 9) }), ...many(5, (i) => egg('disguise moss', -0.46 + i * 0.05, 1.12 + i * 0.075, 0.08 - i * 0.03, 0.11, 0.075, 0.16, undefined, 8))],
  // Mint, with two ears and a very long tongue.
  luoi: () => [...sheeted(), ...both((s) => [bar('top skin', [[s * 0.25, 1.32, 0, 0.13, 0.09], [s * 0.31, 1.5, 0, 0.095, 0.065], [s * 0.36, 1.68, 0, 0.03, 0.028]], { sides: 13 }), bar('top shade', [[s * 0.275, 1.42, 0.066, 0.068, 0.02], [s * 0.315, 1.54, 0.05, 0.05, 0.02], [s * 0.345, 1.63, 0.03, 0.016, 0.012]], { sides: 9 })]),
    bar('tongue tongue', [[0, 0.845, 0.28, 0.13, 0.036], [0, 0.85, 0.6, 0.15, 0.042], [0, 0.842, 0.95, 0.165, 0.045], [0, 0.825, 1.2, 0.14, 0.04], [0, 0.812, 1.3, 0.075, 0.03]], { sides: 16, ends: 0.6 }), ...both((s) => bar('tongue tongue', [[s * 0.07, 0.875, 0.4, 0.05, 0.018], [s * 0.078, 0.88, 0.9, 0.06, 0.02], [s * 0.05, 0.855, 1.2, 0.03, 0.012]], { sides: 9 }))],
  // Yellow with a sprout; underground it is a moving mound with two eyes.
  chui: () => [...sheeted(), bar('top stem', [[0, 1.47, 0, 0.045], [0.015, 1.58, 0, 0.026], [0, 1.72, 0, 0.022]], { sides: 9 }),
    ...both((s) => [sheet('top leaf', (u, v) => { const w = 0.1 * sin(PI * min(1, max(0, v)) ** 0.8) ** 0.8, c = (u - 0.5) * 2; return [s * v * 0.32, 1.71 + 0.13 * sin(v * 2.4) + s * 0.02 + abs(c) * w * 0.35, c * w] }, 6, 12, 0.016), bar('top stem', [[0, 1.71, 0, 0.012], [s * 0.15, 1.71 + 0.13 * sin(1.15) + s * 0.02, 0, 0.009], [s * 0.28, 1.71 + 0.13 * sin(2.1) + s * 0.02, 0, 0.004]], { sides: 6 })]),
    ...[[0, 0, 1.2, 0.36, 1.0], [0.1, -0.55, 0.9, 0.25, 0.7], [-0.1, -1.0, 0.7, 0.17, 0.55]].map(([x, z, w, h, d], k) => { const shape = eggData(w, h * 2, d, 22), p = shape.positions; for (let i = 0; i < p.length; i += 3) { const swell = 1 + 0.05 * sin(p[i] * 9 + k) * cos(p[i + 2] * 8 + k * 2); p[i] *= swell; p[i + 1] = max(-0.02, p[i + 1] * swell); p[i + 2] *= swell } return on('disguise earth', shape, [x, 0.01, z]) }),
    ...many(12, (i) => { const a = i * 2.4; return egg('disguise earth', cos(a) * (0.5 + 0.12 * sin(i)), 0.04, -0.15 + sin(a) * 0.5, 0.13 + 0.05 * sin(i * 2), 0.1, 0.12, undefined, 8) }), ...both((s) => [egg('disguise peek', s * 0.17, 0.4, 0.27, 0.19, 0.23, 0.18), egg('disguise ink', s * 0.165, 0.41, 0.345, 0.09, 0.12, 0.05, undefined, 11)])],
  // A silk lantern on a pole, which is really a face.
  den: () => {
    // The lantern itself is square, as its first model was: ribs down every side, its face on the front.
    const front = 0.44, silk = [[1.785, 0.52, 0.52], [1.9, 0.84, 0.82], [2.0, 0.9, 0.88], [2.2, 0.9, 0.88], [2.3, 0.84, 0.82], [2.415, 0.52, 0.52]]
    const rib = (x, z) => bar('top shade', silk.map(([y, w, d]) => [x * w * 0.502, y, z * d * 0.502, 0.009]), { smooth: 0 })
    return [
      mass('pole pole', [[0, 0.52, 0.52], [0.07, 0.5, 0.5], [0.12, 0.3, 0.3], [0.18, 0.2, 0.2], [0.3, 0.14, 0.14]], 0.03), mass('pole pole', [[0.2, 0.115, 0.115], [1.7, 0.1, 0.1]], 0.02), mass('pole brass', [[1.38, 0.15, 0.15], [1.42, 0.21, 0.21], [1.5, 0.21, 0.21], [1.54, 0.15, 0.15]], 0.02), cube('pole brass', 0, 0.3, 0, 0.19, 0.06, 0.19),
      mass('top wood', [[1.68, 0.3, 0.3], [1.74, 0.48, 0.48], [1.8, 0.5, 0.5]], 0.025), mass('top skin', silk, 0.05, [0.01, 0.01]),
      ...both((s) => [rib(s, -0.4), rib(s, 0), rib(s, 0.4), rib(s * 0.4, -1), rib(0, -1), rib(s * 0.96, 0.96), rib(s * 0.96, -0.96)]),
      mass('top wood', [[2.4, 0.5, 0.5], [2.48, 0.5, 0.5]], 0.025),
      // A tiled roof: eaves that turn up at its corners, ridges down to them, a brass finial.
      mass('top tile', [[2.475, 0.76, 0.76], [2.515, 0.76, 0.76], [2.56, 0.44, 0.44], [2.62, 0.26, 0.26], [2.67, 0.16, 0.16]], 0.022, [0.012, 0.014]), ...both((s) => both((q) => bar('top tile', [[s * 0.06, 2.66, q * 0.06, 0.022], [s * 0.2, 2.57, q * 0.2, 0.024], [s * 0.36, 2.525, q * 0.36, 0.024], [s * 0.42, 2.575, q * 0.42, 0.014]]))),
      cube('top brass', 0, 2.685, 0, 0.12, 0.04, 0.12), cube('top brass', 0, 2.75, 0, 0.09, 0.09, 0.09, undefined, 0.8), cube('top brass', 0, 2.815, 0, 0.035, 0.05, 0.035),
      cube('top brass', 0, 1.65, 0.14, 0.05, 0.07, 0.05), ...many(5, (i) => bar('top shade', [[(i - 2) * 0.011, 1.62, 0.14, 0.007], [(i - 2) * 0.015, 1.44 - 0.01 * (i % 2), 0.145, 0.006]])),
      ...both((s) => [cube('top shade', s * 0.3, 2.035, front, 0.13, 0.065, 0.02), cube('eyes ink', s * 0.165, 2.145, front + 0.006, 0.105, 0.17, 0.028, undefined, 1, 0.022), cube('eyes shine', s * 0.165 - 0.02, 2.19, front + 0.02, 0.042, 0.056, 0.014), cube('eyes shine', s * 0.165 + 0.024, 2.1, front + 0.02, 0.02, 0.025, 0.014)]),
      bar('smile ink', [[-0.075, 2.03, front + 0.004, 0.01], [-0.04, 2.005, front + 0.004, 0.012], [0.04, 2.005, front + 0.004, 0.012], [0.075, 2.03, front + 0.004, 0.01]], { smooth: 6 }), cube('mouthtop mouth', 0, 1.95, front - 0.012, 0.26, 0.14, 0.05),
    ]
  },
}

const wanted = process.argv.slice(2)
for (const [list, groups, models] of [[spirits, spiritGroups, spiritModels], [ghosts, ghostGroups, ghostModels]]) for (const [name, make] of Object.entries(list)) {
  if (wanted.length && !wanted.includes(name)) continue
  const materials = {}, surfaces = make().flat(9).map(({ name: label, shape }) => {
    const [group, colour] = label.split(' '), hex = models[name].colors[colour], by = groups.indexOf(group) * 2.5
    if (!hex || by < 0 || [...shape.positions, ...shape.normals].some((v) => !Number.isFinite(v))) throw new Error(`${name}: ${label}`)
    materials[label] ??= { pbrMetallicRoughness: { baseColorFactor: [...rgb(hex), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    const indices = shape.indices.slice()
    // glTF winds the other way round from Babylon.
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    return { material: label, positions: shape.positions.map((v, i) => i % 3 ? v : v + by), normals: shape.normals, indices }
  })
  pack(`cemetery/soft/${name}.glb`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/spirits.mjs')
}
