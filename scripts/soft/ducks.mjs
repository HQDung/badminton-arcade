// The plaza's ducks: node scripts/soft/ducks.mjs. A duck faces -z with its feet on y = 0.
// Square, joined figures with the sizes and every detail of the first block duck in src/lobbyAvatar.ts (docs/LOOK.md, People).
// Surfaces are named by role; src/softDuck.ts gives each visitor its own colours.
import { block, cuts, solid, tuft } from '../../src/blockShapes.ts'
import { pack } from './pack.mjs'

const cut = cuts.block, both = (make) => [-1, 1].flatMap(make)
const box = (role, at, size, turn, top = 1, worn = Math.min(0.03, ...size.map((v) => v * 0.2))) => block(role, cut, at, size, worn, turn, top)
const bar = (role, ...points) => tuft(role, cut, points)

// ---- Body, in root space ----
const trunk = [[0.41, 0.7, 0.72, 0, 0.05], [0.52, 0.82, 0.84, 0, 0.047], [0.9, 0.84, 0.86, 0, 0.047], [1.13, 0.7, 0.74, 0, 0.02]]
const body = [
  solid('feathers', cut, trunk, 0.05, [0.04, 0.045]),
  // The tail lifts out of the back and ends square.
  bar('feathers', [0, 0.8, 0.36, 0.46, 0.32], [0, 0.9, 0.52, 0.4, 0.24], [0, 0.985, 0.66, 0.3, 0.13]),
  solid('cream', cut, [[0.47, 0.54, 0.08, 0, -0.36], [0.56, 0.62, 0.1, 0, -0.372], [0.95, 0.62, 0.1, 0, -0.372], [1.03, 0.54, 0.09, 0, -0.345]], 0.03, [0.03, 0.03]),
  // Folded wings: one slab, its feathers cut back in three steps.
  ...both((s) => [[0.09, 0.56, 0], [-0.03, 0.5, 0.01], [-0.14, 0.4, 0.02]].map(([y, long, out]) => box('cream', [s * (0.445 + out * 0.6), 0.81 + y, 0.05 + (long - 0.54) / 2], [0.14, 0.17 - out, long], [-0.1, 0, s * 0.14]))),
]
const scarf = [
  solid('accent', cut, [[0.985, 0.72, 0.64, 0, -0.16], [1.09, 0.7, 0.62, 0, -0.17]], 0.05, [0.018, 0.018]), box('accent', [0, 1.025, -0.485], [0.15, 0.15, 0.09]),
  ...both((s) => bar('accent', [s * 0.03, 1.0, -0.49, 0.1, 0.05], [s * 0.095, 0.9, -0.49, 0.11, 0.05], [s * 0.135, 0.815, -0.47, 0.1, 0.045])),
]

// ---- Head, about the neck joint at (0, 1.08, -0.2) ----
const skull = [[-0.07, 0.56, 0.52], [0.06, 0.62, 0.58], [0.46, 0.62, 0.58], [0.53, 0.58, 0.54]], front = -0.292
const neck = [
  solid('feathers', cut, skull, 0.045, [0.02, 0.035]),
  // An upper and a lower bill, a little wider at the tip, two nostrils on top.
  bar('bill', [0, 0.115, -0.24, 0.3, 0.1], [0, 0.108, -0.36, 0.33, 0.1], [0, 0.1, -0.5, 0.33, 0.082]), bar('shade', [0, 0.045, -0.24, 0.27, 0.07], [0, 0.042, -0.46, 0.29, 0.06]),
  ...both((s) => box('dark', [s * 0.05, 0.158, -0.36], [0.022, 0.012, 0.04])), ...both((s) => box('orange', [s * 0.24, 0.175, front], [0.1, 0.05, 0.016])),
]
const crown = (rows, r = 0.04, ends = [0.008, 0.04]) => solid('ivory', cut, rows, r, ends), ribbon = (y0, y1, w, d, z = 0) => solid('accent', cut, [[y0, w, d, 0, z], [y1, w - 0.012, d - 0.012, 0, z]], 0.045, [0.014, 0.014])
const knit = [[0.56, 0.665, 0.62, 0, 0.004], [0.66, 0.66, 0.61, 0, 0.006], [0.72, 0.52, 0.48, 0, 0.012]]
const hats = {
  tuft: [bar('feathers', [0, 0.5, -0.03, 0.1, 0.09], [0, 0.585, 0.0, 0.075, 0.065], [0, 0.63, 0.05, 0.03, 0.03]), bar('feathers', [0.05, 0.5, 0.04, 0.09, 0.08], [0.06, 0.565, 0.08, 0.06, 0.055], [0.065, 0.59, 0.12, 0.025, 0.025])],
  'hat-beanie': [crown(knit), ribbon(0.47, 0.585, 0.675, 0.632), box('orange', [0, 0.76, 0.012], [0.15, 0.12, 0.15]),
    // Ribs in the knit, one step proud of it.
    ...[-0.22, -0.075, 0.075, 0.22].flatMap((x) => both((s) => bar('ivory', [x, 0.58, 0.005 + s * 0.309, 0.05, 0.016], [x, 0.655, 0.006 + s * 0.305, 0.05, 0.016])))],
  'hat-cap': [crown([[0.55, 0.64, 0.59], [0.65, 0.63, 0.58], [0.715, 0.5, 0.46]]), ribbon(0.47, 0.572, 0.665, 0.62), bar('accent', [0, 0.507, -0.27, 0.56, 0.05], [0, 0.497, -0.4, 0.56, 0.046], [0, 0.468, -0.49, 0.5, 0.036]), box('accent', [0, 0.722, 0], [0.07, 0.025, 0.07])],
  'hat-straw': [solid('straw', cut, [[0.505, 0.9, 0.84], [0.56, 0.88, 0.82]], 0.05, [0.014, 0.014]), solid('straw', cut, [[0.54, 0.56, 0.53], [0.72, 0.5, 0.48]], 0.04, [0.004, 0.035]), solid('accent', cut, [[0.556, 0.578, 0.548], [0.622, 0.558, 0.53]], 0.042, [0.006, 0.006])],
}
// About their own joint, 0.28 above the neck's and just before the face.
const eyes = both((s) => [box('dark', [s * 0.2, 0, 0], [0.088, 0.125, 0.026], undefined, 1, 0.02), box('ivory', [s * 0.2 - 0.016, 0.03, -0.011], [0.034, 0.042, 0.012]), box('ivory', [s * 0.2 + 0.022, -0.032, -0.011], [0.016, 0.018, 0.012])])
// ---- A webbed foot, about its joint on the ground: one wedge, its toes cut by two notches. ----
const foot = [
  bar('orange', [0, 0.5, 0.055, 0.12, 0.12], [0, 0.3, 0.05, 0.095, 0.095], [0, 0.07, 0.04, 0.1, 0.105]),
  solid('orange', cut, [[0, 0.25, 0.3, 0, -0.03], [0.05, 0.245, 0.29, 0, -0.025], [0.115, 0.17, 0.17, 0, 0.015]], 0.03, [0.012, 0.03]), ...[-0.083, 0, 0.083].map((x) => box('orange', [x * 1.04, 0.034, -0.19 - (x ? 0 : 0.012)], [0.07, 0.066, 0.1])),
]

const model = { body, scarf, neck, ...hats, eyes, foot }
pack('club/soft/duck.glb', Object.entries(model).map(([name, pieces]) => {
  const roles = new Map()
  for (const { hex, shape } of pieces.flat(3)) {
    const at = roles.get(hex) ?? { material: hex, positions: [], normals: [], indices: [] }, base = at.positions.length / 3
    roles.set(hex, at)
    at.positions.push(...shape.positions); at.normals.push(...shape.normals)
    // glTF winds the other way round from Babylon.
    for (let i = 0; i < shape.indices.length; i += 3) at.indices.push(base + shape.indices[i], base + shape.indices[i + 2], base + shape.indices[i + 1])
  }
  return { name, surfaces: [...roles.values()] }
}), {}, 'scripts/soft/ducks.mjs')
