import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { vector } from '../../../../geometry'
import type { makeGeometry } from '../../../../geometry'
import { characterMeshes } from '../../../../plumberry'
import type { AssetContainer } from '@babylonjs/core/assetContainer'

export type RacketPose = {
  apply: (stride: number | undefined, swingSeconds: number, aim: number, lean: number, lift?: number) => void
  contactOffset: Vector3
}

export function mountOpponentRacket(scene: Scene, geometry: ReturnType<typeof makeGeometry>, hand: TransformNode) {
  const frame = geometry.paint('opponent racket', '#2c3d62')
  const strings = geometry.paint('opponent racket strings', '#b2d8d7')
  geometry.blockBeam('opponent racket shaft', vector(0, -0.035, 0), vector(0, 0.225, 0), 0.018, frame).parent = hand
  // Chamfered 8-sided voxel octagon hoop matching Minecraft block language.
  const hoop = CreateTorus('opponent racket hoop', { diameter: 0.132, thickness: 0.01, tessellation: 8 }, scene)
  hoop.parent = hand
  hoop.position.y = 0.285
  hoop.rotation.x = Math.PI / 2
  hoop.rotation.y = Math.PI / 8
  hoop.scaling.y = 1.22
  hoop.material = frame
  for (const offset of [-0.026, 0, 0.026]) {
    geometry.beam('opponent horizontal string', vector(-0.058, 0.285 + offset, 0),
      vector(0.058, 0.285 + offset, 0), 0.0025, strings).parent = hand
    geometry.beam('opponent vertical string', vector(offset, 0.225, 0),
      vector(offset, 0.345, 0), 0.0025, strings).parent = hand
  }

  return hoop
}

export function makeRacketOpponent(body: AssetContainer, scene: Scene, geometry: ReturnType<typeof makeGeometry>,
  parent: TransformNode, name: string, scale: number, x = 0, z = 0): RacketPose {
  const hand = body.transformNodes.find(({ name }) => name === 'socket_hand_r')
  const walk = body.animationGroups.find(({ name }) => name === 'walk')
  const swing = body.animationGroups.find(({ name }) => name === 'stick_swing')
  if (!hand || !walk || !swing) {
    body.dispose()
    throw new Error(`Missing ${name} hand socket or animation`)
  }
  characterMeshes(body, scene)
  const stage = new TransformNode(name, scene)
  stage.parent = parent
  stage.position.set(x, 0, z)
  stage.scaling.setAll(scale)
  body.rootNodes.forEach((root) => { root.parent = stage })

  const hoop = mountOpponentRacket(scene, geometry, hand)

  let playing: typeof walk | undefined
  const apply: RacketPose['apply'] = (stride, swingSeconds, aim, lean, lift = 0) => {
    stage.rotation.set(0, aim, lean)
    stage.position.y = lift
    const clip = stride === undefined ? swing : walk
    if (playing !== clip) {
      playing?.stop()
      clip.start(false)
      clip.pause()
      playing = clip
    }
    // Use the first swing in the source clip. Hold its wind-up pose while waiting.
    const progress = stride === undefined ? swingSeconds / 1.6 : stride % 1
    clip.goToFrame(clip.from + (clip.to - clip.from) * progress)
  }
  apply(undefined, 0.55, 0, 0)
  const contactOffset = hoop.computeWorldMatrix(true).getTranslation()
  contactOffset.subtractInPlace(parent.getAbsolutePosition())
  apply(undefined, 0.18, 0, 0)
  return { apply, contactOffset }
}
