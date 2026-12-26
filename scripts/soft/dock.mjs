// The barbecue, the anglers' stools and the dock crane, with the people of pier.mjs beside them, with the joints of the first models:
// node scripts/soft/dock.mjs
import { pack } from './pack.mjs'
import * as pier from './pier.mjs'
import { blend, caps, cut, ell, grow, meshes, mirror, rbox, slab, tube } from './shapes.mjs'

const c = (r, g, b) => ({ pbrMetallicRoughness: { baseColorFactor: [r, g, b, 1], metallicFactor: 0, roughnessFactor: 0.9 } })
const materials = { white: c(1, 0.97255, 0.91373), wood: c(0.68235, 0.41176, 0.24706), cream: c(1, 0.90588, 0.70588), ink: c(0.1451, 0.2, 0.26667), gray: c(0.52549, 0.57647, 0.60392), coral: c(0.93725, 0.40784, 0.30588), teal: c(0.18824, 0.72157, 0.68235),
  black: c(0.12549, 0.15294, 0.19608), gold: c(1, 0.74902, 0.27059), orange: c(0.95686, 0.48235, 0.20784), darkglass: c(0.17, 0.32, 0.38), darkwood: c(0.36, 0.22, 0.14) }
const part = (material, f, lo, hi, cell, slack = cell * 0.09) => ({ material, f, lo, hi, cell, slack })
const round = ([x, y, z], r) => [[x - r, y - r, z - r], [x + r, y + r, z + r]]
const any = (...f) => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)))

const bars = any(...[-0.35, -0.18, 0, 0.18, 0.35].map((x) => caps([x, 0.51, -0.62], [x, 0.51, -0.08], 0.014)))
const grill = [
  { name: 'static', at: [0, 0, 0], budget: 3200, people: [...pier.cookBody(-0.65, 'wood', 'white', 'coral', 1), ...pier.cookBody(0.62, 'gray', 'teal', 'white', 1)], parts: [
    part('black', cut(0.03, ell([0, 0.52, -0.35], [0.46, 0.25, 0.33]), (_x, y) => y - 0.49), [-0.48, 0.25, -0.7], [0.48, 0.52, 0], 0.03), part('ink', any(...[-1, 1].flatMap((s) => [-0.6, -0.1].map((z) => caps([s * 0.26, 0.38, -0.35 + (z + 0.35) * 0.7], [s * 0.35, 0.02, z], 0.026, 0.02)))), [-0.4, 0, -0.65], [0.4, 0.42, -0.05], 0.02),
    part('gray', bars, [-0.38, 0.49, -0.65], [0.38, 0.54, -0.05], 0.0145), part('orange', any(...[-0.25, 0, 0.25].map((x) => ell([x, 0.485, -0.35], [0.1, 0.03, 0.12]))), [-0.36, 0.44, -0.48], [0.36, 0.53, -0.22], 0.02)] },
  { name: 'bearHead', at: [-0.65, 0.88, 0.38], people: pier.cookHead('wood') },
  { name: 'cookHead', at: [0.62, 0.88, 0.38], people: pier.cookHead('gray', 'coral') },
  { name: 'plateArm', at: [-0.88, 0.84, 0.38], budget: 900, people: pier.plateArm, parts: [part('cream', (x, y, z) => { const r = Math.hypot(x + 0.13, z + 0.29); return Math.hypot(Math.max(r - 0.13, 0), y + 0.065 - Math.max(0, r - 0.08) * 0.35) - 0.014 }, [-0.3, -0.1, -0.46], [0.04, -0.01, -0.12], 0.0165)] },
  { name: 'flipArm', at: [0.39, 0.84, 0.38], budget: 900, people: pier.flipArm, parts: [part('ink', caps([0.05, -0.19, -0.1], [0.06, -0.2, -0.56], 0.017, 0.013), [0.02, -0.24, -0.6], [0.09, -0.15, -0.05], 0.0125), part('ink', rbox([0.09, -0.21, -0.64], [0.085, 0.011, 0.1], 0.011), [-0.01, -0.24, -0.76], [0.19, -0.18, -0.52], 0.0125)] },
  { name: 'fish', at: [0, 0.58, -0.35], budget: 1300, parts: [part('gold', blend(0.05, ell([0.08, 0, 0], [0.32, 0.075, 0.135]), ell([-0.22, 0, 0], [0.2, 0.05, 0.06])), [-0.45, -0.09, -0.15], [0.43, 0.09, 0.15], 0.022),
    part('coral', any(...[-1, 1].map((s) => tube(0.01, [-0.36, 0, 0, 0.035], [-0.47, 0, s * 0.08, 0.042], [-0.55, 0, s * 0.15, 0.018]))), [-0.6, -0.05, -0.18], [-0.3, 0.05, 0.18], 0.0165), part('cream', ell([0.3, 0.05, -0.05], [0.034, 0.028, 0.034]), ...round([0.3, 0.05, -0.05], 0.045), 0.011), part('ink', ell([0.305, 0.074, -0.052], [0.018, 0.012, 0.018]), ...round([0.305, 0.074, -0.052], 0.024), 0.007)] },
]

const wheel = (side) => blend(0.005, (x, y, z) => Math.max(Math.hypot(Math.hypot(x, y) - 0.14, Math.max(0, Math.abs(z - side) - 0.03)) - 0.055, -1)), hub = (side) => ell([0, 0, side], [0.095, 0.095, 0.07])
const axle = (name, x) => ({ name, at: [x, 0.2, 0], budget: 1000, parts: [part('ink', any(wheel(-0.36), wheel(0.36)), [-0.22, -0.22, -0.48], [0.22, 0.22, 0.48], 0.027), part('gold', any(hub(-0.36), hub(0.36)), [-0.11, -0.11, -0.46], [0.11, 0.11, 0.46], 0.022), part('black', caps([0, 0, -0.36], [0, 0, 0.36], 0.035), [-0.05, -0.05, -0.4], [0.05, 0.05, 0.4], 0.023)] })
const crane = [
  { name: 'static', at: [0, 0, 0], budget: 4200, parts: [
    part('wood', rbox([0, 0.37, 0], [0.8, 0.1, 0.35], 0.08), [-0.85, 0.24, -0.4], [0.85, 0.5, 0.4], 0.035), part('gold', blend(0.04, rbox([0.36, 0.73, 0], [0.29, 0.3, 0.29], 0.11)), [0.03, 0.4, -0.33], [0.7, 1.08, 0.33], 0.034), part('coral', rbox([0.36, 1.05, 0], [0.33, 0.045, 0.32], 0.044), [0, 0.98, -0.35], [0.73, 1.12, 0.35], 0.027),
    part('darkglass', any(rbox([0.36, 0.82, 0], [0.2, 0.13, 0.302], 0.05), rbox([0.36, 0.82, 0], [0.302, 0.13, 0.2], 0.05)), [0.03, 0.66, -0.32], [0.69, 0.98, 0.32], 0.027),
    part('gold', tube(0.03, [-0.05, 0.45, 0, 0.12], [-0.02, 1.4, 0, 0.1], [0.02, 2.6, 0, 0.082], [0, 3.42, 0, 0.074]), [-0.2, 0.4, -0.15], [0.16, 3.55, 0.15], 0.036), part('gold', tube(0.03, [0.3, 3.5, 0, 0.075], [-0.1, 3.57, 0, 0.082], [-0.55, 3.6, 0, 0.066], [-0.95, 3.56, 0, 0.05]), [-1.05, 3.45, -0.12], [0.42, 3.7, 0.12], 0.034),
    part('ink', rbox([0.3, 3.44, 0], [0.13, 0.12, 0.13], 0.05), [0.13, 3.28, -0.16], [0.47, 3.6, 0.16], 0.03), part('wood', caps([0.02, 2.75, 0], [-0.6, 3.52, 0], 0.034, 0.028), [-0.68, 2.7, -0.05], [0.08, 3.6, 0.05], 0.022), part('ink', (x, y, z) => Math.hypot(Math.hypot(x + 0.93, y - 3.54) - 0.07, Math.max(0, Math.abs(z) - 0.03)) - 0.025, [-1.05, 3.42, -0.08], [-0.81, 3.66, 0.08], 0.018)] },
  { name: 'cable', at: [-0.93, 3.52, 0], budget: 1500, parts: [part('black', caps([0, 0, 0], [0, -1.02, 0], 0.013), [-0.03, -1.05, -0.03], [0.03, 0.03, 0.03], 0.0125), part('coral', ell([0, -1.18, 0], [0.19, 0.19, 0.19]), ...round([0, -1.18, 0], 0.21), 0.026), part('cream', cut(0.01, ell([0, -1.18, 0], [0.2, 0.2, 0.2]), slab(1, -1.22, -1.14)), ...round([0, -1.18, 0], 0.22), 0.021), part('ink', tube(0.01, [0, -0.96, 0, 0.03], [0, -1.02, 0, 0.045]), ...round([0, -0.99, 0], 0.08), 0.014)] },
  axle('frontAxle', 0.55), axle('rearAxle', -0.55),
]
// ---- The two anglers: each is drawn looking along -z, then turned to where it sits ----
const turned = (parts, yaw, [x, y, z]) => parts.map((p) => { const mid = p.lo.map((v, k) => (v + p.hi[k]) / 2), [cs, sn] = [Math.cos(yaw), Math.sin(yaw)], half = p.hi.map((v, k) => (v - p.lo[k]) / 2), hx = Math.abs(cs) * half[0] + Math.abs(sn) * half[2], hz = Math.abs(sn) * half[0] + Math.abs(cs) * half[2], cx = mid[0] * cs + mid[2] * sn + x, cz = mid[2] * cs - mid[0] * sn + z
  const f = (px, py, pz) => { const u = px - x, w = pz - z; return p.f(u * cs - w * sn, py - y, u * sn + w * cs) }
  return { ...p, f, lo: [cx - hx, p.lo[1] + y, cz - hz], hi: [cx + hx, p.hi[1] + y, cz + hz] } })
// Seat top at y = 0.34, knees forward, feet on the ground.
const stool = [
  part('wood', (x, y, z) => { const r = Math.hypot(x, z) - 0.24; return Math.hypot(Math.max(r, 0), Math.max(Math.abs(y - 0.3) - 0.015, 0)) - 0.03 }, [-0.3, 0.24, -0.3], [0.3, 0.36, 0.3], 0.028),
  part('darkwood', any(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => caps([a * 0.14, 0.28, b * 0.14], [a * 0.2, 0.02, b * 0.2], 0.027, 0.021))), [-0.25, 0, -0.25], [0.25, 0.32, 0.25], 0.018),
]
const left = Math.PI / 2
const anglers = [
  { name: 'static', at: [0, 0, 0], budget: 2600, parts: [...turned(stool, left, [-0.48, 0, -0.35]), ...turned(stool, Math.PI, [0.45, 0, 0.35])],
    people: [...pier.turned(pier.sitter('wood', 'teal', [[[-0.24, 0.85, 0], [-0.28, 0.64, -0.06], [-0.16, 0.6, -0.23]]]), left, [-0.48, 0, -0.35]), ...pier.turned(pier.sitter('gray', 'coral', [-1, 1].map((s) => [[s * 0.24, 0.85, 0], [s * 0.28, 0.67, -0.08], [s * 0.2, 0.7, -0.24]])), Math.PI, [0.45, 0, 0.35])] },
  { name: 'otterHead', at: [-0.48, 0.91, -0.35], people: pier.turned(pier.otterHead, left, [0, 0, 0]) }, { name: 'catHead', at: [0.45, 0.91, 0.35], people: pier.turned(pier.catHead, Math.PI, [0, 0, 0]) },
  { name: 'rodArm', at: [-0.62, 0.84, -0.47], budget: 900, people: pier.rodArm, parts: [part('darkwood', tube(0.004, [0.02, -0.2, 0.03, 0.02], [-0.42, 0.02, 0.02, 0.014], [-0.78, 0.3, 0.02, 0.007]), [-0.84, -0.25, -0.02], [0.06, 0.35, 0.07], 0.0125)] },
  { name: 'paperHands', at: [0.45, 0.74, 0.58], budget: 700, parts: [part('cream', (x, y, z) => Math.max(Math.abs(x) - 0.22, Math.abs(y) - 0.145, Math.abs(z - 0.09 * Math.abs(x) - 0.03 * Math.cos(x * 9)) - 0.009), [-0.24, -0.16, -0.05], [0.24, 0.16, 0.09], 0.016), part('ink', any(...[-1, 1].flatMap((s) => [0.07, 0.02, -0.03, -0.08].map((y) => caps([s * 0.05, y, 0.046], [s * 0.17, y, 0.034], 0.005)))), [-0.2, -0.1, 0.02], [0.2, 0.09, 0.06], 0.007)] },
]
for (const [name, nodes] of Object.entries({ grill, crane, anglers })) pack(`festival/soft/${name}.glb`, nodes.map(({ name, at, parts = [], people = [], budget }) => { const made = parts.length ? meshes(parts, budget) : []; return { name, at, surfaces: [...pier.surfaces(people), ...parts.map(({ material }, i) => ({ material, positions: made[i].positions, normals: made[i].normals, indices: made[i].indices }))] } }), materials, 'scripts/soft/dock.mjs')
