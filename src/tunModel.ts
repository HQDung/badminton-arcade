import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'
import type { TunArm, TunLeg } from './tunPose.hot'
import tunUrl from './assets/court/people/tun.glb?url&no-inline'
import { loadGlb } from './loadGlb'

export type TunRig = {
  body: TransformNode
  head: TransformNode
  eyes: { node: TransformNode; height: number }[]
  offArm: TransformNode
  arm: TunArm
  legs: [TunLeg, TunLeg]
  setMood: (mood: 'normal' | 'fire' | 'miss') => void
}

function readRig(asset: AssetContainer): TunRig {
  function node(name: string) {
    const match = asset.transformNodes.find((item) => item.name === name)
    if (!match) throw new Error(`Missing Tũn node: ${name}`)
    return match
  }

  const body = node('tun')
  const head = node('head')
  const offArm = node('arm_upper_L')
  const arm = { upper: node('arm_upper_R'), lower: node('arm_lower_R'), hand: node('socket_hand_r') }
  const legL = { leg: node('leg_L'), foot: node('foot_L') }
  const legR = { leg: node('leg_R'), foot: node('foot_R') }
  for (const joint of [arm.upper, arm.lower, arm.hand, legL.leg, legL.foot, legR.leg, legR.foot]) {
    joint.rotationQuaternion = Quaternion.Identity()
  }
  const normal = node('face_normal')
  // The authored normal face has a row of four eye blocks above the blush and mouth.
  const eyes = normal.getChildren().filter((child): child is TransformNode =>
    'position' in child && (child as TransformNode).position.y > 0.24)
    .map(node => ({ node, height: node.scaling.y }))
  const fire = node('face_fire')
  const miss = node('face_miss')
  const feather = node('feather')
  const featherRest = feather.rotationQuaternion?.toEulerAngles().z ?? feather.rotation.z
  feather.rotationQuaternion = head.rotationQuaternion = offArm.rotationQuaternion = null
  for (const face of [normal, fire, miss]) face.scaling.setAll(1)

  function setMood(mood: 'normal' | 'fire' | 'miss') {
    normal.setEnabled(mood === 'normal')
    fire.setEnabled(mood === 'fire')
    miss.setEnabled(mood === 'miss')
    feather.rotation.z = featherRest - (mood === 'miss' ? Math.PI / 3 : 0)
  }
  setMood('normal')
  return { body, head, eyes, offArm, arm, legs: [legL, legR], setMood }
}

export async function loadTun(scene: Scene, athlete: Pick<ReturnType<typeof makeAthlete>, 'mountTun'>, onLoaded: () => void) {
  const lifetime = new AbortController()
  const disposal = scene.onDisposeObservable.addOnce(() => lifetime.abort())
  let asset: AssetContainer | undefined
  try {
    asset = await loadGlb(scene, tunUrl, lifetime.signal)
    if (lifetime.signal.aborted) return
    const rig = readRig(asset)
    for (const mesh of asset.meshes) mesh.isPickable = false
    await Promise.all(asset.meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
    if (lifetime.signal.aborted) return
    asset.addAllToScene()
    athlete.mountTun(rig)
    onLoaded()
    asset = undefined
  } finally {
    asset?.dispose()
    disposal.remove()
  }
}
