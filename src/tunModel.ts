import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'
import { flatTone } from './flatTone'
import type { TunArm, TunLeg } from './tunPose.hot'
import { drawnLeg, type TunSkin } from './tunSkin.hot'
import tunUrl from './assets/court/people/tun.glb?url&no-inline'
import { loadGlb } from './loadGlb'

export type TunRig = {
  body: TransformNode
  head: TransformNode
  eyes: { node: TransformNode; height: number }[]
  offArm: TransformNode
  offLower?: TransformNode
  skin?: TunSkin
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
  const offLower = node('arm_lower_L')
  const arm = { upper: node('arm_upper_R'), lower: node('arm_lower_R'), hand: node('socket_hand_r') }
  const legL = { leg: node('leg_L'), foot: node('foot_L') }
  const legR = { leg: node('leg_R'), foot: node('foot_R') }
  for (const joint of [offArm, offLower, arm.upper, arm.lower, arm.hand, legL.leg, legL.foot, legR.leg, legR.foot]) {
    joint.rotationQuaternion = Quaternion.Identity()
  }
  const normal = node('face_normal')
  const eyes = [node('eye_L'), node('eye_R')].map(eye => ({ node: eye, height: eye.scaling.y }))
  const fire = node('face_fire')
  const miss = node('face_miss')
  const feather = node('feather')
  const featherRest = feather.rotationQuaternion?.toEulerAngles().z ?? feather.rotation.z
  feather.rotationQuaternion = head.rotationQuaternion = null
  for (const face of [normal, fire, miss]) face.scaling.setAll(1)

  function setMood(mood: 'normal' | 'fire' | 'miss') {
    normal.setEnabled(mood === 'normal')
    fire.setEnabled(mood === 'fire')
    miss.setEnabled(mood === 'miss')
    feather.rotation.z = featherRest - (mood === 'miss' ? Math.PI / 3 : 0)
  }
  setMood('normal')

  const names = ['pelvis', 'torso', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']
  // The body and each garment are skinned apart, over the same bones.
  const skinned = asset.meshes.filter(item => item.skeleton), mesh = skinned[0]
  if (!mesh) throw new Error('Missing Tũn skin')
  // The loader leaves a skinned mesh at the scene root; the bones are posed beside the player.
  for (const part of skinned) {
    part.alwaysSelectAsActiveMesh = true
    part.parent = node('tun_skin')
  }
  const skin: TunSkin = {
    root: node('tun_skin'), mesh, bones: names.map(name => node(`bone_${name}`)),
    joints: [node('pelvis'), node('torso'), offArm, offLower, arm.upper, arm.lower, legL.leg, legR.leg],
    chain: [], shoes: [], leg: drawnLeg,
  }
  return { body, head, eyes, offArm, offLower, skin, arm, legs: [legL, legR], setMood }
}

/** How long a player stays unseen for its model before the procedural figure stands in. */
const patience = 6000

/** Nobody is shown until the model stands there in the chosen look; without it, or when it takes too long, the procedural figure steps in. */
export async function loadTun(scene: Scene, athlete: Pick<ReturnType<typeof makeAthlete>, 'awaitModel' | 'mountTun'>, onLoaded: () => void, onShown = () => {}) {
  let shown = false
  const show = () => {
    if (shown || scene.isDisposed) return
    shown = true
    athlete.awaitModel(false)
    onShown()
  }
  athlete.awaitModel(true)
  const wait = setTimeout(show, patience)
  const lifetime = new AbortController()
  const disposal = scene.onDisposeObservable.addOnce(() => lifetime.abort())
  let asset: AssetContainer | undefined
  try {
    asset = await loadGlb(scene, tunUrl, lifetime.signal)
    if (lifetime.signal.aborted) return
    const rig = readRig(asset)
    const tone = flatTone(scene, 'tun', { linear: true, figure: true })
    asset.materials.push(tone)
    for (const mesh of asset.meshes) {
      mesh.isPickable = false
      if (mesh.material) mesh.material = tone
      mesh.hasVertexAlpha = false
    }
    await Promise.all(asset.meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
    if (lifetime.signal.aborted) return
    asset.addAllToScene()
    athlete.mountTun(rig)
    show()
    onLoaded()
    asset = undefined
  } finally {
    clearTimeout(wait)
    show()
    asset?.dispose()
    disposal.remove()
  }
}
