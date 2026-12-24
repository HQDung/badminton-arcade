// The baker's delivery boy among the contestants: the player's own figure, with a
// moustache, a wig and pyjamas over it, and a loaf that will not stay hidden.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from '../../../athlete'
import type { Appearance } from '../../../characterAppearance'
import { disguiseLayers } from '../rules/disguise'
import type { Block, Blocks } from './blocks'

const hipHeight = 0.9
const curl = '#e9b93f'
const stripe = '#7fa9d8'
const pyjama = '#dfeaf4'
const pieces: Record<typeof disguiseLayers[number], { at: readonly [number, number, number]; blocks: readonly Block[] }> = {
  moustache: { at: [0, 0.645, -0.25], blocks: [
    ['#2a1d18', 0.062, 0, 0, 0.13, 0.05, 0.05, 0.3], ['#2a1d18', -0.062, 0, 0, 0.13, 0.05, 0.05, -0.3],
    ['#2a1d18', 0.13, 0.035, 0, 0.05, 0.05, 0.045, 0.8], ['#2a1d18', -0.13, 0.035, 0, 0.05, 0.05, 0.045, -0.8],
  ] },
  wig: { at: [0, 0.731, -0.038], blocks: [
    [curl, 0, 0.22, 0.02, 0.5, 0.14, 0.44], [curl, 0.02, 0.32, 0.02, 0.32, 0.1, 0.3],
    [curl, 0.25, 0.04, 0.05, 0.09, 0.34, 0.32], [curl, -0.25, 0.04, 0.05, 0.09, 0.34, 0.32],
    [curl, 0.12, 0.155, -0.2, 0.2, 0.08, 0.07], [curl, -0.14, 0.165, -0.2, 0.16, 0.06, 0.07],
  ] },
  coat: { at: [0, 0.26, 0], blocks: [
    [pyjama, 0, 0, 0, 0.62, 0.56, 0.4], [stripe, 0.2, 0, 0, 0.07, 0.565, 0.41], [stripe, -0.2, 0, 0, 0.07, 0.565, 0.41],
    ['#fff8e6', 0, 0.02, -0.205, 0.24, 0.24, 0.02],
    // A seven, drawn by hand and in a hurry.
    ['#d0432f', 0.005, 0.085, -0.22, 0.13, 0.032, 0.012, 0.16], ['#d0432f', 0.012, 0, -0.22, 0.032, 0.17, 0.012, -0.32],
  ] },
}

export type LoosePiece = { node: TransformNode; worn: TransformNode; up: number; side: number }
export type Impostor = {
  // Where he stands; `hinge` bends him over at the hips.
  root: TransformNode
  hinge: TransformNode
  athlete: ReturnType<typeof makeAthlete>
  loose: readonly LoosePiece[]
  // Takes off what has dropped, and sends it flying.
  wear(layers: number): void
}

export function makeImpostor(scene: Scene, { geometry, prop }: Blocks, look: Appearance | undefined): Impostor {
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

  const bread = prop('bread', athlete.shoulders, [
    ['#c98436', 0.13, 0.5, -0.2, 0.11, 0.34, 0.1, 0.35], ['#f0c878', 0.1, 0.5, -0.255, 0.09, 0.03, 0.02, 0.8],
    ['#f0c878', 0.14, 0.59, -0.255, 0.09, 0.03, 0.02, 0.8],
  ])
  const loose = disguiseLayers.map((name, i): LoosePiece => {
    const { at, blocks } = pieces[name]
    const worn = prop(name, athlete.shoulders, blocks)
    worn.position.set(...at)
    // The fox's muzzle sticks out further than a face does.
    if (name === 'moustache' && (!look || look.original)) worn.position.z -= 0.075
    const node = prop(`loose ${name}`, null, blocks)
    node.setEnabled(false)
    return { node, worn, up: 0, side: i % 2 ? -1 : 1 }
  })
  let wearing: number = disguiseLayers.length
  function wear(layers: number) {
    if (layers === wearing) return
    loose.forEach((piece, i) => {
      const on = i >= disguiseLayers.length - layers
      if (!on && piece.worn.isEnabled()) {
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
  return { root, hinge, athlete, loose, wear }
}
