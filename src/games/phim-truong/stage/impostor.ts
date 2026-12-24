// The baker's delivery boy among the contestants: the player's own figure, with a
// moustache, a wig and pyjamas over it, and a loaf that will not stay hidden.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from '../../../athlete'
import type { Appearance } from '../../../characterAppearance'
import { disguiseLayers } from '../rules/disguise'
import type { Blocks } from './blocks'
import { modelParts } from './parts'

const hipHeight = 0.9
const places = { moustache: [0, 0.645, -0.25], wig: [0, 0.731, -0.038], coat: [0, 0.26, 0] } as const

export type LoosePiece = { node: TransformNode; worn: TransformNode; up: number; side: number }
export type Impostor = {
  // Where he stands; `hinge` bends him over at the hips.
  root: TransformNode
  hinge: TransformNode
  athlete: ReturnType<typeof makeAthlete>
  loose: readonly LoosePiece[]
  cap: TransformNode
  bread: TransformNode
  // Takes off what has dropped, and sends it flying unless it is done quietly.
  wear(layers: number, quietly?: boolean): void
}

export function makeImpostor(scene: Scene, { geometry, prop }: Blocks, look: Appearance | undefined, powdered = false): Impostor {
  const root = new TransformNode('impostor', scene)
  const hinge = new TransformNode('impostor hips', scene)
  hinge.parent = root
  hinge.position.y = hipHeight
  const body = new TransformNode('impostor body', scene)
  body.parent = hinge
  const athlete = makeAthlete(scene, geometry, body, true)
  body.position.set(0, -hipHeight, -athlete.baseZ)
  athlete.setAppearance(look)
  athlete.racket.setEnabled(false)
  athlete.walk(0, false)
  if (powdered) {
    // Flour, by the smell of it.
    const white = Color3.FromHexString('#f1ece1')
    for (const material of new Set(body.getChildMeshes().map((mesh) => mesh.material as StandardMaterial | null))) {
      if (!material?.diffuseColor || material.alpha < 1) continue
      Color3.LerpToRef(material.diffuseColor, white, 0.72, material.diffuseColor)
      Color3.LerpToRef(material.emissiveColor, white, 0.12, material.emissiveColor)
    }
  }

  const { wardrobe } = modelParts
  const bread = prop('bread', athlete.shoulders, wardrobe.bread, 'bread')
  const cap = prop('cap', athlete.shoulders, wardrobe.cap, 'cap')
  cap.position.fromArray(places.wig)
  const loose = disguiseLayers.map((name, i): LoosePiece => {
    const worn = prop(name, athlete.shoulders, wardrobe[name], name)
    worn.position.fromArray(places[name])
    // The fox's muzzle sticks out further than a face does.
    if (name === 'moustache' && (!look || look.original)) worn.position.z -= 0.075
    const node = prop(`loose ${name}`, null, wardrobe[name], name)
    node.setEnabled(false)
    return { node, worn, up: 0, side: i % 2 ? -1 : 1 }
  })
  let wearing: number = disguiseLayers.length
  function wear(layers: number, quietly = false) {
    if (layers === wearing) return
    loose.forEach((piece, i) => {
      const on = i >= disguiseLayers.length - layers
      if (!on && piece.worn.isEnabled() && !quietly) {
        piece.node.position.copyFrom(piece.worn.getAbsolutePosition())
        piece.node.rotation.setAll(0)
        piece.up = 3.2
        piece.node.setEnabled(true)
      }
      piece.worn.setEnabled(on)
    })
    bread.setEnabled(layers < disguiseLayers.length)
    wearing = layers
  }
  bread.setEnabled(false)
  cap.setEnabled(false)
  return { root, hinge, athlete, loose, cap, bread, wear }
}
