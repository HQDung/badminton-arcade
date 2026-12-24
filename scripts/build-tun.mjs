// Builds the player, src/assets/court/people/tun.glb: `node scripts/build-tun.mjs`.
// Clothes and skin are one supple surface over twelve bones; the head parts ride the head joint.
// Y up, the face looks to -Z, metres. Colours are linear and sit in the vertices.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { blend, caps, cut, ell, grow, lean, smin, turned } from './smooth-solid.mjs'

// Surfaces are meshed finely, then thinned while they stay within this many metres.
const SLACK = .008
const tone = { skin: [.871, .521, .292], teal: [.023, .366, .451], navy: [.03, .046, .1], white: [.95, .88, .77], lime: [.479, .745, .068], hair: [.085, .036, .02],
  red: [.807, .087, .042], blush: [.88, .27, .2], ink: [.018, .014, .03], gleam: [1, 1, 1], lip: [.2, .045, .035], quill: [.9, .72, .5], plume: [.75, .4, .16], fire: [1, .42, .03] }

// ---- Rig: the joint names the game looks for ----
const nodes = []
function node(name, at = [0, 0, 0], parent = null, turn = null, scale = null) {
  const n = { name, translation: at }; if (turn) n.rotation = turn; if (scale !== null) n.scale = [scale, scale, scale]
  nodes.push(n); if (parent !== null) (nodes[parent].children ??= []).push(nodes.length - 1); return nodes.length - 1
}
const about = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)] }
const A = .62, SX = .162, SY = .832, UP = .165, FORE = .17
const root = node('tun'); node('pelvis', [0, .44, 0], root); node('torso', [0, .49, 0], root)
const head = node('head', [0, 1.01, 0], root)
for (const [side, s] of [['L', -1], ['R', 1]]) {
  const upper = node('arm_upper_' + side, [s * SX, SY, 0], root), lower = node('arm_lower_' + side, [0, -UP, 0], upper)
  if (side === 'R') node('socket_hand_r', [0, -FORE, 0], lower)
}
for (const [side, s] of [['L', -1], ['R', 1]]) node('foot_' + side, [0, -.33, 0], node('leg_' + side, [s * .077, .39, 0], root))

// ---- Bones, in the order the game poses them ----
const dirOf = s => [s * Math.sin(A), -Math.cos(A), 0]
const along = (s, t, dz = 0) => { const d = dirOf(s); return [s * SX + d[0] * t, SY + d[1] * t, dz] }
const rest = [['pelvis', [0, .44, 0], 0], ['torso', [0, .49, 0], 0], ['armL', along(-1, 0), -A], ['foreL', along(-1, UP), -A], ['armR', along(1, 0), A], ['foreR', along(1, UP), A],
  ['thighL', [-.077, .39, 0], 0], ['shinL', [-.079, .235, 0], 0], ['footL', [-.08, .08, 0], 0], ['thighR', [.077, .39, 0], 0], ['shinR', [.079, .235, 0], 0], ['footR', [.08, .08, 0], 0]]
const skinRoot = node('tun_skin')
const bones = rest.map(([n, at, roll]) => node('bone_' + n, at, skinRoot, about(0, 0, 1, roll)))

// ---- Surfaces ----
const pieces = new Map()
let around = null, reach = .12
function add(key, data, color, weigh) {
  const p = pieces.get(key) ?? { positions: [], normals: [], colors: [], indices: [], joints: [], weights: [] }; pieces.set(key, p)
  const o = p.positions.length / 3
  for (const v of data.positions) p.positions.push(v)
  for (const v of data.normals) p.normals.push(v)
  for (const i of data.indices) p.indices.push(i + o)
  for (let i = 0; i < data.positions.length; i += 3) {
    // How open the surface is here; joints and folds stay a little darker.
    let shade = 0
    if (around) for (let q = 1; q <= 4; q++) { const h = reach * q / 4, [x, y, z] = [0, 1, 2].map(k => data.positions[i + k] + data.normals[i + k] * h); shade += Math.max(0, h - around(x, y, z)) / h / 4 }
    p.colors.push(...tone[color], 1 - .5 * Math.min(1, shade))
    if (!weigh) continue
    const w = weigh(data.positions[i], data.positions[i + 1], data.positions[i + 2]).filter(q => q[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, q) => a + q[1], 0)
    for (let q = 0; q < 4; q++) { p.joints.push(w[q]?.[0] ?? 0); p.weights.push(w[q] ? w[q][1] / sum : 0) }
  }
}
const len2 = (a, b) => Math.sqrt(a * a + b * b)
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const headF = blend(.12, ell([0, 1.235, .005], [.236, .232, .228]), ell([0, 1.115, -.03], [.192, .15, .18]))
const faceF = blend(.018, headF, ell([.232, 1.165, .012], [.03, .05, .036]), ell([-.232, 1.165, .012], [.03, .05, .036]))
const sleeve = s => cut(.012, caps(along(s, -.01), along(s, .2), .06, .068), (x, y) => { const d = dirOf(s); return (x - s * SX) * d[0] + (y - SY) * d[1] - .165 })
const shirtF = cut(.012, blend(.06, ell([0, .72, 0], [.158, .2, .112]), ell([0, .58, 0], [.168, .15, .124]), caps([-.09, .832, 0], [.09, .832, 0], .062), sleeve(1), sleeve(-1)), (_x, y) => .5 - y)
const pantsF = cut(.012, blend(.035, ell([0, .475, 0], [.156, .1, .115]), caps([.076, .41, 0], [.08, .1, 0], .072, .064), caps([-.076, .41, 0], [-.08, .1, 0], .072, .064)), (_x, y) => .12 - y, (_x, y) => y - .56)
const armF = s => blend(.022, caps(along(s, .1), along(s, .3), .043, .036), ell(along(s, .335), [.043, .048, .044]), caps(along(s, .315, -.026), along(s, .345, -.047), .017, .015))
const shoeF = s => cut(.012, blend(.04, ell([s * .082, .055, -.062], [.071, .06, .1]), ell([s * .082, .06, .022], [.064, .062, .076]), caps([s * .08, .07, .008], [s * .08, .11, .008], .054)), (_x, y) => .02 - y)

around = (x, y, z) => Math.min(headF(x, y, z), shirtF(x, y, z), pantsF(x, y, z), shoeF(1)(x, y, z), shoeF(-1)(x, y, z)); reach = .09
const armT = (x, y) => { const s = x < 0 ? -1 : 1, d = dirOf(s); return (x - s * SX) * d[0] + (y - SY) * d[1] }
const upperWeights = (x, y) => {
  const t = armT(x, y), o = x < 0 ? 2 : 4, side = (Math.abs(x) - SX) * Math.cos(A) + (y - SY) * Math.sin(A), arm = step(-.045, .05, t) * step(-.1, -.045, side), fore = step(UP - .045, UP + .045, t), tor = step(.46, .56, y)
  return [[1, (1 - arm) * tor], [0, (1 - arm) * (1 - tor)], [o, arm * (1 - fore)], [o + 1, arm * fore]]
}
const legWeights = (x, y) => {
  const o = x < 0 ? 6 : 9, hip = (1 - step(.36, .47, y)) * step(-.004, .03, Math.abs(x)), knee = 1 - step(.185, .285, y)
  return [[0, 1 - hip], [o, hip * (1 - knee)], [o + 1, hip * knee]]
}
const fit = (f, lo, hi, cell, color, weigh, slack = SLACK) => add('body', lean(f, lo, hi, cell, slack), color, weigh)
fit(shirtF, [-.36, .5, -.13], [.36, .9, .13], .0115, 'teal', upperWeights)
fit(pantsF, [-.17, .08, -.13], [.17, .56, .13], .0115, 'navy', legWeights, .003)
for (const s of [-1, 1]) {
  fit(armF(s), s < 0 ? [-.41, .5, -.07] : [.17, .5, -.07], s < 0 ? [-.17, .8, .05] : [.41, .8, .05], .0085, 'skin', upperWeights)
  const foot = () => [[s < 0 ? 8 : 11, 1]], a = s * .082 - .08, b = s * .082 + .08
  fit(shoeF(s), [a, .02, -.165], [b, .165, .1], .009, 'white', foot, .003)
  fit(cut(.006, grow(shoeF(s), .005), (_x, _y, z) => Math.abs(z + .07) - .017, (_x, y) => .07 - y), [a, .07, -.09], [b, .13, -.05], .006, 'lime', foot, .004)
  fit(cut(.009, grow(shoeF(s), .006), (_x, y) => Math.abs(y - .025) - .013), [a, .01, -.17], [b, .04, .1], .0085, 'white', foot)
}
const trunk = () => [[1, 1]]
fit(caps([0, .86, 0], [0, 1.02, 0], .06), [-.06, .8, -.06], [.06, 1.08, .06], .012, 'skin', trunk)
fit((x, y, z) => len2(len2(x, z * 1.08) - .073, y - .893 - z * .12) - .0165, [-.09, .86, -.09], [.09, .93, .09], .007, 'white', trunk)
fit(cut(.005, grow(shirtF, .0045), (_x, y) => Math.abs(y - .545) - .011), [-.18, .53, -.135], [.18, .56, .135], .007, 'lime', upperWeights)
const seven = blend(.008, caps([-.062, .785, 0], [.062, .785, 0], .0145), caps([.059, .78, 0], [.03, .665, 0], .0145))
fit(cut(.004, grow(shirtF, .005), (x, y) => seven(x, y, 0), (_x, _y, z) => .03 - z), [-.08, .65, .03], [.08, .8, .13], .0055, 'white', upperWeights)

const HY = 1.03
around = null
const shift = (d, by) => ({ ...d, positions: d.positions.map((v, i) => v + by[i % 3]) })
const onHead = (f, lo, hi, cell, color, key = head) => add(key, shift(lean(f, lo, hi, cell, SLACK), [0, -HY, 0]), color)
const lock = (a, b, c, r) => blend(.03, caps(a, b, r, r * .82), caps(b, c, r * .82, r * .2))
const hairline = z => 1.335 - .105 * step(-.15, -.06, z) - .17 * step(.03, .13, z)
const close = cut(.03, grow(headF, .021), (_x, y, z) => hairline(z) - y)
const locks = blend(.035, cut(.03, grow(headF, .036), (_x, y) => 1.343 - y),
  lock([.1, 1.45, -.04], [.02, 1.44, -.185], [-.075, 1.345, -.243], .062), lock([.06, 1.45, -.06], [.105, 1.43, -.18], [.06, 1.338, -.246], .056), lock([.09, 1.44, -.03], [.18, 1.41, -.13], [.165, 1.33, -.19], .055),
  lock([-.06, 1.45, -.03], [-.145, 1.42, -.14], [-.185, 1.335, -.165], .058), lock([.08, 1.44, .06], [.2, 1.4, .06], [.262, 1.325, .035], .055), lock([-.08, 1.44, .06], [-.2, 1.4, .06], [-.262, 1.325, .035], .055),
  lock([.05, 1.44, .1], [.12, 1.4, .19], [.15, 1.32, .245], .058), lock([-.05, 1.44, .1], [-.11, 1.4, .195], [-.13, 1.32, .25], .058), lock([.0, 1.46, .02], [.02, 1.505, .05], [.085, 1.555, .075], .05), lock([-.03, 1.46, 0], [-.055, 1.5, .03], [-.04, 1.55, .075], .042))
const hairF = (x, y, z) => smin(close(x, y, z), locks(x, y, z), .02)
reach = .06; around = (x, y, z) => Math.min(faceF(x, y + HY, z), hairF(x, y + HY, z))
onHead(faceF, [-.27, .96, -.25], [.27, 1.47, .24], .0145, 'skin')
onHead(hairF, [-.29, 1.05, -.27], [.29, 1.6, .28], .0125, 'hair')
around = null
const band = node('headband', [0, 0, 0], head)
onHead(cut(.012, grow(headF, .031), (_x, y, z) => Math.abs(y - 1.328 - z * .1) - .021), [-.28, 1.27, -.27], [.28, 1.39, .27], .0095, 'red', band)
const tails = node('tails', [.09, .322, .248], head)
add(tails, lean(blend(.012, ell([0, 0, 0], [.028, .024, .02]), caps([.008, -.01, .006], [.012, -.14, .03], .01, .017), caps([.014, -.005, .006], [.07, -.115, .028], .01, .016)), [-.04, -.17, -.02], [.1, .03, .06], .0075, SLACK), 'red')
const vane = (x, y, z) => { const t = Math.max(0, Math.min(1, (y - .05) / .27)), w = .05 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .7) * (1 - .1 * Math.max(0, Math.sin(y * 75 + Math.abs(x) * 40))) + .002, c = -.075 * t * t; return (len2((x - c) / w, z / .009) - 1) * .009 * .9 + Math.max(0, y - .32, .05 - y) }
const feather = node('feather', [-.1, .3, .218], head, about(0, 0, 1, .3)), plume = node('plume', [0, 0, 0], feather, about(1, 0, 0, .35))
add(plume, lean(cut(.003, vane, (_x, y) => .085 - y), [-.14, .06, -.012], [.05, .33, .012], .0055, SLACK), 'white')
add(plume, lean(cut(.003, vane, (_x, y) => y - .085), [-.08, .04, -.012], [.06, .09, .012], .0055, SLACK), 'plume')
add(plume, lean(blend(.004, caps([0, 0, 0], [-.006, .13, 0], .0085, .0075), caps([-.006, .13, 0], [-.045, .25, 0], .0075, .0045)), [-.05, 0, -.01], [.01, .26, .01], .006, SLACK), 'quill')

// ---- Three faces ----
const faceZ = (x, y) => { let z = -.45; for (let i = 0; i < 80; i++) { const d = headF(x, y, z); if (d < .0002) break; z += d * .7 } return z }
const slope = (x, y) => Math.atan2(faceZ(x + .01, y) - faceZ(x - .01, y), .02)
const ball = turned([0, 0, 0], Array.from({ length: 7 }, (_, i) => [Math.sin(i / 6 * Math.PI), -Math.cos(i / 6 * Math.PI)]), 14, 1)
function bead(key, color, r, at, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), spin = ([x, y, z]) => [x * c + z * s, y, z * c - x * s], positions = [], normals = []
  for (let i = 0; i < ball.positions.length; i += 3) {
    const p = spin([0, 1, 2].map(k => ball.positions[i + k] * r[k])), n = [0, 1, 2].map(k => ball.positions[i + k] / r[k]), l = Math.hypot(...n) || 1
    positions.push(p[0] + at[0], p[1] + at[1], p[2] + at[2]); normals.push(...spin(n.map(v => v / l)))
  }
  add(key, { positions, normals, indices: ball.indices }, color)
}
const line = (key, color, points, r, end = r) => {
  const p = points.map(([u, v]) => [u, v, faceZ(u, v) - .001]), box = [Math.min, Math.max].map((m, i) => [0, 1, 2].map(k => m(...p.map(q => q[k])) + (i ? .012 : -.012)))
  onHead(blend(.005, ...p.slice(1).map((q, i) => caps(p[i], q, r + (end - r) * i / p.length, r + (end - r) * (i + 1) / p.length))), ...box, .004, color, key)
}
const faces = { normal: node('face_normal', [0, 0, 0], head), fire: node('face_fire', [0, 0, 0], head, null, 0), miss: node('face_miss', [0, 0, 0], head, null, 0) }
bead(head, 'skin', [.014, .0105, .011], [0, 1.143 - HY, faceZ(0, 1.143) - .003])
for (const [mood, key] of Object.entries(faces)) for (const s of [-1, 1]) {
  const x = s * .137; bead(key, 'blush', [.03, .017, .005], [x, 1.125 - HY, faceZ(x, 1.125) + .001], -slope(x, 1.125))
  const tilt = { normal: -.009, fire: .034, miss: -.03 }[mood], low = mood === 'fire' ? -.018 : mood === 'miss' ? .012 : 0
  line(key, 'hair', [0, .25, .5, .75, 1].map(t => [s * (.055 + .055 * t), 1.262 + low + .012 * Math.sin(t * Math.PI) + tilt * t]), .008, .006)
}
for (const [side, s] of [['L', -1], ['R', 1]]) {
  const x = s * .083, at = [x, 1.19 - HY, faceZ(x, 1.19) - .001], yaw = about(0, 1, 0, -slope(x, 1.19))
  for (const [name, key, color] of [['eye_', faces.normal, 'ink'], ['spark_', faces.fire, 'fire']]) {
    const eye = node(name + side, at, key, yaw)
    bead(eye, color, [.0275, .04, .009], [0, 0, 0]); bead(eye, 'gleam', [.0095, .012, .004], [.009, .015, -.0078]); bead(eye, 'gleam', [.005, .006, .003], [-.009, -.016, -.0078])
  }
  line(faces.miss, 'ink', [[s * .11, 1.214], [s * .062, 1.19], [s * .11, 1.166]], .0075)
}
const curve = (w, y, bend) => [-1, -.6, -.2, .2, .6, 1].map(t => [w * t, y + bend * t * t])
line(faces.normal, 'lip', curve(.042, 1.088, .017), .0055)
line(faces.miss, 'lip', curve(.03, 1.1, -.014), .0055)
bead(faces.fire, 'lip', [.046, .024, .009], [0, 1.095 - HY, faceZ(0, 1.095)]); bead(faces.fire, 'gleam', [.032, .008, .005], [0, 1.107 - HY, faceZ(0, 1.107) - .007])

// ---- Pack ----
const doc = { asset: { version: '2.0', generator: 'scripts/build-tun.mjs' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [root, skinRoot] }], nodes, materials: [{ name: 'tun', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .9 } }], meshes: [], skins: [], accessors: [], bufferViews: [], buffers: [] }
const chunks = []; let size = 0
function view(array, type, count, componentType, stride = 0, extra = {}) {
  const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = Buffer.alloc(-b.length & 3)
  doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(stride && { byteStride: stride }) }); chunks.push(b, pad); size += b.length + pad.length
  doc.accessors.push({ bufferView: doc.bufferViews.length - 1, componentType, count, type, ...extra }); return doc.accessors.length - 1
}
const four = (list, fill, map) => list.flatMap((v, i) => i % 3 === 2 ? [map(v), fill] : [map(v)])
let triangles = 0
for (const [key, p] of pieces) {
  const n = p.positions.length / 3, lo = [0, 1, 2].map(k => Infinity), hi = lo.map(() => -Infinity); triangles += p.indices.length / 3
  const at = new Float32Array(p.positions); at.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
  const attributes = { POSITION: view(at, 'VEC3', n, 5126, 0, { min: lo, max: hi }), NORMAL: view(new Int8Array(four(p.normals, 0, v => Math.round(v * 127))), 'VEC3', n, 5120, 4, { normalized: true }),
    COLOR_0: view(new Uint16Array(p.colors.map(v => Math.round(v * 65535))), 'VEC4', n, 5123, 0, { normalized: true }) }
  if (p.joints.length) {
    attributes.JOINTS_0 = view(new Uint8Array(p.joints), 'VEC4', n, 5121)
    const w = new Uint8Array(p.weights.length); for (let i = 0; i < w.length; i += 4) { let left = 255; for (let q = 3; q > 0; q--) left -= w[i + q] = Math.round(p.weights[i + q] * 255); w[i] = left }
    attributes.WEIGHTS_0 = view(w, 'VEC4', n, 5121, 0, { normalized: true })
  }
  doc.meshes.push({ primitives: [{ attributes, indices: view(new Uint16Array(p.indices), 'SCALAR', p.indices.length, 5123), material: 0 }] })
  const name = key === 'body' ? 'body skin' : nodes[key].name + ' shape'
  nodes.push({ name, mesh: doc.meshes.length - 1, ...(key === 'body' && { skin: 0 }) }); (nodes[key === 'body' ? skinRoot : key].children ??= []).push(nodes.length - 1)
}
const inverse = rest.flatMap(([, [x, y, z], a]) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, -(c * x + s * y), s * x - c * y, -z, 1] })
doc.skins.push({ joints: bones, inverseBindMatrices: view(new Float32Array(inverse), 'MAT4', bones.length, 5126) })
doc.buffers.push({ byteLength: size })
let text = Buffer.from(JSON.stringify(doc)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)])
const headBytes = Buffer.alloc(20), mid = Buffer.alloc(8)
headBytes.write('glTF'); headBytes.writeUInt32LE(2, 4); headBytes.writeUInt32LE(28 + text.length + size, 8); headBytes.writeUInt32LE(text.length, 12); headBytes.write('JSON', 16); mid.writeUInt32LE(size); mid.write('BIN\0', 4)
writeFileSync(fileURLToPath(new URL('../src/assets/court/people/tun.glb', import.meta.url)), Buffer.concat([headBytes, text, mid, ...chunks]))
console.log('triangles', triangles, 'bytes', 28 + text.length + size, [...pieces].map(([k, p]) => (nodes[k]?.name ?? k) + ' ' + p.indices.length / 3).join(', '))
