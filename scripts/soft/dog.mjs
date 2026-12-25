// The village dog, square and in one piece, on the same nineteen joints: node scripts/soft/dog.mjs
// Shapes are drawn in the standing dog's own space and moved to their joint when packed.
import { pack } from './pack.mjs'
import { blend, block, caps, cut, ell, meshes, patch, tube, turnedBy } from './square.mjs'

// Corner colours of the first model, as stored there.
const coat = '#b15b17', pale = '#c7853a', cream = '#e1b36e', saddle = '#793008', dark = '#0f0603', ink = '#030202', gleam = '#fffbee', tongue = '#dd2c36'
const any = (...f) => (x, y, z) => Math.min(...f.map((g) => g(x, y, z)))
const part = (hex, f, lo, hi, cell, slack = cell * 0.09) => ({ hex, f, lo, hi, cell, slack })
const flip = (f, side) => side > 0 ? f : (x, y, z) => f(-x, y, z)
const at = (p, side) => side > 0 ? p : [-p[0], p[1], p[2]]
const around = ([x, y, z], rx, ry = rx, rz = rx) => [[x - rx, y - ry, z - rz], [x + rx, y + ry, z + rz]]

const body = blend(0.03, block([0, 0.468, 0], [0.24, 0.235, 0.68], { low: 0.88, high: 0.9, worn: 0.24 }), block([0, 0.462, 0.2], [0.256, 0.29, 0.28], { low: 0.84, high: 0.88, worn: 0.24 }))
const neck = tube(0.03, [0, 0.5, 0.235, 0.098], [0, 0.6, 0.31, 0.086], [0, 0.71, 0.36, 0.078])
const skull = blend(0.012, block([0, 0.727, 0.362], [0.226, 0.2, 0.2], { high: 0.92, worn: 0.2 }), block([0, 0.694, 0.49], [0.124, 0.098, 0.2], { fore: 0.9, worn: 0.2 }))
const tail = tube(0.02, [0, 0.52, -0.3, 0.04], [0, 0.63, -0.385, 0.042], [0, 0.755, -0.4, 0.041], [0, 0.84, -0.33, 0.039], [0, 0.835, -0.235, 0.034], [0, 0.785, -0.19, 0.02])
const jaw = block([0, 0.638, 0.495], [0.092, 0.034, 0.15], { fore: 0.88, worn: 0.24 })

const nodes = [
  { name: 'Body', at: [0, 0.45, 0], children: [1, 6, 7, 8, 9, 10], parts: [
    part(coat, body, [-0.16, 0.28, -0.38], [0.16, 0.65, 0.39], 0.021),
    part(saddle, patch(body, ell([0, 0.64, -0.06], [0.088, 0.075, 0.25])), [0, 0, 0], [0, 0, 0], 0.012),
    part(cream, patch(body, any(ell([0, 0.41, 0.36], [0.088, 0.165, 0.13]), ell([0, 0.32, 0.03], [0.066, 0.06, 0.27]))), [0, 0, 0], [0, 0, 0], 0.012)] },
  { name: 'Neck', at: [0, 0.54, 0.27], children: [2], parts: [
    part(coat, neck, [-0.12, 0.38, 0.12], [0.12, 0.81, 0.46], 0.02),
    part(cream, patch(neck, ell([0, 0.53, 0.43], [0.076, 0.17, 0.12])), [0, 0, 0], [0, 0, 0], 0.011)] },
  { name: 'Head', at: [0, 0.69, 0.365], children: [3, 4, 5], parts: [
    part(coat, skull, [-0.12, 0.61, 0.25], [0.12, 0.84, 0.61], 0.0155),
    part(cream, patch(skull, any(ell([0, 0.648, 0.49], [0.14, 0.056, 0.15]), ell([0, 0.678, 0.55], [0.08, 0.048, 0.085]))), [0, 0, 0], [0, 0, 0], 0.009),
    ...[1, -1].flatMap((s) => [
      part(ink, block(at([0.082, 0.752, 0.462], s), [0.038, 0.054, 0.014], { worn: 0.3 }), ...around(at([0.082, 0.752, 0.462], s), 0.034), 0.006),
      part(gleam, block(at([0.089, 0.765, 0.469], s), [0.013, 0.018, 0.006], { worn: 0.2 }), ...around(at([0.089, 0.765, 0.469], s), 0.014), 0.0035),
      part(dark, flip(caps([0.056, 0.792, 0.461], [0.1, 0.806, 0.459], 0.0085, 0.0075), s), ...around(at([0.08, 0.8, 0.46], s), 0.035, 0.022, 0.02), 0.0055)]),
    part(ink, block([0, 0.722, 0.588], [0.058, 0.04, 0.032], { low: 0.74, worn: 0.3 }), ...around([0, 0.708, 0.584], 0.045), 0.008)] },
  { name: 'Jaw', at: [0, 0.655, 0.44], parts: [
    part(cream, jaw, ...around([0, 0.639, 0.492], 0.05, 0.03, 0.085), 0.0095),
    part(tongue, ell([0, 0.652, 0.5], [0.024, 0.009, 0.052]), ...around([0, 0.652, 0.5], 0.03, 0.02, 0.07), 0.008)] },
  ...[1, -1].map((s) => {
    // A pointed shell: full at the back, hollow and dark in front.
    const turn = (f) => flip(turnedBy(f, [0, 0.3, -0.14], [0.07, 0.78, 0.35]), s), bowl = block([0.076, 0.846, 0.384], [0.048, 0.145, 0.05], { high: 0.16, worn: 0.1 })
    const ear = turn(cut(0.008, block([0.076, 0.85, 0.349], [0.078, 0.2, 0.048], { high: 0.16, worn: 0.14 }), (x, y, z) => -bowl(x, y, z))), box = [[s > 0 ? -0.01 : -0.18, 0.73, 0.28], [s > 0 ? 0.18 : 0.01, 0.97, 0.42]]
    return { name: s > 0 ? 'EarL' : 'EarR', at: [s * 0.085, 0.78, 0.35], parts: [
      part(coat, ear, ...box, 0.0085), part(dark, patch(ear, turn(block([0.076, 0.846, 0.384], [0.052, 0.149, 0.054], { high: 0.16, worn: 0.1 }))), ...box, 0.006), part(dark, patch(ear, (_x, y) => 0.912 - y), ...box, 0.006)] }
  }),
  { name: 'Tail', at: [0, 0.54, -0.31], parts: [
    part(coat, tail, [-0.06, 0.46, -0.46], [0.06, 0.9, -0.15], 0.0145),
    part(saddle, patch(tail, (_x, y, z) => 0.5 * (0.79 - y) + 0.85 * (-0.37 - z)), [0, 0, 0], [0, 0, 0], 0.009),
    part(dark, patch(tail, (_x, y, z) => Math.max(0.7 - y, 0.55 * (y - 0.815) + 0.83 * (-0.215 - z))), [0, 0, 0], [0, 0, 0], 0.008)] },
  ...[1, -1].map((s) => ({ name: s > 0 ? 'LegFL' : 'LegFR', at: [s * 0.095, 0.42, 0.21], children: [s > 0 ? 11 : 13], parts: [
    part(coat, flip(blend(0.03, ell([0.092, 0.42, 0.21], [0.043, 0.085, 0.06]), caps([0.094, 0.37, 0.212], [0.094, 0.25, 0.211], 0.041, 0.034)), s), ...around(at([0.094, 0.37, 0.21], s), 0.065, 0.17, 0.085), 0.0135)] })),
  ...[1, -1].map((s) => ({ name: s > 0 ? 'LegBL' : 'LegBR', at: [s * 0.1, 0.43, -0.22], children: [s > 0 ? 15 : 17], parts: [
    part(coat, flip(blend(0.035, ell([0.094, 0.42, -0.215], [0.046, 0.1, 0.083]), caps([0.095, 0.35, -0.2], [0.094, 0.25, -0.192], 0.046, 0.034)), s), ...around(at([0.094, 0.37, -0.21], s), 0.07, 0.18, 0.11), 0.0145)] })),
  ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([s, f]) => {
    const tag = (f > 0 ? 'F' : 'B') + (s > 0 ? 'L' : 'R'), next = { FL: 12, FR: 14, BL: 16, BR: 18 }[tag], z = f > 0 ? 0.22 : -0.254, x = 0.094
    const shin = f > 0 ? tube(0.0015, [x, 0.258, 0.211, 0.033], [x, 0.16, 0.208, 0.027], [x, 0.055, 0.22, 0.026]) : tube(0.0015, [x, 0.258, -0.193, 0.034], [x, 0.178, -0.245, 0.027], [x, 0.055, -0.254, 0.026])
    const toes = [-1, 0, 1].map((k) => [x + k * 0.0205, 0.018, z + 0.056 - Math.abs(k) * 0.008])
    const paw = cut(0.006, blend(0.012, ell([x, 0.036, z + 0.02], [0.034, 0.035, 0.044]), ...toes.map((t) => ell(t, [0.0135, 0.0175, 0.02]))), (_x, y) => -y)
    const nail = any(...toes.map((t) => ell([t[0], 0.011, t[2] + 0.018], [0.005, 0.0055, 0.0085])))
    return [
      { name: 'Shin' + tag, at: [s * 0.094, 0.25, f > 0 ? 0.21 : -0.198], children: [next], parts: [part(pale, flip(shin, s), ...around(at([x, 0.155, f > 0 ? 0.214 : -0.225], s), 0.045, 0.145, 0.075), 0.0115, 0.0006)] },
      { name: 'Paw' + tag, at: [s * 0.094, 0.06, z], parts: [part(cream, flip(paw, s), ...around(at([x, 0.035, z + 0.025], s), 0.05, 0.05, 0.075), 0.0095), part(ink, flip(nail, s), ...around(at([x, 0.011, z + 0.066], s), 0.035, 0.012, 0.022), 0.0045)] },
    ]
  }),
]
const parent = new Map(nodes.flatMap(({ children = [] }, i) => children.map((c) => [c, i])))
const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255)
pack('club/soft/vietnamese-dog.glb', nodes.map(({ name, at: here, children, parts }, i) => ({
  name, children, at: parent.has(i) ? here.map((v, k) => +(v - nodes[parent.get(i)].at[k]).toFixed(5)) : here,
  surfaces: meshes(parts, 900).map(({ positions, normals, indices }, k) => ({ material: 'plain', normals, indices, positions: positions.map((v, j) => v - here[j % 3]), colors: Array.from({ length: positions.length / 3 }, () => bytes(parts[k].hex)).flat() })),
})), { plain: {} }, 'scripts/soft/dog.mjs')
