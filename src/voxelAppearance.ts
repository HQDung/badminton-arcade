import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import { plainLook, type Appearance } from './characterAppearance'
import {
  backpack, barePieces, bodicePieces, calfPieces, cuffPieces, fistPieces, forearmPieces, handPieces, hipPieces, neckPieces, playerHead, shoePieces, showsNeck, upperArmPieces,
  skirtPieces, sleevePieces, thighPieces, topPieces,
} from './playerShapes'
import { outfitOf, wardrobe } from './wardrobe'
import { gripFromWrist } from './games/badminton/gameplay/stroke'

type Geometry = ReturnType<typeof makeGeometry>

// How long the space of an arm or a leg is stretched; its shapes are squeezed to match.
const offForearmLength = 0.2142
const offElbowLength = 0.1135

/** Build and own only the cosmetics. Animation joints and equipment belong to the athlete. */
export function buildVoxelAppearance(scene: Scene, geometry: Geometry, chosen: Appearance, rig: {
  pelvis: TransformNode
  shoulders: TransformNode
  sleeve: Mesh
  upper: Mesh
  lower: Mesh
  offSleeve: Mesh
  offElbow: Mesh
  offForearm: Mesh
  wrist: TransformNode
  legs: { side: number; thigh: Mesh; calf: Mesh; foot: TransformNode }[]
}) {
  const a = plainLook(chosen), { paint, group, dispose } = wardrobe(scene, geometry), { dressOn, long, sleeve: look, cuff, covered, bareLeg } = outfitOf(a), sleeveHex = look.hex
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

  group('cosmetic off sleeve', rig.offSleeve, sleevePieces(look, 1))
  group('cosmetic racket sleeve', rig.sleeve, sleevePieces(look, .153))
  const offHand = group('cosmetic off hand', rig.offForearm, handPieces(a.skin))
  offHand.position.y = offForearmLength / 2
  // One arm in one skin: it bends at the elbow without a step.
  const armHex = long ? sleeveHex : a.skin
  group('cosmetic off upper arm', rig.offElbow, upperArmPieces(armHex, 1, offElbowLength / 2))
  group('cosmetic racket upper arm', rig.upper, upperArmPieces(armHex, .11, .5))
  group('cosmetic off forearm', rig.offForearm, forearmPieces(a.skin, offForearmLength / 2))
  group('cosmetic racket forearm', rig.lower, forearmPieces(a.skin, .5))
  if (long) {
    const off = group('cosmetic off cuff', rig.offForearm, cuffPieces(sleeveHex, cuff))
    off.scaling.y = offForearmLength
    group('cosmetic racket cuff', rig.lower, cuffPieces(sleeveHex, cuff))
  }
  const fist = group('cosmetic racket hand', rig.wrist, fistPieces(a.skin))
  fist.position.set(...gripFromWrist)

  group('cosmetic waistband', rig.pelvis, dressOn ? [] : hipPieces(a))
  if (dressOn) group('cosmetic dress skirt', rig.pelvis, skirtPieces(a))
  for (const { side, thigh, calf, foot } of rig.legs) {
    group('cosmetic bottoms', thigh, thighPieces(a, bareLeg, side))
    group('cosmetic lower leg', calf, calfPieces(a, bareLeg))
    group('cosmetic shoe', foot, shoePieces(a, covered))
  }

  return { head, skin: paint(a.skin), fitted: false, dispose }
}
