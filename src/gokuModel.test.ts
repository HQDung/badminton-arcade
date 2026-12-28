import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createGoku } from './gokuModel'
import { poseGokuPreview } from './goku.hot'
import { GOKU_BASE_IDLE, GOKU_PEAK, GOKU_TRANSFORM } from './gokuPose'
import { loadGlb } from './loadGlb'
import spec from './assets/goku/goku.json'

let scene: Scene
beforeEach(() => {
  scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
})
afterEach(() => { scene.getEngine().dispose(); vi.restoreAllMocks() })

function readAsset() {
  const bytes = new Uint8Array(readFileSync('src/assets/goku/goku.glb'))
  return loadGlb(scene, '', undefined, bytes)
}

it('preserves the selection through a delayed GLB and shares one rigid stance and head pivot', async () => {
  const model = createGoku(scene, readAsset)
  model.select('gold')
  expect(scene.getTransformNodeByName('fallback')!.isEnabled()).toBe(true)
  expect(await model.ready).toBe(true)
  expect(scene.getTransformNodeByName('fallback')!.isEnabled()).toBe(false)
  const mesh = (name: string) => scene.getMeshByName(name)!
  const stance = () => Object.keys(spec.joints).map(name => Array.from(mesh(name).computeWorldMatrix(true).m))
  const original = stance()
  for (const form of ['gold', 'base', 'gold'] as const) {
    model.select(form)
    for (const [key, names] of Object.entries(spec.forms)) {
      for (const name of names) {
        expect(mesh(name).parent).toBe(mesh('Head'))
        expect(mesh(name).isEnabled()).toBe(key === form)
      }
    }
    expect(stance()).toEqual(original)
    for (const side of ['L', 'R']) {
      expect(mesh(`Arm${side}`).scaling.y).toBe(1)
      expect(mesh(`Boot${side}`).getBoundingInfo().boundingBox.minimumWorld.y).toBeCloseTo(0, 5)
    }
  }
  expect(mesh('HairGold').position.asArray()).toEqual(mesh('HairBase').position.asArray())
  expect(mesh('HairGold').getBoundingInfo().boundingBox.maximumWorld.y).toBeGreaterThan(mesh('HairBase').getBoundingInfo().boundingBox.maximumWorld.y)
  expect(mesh('EyesGold').getVerticesData('color')).not.toEqual(mesh('EyesBase').getVerticesData('color'))
})

it.each(['missing', 'incomplete'])('keeps both fallback forms usable for %s GLB', async mode => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const model = createGoku(scene, async () => {
    if (mode === 'missing') throw new Error('offline')
    const asset = await readAsset()
    asset.meshes.find(m => m.name === 'HairGold')!.name = 'wrong'
    return asset
  })
  expect(await model.ready).toBe(false)
  const hair = scene.getMeshByName('hair')!
  const spike = scene.getMeshByName('lock')!
  const baseAngle = spike.rotation.z
  model.select('gold')
  expect(hair.isEnabled()).toBe(true)
  expect(spike.rotation.z).not.toBe(baseAngle)
  model.select('base')
  expect(spike.rotation.z).toBe(baseAngle)
  expect(scene.getTransformNodeByName('fallback')!.isEnabled()).toBe(true)
})

it('animates the loaded GLB with rigid limbs, planted boots and a clean reset', async () => {
  const model = createGoku(scene, readAsset)
  expect(await model.ready).toBe(true)
  const rig = model.rig()
  const mesh = (name: string) => scene.getMeshByName(name)!
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_BASE_IDLE, 0, false)).toBe(0)
  const baseY = mesh('Pelvis').position.y
  poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_TRANSFORM, 1, false)
  expect(mesh('Pelvis').position.y).toBeLessThan(baseY - 0.07)
  for (const side of ['L', 'R'] as const) {
    const arm = mesh(`Arm${side}`)
    expect(arm.scaling.y).toBe(1)
    expect(arm.scaling.x).toBe(1)
    expect(arm.scaling.z).toBe(1)
    const boot = mesh(`Boot${side}`)
    boot.computeWorldMatrix(true)
    const bootPivot = spec.joints[side === 'L' ? 'BootL' : 'BootR'].pivot
    expect(boot.getAbsolutePosition().y).toBeCloseTo(bootPivot[1], 5)
    expect(boot.getHierarchyBoundingVectors(true).min.y).toBeCloseTo(0, 5)
  }
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_TRANSFORM, GOKU_PEAK, false)).toBe(1)
  model.select('gold')
  expect(mesh('HairGold').isEnabled()).toBe(true)
  expect(mesh('HairBase').isEnabled()).toBe(false)
  expect(mesh('EyesGold').isEnabled()).toBe(true)
  expect(mesh('EyesBase').isEnabled()).toBe(false)
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_BASE_IDLE, 0, false)).toBe(0)
  model.select('base')
  expect(mesh('HairBase').isEnabled()).toBe(true)
  expect(mesh('HairGold').isEnabled()).toBe(false)
  expect(mesh('EyesBase').isEnabled()).toBe(true)
  expect(mesh('EyesGold').isEnabled()).toBe(false)
  expect(mesh('Pelvis').position.y).toBeCloseTo(baseY, 6)
})

it('plays the fallback through crouch and reset when the GLB is missing', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const model = createGoku(scene, async () => { throw new Error('offline') })
  expect(await model.ready).toBe(false)
  const rig = model.rig()
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_BASE_IDLE, 0, false)).toBe(0)
  const baseY = rig.joints.pelvis.position.y
  poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_TRANSFORM, 1, false)
  expect(rig.joints.pelvis.position.y).toBeLessThan(baseY - 0.07)
  expect(rig.joints.armL.scaling.y).toBe(1)
  rig.joints.bootL.computeWorldMatrix(true)
  expect(rig.joints.bootL.getHierarchyBoundingVectors(true).min.y).toBeCloseTo(0, 4)
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_TRANSFORM, GOKU_PEAK, false)).toBe(1)
  expect(poseGokuPreview(rig.joints, null, rig.basePelvisY, GOKU_BASE_IDLE, 0, false)).toBe(0)
  expect(rig.joints.pelvis.position.y).toBeCloseTo(baseY, 5)
})
