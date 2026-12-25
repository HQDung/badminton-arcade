import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from './characterAppearance'
import type { makeGeometry } from './geometry'
import type { Piece } from './peopleShapes'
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

/** The chosen clothes on the club player's own body: the same big head, short limbs, walk and strokes. */
export function buildFittedAppearance(scene: Scene, geometry: ReturnType<typeof makeGeometry>, a: Appearance, rig: TunRig) {
  const skin = rig.skin!, colours = wardrobe(scene, geometry), { dressOn, long, sleeve, cuff, covered, bareLeg } = outfitOf(a), both = [-1, 1] as const
  const chest = [...(dressOn ? bodicePieces(a) : topPieces(a)), ...(showsNeck(a, dressOn) ? barePieces(a.skin) : []), ...(dressOn && a.backpack ? backpack('#251d28', a.dressTrimColor, '#fff1dd') : [])]
  const reach = long ? 0.62 : 0.8
  const arm = (side: 1 | -1) => [...(sleeve.bare ? [] : resized(sleevePieces(sleeve, 1), [0.96, -reach, 0.96], [0, -0.106 * reach, 0])), ...smallArm(a.skin, side, long ? { hex: sleeve.hex, cuff } : undefined, sleeve.bare)]
    .map(({ hex, shape }) => ({ hex, shape: placed(shape, side * shoulderX, shoulderY, 0, [0, 0, side * lean]) }))
  const skirted = dressOn || a.bottom === 'skirt', hips = resized(dressOn ? skirtPieces(a) : hipPieces(a, smallHips), [0.89, 0.72, 0.87], [0, 0.464, 0])
  const body = join(scene, 'cosmetic body', [
    { pieces: [...resized(chest, [0.95, 0.78, 0.96], [0, 0.5235, 0]), ...smallNeck(a.skin)], pull: chestPull },
    { pieces: skirted ? levelled(hips) : hips, pull: skirted ? skirtPull : hipPull },
    ...both.flatMap((side) => [
      { pieces: arm(side), pull: armPull }, { pieces: smallLeg(a, bareLeg, side), pull: legPull(side) },
      { pieces: resized(shoePieces(a, covered), [1.06, 0.95, 0.95], [side * 0.084, 0, -0.014]), pull: footPull(side) },
    ]),
  ])
  body.skeleton = skin.mesh.skeleton
  body.parent = skin.mesh.parent
  body.numBoneInfluencers = 3
  body.alwaysSelectAsActiveMesh = true
  const head = join(scene, 'cosmetic head', [{ pieces: resized(playerHead(a), [1.16, 1.16, 1.16], [0, 0.2, 0]) }])
  head.parent = rig.head
  body.material = head.material = skin.mesh.material
  // Only the joints of the club player stay; its own skin and head parts rest under the chosen look.
  const own = [skin.mesh, ...rig.head.getChildMeshes()].filter((mesh) => mesh !== head)
  for (const mesh of own) mesh.isVisible = false
  return {
    head: rig.head as TransformNode, skin: colours.paint(a.skin), fitted: true,
    dispose() {
      body.dispose()
      head.dispose()
      colours.dispose()
      for (const mesh of own) if (!mesh.isDisposed()) mesh.isVisible = true
    },
  }
}
