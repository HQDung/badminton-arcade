import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { beforeAll, expect, it } from 'vitest'
import { makeGeometry } from '../../../geometry'
import { house, otherX } from '../../../otherSide'
import { makeSeeThrough } from '../../../seeThrough'
import { seeThrough } from '../../../seeThrough.hot'
import { otherAir } from './otherAir'
import { raiseOtherStage, type OtherStage } from './otherStage'

let scene: Scene, camera: FreeCamera, stage: OtherStage, effect: ReturnType<typeof makeSeeThrough>, before: number
beforeAll(async () => {
  scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  camera = new FreeCamera('eye', new Vector3(0, 4, 8), scene)
  scene.activeCamera = camera
  effect = makeSeeThrough(scene)
  before = scene.meshes.length
  stage = (await raiseOtherStage(scene, makeGeometry(scene), async () => 50))!
})
const own = () => scene.meshes.slice(before)

it('draws nothing of it in the city', () => {
  expect(own().length).toBeGreaterThan(5)
  stage.setEnabled(false)
  expect(own().filter((m) => m.isEnabled())).toEqual([])
  stage.setEnabled(true)
  expect(own().some((m) => m.isEnabled())).toBe(true)
  stage.setEnabled(false)
})

it('stays few in number, all of it over there', () => {
  expect(own().length).toBeLessThan(28)
  for (const mesh of own()) {
    mesh.computeWorldMatrix(true)
    mesh.refreshBoundingInfo({})
    if (mesh.name !== 'other sky') expect(mesh.getBoundingInfo().boundingBox.minimumWorld.x, mesh.name).toBeGreaterThan(otherX - 160)
  }
})

it('gives up when the lobby is gone', async () => {
  expect(await raiseOtherStage(scene, makeGeometry(scene), async () => null)).toBeNull()
})

it('lets the walls in the way turn see-through, and keeps the ceiling over whoever is inside', () => {
  stage.setEnabled(true)
  const hidden = (eye: Vector3, x: number, z: number) => {
    for (let i = 0; i < 40; i++) effect.step(eye, { x, y: 0.05, z }, true, 0.05)
    return Array.from({ length: seeThrough.count }, (_, i) => ({ low: seeThrough.spans[i * 4], z0: seeThrough.sides[i * 4 + 1], z1: seeThrough.sides[i * 4 + 3], fade: seeThrough.fade[i] })).filter(({ fade }) => fade > 0.5)
  }
  // In the front room, looking to the street: the wall between the rooms may go, the ceiling may not.
  expect(hidden(new Vector3(otherX, 2.8, -12.4), otherX, -16.5).some(({ low }) => low > 3)).toBe(false)
  // On the porch, looking to the street: the camera floats in the house, which gives way.
  const gone = hidden(new Vector3(otherX, 3.9, -17.5), otherX, -23)
  expect(gone.some(({ low }) => low > 3)).toBe(true)
  expect(gone.some(({ low, z0, z1 }) => low < 1 && z0 < house.outer.z0 + 0.3 && z1 > house.outer.z0 - 0.3)).toBe(true)
  stage.setEnabled(false)
})

it('brings the sky, the fog and the light back as they were', () => {
  const sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene), ambient = new HemisphericLight('sky', new Vector3(0, 1, 0), scene), rim = new DirectionalLight('rim', new Vector3(0, -1, 0), scene)
  scene.fogColor = Color3.FromHexString('#e88565')
  scene.fogDensity = 0.0044
  camera.maxZ = 720
  const air = otherAir(scene, camera, { sun, ambient, rim })
  air.set(true)
  expect(scene.fogDensity).toBeCloseTo(0.021, 5)
  expect(camera.maxZ).toBe(160)
  // The evening falls in the city meanwhile, and that is what one comes back to.
  scene.fogColor.copyFrom(Color3.FromHexString('#12203d'))
  air.rebase()
  expect(scene.fogColor.toHexString()).toBe('#476F70')
  air.set(false)
  expect(scene.fogColor.toHexString()).toBe('#12203D')
  expect(scene.fogDensity).toBe(0.0044)
  expect(camera.maxZ).toBe(720)
  expect(scene.meshes.every((m) => m instanceof Mesh)).toBe(true)
})
