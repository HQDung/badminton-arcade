// Builds the player, src/assets/court/people/tun.glb: `node scripts/build-tun.mjs`.
// Clothes and skin are one supple surface over twelve bones, cut in flat planes with worn edges;
// the head parts ride the head joint.
// Y up, the face looks to -Z, metres. Colours are linear and sit in the vertices.
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cuts, solid, tuft } from '../src/blockShapes.ts'
import { cutData, eggData, roundedRect } from '../src/squareShapes.ts'
import { blend, block, caps, cut, grow, lean, smin } from './square-solid.mjs'

// Surfaces are meshed finely, then thinned while they stay within this many metres.
const SLACK = .004
const tone = { skin: [.871, .521, .292], teal: [.023, .366, .451], navy: [.03, .046, .1], white: [.95, .88, .77], lime: [.479, .745, .068], sole: [.69, .6, .51], nose: [.7, .37, .2], cuff: [.016, .25, .31], hair: [.085, .036, .02], hairDeep: [.061, .026, .014],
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
function add(key, data, color, weigh) {
  const p = pieces.get(key) ?? { positions: [], normals: [], colors: [], indices: [], joints: [], weights: [] }; pieces.set(key, p)
  const o = p.positions.length / 3
  for (const v of data.positions) p.positions.push(v)
  for (const v of data.normals) p.normals.push(v)
  for (const i of data.indices) p.indices.push(i + o)
  for (let i = 0; i < data.positions.length; i += 3) {
    p.colors.push(...tone[color], 1)
    if (!weigh) continue
    const w = weigh(data.positions[i], data.positions[i + 1], data.positions[i + 2]).filter(q => q[1] > .002).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((a, q) => a + q[1], 0)
    for (let q = 0; q < 4; q++) { p.joints.push(w[q]?.[0] ?? 0); p.weights.push(w[q] ? w[q][1] / sum : 0) }
  }
}
const len2 = (a, b) => Math.sqrt(a * a + b * b)
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

const headF = block([0, 1.232, 0], [.462, .43, .43], { low: .93, high: .97, worn: .2 })
const ears = blend(.004, ...[-1, 1].map(s => block([s * .236, 1.185, .012], [.05, .092, .076], { worn: .3 })))
const faceF = blend(.004, headF, ears)
const sleeve = s => cut(.004, caps(along(s, 0), along(s, .24), .074, .077), (x, y) => { const d = dirOf(s); return (x - s * SX) * d[0] + (y - SY) * d[1] - .165 })
// The chest is one stiff block and each sleeve a block of its own that turns inside it: a raised arm never dents the shirt.
const shirtF = cut(.004, block([0, .685, 0], [.392, .43, .272], { high: .86, worn: .24 }), (_x, y) => .5 - y)
const hipsF = cut(.004, block([0, .478, 0], [.352, .176, .238], { worn: .24 }), (_x, y) => y - .56)
// Each leg is one block that turns whole about its hip, its round top always inside the hips: a long step never pulls it out of shape.
const legF = s => cut(.004, caps([s * .087, .41, 0], [s * .087, .06, 0], .08, .076), (_x, y) => .12 - y)
const armF = s => blend(.016, caps(along(s, .1), along(s, .27), .05, .052), caps(along(s, .27), along(s, .335), .059, .057), caps(along(s, .285, -.05), along(s, .32, -.066), .02, .018))
const shoeF = s => blend(.01, block([s * .084, .07, -.045], [.166, .1, .278], { high: .9, worn: .3 }), block([s * .084, .11, .02], [.14, .07, .14], { worn: .24 }))

const armT = (x, y) => { const s = x < 0 ? -1 : 1, d = dirOf(s); return (x - s * SX) * d[0] + (y - SY) * d[1] }
// An arm and its sleeve turn whole about the shoulder, their round top always inside the shirt; only the elbow bends.
const armWeights = (x, y) => {
  const o = x < 0 ? 2 : 4, fore = step(UP - .045, UP + .045, armT(x, y))
  return [[o, 1 - fore], [o + 1, fore]]
}
// Under the shirt the hips turn with the chest, so the waist never breaks through the hem.
const hipWeights = (_x, y) => { const chest = step(.42, .485, y); return [[0, 1 - chest], [1, chest]] }
const legWeights = (x, y) => {
  const o = x < 0 ? 6 : 9, knee = 1 - step(.185, .285, y)
  return [[o, 1 - knee], [o + 1, knee]]
}
// Each garment is a mesh of its own over the same bones, so the character studio can change one and keep the rest.
let garment = 'shirt'
const fit = (f, lo, hi, cell, color, weigh, slack = SLACK) => add(garment, lean(f, lo, hi, cell, slack), color, weigh)
const trunk = () => [[1, 1]]
fit(shirtF, [-.22, .49, -.15], [.22, .93, .15], .0115, 'teal', trunk)
for (const s of [-1, 1]) fit(sleeve(s), s < 0 ? [-.38, .6, -.1] : [.05, .6, -.1], s < 0 ? [-.05, .95, .1] : [.38, .95, .1], .0105, 'teal', armWeights, .003)
garment = 'trousers'
fit(hipsF, [-.19, .37, -.14], [.19, .58, .14], .0115, 'navy', hipWeights, .003)
for (const s of [-1, 1]) fit(legF(s), [s * .087 - .1, .1, -.1], [s * .087 + .1, .5, .1], .0105, 'navy', legWeights, .003)
for (const s of [-1, 1]) {
  garment = 'body'
  fit(armF(s), s < 0 ? [-.46, .46, -.1] : [.15, .46, -.1], s < 0 ? [-.15, .83, .08] : [.46, .83, .08], .0085, 'skin', armWeights)
  const foot = () => [[s < 0 ? 8 : 11, 1]], a = s * .084 - .095, b = s * .084 + .095
  garment = 'shoes'
  fit(shoeF(s), [a, .01, -.2], [b, .17, .11], .009, 'white', foot, .003)
  for (const q of [-1, 1]) fit(block([s * .084 + q * .083, .083, -.02], [.014, .028, .1], { worn: .2 }), [s * .084 + q * .083 - .01, .06, -.08], [s * .084 + q * .083 + .01, .11, .04], .004, 'lime', foot, .002)
  for (const z of [-.055, -.09]) fit(block([s * .084, .121 + (z + .055) * .1, z], [.082, .01, .016], { worn: .3 }), [s * .084 - .05, .11, z - .012], [s * .084 + .05, .13, z + .012], .004, 'quill', foot, .002)
  fit(block([s * .084, .024, -.045], [.18, .034, .292], { worn: .3 }), [s * .084 - .1, 0, -.2], [s * .084 + .1, .05, .11], .0085, 'sole', foot)
}
garment = 'body'
fit(block([0, .95, 0], [.165, .2, .15], { worn: .2 }), [-.1, .83, -.09], [.1, 1.07, .09], .012, 'skin', trunk)
garment = 'shirt'
fit(block([0, .902, 0], [.222, .036, .196], { high: .92, worn: .3 }), [-.13, .87, -.12], [.13, .93, .12], .008, 'white', trunk)
fit(cut(.003, grow(shirtF, .0095), (_x, y) => Math.abs(y - .522) - .02), [-.21, .49, -.15], [.21, .56, .15], .008, 'lime', trunk)
for (const s of [-1, 1]) fit(cut(.003, grow(sleeve(s), .005), (x, y) => { const d = dirOf(s); return Math.abs((x - s * SX) * d[0] + (y - SY) * d[1] - .152) - .013 }), s < 0 ? [-.37, .6, -.1] : [.17, .6, -.1], s < 0 ? [-.17, .83, .1] : [.37, .83, .1], .0075, 'cuff', armWeights)
// The number seven on the back and the club's two bars, small, on the heart.
const seven = blend(.002, caps([-.062, .785, 0], [.066, .785, 0], .02), caps([.052, .78, 0], [.012, .655, 0], .02))
fit(cut(.003, grow(shirtF, .005), (x, y) => seven(x, y, 0), (_x, _y, z) => .03 - z), [-.1, .62, .03], [.1, .83, .16], .0055, 'white', trunk, .003)
const bar = (x, y, w, h) => fit(cut(.002, grow(shirtF, .005), (px, py) => Math.max(Math.abs(px - x) - w / 2, Math.abs(py - y) - h / 2), (_x, _y, z) => z + .03), [x - w / 2 - .02, y - h / 2 - .02, -.16], [x + w / 2 + .02, y + h / 2 + .02, -.02], .006, 'white', trunk, .003)
bar(.085, .785, .078, .024); bar(.066, .75, .042, .024)

const HY = 1.03
const shift = (d, by) => ({ ...d, positions: d.positions.map((v, i) => v + by[i % 3]) })
const onHead = (f, lo, hi, cell, color, key = head) => add(key, shift(lean(f, lo, hi, cell, SLACK), [0, -HY, 0]), color)
// Hair: one mass from temple to nape under the band; above it a flat crown with broad locks swept over the brow.
const under = cut(.004, block([0, 1.235, .1], [.496, .43, .272], { low: .96, worn: .2 }), (_x, y, z) => 1.345 - .02 - y - .24 * step(.0, .1, z) - (z < -.02 ? .0 : .1) - .12 * step(-.02, .02, z))
const hairF = under
onHead(faceF, [-.29, .99, -.25], [.29, 1.47, .25], .0145, 'skin')
const hairNode = node('hair', [0, 0, 0], head)
onHead(hairF, [-.3, .99, -.29], [.3, 1.6, .28], .0125, 'hair', hairNode)
// A lock at each temple, out from under the band.
for (const s of [-1, 1]) onHead(block([s * .206, 1.272, -.212], [.056, .13, .03], { low: .7, worn: .24 }), [s * .206 - .04, 1.2, -.235], [s * .206 + .04, 1.35, -.19], .007, 'hair', hairNode)
/** A piece of the approved figure (src/blockShapes.ts), moved up to this rig's band. Model files wind the other way round. */
const worn = ({ shape: { positions, normals, indices } }, color) => add(hairNode, { positions: positions.map((v, i) => v + (i % 3 === 1 ? 1.203 - HY : 0)), normals, indices: indices.map((_, i) => indices[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]) }, color)
const swept = (x, z, lift, reach, w, color) => worn(tuft('', cuts.block, [[x + .12, .2, z + .02, w * .75, .05], [x + .075, .258 + lift * .6, z, w * .95, .07], [x, .272 + lift, z - .02, w, .075], [x - reach * .6, .256 + lift * .8, z - .05, w * .9, .07], [x - reach, .2 + lift * .4, z - .065, w * .55, .045]]), color)
worn(solid('', cuts.block, [[.095, .5, .468], [.2, .504, .472], [.284, .47, .44]], cuts.block.head, [.012, .045]), 'hair')
swept(.1, -.13, .014, .17, .13, 'hair'); swept(0, -.165, .004, .2, .11, 'hair'); swept(.13, .03, .026, .2, .17, 'hair'); swept(.02, .12, .012, .2, .15, 'hairDeep')
const band = node('headband', [0, 0, 0], head)
const bandF = block([0, 1.338, .003], [.522, .064, .49], { worn: .4 })
// Tied a little askew.
onHead((x, y, z) => bandF(x, y + x * .07, z), [-.29, 1.27, -.27], [.29, 1.41, .28], .0095, 'red', band)
const tails = node('tails', [.09, .322, .248], head)
add(tails, lean(blend(.012, block([0, 0, 0], [.07, .055, .036], { worn: .3 }), caps([.004, -.01, .006], [.006, -.14, .03], .014, .02), caps([.016, -.005, .006], [.066, -.115, .028], .013, .019)), [-.04, -.17, -.02], [.1, .03, .06], .0075, SLACK), 'red')
const vane = blend(.004, caps([0, .06, 0], [-.006, .19, 0], .02, .048), caps([-.006, .19, 0], [-.03, .37, 0], .048, .036))
const blade = (x, y, z) => Math.max(vane(x, y, 0), Math.abs(z) - .009)
const feather = node('feather', [-.1, .3, .218], head, about(0, 0, 1, .3)), plume = node('plume', [0, 0, 0], feather, about(1, 0, 0, .12))
add(plume, lean(cut(.003, blade, (_x, y) => .085 - y, (_x, y) => y - .325), [-.14, .06, -.012], [.06, .34, .012], .0055, SLACK), 'white')
add(plume, lean(cut(.003, blade, (_x, y) => .325 - y), [-.14, .3, -.012], [.06, .42, .012], .0055, SLACK), 'skin')
add(plume, lean(cut(.003, blade, (_x, y) => y - .085), [-.08, .04, -.012], [.06, .09, .012], .0055, SLACK), 'plume')
add(plume, lean(blend(.004, caps([0, 0, 0], [-.006, .13, 0], .0085, .0075), caps([-.006, .13, 0], [-.045, .25, 0], .0075, .0045)), [-.05, 0, -.01], [.01, .26, .01], .006, SLACK), 'quill')

// ---- Three faces ----
const faceZ = (x, y) => { let z = -.45; for (let i = 0; i < 80; i++) { const d = headF(x, y, z); if (d < .0002) break; z += d * .7 } return z }
const slope = (x, y) => Math.atan2(faceZ(x + .01, y) - faceZ(x - .01, y), .02)
/** A small flat block on the face: an eye, a cheek, a nose. `r` is half its size. */
function bead(key, color, r, at, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), spin = ([x, y, z]) => [x * c + z * s, y, z * c - x * s], flat = r[2] < Math.min(r[0], r[1]) * .8, [w, h, d] = r.map(v => v * 2), { positions: p, normals: n, indices } = flat ? cutData(roundedRect(w, h, Math.min(w, h)), d, d * .3) : eggData(w, h, d), way = flat ? -1 : 1, positions = [], normals = []
  for (let i = 0; i < p.length; i += 3) { const [x, y, z] = spin([p[i] * way, p[i + 1], p[i + 2] * way]); positions.push(x + at[0], y + at[1], z + at[2]); normals.push(...spin([n[i] * way, n[i + 1], n[i + 2] * way])) }
  // Model files wind the other way round.
  add(key, { positions, normals, indices: indices.map((_, i) => indices[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]) }, color)
}
const line = (key, color, points, r, end = r) => {
  const p = points.map(([u, v]) => [u, v, faceZ(u, v) - .001]), box = [Math.min, Math.max].map((m, i) => [0, 1, 2].map(k => m(...p.map(q => q[k])) + (i ? .012 : -.012)))
  onHead(blend(.005, ...p.slice(1).map((q, i) => caps(p[i], q, r + (end - r) * i / p.length, r + (end - r) * (i + 1) / p.length))), ...box, .004, color, key)
}
const faces = { normal: node('face_normal', [0, 0, 0], head), fire: node('face_fire', [0, 0, 0], head, null, 0), miss: node('face_miss', [0, 0, 0], head, null, 0) }
bead(head, 'nose', [.018, .016, .014], [0, 1.15 - HY, faceZ(0, 1.15) - .004])
// Cheeks, brows and mouth of each mood are apart too.
const [cheeks, brows, mouths] = ['cheeks', 'brows', 'mouth'].map(part => Object.fromEntries(Object.entries(faces).map(([mood, face]) => [mood, node(`${part}_${mood}`, [0, 0, 0], face)])))
for (const mood of Object.keys(faces)) for (const s of [-1, 1]) {
  const x = s * .152; bead(cheeks[mood], 'blush', [.029, .016, .004], [x, 1.128 - HY, faceZ(x, 1.128) + .001], -slope(x, 1.128))
  const tilt = { normal: -.009, fire: .034, miss: -.03 }[mood], low = mood === 'fire' ? -.018 : mood === 'miss' ? .012 : 0
  line(brows[mood], 'hair', [0, 1].map(t => [s * (.064 + .072 * t), 1.268 + low + tilt * t]), .0095)
}
for (const [side, s] of [['L', -1], ['R', 1]]) {
  const x = s * .098, at = [x, 1.19 - HY, faceZ(x, 1.19) - .001], yaw = about(0, 1, 0, -slope(x, 1.19))
  for (const [name, key, color] of [['eye_', faces.normal, 'ink'], ['spark_', faces.fire, 'fire']]) {
    const eye = node(name + side, at, key, yaw)
    bead(eye, color, [.0275, .04, .009], [0, 0, 0]); bead(eye, 'gleam', [.0095, .012, .004], [.009, .015, -.0078]); bead(eye, 'gleam', [.005, .006, .003], [-.009, -.016, -.0078])
  }
  line(faces.miss, 'ink', [[s * .11, 1.214], [s * .062, 1.19], [s * .11, 1.166]], .0075)
}
const curve = (w, y, bend) => [-1, -.7, -.35, 0, .35, .7, 1].map(t => [w * t, y + bend * t * t])
// A small open mouth with its one tooth.
bead(mouths.normal, 'lip', [.032, .017, .006], [0, 1.09 - HY, faceZ(0, 1.09)]); bead(mouths.normal, 'gleam', [.0085, .0075, .004], [0, 1.099 - HY, faceZ(0, 1.099) - .005])
line(mouths.miss, 'lip', curve(.03, 1.1, -.014), .0055)
bead(mouths.fire, 'lip', [.046, .024, .009], [0, 1.095 - HY, faceZ(0, 1.095)]); bead(mouths.fire, 'gleam', [.032, .008, .005], [0, 1.107 - HY, faceZ(0, 1.107) - .007])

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
  const skinned = typeof key === 'string', name = skinned ? key + ' skin' : nodes[key].name + ' shape'
  nodes.push({ name, mesh: doc.meshes.length - 1, ...(skinned && { skin: 0 }) }); (nodes[skinned ? skinRoot : key].children ??= []).push(nodes.length - 1)
}
const inverse = rest.flatMap(([, [x, y, z], a]) => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, -(c * x + s * y), s * x - c * y, -z, 1] })
doc.skins.push({ joints: bones, inverseBindMatrices: view(new Float32Array(inverse), 'MAT4', bones.length, 5126) })
doc.buffers.push({ byteLength: size })
let text = Buffer.from(JSON.stringify(doc)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)])
const headBytes = Buffer.alloc(20), mid = Buffer.alloc(8)
headBytes.write('glTF'); headBytes.writeUInt32LE(2, 4); headBytes.writeUInt32LE(28 + text.length + size, 8); headBytes.writeUInt32LE(text.length, 12); headBytes.write('JSON', 16); mid.writeUInt32LE(size); mid.write('BIN\0', 4)
writeFileSync(fileURLToPath(new URL('../src/assets/court/people/tun.glb', import.meta.url)), Buffer.concat([headBytes, text, mid, ...chunks]))
console.log('triangles', triangles, 'bytes', 28 + text.length + size, [...pieces].map(([k, p]) => (nodes[k]?.name ?? k) + ' ' + p.indices.length / 3).join(', '))
