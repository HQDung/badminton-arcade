// The museum hall from the side: statues on their plinths, the impostor sneaking
// past them, and a guard with a torch who comes in from the right.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import type { Appearance } from '../../../characterAppearance'
import { hallLength, statueGap, type Museum } from '../rules/museum'
import { makeBlocks } from './blocks'
import { makeImpostor, type Impostor } from './impostor'
import { dressProps } from './models'
import { drawMuseum } from './museumSet.hot'
import { modelParts, type Block } from './parts'
import type { SetView } from './stage'

export type MuseumParts = {
  scene: Scene
  camera: FreeCamera
  light: HemisphericLight
  impostor: Impostor
  statues: readonly TransformNode[]
  arrow: TransformNode
  matched: TransformNode
  guard: TransformNode
  guardHead: TransformNode
  torchArm: TransformNode
  beam: Mesh
  beamPaint: StandardMaterial
  overhead: TransformNode
  hand: TransformNode
  marker: TransformNode
  hole: TransformNode
  seen: number
  strode: number
  looks: number
  lookedFor: number
  overAt: number
  last: number
}

const statueModels = { up: 'statueUp', down: 'statueDown', left: 'statueLeft', right: 'statueRight' } as const
export const statueZ = 1.25
// High enough for a statue to show over the head of whoever stands before it.
const plinthTop = 1.3
export const railLength = 1.7

export function buildMuseumSet(engine: AbstractEngine, state: Museum, look: Appearance | undefined): SetView {
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0.2, 0.17, 0.27, 1)
  const camera = new FreeCamera('visitor', new Vector3(0, 2.6, -7), scene)
  camera.setTarget(new Vector3(0, 2.3, 1))
  camera.fov = 0.86
  camera.minZ = 0.1
  camera.maxZ = 40
  const light = new HemisphericLight('hall light', new Vector3(-0.3, 1, -0.9), scene)
  light.groundColor = new Color3(0.5, 0.45, 0.58)
  const blocks = makeBlocks(scene)
  const { prop } = blocks
  const { museum } = modelParts

  // Screen right is -x: the hall runs that way.
  const mid = -hallLength / 2
  const hall: Block[] = [
    ['#8b6f8f', mid, 2.9, 2.9, hallLength + 14, 5.8, 0.1], ['#5b4467', mid, 0.5, 2.82, hallLength + 14, 1, 0.08], ['#d9b35c', mid, 1.03, 2.8, hallLength + 14, 0.07, 0.1],
    ['#d9b35c', mid, 5.1, 2.8, hallLength + 14, 0.1, 0.12], ['#5b4467', mid, 5.8, 2.8, hallLength + 14, 1.3, 0.1],
    ['#a4454b', mid, 0.012, -0.25, hallLength + 14, 0.02, 1.5], ['#d9b35c', mid, 0.014, 0.52, hallLength + 14, 0.02, 0.07], ['#d9b35c', mid, 0.014, -1.02, hallLength + 14, 0.02, 0.07],
  ]
  for (let x = -hallLength - 6; x <= 6; x++) for (let z = -5; z <= 2; z++) {
    hall.push([(x + z) % 2 ? '#cbb9a6' : '#b9a591', x, -0.05, z, 1, 0.1, 1])
  }
  // Between the statues, a pillar and a picture by turns.
  for (let i = 0; i <= state.statues.length; i += 2) {
    const x = -i * statueGap
    hall.push(['#d8cbb0', x, 2.6, 2.6, 0.34, 5.2, 0.34], ['#b9a98c', x, 0.12, 2.6, 0.5, 0.24, 0.5], ['#b9a98c', x, 5, 2.6, 0.54, 0.22, 0.5])
  }
  prop('hall', null, hall)
  const pictures = ['paintingDuck', 'paintingNoodles', 'paintingSlipper'] as const
  const statues = state.statues.map(({ x, pose }, i) => {
    prop(`plinth ${i}`, null, museum.plinth, 'plinth').position.set(-x, 0, statueZ)
    if (i % 2 === 0) {
      const picture = pictures[(i / 2) % pictures.length]
      prop(picture, null, museum[picture], picture).position.set(-x - statueGap / 2, 2.7, 2.8)
    }
    const statue = prop(`statue ${i}`, null, museum[statueModels[pose]], statueModels[pose])
    statue.position.set(-x, plinthTop, statueZ)
    return statue
  })
  prop('exit', null, museum.exit, 'exit').position.set(-hallLength - 0.9, 0, 1.5)
  const arrow = prop('arrow', null, museum.arrow, 'arrow')
  const matched = prop('matched', null, [['#4fae7a', 0.06, 0.02, 0, 0.07, 0.3, 0.05, 0.7], ['#4fae7a', -0.1, -0.05, 0, 0.07, 0.17, 0.05, -0.75]])

  const impostor = makeImpostor(scene, blocks, look, true)
  const hole = prop('trapdoor', null, [['#1d1620', 0, 0.03, 0, 0.9, 0.02, 0.8]])
  hole.setEnabled(false)
  const guard = prop('guard', null, museum.guard, 'guard')
  const guardHead = prop('guard head', guard, museum.guardHead, 'guardHead')
  guardHead.position.y = 1.42
  const torchArm = prop('torch arm', guard, museum.torchArm, 'torchArm')
  torchArm.position.set(0.38, 1.18, -0.05)
  const beam = CreateCylinder('torch beam', { height: 2.6, diameterTop: 0.14, diameterBottom: 1.5, tessellation: 16 }, scene)
  // Its thin end sits in the torch; the light falls forwards and a little down.
  beam.rotation.x = Math.PI / 2 - 0.12
  beam.position.set(0, -0.14, -2.05)
  beam.parent = torchArm
  beam.isPickable = false
  const beamPaint = blocks.geometry.paint('torch light', '#ffe9a0', 1)
  beamPaint.disableLighting = true
  beamPaint.alpha = 0
  beamPaint.backFaceCulling = false
  beamPaint.disableDepthWrite = true
  beam.material = beamPaint

  // The clock, and how far down the hall he is, travel along overhead.
  const overhead = prop('overhead', null, [
    ['#2a1d28', 0.45, 1.05, 0, 0.04, 1, 0.04], ['#2a1d28', -0.45, 1.05, 0, 0.04, 1, 0.04],
    ['#2a1d28', 0, -0.8, 0, railLength + 0.12, 0.1, 0.05], ['#d8cbb0', 0, -0.8, -0.03, railLength, 0.05, 0.03], ['#4fae7a', -railLength / 2, -0.72, -0.03, 0.14, 0.24, 0.05],
  ])
  prop('hall clock', overhead, museum.hallClock, 'hallClock')
  const hand = prop('clock hand', overhead, [['#d0432f', 0, 0.16, 0, 0.055, 0.34, 0.02], ['#251d28', 0, 0, 0, 0.1, 0.1, 0.03]])
  hand.position.z = -0.13
  const marker = prop('marker', overhead, [['#e9b93f', 0, 0.02, 0, 0.15, 0.17, 0.05], ['#2a1d18', 0, -0.03, -0.03, 0.12, 0.035, 0.02]])
  marker.position.set(0, -0.79, -0.08)

  const parts: MuseumParts = {
    scene, camera, light, impostor, statues, arrow, matched, guard, guardHead, torchArm, beam, beamPaint, overhead, hand, marker, hole,
    seen: state.x, strode: 0, looks: 0, lookedFor: 0, overAt: -1, last: 0,
  }
  void dressProps(blocks, 'museum')
  void dressProps(blocks, 'wardrobe')
  return {
    scene,
    draw(seconds, reduced) {
      impostor.wear(state.disguise.layers)
      drawMuseum(parts, state, seconds, reduced)
      scene.render()
    },
    dispose() { scene.dispose() },
  }
}
