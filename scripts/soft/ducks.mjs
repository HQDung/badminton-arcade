// The plaza's ducks: node scripts/soft/ducks.mjs. A duck faces -z with its feet on y = 0.
// Surfaces are named by role; src/softDuck.ts gives each visitor its own colours.
import { pack } from './pack.mjs'
import { blend, caps, cut, ell, grow, meshes, mirror, patch, slab, tube, turnedBy } from './shapes.mjs'

const surface = (material, f, lo, hi, cell = 0.02, slack = 0.0025) => ({ material, f, lo, hi, cell: cell * 1.25, slack: slack * 5 })

// ---- Body, in root space ----
const trunk = blend(0.16,
  ell([0, 0.66, 0.06], [0.33, 0.285, 0.42]), ell([0, 0.7, -0.2], [0.265, 0.27, 0.25]),
  tube(0.1, [0, 0.76, 0.34, 0.18], [0, 0.9, 0.52, 0.085], [0, 1.02, 0.6, 0.022]), mirror(ell([0.17, 0.46, 0.05], [0.1, 0.13, 0.13])),
  caps([0, 0.84, -0.17], [0, 1.09, -0.2], 0.175, 0.135))
const breast = patch(trunk, ell([0, 0.55, -0.34], [0.235, 0.29, 0.3]))
// Folded wings: a rounded shoulder, then three rows of feathers that end in points.
const plume = (y, z, r, long, tilt) => turnedBy(ell([0, y, z], [0.05, r, long]), [tilt, 0, 0], [0, y, z])
const wingShape = blend(0.02, ell([0, 0.75, -0.04], [0.062, 0.175, 0.23]), plume(0.8, 0.2, 0.085, 0.3, 0.2), plume(0.7, 0.17, 0.08, 0.27, 0.12), plume(0.62, 0.11, 0.07, 0.22, 0.04))
const wing = mirror(turnedBy((x, y, z) => wingShape(x - 0.318, y, z), [0, 0.16, 0.1], [0.318, 0.75, 0]))
const collar = (x, y, z) => { const u = Math.hypot(x, (z + 0.186) * 0.98) - 0.162, v = y - 1.0 + z * 0.12 + 0.02 * Math.cos(Math.atan2(x, z) * 3); return Math.hypot(u, v * 0.66) - 0.04 }
const tails = blend(0.02, ell([0.03, 0.955, -0.385], [0.042, 0.04, 0.032]), tube(0.02, [0.03, 0.95, -0.39, 0.024], [-0.02, 0.86, -0.455, 0.034], [-0.03, 0.78, -0.475, 0.03]), tube(0.02, [0.03, 0.95, -0.39, 0.024], [0.1, 0.87, -0.43, 0.032], [0.13, 0.81, -0.44, 0.028]))

// ---- Head, about the neck joint at (0, 1.08, -0.2) ----
const skull = blend(0.09, caps([0, -0.02, 0], [0, 0.18, -0.02], 0.137, 0.122), ell([0, 0.3, -0.045], [0.19, 0.178, 0.205]), mirror(ell([0.085, 0.255, -0.12], [0.105, 0.1, 0.105])))
const tuft = blend(0.02, tube(0.02, [0, 0.455, -0.03, 0.03], [0, 0.515, 0.0, 0.02], [0, 0.535, 0.045, 0.008]), tube(0.02, [0, 0.45, 0.0, 0.03], [0.012, 0.49, 0.05, 0.018], [0.015, 0.495, 0.09, 0.007]))
// The bill widens towards its rounded tip and lifts a little, like a smile.
const bill = (half, lift, drop) => (x, y, z) => {
  const t = Math.max(0, Math.min(1, (-0.2 - z) / 0.26)), w = 0.085 + 0.03 * Math.sin(t * Math.PI * 0.9), mid = 0.245 - 0.035 * t + 0.03 * t * t + lift - drop * t
  const tall = half * (1 - 0.55 * t), tip = Math.max(0, (-0.42 - z)) * 1.7
  return (Math.hypot(x / w, (y - mid + 0.6 * x * x) / tall, Math.min(0, z + 0.36) / 0.105, tip * 0) - 1) * tall * 0.8
}
const upper = (x, y, z) => Math.max(bill(0.05, 0.012, 0)(x, y, z), z + 0.16), lower = (x, y, z) => Math.max(bill(0.03, -0.024, 0.004)(x * 1.12, y, z * 1.03), z + 0.16)
const nostril = mirror(ell([0.028, 0.287, -0.262], [0.009, 0.006, 0.016]))

// ---- Hats, sitting on this head ----
const crownAt = (x, y, z) => ell([0, 0.3, -0.045], [0.205, 0.193, 0.22])(x, y, z)
const band = cut(0.008, grow(crownAt, 0.012), slab(1, 0.375, 0.418))
const beanie = cut(0.012, blend(0.03, crownAt, ell([0, 0.45, -0.03], [0.13, 0.075, 0.14])), (_x, y) => 0.395 - y)
const pompom = ell([0, 0.55, -0.03], [0.05, 0.046, 0.05])
const visor = (x, y, z) => { const r = Math.hypot(x / 0.17, (z + 0.2) / 0.2); return Math.max((Math.hypot(Math.max(0, r - 0.86) * 0.17, y - 0.395 + 0.9 * x * x + 0.09 * (-z - 0.2)) - 0.013), z + 0.16) }
const cap = cut(0.01, blend(0.03, crownAt, ell([0, 0.42, -0.02], [0.17, 0.11, 0.185])), (_x, y) => 0.39 - y)
const straw = (x, y, z) => { const r = Math.hypot(x, z + 0.04); return Math.hypot(Math.max(0, r - 0.335), y - 0.42 + 0.35 * Math.max(0, r - 0.17) * Math.max(0, r - 0.17) * 1.4) - 0.014 }
const strawCrown = blend(0.02, caps([0, 0.43, -0.04], [0, 0.5, -0.04], 0.175, 0.15), ell([0, 0.55, -0.04], [0.15, 0.07, 0.15]))
const onlyAbove = (f, y0) => (x, y, z) => Math.max(f(x, y, z), y0 - y)

// ---- A webbed foot, about its joint on the ground ----
const shank = tube(0.03, [0, 0.44, 0.06, 0.07], [0, 0.26, 0.05, 0.038], [0, 0.07, 0.03, 0.034])
const toe = (a) => tube(0.02, [0, 0.055, 0.03, 0.032], [Math.sin(a) * 0.14, 0.036, 0.01 - Math.cos(a) * 0.15, 0.026], [Math.sin(a) * 0.205, 0.028, 0.0 - Math.cos(a) * 0.225, 0.02])
const web = (x, y, z) => { const a = Math.atan2(x, 0.03 - z), r = Math.hypot(x, 0.03 - z), rim = 0.215 - 0.025 * Math.cos(a * 11); return Math.max(Math.abs(y - 0.026) - 0.013, r - rim, (Math.abs(a) - 0.52) * r) }
const foot = blend(0.02, shank, toe(0), toe(0.48), toe(-0.48), web, tube(0.02, [0, 0.05, 0.03, 0.026], [0, 0.03, 0.09, 0.016]))

const eyes = [
  { material: 'dark', f: mirror(ell([0.158, 0.047, 0.105], [0.024, 0.043, 0.036])), lo: [-0.2, -0.01, 0.05], hi: [0.2, 0.1, 0.16], cell: 0.009, slack: 0.0008 },
  { material: 'ivory', f: mirror(ell([0.176, 0.064, 0.092], [0.009, 0.013, 0.011])), lo: [-0.2, 0.04, 0.07], hi: [0.2, 0.09, 0.12], cell: 0.005, slack: 0.0005 },
]

const B = [[-0.42, 0.33, -0.5], [0.42, 1.24, 0.72]]
const model = [
  { name: 'body', surfaces: [surface('feathers', trunk, ...B, 0.024), surface('cream', breast, [-0.3, 0.3, -0.5], [0.3, 0.85, 0], 0.016), surface('cream', wing, [-0.46, 0.45, -0.32], [0.46, 1, 0.56], 0.0145)] },
  { name: 'scarf', surfaces: [surface('accent', collar, [-0.22, 0.9, -0.42], [0.22, 1.1, 0.02], 0.014), surface('accent', tails, [-0.1, 0.74, -0.52], [0.18, 1, -0.34], 0.011)] },
  { name: 'neck', surfaces: [surface('feathers', skull, [-0.21, -0.17, -0.28], [0.21, 0.5, 0.18], 0.018, 0.002), surface('bill', upper, [-0.14, 0.15, -0.5], [0.14, 0.34, -0.15], 0.0095, 0.0011), surface('shade', lower, [-0.14, 0.13, -0.49], [0.14, 0.3, -0.15], 0.0095, 0.0012), surface('dark', nostril, [-0.05, 0.27, -0.29], [0.05, 0.3, -0.24], 0.005, 0.0006)] },
  { name: 'tuft', surfaces: [surface('feathers', tuft, [-0.05, 0.4, -0.08], [0.06, 0.56, 0.12], 0.009, 0.0012)] },
  { name: 'hat-beanie', surfaces: [surface('ivory', beanie, [-0.23, 0.37, -0.28], [0.23, 0.56, 0.2], 0.015), surface('accent', band, [-0.23, 0.36, -0.29], [0.23, 0.43, 0.2], 0.012), surface('orange', pompom, [-0.06, 0.49, -0.1], [0.06, 0.61, 0.04], 0.013)] },
  { name: 'hat-cap', surfaces: [surface('ivory', cap, [-0.23, 0.37, -0.28], [0.23, 0.56, 0.2], 0.015), surface('accent', band, [-0.23, 0.36, -0.29], [0.23, 0.43, 0.2], 0.012), surface('accent', visor, [-0.19, 0.33, -0.42], [0.19, 0.43, -0.14], 0.0105, 0.0012)] },
  { name: 'hat-straw', surfaces: [surface('straw', straw, [-0.36, 0.33, -0.4], [0.36, 0.45, 0.32], 0.012, 0.002), surface('straw', onlyAbove(strawCrown, 0.41), [-0.2, 0.4, -0.24], [0.2, 0.64, 0.16], 0.015), surface('accent', cut(0.006, grow(strawCrown, 0.008), slab(1, 0.43, 0.475)), [-0.2, 0.42, -0.24], [0.2, 0.49, 0.16], 0.011)] },
  { name: 'eyes', surfaces: eyes },
  { name: 'foot', surfaces: [surface('orange', foot, [-0.16, 0, -0.26], [0.16, 0.5, 0.13], 0.0115, 0.0014)] },
]
const budget = { body: 1700, neck: 1100, 'hat-straw': 700, foot: 420, eyes: 300 }
pack('club/soft/duck.glb', model.map(({ name, surfaces }) => {
  const made = meshes(surfaces, budget[name] ?? 550)
  return { name, surfaces: surfaces.map(({ material }, i) => ({ material, ...made[i] })) }
}), {}, 'scripts/soft/ducks.mjs')
