import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import spec from './assets/goku/goku.json'
import url from './assets/goku/goku.glb?url&no-inline'
import { makeGeometry } from './geometry'
import { loadGlb } from './loadGlb'
import { drumData, eggData } from './roundShapes'

export type GokuForm = keyof typeof spec.forms
export const revision = spec.revision

export type GokuJoints = {
  pelvis: TransformNode
  torso: TransformNode
  head: TransformNode
  armL: TransformNode
  forearmL: TransformNode
  handL: TransformNode
  armR: TransformNode
  forearmR: TransformNode
  handR: TransformNode
  thighL: TransformNode
  shinL: TransformNode
  bootL: TransformNode
  thighR: TransformNode
  shinR: TransformNode
  bootR: TransformNode
}

export type GokuRig = {
  joints: GokuJoints
  basePelvisY: number
}

export type GokuAura = {
  root: TransformNode
  material: StandardMaterial
  groundMaterial: StandardMaterial
}

type JointSpec = { parent: string | null; pivot: [number, number, number] }
const jointSpec = spec.joints as unknown as Record<string, JointSpec>
const jointNames = Object.keys(jointSpec)
const basePelvisY = jointSpec.Pelvis.pivot[1]

function makeFallback(scene: Scene) {
  const root = new TransformNode('fallback', scene)
  const nodes = new Map<string, TransformNode>()
  for (const name of jointNames) {
    const definition = jointSpec[name]
    const node = new TransformNode(`fallback_${name}`, scene)
    if (definition.parent) {
      const parent = nodes.get(definition.parent)!
      const parentPivot = jointSpec[definition.parent].pivot
      node.parent = parent
      node.position.set(definition.pivot[0] - parentPivot[0], definition.pivot[1] - parentPivot[1], definition.pivot[2] - parentPivot[2])
    } else {
      node.parent = root
      node.position.set(definition.pivot[0], definition.pivot[1], definition.pivot[2])
    }
    nodes.set(name, node)
  }
  const { ball, paint, shaped } = makeGeometry(scene)
  const skin = paint('skin', spec.palette.skin)
  const gi = paint('gi', spec.palette.gi)
  const blue = paint('blue', spec.palette.blue)
  const hair = paint('hair', spec.palette.black)
  const eyes = paint('eyes', spec.palette.ink)
  const red = paint('boot red', spec.palette.red)
  const part = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, material: StandardMaterial) =>
    shaped(name, x, y, z, drumData(w, h, d), material)
  function attach(joint: string, mesh: Mesh, x: number, y: number, z: number) {
    const pivot = jointSpec[joint].pivot
    mesh.parent = nodes.get(joint)!
    mesh.position.set(x - pivot[0], y - pivot[1], z - pivot[2])
    return mesh
  }
  attach('Pelvis', ball('hip', 0, .90, 0, .40, .22, .32, gi), 0, .90, 0)
  attach('Torso', part('gi', 0, 1.188, 0, .49, .548, .329, gi), 0, 1.188, 0)
  attach('Torso', part('collar', 0, 1.34, .166, .20, .22, .03, blue), 0, 1.34, .166)
  attach('Torso', part('sash', 0, .966, 0, .51, .121, .354, blue), 0, .966, 0)
  attach('Head', ball('head', 0, 1.74, 0, .63, .57, .59, skin), 0, 1.74, 0)
  attach('Head', ball('hair', 0, 1.951, -.04, .77, .44, .7, hair), 0, 1.951, -.04)
  const spikes: TransformNode[] = []
  for (const side of [-1, 1]) {
    attach('Head', ball('eye', side * .106, 1.68, .273, .052, .09, .038, eyes), side * .106, 1.68, .273)
    const spike = attach('Head', shaped('lock', side * .215, 2.062, 0, eggData(.169, .574, .273), hair), side * .215, 2.062, 0)
    spikes.push(spike)
  }
  for (const side of [-1, 1] as const) {
    const suffix = side > 0 ? 'L' : 'R'
    const arm = `Arm${suffix}`
    const fore = `Forearm${suffix}`
    const hand = `Hand${suffix}`
    const thigh = `Thigh${suffix}`
    const shin = `Shin${suffix}`
    const boot = `Boot${suffix}`
    attach(arm, part('sleeve', side * .332, 1.29, .005, .20, .12, .20, blue), side * .332, 1.29, .005)
    attach(arm, part('arm', side * .36, 1.23, .01, .16, .26, .17, skin), side * .36, 1.23, .01)
    attach(fore, part('forearm', side * .418, 1.008, .077, .15, .24, .15, skin), side * .418, 1.008, .077)
    attach(fore, part('wrist', side * .428, .945, .108, .17, .065, .17, blue), side * .428, .945, .108)
    attach(hand, ball('fist', side * .432, .91, .139, .18, .185, .19, skin), side * .432, .91, .139)
    attach(thigh, part('leg', side * .1835, .6985, .0225, .23, .37, .27, gi), side * .1835, .6985, .0225)
    attach(shin, part('shin', side * .2425, .3575, .0225, .20, .37, .24, gi), side * .2425, .3575, .0225)
    attach(boot, part('boot', side * .26, .095, .05, .21, .19, .32, blue), side * .26, .095, .05)
    attach(boot, part('sole', side * .26, .025, .055, .22, .05, .33, red), side * .26, .025, .055)
  }
  const j = (name: string) => nodes.get(name)!
  const joints: GokuJoints = {
    pelvis: j('Pelvis'), torso: j('Torso'), head: j('Head'),
    armL: j('ArmL'), forearmL: j('ForearmL'), handL: j('HandL'),
    armR: j('ArmR'), forearmR: j('ForearmR'), handR: j('HandR'),
    thighL: j('ThighL'), shinL: j('ShinL'), bootL: j('BootL'),
    thighR: j('ThighR'), shinR: j('ShinR'), bootR: j('BootR'),
  }
  const goldHair = Color3.FromHexString(spec.palette.gold)
  const blackHair = Color3.FromHexString(spec.palette.black)
  const tealEyes = Color3.FromHexString(spec.palette.teal)
  const inkEyes = Color3.FromHexString(spec.palette.ink)
  function select(form: GokuForm) {
    const gold = form === 'gold'
    hair.diffuseColor.copyFrom(gold ? goldHair : blackHair)
    eyes.diffuseColor.copyFrom(gold ? tealEyes : inkEyes)
    spikes[0].rotation.z = gold ? .33 : 1.05
    spikes[1].rotation.z = gold ? -.33 : -.86
  }
  return { root, joints, select }
}

export function createGoku(scene: Scene, loader: typeof loadGlb = loadGlb, mount?: TransformNode) {
  const fallback = makeFallback(scene)
  if (mount) fallback.root.parent = mount
  const fallbackRig: GokuRig = { joints: fallback.joints, basePelvisY }
  const abort = new AbortController()
  scene.onDisposeObservable.addOnce(() => abort.abort())
  let selected: GokuForm = 'base'
  let activeRig = fallbackRig
  let applyForm = fallback.select
  applyForm(selected)
  const ready = (async () => {
    let asset: AssetContainer | undefined
    try {
      asset = await loader(scene, url, abort.signal)
      if (scene.isDisposed) return false
      const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
      const byName = new Map(meshes.map(mesh => [mesh.name, mesh]))
      if (meshes.length !== jointNames.length) throw Error('Wrong joint count')
      for (const name of jointNames) {
        const definition = jointSpec[name]
        const node = byName.get(name)
        if (!node?.isVerticesDataPresent('color') || (definition.parent && node.parent !== byName.get(definition.parent))) {
          throw Error(`Invalid Goku joint: ${name}`)
        }
        node.rotationQuaternion = null
        node.rotation.set(0, 0, 0)
      }
      const j = (name: string) => byName.get(name)!
      const gltfJoints: GokuJoints = {
        pelvis: j('Pelvis'), torso: j('Torso'), head: j('Head'),
        armL: j('ArmL'), forearmL: j('ForearmL'), handL: j('HandL'),
        armR: j('ArmR'), forearmR: j('ForearmR'), handR: j('HandR'),
        thighL: j('ThighL'), shinL: j('ShinL'), bootL: j('BootL'),
        thighR: j('ThighR'), shinR: j('ShinR'), bootR: j('BootR'),
      }
      const material = new StandardMaterial('Goku studio', scene)
      material.specularColor = Color3.Black()
      for (const mesh of meshes) {
        // glTF stores linear vertex RGB. StandardMaterial shades in display
        // space, unlike the PBR material supplied by the loader. Keep alpha.
        const colors = new Float32Array(mesh.getVerticesData('color')!)
        const stride = colors.length / mesh.getTotalVertices()
        for (let i = 0; i < colors.length; i += stride) {
          for (let c = 0; c < 3; c++) colors[i + c] = Math.pow(colors[i + c], 1 / 2.2)
        }
        mesh.setVerticesData('color', colors, false, stride)
        mesh.material = material
        mesh.useVertexColors = true
        mesh.isPickable = false
      }
      await material.forceCompilationAsync(meshes[0])
      if (scene.isDisposed) return false
      asset.addAllToScene()
      const gltfForm = (form: GokuForm) => {
        for (const name of spec.forms.base) byName.get(name)!.setEnabled(form === 'base')
        for (const name of spec.forms.gold) byName.get(name)!.setEnabled(form === 'gold')
      }
      activeRig = { joints: gltfJoints, basePelvisY }
      if (mount) gltfJoints.pelvis.parent = mount
      applyForm = gltfForm
      gltfForm(selected)
      fallback.root.setEnabled(false)
      asset = undefined
      return true
    } catch (error) {
      if (!scene.isDisposed) console.warn('Goku preview using fallback', error)
      return false
    } finally {
      asset?.dispose()
    }
  })()
  return {
    ready,
    select(form: GokuForm) { selected = form; applyForm(form) },
    rig: () => activeRig,
  }
}
