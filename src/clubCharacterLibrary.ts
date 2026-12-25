// Library-only loader for Ninja Lead and Vietnamese Village Dog.
// The live club scene does not import this module yet.
import { drumData, lumpData, placed } from './roundShapes'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { makeGeometry } from './geometry'

export type ClubCharacterKind = 'ninjaLead' | 'villageDog'
export type ClubCharacterJoints = Record<string, TransformNode | undefined>

export type ClubCharacterAssetLoader = (scene: Scene, url: string, bytes?: Uint8Array) => Promise<AssetContainer>

export type ClubCharacterOptions = {
  parent?: TransformNode
  geometry?: ReturnType<typeof makeGeometry>
  bytes?: Uint8Array
  loader?: ClubCharacterAssetLoader
}

export type ClubCharacterHandle = {
  kind: ClubCharacterKind
  root: TransformNode
  modelRoot: TransformNode
  fallbackRoot: TransformNode
  joints: ClubCharacterJoints
  loaded: boolean
  ready: Promise<boolean>
  setEnabled: (enabled: boolean) => void
  dispose: () => void
}

export const clubCharacterAssets = {
  ninjaLead: {
    url: new URL('./assets/club/soft/ninja-lead.glb', import.meta.url).href,
    nodes: ['Chassis', 'Steering', 'WheelFront', 'WheelRear', 'SignalLeft', 'SignalRight',
      'Skirt', 'Torso', 'Head', 'HoodTail', 'SleeveL', 'SleeveR'],
  },
  villageDog: {
    url: new URL('./assets/club/soft/vietnamese-dog.glb', import.meta.url).href,
    nodes: ['Body', 'Neck', 'Head', 'Jaw', 'EarL', 'EarR', 'Tail', 'LegFL', 'LegFR', 'LegBL', 'LegBR',
      'ShinFL', 'PawFL', 'ShinFR', 'PawFR', 'ShinBL', 'PawBL', 'ShinBR', 'PawBR'],
  },
} as const

function pivot(name: string, parent: TransformNode, x: number, y: number, z: number, scene: Scene) {
  const node = new TransformNode(name, scene)
  node.parent = parent
  node.position.set(x, y, z)
  return node
}

function part(geometry: ReturnType<typeof makeGeometry>, name: string, parent: TransformNode,
  x: number, y: number, z: number, width: number, height: number, depth: number, material: StandardMaterial) {
  // A stand-in until the sculpted model is here: wheels are round, everything else a soft lump.
  const shape = /wheel/.test(name) ? placed(drumData(height, width, depth, 24), 0, 0, 0, [0, 0, Math.PI / 2]) : lumpData(width, height, depth)
  const mesh = geometry.shaped(name, x, y, z, shape, material)
  mesh.parent = parent
  mesh.isPickable = false
  return mesh
}

function createNinjaLeadFallback(scene: Scene, geometry: ReturnType<typeof makeGeometry>, root: TransformNode) {
  const ink = geometry.paint('ninja lead ink fallback', '#24333d')
  const lime = geometry.paint('ninja lead lime fallback', '#c6f36b')
  const skin = geometry.paint('ninja lead skin fallback', '#d8a27c')
  const chrome = geometry.paint('ninja lead chrome fallback', '#8b9aa0')
  const amber = geometry.paint('ninja lead signal fallback', '#ffb340', 0.9)
  const joints: ClubCharacterJoints = {}
  const chassis = joints.Chassis = pivot('Chassis', root, 0, 0, 0, scene)
  const steering = joints.Steering = pivot('Steering', chassis, 0, 0.55, 0.526, scene)
  const wheelFront = joints.WheelFront = pivot('WheelFront', steering, 0, -0.298, 0.089, scene)
  const wheelRear = joints.WheelRear = pivot('WheelRear', chassis, 0, 0.252, -0.555, scene)
  const signalLeft = joints.SignalLeft = pivot('SignalLeft', steering, 0.203, 0.489, 0.081, scene)
  const signalRight = joints.SignalRight = pivot('SignalRight', steering, -0.203, 0.489, 0.081, scene)
  const skirt = joints.Skirt = pivot('Skirt', chassis, 0, 0.85, 0, scene)
  const torso = joints.Torso = pivot('Torso', chassis, 0, 0.88, -0.12, scene)
  const head = joints.Head = pivot('Head', torso, 0, 0.55, 0.075, scene)
  const hoodTail = joints.HoodTail = pivot('HoodTail', torso, 0, 0.38, -0.15, scene)
  const sleeveL = joints.SleeveL = pivot('SleeveL', steering, 0.338, 0.49, -0.094, scene)
  const sleeveR = joints.SleeveR = pivot('SleeveR', steering, -0.338, 0.49, -0.094, scene)

  part(geometry, 'ninja lead floorboard', chassis, 0, 0.25, 0, 0.3, 0.08, 0.95, ink)
  part(geometry, 'ninja lead front wheel', wheelFront, 0, 0, 0, 0.08, 0.42, 0.42, ink)
  part(geometry, 'ninja lead rear wheel', wheelRear, 0, 0, 0, 0.08, 0.42, 0.42, ink)
  part(geometry, 'ninja lead stem', steering, 0, 0.27, 0, 0.08, 0.54, 0.08, chrome)
  part(geometry, 'ninja lead bars', steering, 0, 0.52, 0, 0.5, 0.07, 0.08, chrome)
  part(geometry, 'ninja lead left signal', signalLeft, 0, 0, 0, 0.1, 0.11, 0.1, amber)
  part(geometry, 'ninja lead right signal', signalRight, 0, 0, 0, 0.1, 0.11, 0.1, amber)
  part(geometry, 'ninja lead skirt', skirt, 0, 0, 0, 0.36, 0.16, 0.46, ink)
  part(geometry, 'ninja lead torso', torso, 0, 0.29, 0, 0.38, 0.58, 0.32, ink)
  part(geometry, 'ninja lead lime hood', torso, 0, 0.52, -0.02, 0.34, 0.18, 0.34, lime)
  part(geometry, 'ninja lead face', head, 0, 0.02, 0.07, 0.28, 0.28, 0.27, skin)
  part(geometry, 'ninja lead hood brim', head, 0, 0.13, 0.04, 0.33, 0.1, 0.32, lime)
  part(geometry, 'ninja lead hood tail', hoodTail, 0, 0, 0, 0.28, 0.12, 0.42, lime)
  part(geometry, 'ninja lead left sleeve', sleeveL, 0, 0.18, 0, 0.12, 0.38, 0.14, ink)
  part(geometry, 'ninja lead right sleeve', sleeveR, 0, 0.18, 0, 0.12, 0.38, 0.14, ink)
  return joints
}

function createVillageDogFallback(scene: Scene, geometry: ReturnType<typeof makeGeometry>, root: TransformNode) {
  const gold = geometry.paint('village dog gold fallback', '#d9a347')
  const cream = geometry.paint('village dog cream fallback', '#f1dfb8')
  const brown = geometry.paint('village dog brown fallback', '#6b4a2f')
  const dark = geometry.paint('village dog dark fallback', '#2f251f')
  const joints: ClubCharacterJoints = {}
  const body = joints.Body = pivot('Body', root, 0, 0.45, 0, scene)
  const neck = joints.Neck = pivot('Neck', body, 0, 0.09, 0.27, scene)
  const head = joints.Head = pivot('Head', neck, 0, 0.15, 0.095, scene)
  const jaw = joints.Jaw = pivot('Jaw', head, 0, -0.035, 0.075, scene)
  const earL = joints.EarL = pivot('EarL', head, 0.085, 0.09, -0.015, scene)
  const earR = joints.EarR = pivot('EarR', head, -0.085, 0.09, -0.015, scene)
  const tail = joints.Tail = pivot('Tail', body, 0, 0.09, -0.31, scene)
  const legFL = joints.LegFL = pivot('LegFL', body, 0.095, -0.03, 0.21, scene)
  const legFR = joints.LegFR = pivot('LegFR', body, -0.095, -0.03, 0.21, scene)
  const legBL = joints.LegBL = pivot('LegBL', body, 0.1, -0.02, -0.22, scene)
  const legBR = joints.LegBR = pivot('LegBR', body, -0.1, -0.02, -0.22, scene)
  const shinFL = joints.ShinFL = pivot('ShinFL', legFL, 0, -0.17, 0, scene)
  const shinFR = joints.ShinFR = pivot('ShinFR', legFR, 0, -0.17, 0, scene)
  const shinBL = joints.ShinBL = pivot('ShinBL', legBL, 0, -0.18, 0.022, scene)
  const shinBR = joints.ShinBR = pivot('ShinBR', legBR, 0, -0.18, 0.022, scene)
  const pawFL = joints.PawFL = pivot('PawFL', shinFL, 0, -0.19, 0.01, scene)
  const pawFR = joints.PawFR = pivot('PawFR', shinFR, 0, -0.19, 0.01, scene)
  const pawBL = joints.PawBL = pivot('PawBL', shinBL, 0, -0.19, -0.056, scene)
  const pawBR = joints.PawBR = pivot('PawBR', shinBR, 0, -0.19, -0.056, scene)

  part(geometry, 'village dog body', body, 0, 0, 0, 0.26, 0.34, 0.62, gold)
  part(geometry, 'village dog chest', body, 0, 0.03, 0.27, 0.24, 0.26, 0.16, cream)
  part(geometry, 'village dog neck', neck, 0, 0, 0, 0.2, 0.24, 0.22, gold)
  part(geometry, 'village dog head', head, 0, 0.03, 0.04, 0.25, 0.24, 0.25, gold)
  part(geometry, 'village dog muzzle', head, 0, -0.02, 0.18, 0.16, 0.12, 0.16, cream)
  part(geometry, 'village dog nose', head, 0, 0.0, 0.27, 0.07, 0.06, 0.05, dark)
  part(geometry, 'village dog jaw', jaw, 0, 0, 0, 0.14, 0.045, 0.18, brown)
  part(geometry, 'village dog left ear', earL, 0, 0.06, 0, 0.07, 0.16, 0.1, brown)
  part(geometry, 'village dog right ear', earR, 0, 0.06, 0, 0.07, 0.16, 0.1, brown)
  part(geometry, 'village dog tail', tail, 0, 0.08, -0.12, 0.08, 0.08, 0.3, gold)
  for (const [name, leg, isFront] of [['FL', legFL, true], ['FR', legFR, true], ['BL', legBL, false], ['BR', legBR, false]] as const) {
    const shin = joints[`Shin${name}`]!
    const paw = joints[`Paw${name}`]!
    part(geometry, `village dog leg ${name}`, leg, 0, -0.09, 0, 0.075, 0.18, 0.075, gold)
    part(geometry, `village dog shin ${name}`, shin, 0, -0.09, 0, 0.065, 0.18, 0.065, gold)
    part(geometry, `village dog paw ${name}`, paw, 0, 0, isFront ? 0.025 : -0.02, 0.08, 0.055, 0.13, cream)
  }
  return joints
}

export function createClubCharacterFallback(scene: Scene, kind: ClubCharacterKind,
  geometry: ReturnType<typeof makeGeometry>, root: TransformNode) {
  return kind === 'ninjaLead'
    ? createNinjaLeadFallback(scene, geometry, root)
    : createVillageDogFallback(scene, geometry, root)
}

function modelJoint(asset: AssetContainer, name: string) {
  return asset.meshes.find(mesh => mesh.name === name)
    ?? asset.transformNodes.find(node => node.name === name)
}

export function createClubCharacter(scene: Scene, kind: ClubCharacterKind, options: ClubCharacterOptions = {}) {
  const root = new TransformNode(`${kind} library character`, scene)
  if (options.parent) root.parent = options.parent
  const fallbackRoot = new TransformNode(`${kind} procedural fallback`, scene)
  fallbackRoot.parent = root
  const modelRoot = new TransformNode(`${kind} glb model`, scene)
  modelRoot.parent = root
  modelRoot.setEnabled(false)

  const geometry = options.geometry ?? makeGeometry(scene)
  const fallbackJoints = createClubCharacterFallback(scene, kind, geometry, fallbackRoot)
  const joints: ClubCharacterJoints = { ...fallbackJoints }
  const nodes = clubCharacterAssets[kind].nodes
  let disposed = false
  let mountedAsset: AssetContainer | undefined
  let vertexMaterial: StandardMaterial | undefined
  let detachSceneDispose: (() => void) | undefined

  function releaseMounted() {
    detachSceneDispose?.()
    detachSceneDispose = undefined
    mountedAsset?.dispose()
    mountedAsset = undefined
    vertexMaterial?.dispose()
    vertexMaterial = undefined
  }

  const handle: ClubCharacterHandle = {
    kind, root, modelRoot, fallbackRoot, joints, loaded: false,
    ready: Promise.resolve(false),
    setEnabled(enabled: boolean) {
      root.setEnabled(enabled)
    },
    dispose() {
      disposed = true
      releaseMounted()
      root.dispose(false, true)
    },
  }

  handle.ready = (async () => {
    try {
      const loadAsset: ClubCharacterAssetLoader = options.loader ?? (async (targetScene, url, bytes) => {
        const { loadGlb } = await import('./loadGlb')
        return loadGlb(targetScene, url, undefined, bytes)
      })
      const asset = await loadAsset(scene, clubCharacterAssets[kind].url, options.bytes)
      if (disposed || scene.isDisposed) {
        asset.dispose()
        return false
      }
      const found: ClubCharacterJoints = {}
      for (const name of nodes) {
        const joint = modelJoint(asset, name)
        if (!joint) {
          asset.dispose()
          throw new Error(`${kind} is missing the ${name} articulated node`)
        }
        found[name] = joint
      }
      asset.addAllToScene()
      mountedAsset = asset
      for (const node of asset.rootNodes) node.parent = modelRoot
      const material = new StandardMaterial(`${kind} vertex colours`, scene)
      vertexMaterial = material
      material.diffuseColor = Color3.White()
      material.specularColor = Color3.Black()
      material.ambientColor = Color3.White()
      for (const mesh of asset.meshes) {
        if (!mesh.getTotalVertices()) continue
        mesh.material = material
        mesh.useVertexColors = true
        mesh.isPickable = false
        mesh.receiveShadows = true
      }
      for (const name of nodes) joints[name] = found[name]
      fallbackRoot.setEnabled(false)
      modelRoot.setEnabled(true)
      handle.loaded = true
      const observer = scene.onDisposeObservable.addOnce(releaseMounted)
      detachSceneDispose = () => scene.onDisposeObservable.remove(observer)
      return true
    } catch (error) {
      releaseMounted()
      if (!scene.isDisposed && !disposed) console.warn(`${kind} asset unavailable; keeping the procedural fallback.`, error)
      return false
    }
  })()

  return handle
}

export function clubCharacterMeshCount(handle: ClubCharacterHandle) {
  return handle.root.getChildMeshes(false).length
}
