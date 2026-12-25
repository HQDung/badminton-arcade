import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import type { Appearance } from './characterAppearance'
import type { Piece } from './peopleShapes'
import {
  backpack, barePieces, bodicePieces, calfPieces, cuffPieces, elbowPieces, fistPieces, handPieces, hipPieces, neckPieces, playerHead, shoePieces, showsNeck,
  skirtPieces, sleevePieces, thighPieces, topPieces, type SleeveLook,
} from './playerShapes'
import { shade } from './peopleShapes'
import { gripFromWrist } from './games/badminton/gameplay/stroke'

type Geometry = ReturnType<typeof makeGeometry>

// How long the space of an arm or a leg is stretched; its shapes are squeezed to match.
const offForearmLength = 0.2142

/** Build and own only the cosmetics. Animation joints and equipment belong to the athlete. */
export function buildVoxelAppearance(scene: Scene, geometry: Geometry, a: Appearance, rig: {
  pelvis: TransformNode
  shoulders: TransformNode
  sleeve: Mesh
  lower: Mesh
  offSleeve: Mesh
  offForearm: Mesh
  wrist: TransformNode
  legs: { side: number; thigh: Mesh; calf: Mesh; foot: TransformNode }[]
}) {
  const materials = new Map<string, StandardMaterial>()
  const nodes: TransformNode[] = []
  function paint(hex: string) {
    let mat = materials.get(hex)
    if (!mat) {
      mat = geometry.paint('cosmetic ' + hex, hex, .1)
      materials.set(hex, mat)
    }
    return mat
  }
  /** One mesh for each colour of a group, in the order the colours first come. */
  function group(name: string, parent: TransformNode, pieces: readonly Piece[]) {
    const node = new TransformNode(name, scene)
    const colours = new Map<string, Piece[]>()
    for (const piece of pieces) {
      const batch = colours.get(piece.hex)
      if (batch) batch.push(piece)
      else colours.set(piece.hex, [piece])
    }
    for (const [hex, batch] of colours) {
      const mesh = geometry.surface(name, batch.map(({ shape }) => shape), paint(hex))
      mesh.parent = node
      mesh.isPickable = false
    }
    node.parent = parent
    nodes.push(node)
    return node
  }

  const dressOn = a.gender === 'female' && a.dress !== 'none'
  const ivory = '#fff1dd'
  const head = group('cosmetic head', rig.shoulders, playerHead(a))
  // The head is large for the body, as in the approved drawing.
  head.position.set(0, .775, -.012)
  head.scaling.setAll(1.12)

  group('cosmetic neck', rig.shoulders, neckPieces(a.skin))
  group('cosmetic top', rig.shoulders, dressOn ? [] : topPieces(a))
  if (showsNeck(a, dressOn)) group('cosmetic exposed neckline', rig.shoulders, barePieces(a.skin))
  if (dressOn) {
    group('cosmetic dress bodice', rig.shoulders, bodicePieces(a))
    if (a.backpack) group('cosmetic dress backpack', rig.shoulders, backpack('#251d28', a.dressTrimColor, ivory))
  }

  const varsity = a.top === 'varsity-jacket'
  const bareTop = ['tank', 'camisole', 'halter-top', 'off-shoulder'].includes(a.top)
  const long = !dressOn && ['hoodie', 'long-sleeve', 'jacket', 'varsity-jacket', 'cropped-cardigan', 'cardigan', 'cute-sweater'].includes(a.top)
  const bare = dressOn ? a.dress !== 'casual-dress' : bareTop
  const sleeveHex = bare ? a.skin : dressOn ? a.dressColor : varsity ? a.trimColor : a.topColor
  const look: SleeveLook = { hex: sleeveHex, bare, puff: !dressOn && a.top === 'puff-sleeve', long, stripe: !dressOn && a.top === 'striped-tee' ? a.trimColor : undefined, seam: shade(sleeveHex, .74), trim: dressOn ? a.dressTrimColor : a.trimColor }
  group('cosmetic off sleeve', rig.offSleeve, sleevePieces(look, 1))
  group('cosmetic racket sleeve', rig.sleeve, sleevePieces(look, .153))
  const cuff = varsity ? shade(a.topColor, .7) : a.trimColor
  const offHand = group('cosmetic off hand', rig.offForearm, handPieces(a.skin))
  offHand.position.y = offForearmLength / 2
  if (long) {
    const off = group('cosmetic off cuff', rig.offForearm, cuffPieces(sleeveHex, cuff))
    off.scaling.y = offForearmLength
    group('cosmetic racket cuff', rig.lower, cuffPieces(sleeveHex, cuff))
  } else {
    group('cosmetic off elbow', rig.offForearm, elbowPieces(a.skin, 1)).position.y = -offForearmLength / 2
    group('cosmetic racket elbow', rig.lower, elbowPieces(a.skin, .255)).position.y = -.5
  }
  const fist = group('cosmetic racket hand', rig.wrist, fistPieces(a.skin))
  fist.position.set(...gripFromWrist)

  const covered = !dressOn && ['jeans', 'trousers', 'cargo-pants', 'flared-trousers'].includes(a.bottom)
  const bareLeg = dressOn || a.bottom === 'skirt'
  group('cosmetic waistband', rig.pelvis, dressOn ? [] : hipPieces(a))
  if (dressOn) group('cosmetic dress skirt', rig.pelvis, skirtPieces(a))
  for (const { side, thigh, calf, foot } of rig.legs) {
    group('cosmetic bottoms', thigh, thighPieces(a, bareLeg, side))
    group('cosmetic lower leg', calf, calfPieces(a, bareLeg))
    group('cosmetic shoe', foot, shoePieces(a, covered))
  }

  return {
    head, skin: paint(a.skin), coveredElbow: long ? paint(sleeveHex) : undefined,
    dispose() {
      for (const node of nodes) node.dispose()
      for (const mat of materials.values()) mat.dispose()
    },
  }
}
