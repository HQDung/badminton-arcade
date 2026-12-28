import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { clubLook, type Appearance } from './characterAppearance'
import type { makeGeometry } from './geometry'
import { shade, type Piece } from './peopleShapes'
import {
  backpack, barePieces, bodicePieces, hipPieces, playerHead, shoePieces, showsNeck,
  skirtPieces, sleevePieces, smallArm, smallHips, smallLeg, smallNeck, topPieces,
} from './playerShapes'
import { placed } from './roundShapes'
import type { TunRig } from './tunModel'
import { outfitOf, wardrobe } from './wardrobe'

type Triple = readonly [number, number, number]
/** Shapes cut for the procedural body, resized and moved onto the club player's own. A sleeve is drawn upward and hangs down here: its negative height turns the triangles over. */
function resized(pieces: readonly Piece[], size: Triple, move: Triple): Piece[] {
  const over = size[0] * size[1] * size[2] < 0
  return pieces.map(({ hex, shape }) => {
    const positions = shape.positions.map((v, i) => v * size[i % 3] + move[i % 3]), normals = shape.normals.map((v, i) => v / size[i % 3])
    for (let i = 0; i < normals.length; i += 3) {
      const long = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1
      normals[i] /= long; normals[i + 1] /= long; normals[i + 2] /= long
    }
    const indices = over ? shape.indices.map((_, i) => shape.indices[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1]) : shape.indices
    return { hex, shape: { ...shape, positions, normals, indices } }
  })
}

// --- The resting pose and the pull of each bone, as in scripts/build-tun.mjs ---
const lean = 0.62, shoulderX = 0.162, shoulderY = 0.832, elbow = 0.165
const step = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Two bones and how much the second one pulls; a skirt also takes a share from a third. */
type Pull = readonly [first: number, second: number, share: number, third?: number, extra?: number]
type Pulls = (x: number, y: number, z: number) => Pull
const chestPull: Pulls = () => [1, 1, 0]
const hipPull: Pulls = (_x, y) => [0, 1, step(0.42, 0.485, y)]
/** An arm turns whole about the shoulder, its round top inside the shirt; only the elbow bends. */
const armPull: Pulls = (x, y) => {
  const side = x < 0 ? -1 : 1, bone = side < 0 ? 2 : 4, t = (x - side * shoulderX) * side * Math.sin(lean) - (y - shoulderY) * Math.cos(lean)
  return [bone, bone + 1, step(elbow - 0.045, elbow + 0.045, t)]
}
const legPull = (side: number): Pulls => { const bone = side < 0 ? 6 : 9; return (_x, y) => [bone + 1, bone, step(0.185, 0.285, y)] }
/** A skirt hangs from the hips, and its hem goes along with the thighs, so a long step does not come through it. */
const skirtPull: Pulls = (x, y, z) => {
  const swing = (0.2 + 0.55 * step(0.04, 0.16, Math.abs(x))) * step(-0.03, 0.09, 0.46 - y), right = step(-0.11, 0.11, x)
  return swing ? [0, 6, swing * (1 - right), 9, swing * right] : hipPull(x, y, z)
}
/** Standing thighs lean a little forward: the skirt is cut leaning back by as much, so its hem hangs level. */
const stance = 0.24
const levelled = (pieces: readonly Piece[]): Piece[] => pieces.map(({ hex, shape }) => {
  const positions = [...shape.positions]
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]], [, second, share, , extra = 0] = skirtPull(x, y, z)
    if (second !== 6) continue
    positions[i + 1] += (share + extra) * stance * z
    positions[i + 2] += (share + extra) * stance * (0.46 - y)
  }
  return { hex, shape: { ...shape, positions } }
})
const footPull = (side: number): Pulls => () => [side < 0 ? 8 : 11, 0, 0]

const linear = (hex: string) => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 })

/** One mesh in the club player's own material: the colours sit in the corners, and the bones bend it as one skin. */
function join(scene: Scene, name: string, parts: readonly { pieces: readonly Piece[]; pull?: Pulls }[]) {
  const data = new VertexData(), positions: number[] = [], normals: number[] = [], indices: number[] = [], colors: number[] = [], bones: number[] = [], weights: number[] = []
  for (const { pieces, pull } of parts) for (const { hex, shape } of pieces) {
    const base = positions.length / 3, tone = linear(hex)
    for (const v of shape.positions) positions.push(v)
    for (const v of shape.normals) normals.push(v)
    for (const v of shape.indices) indices.push(base + v)
    for (let i = 0; i < shape.positions.length; i += 3) {
      colors.push(...tone, 1)
      if (!pull) continue
      const [first, second, share, third = 0, extra = 0] = pull(shape.positions[i], shape.positions[i + 1], shape.positions[i + 2])
      bones.push(first, second, third, 0); weights.push(1 - share - extra, share, extra, 0)
    }
  }
  Object.assign(data, { positions, normals, indices, colors, ...(bones.length && { matricesIndices: bones, matricesWeights: weights }) })
  const mesh = new Mesh(name, scene)
  data.applyToMesh(mesh)
  mesh.hasVertexAlpha = mesh.isPickable = false
  return mesh
}

// The colours scripts/build-tun.mjs painted on the club player, linear as they sit in its corners.
const tun = {
  skin: [0.871, 0.521, 0.292], nose: [0.7, 0.37, 0.2], teal: [0.023, 0.366, 0.451], cuff: [0.016, 0.25, 0.31], lime: [0.479, 0.745, 0.068], navy: [0.03, 0.046, 0.1],
  white: [0.95, 0.88, 0.77], hair: [0.085, 0.036, 0.02], hairDeep: [0.061, 0.026, 0.014], red: [0.807, 0.087, 0.042], ink: [0.018, 0.014, 0.03],
} as const
type Tone = keyof typeof tun
type Repaint = readonly [from: Tone, to: string]

/** The club player's own piece in the chosen colours, or null while they are the club's. */
function repainted(mesh: AbstractMesh, changes: readonly Repaint[]) {
  if (!changes.length) return null
  const data = mesh.getVerticesData(VertexBuffer.ColorKind)
  if (!data) return null
  const colors = Array.from(data), to = changes.map(([from, hex]) => [tun[from], linear(hex)] as const)
  for (let i = 0; i < colors.length; i += 4) {
    const match = to.find(([from]) => from.every((v, k) => Math.abs(colors[i + k] - v) < 0.002))
    if (match) for (let k = 0; k < 3; k++) colors[i + k] = match[1][k]
  }
  const copy = (mesh as Mesh).clone('repainted ' + mesh.name, mesh.parent)
  copy.makeGeometryUnique()
  copy.setVerticesData(VertexBuffer.ColorKind, colors)
  copy.skeleton = mesh.skeleton
  copy.material = mesh.material
  copy.alwaysSelectAsActiveMesh = mesh.alwaysSelectAsActiveMesh
  copy.hasVertexAlpha = copy.isPickable = false
  copy.isVisible = true
  return copy
}

/** The chosen clothes on the club player's own body: the same big head, short limbs, walk and strokes.
 * Every piece still `original` stays the club player's own; only what was changed is drawn anew. */
export function buildFittedAppearance(scene: Scene, geometry: ReturnType<typeof makeGeometry>, a: Appearance, rig: TunRig) {
  const skin = rig.skin!, colours = wardrobe(scene, geometry), { dressOn, long, sleeve, cuff, covered, bareLeg } = outfitOf(a), both = [-1, 1] as const
  const ownTop = !dressOn && a.top === 'original', ownBottom = !dressOn && a.bottom === 'original', ownShoes = a.shoes === 'original'
  const clubFace = [a.eyes, a.eyebrows, a.mouth, a.hair, a.headwear].includes('original'), ownBand = a.headwear === 'original'
  // The club player's hair would stand through a cap: it is worn short under one.
  const look = a.hair === 'original' && a.headwear === 'cap' ? { ...a, hair: 'short' } : a, ownHair = look.hair === 'original'
  const chest = ownTop ? [] : [...(dressOn ? bodicePieces(a) : topPieces(a)), ...(showsNeck(a, dressOn) ? barePieces(a.skin) : [])]
  if (a.backpack && (dressOn || ownTop)) chest.push(...backpack('#251d28', dressOn ? a.dressTrimColor : a.trimColor, '#fff1dd'))
  const reach = long ? 0.62 : 0.8
  const arm = (side: 1 | -1) => [...(sleeve.bare ? [] : resized(sleevePieces(sleeve, 1), [0.96, -reach, 0.96], [0, -0.106 * reach, 0])), ...smallArm(a.skin, side, long ? { hex: sleeve.hex, cuff } : undefined, sleeve.bare)]
    .map(({ hex, shape }) => ({ hex, shape: placed(shape, side * shoulderX, shoulderY, 0, [0, 0, side * lean]) }))
  const skirted = dressOn || a.bottom === 'skirt', hips = ownBottom ? [] : resized(dressOn ? skirtPieces(a) : hipPieces(a, smallHips), [0.89, 0.72, 0.87], [0, 0.464, 0])
  const parts = [
    { pieces: [...resized(chest, [0.95, 0.78, 0.96], [0, 0.5235, 0]), ...(ownTop ? [] : smallNeck(a.skin))], pull: chestPull },
    { pieces: skirted ? levelled(hips) : hips, pull: skirted ? skirtPull : hipPull },
    ...both.flatMap((side) => [
      { pieces: ownTop ? [] : arm(side), pull: armPull }, { pieces: ownBottom ? [] : smallLeg(a, bareLeg, side), pull: legPull(side) },
      { pieces: ownShoes ? [] : resized(shoePieces(a, covered), [1.06, 0.95, 0.95], [side * 0.084, 0, -0.014]), pull: footPull(side) },
    ]),
  ]
  const body = parts.some(({ pieces }) => pieces.length) ? join(scene, 'cosmetic body', parts) : null
  if (body) {
    body.skeleton = skin.mesh.skeleton
    body.parent = skin.mesh.parent
    body.numBoneInfluencers = 3
    body.alwaysSelectAsActiveMesh = true
    body.material = skin.mesh.material
  }
  const headPieces = resized(playerHead(look, clubFace), [1.16, 1.16, 1.16], [0, 0.2, 0])
  const head = headPieces.length ? join(scene, 'cosmetic head', [{ pieces: headPieces }]) : null
  if (head) {
    head.parent = rig.head
    head.material = skin.mesh.material
  }

  // Which of the club player's own meshes stay, and in which colours. A colour left as the club's is not repainted.
  const paintOver = (...changes: readonly (readonly [Tone, keyof typeof clubLook, number?])[]): Repaint[] => changes
    .filter(([, field]) => a[field as keyof Appearance] !== clubLook[field])
    .map(([from, field, dim]) => [from, dim ? shade(a[field as 'skin'], dim) : a[field as 'skin']])
  function own(name: string): Repaint[] | null {
    if (name === 'body skin') return ownTop ? paintOver(['skin', 'skin']) : null
    if (name === 'shirt skin') return ownTop ? paintOver(['teal', 'topColor'], ['cuff', 'topColor', 0.7], ['lime', 'trimColor']) : null
    if (name === 'trousers skin') return ownBottom ? paintOver(['navy', 'bottomColor']) : null
    if (name === 'shoes skin') return ownShoes ? paintOver(['white', 'shoeColor']) : null
    if (!clubFace) return null
    if (name === 'head shape') return paintOver(['skin', 'skin'], ['nose', 'skin', 0.9])
    if (name === 'hair shape') return ownHair ? paintOver(['hair', 'hairColor'], ['hairDeep', 'hairColor', 0.86]) : null
    if (/^(headband|tails|plume) /.test(name)) return ownBand ? paintOver(['red', 'trimColor']) : null
    if (name.startsWith('brows_')) return a.eyebrows === 'original' ? paintOver(['hair', 'hairColor']) : null
    if (name.startsWith('mouth_')) return a.mouth === 'original' ? [] : null
    if (/^(eye|spark)_/.test(name)) return a.eyes === 'original' ? paintOver(['ink', 'eyeColor']) : null
    return []
  }
  const theirs = [...skin.root.getChildMeshes(true), ...rig.head.getChildMeshes()].filter((mesh) => mesh !== head && mesh !== body && / (skin|shape)$/.test(mesh.name))
  const copies: Mesh[] = []
  for (const mesh of theirs) {
    const changes = own(mesh.name), copy = changes && repainted(mesh, changes)
    if (copy) copies.push(copy)
    mesh.isVisible = !!changes && !copy
  }
  return {
    head: rig.head as TransformNode, skin: colours.paint(a.skin), fitted: true,
    dispose() {
      body?.dispose()
      head?.dispose()
      for (const copy of copies) copy.dispose()
      colours.dispose()
      for (const mesh of theirs) if (!mesh.isDisposed()) mesh.isVisible = true
    },
  }
}
