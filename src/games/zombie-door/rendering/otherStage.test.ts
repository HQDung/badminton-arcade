import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { beforeAll, expect, it, vi } from 'vitest'

vi.mock('../../../doorModels', async (load) => {
  const real = await load<typeof import('../../../doorModels')>()
  const { doorGroups, doorShapes } = await import('../../../doorShapes')
  return { ...real, loadDoorModels: async () => Object.fromEntries(real.doorModelNames.map((name) => [name, Object.fromEntries(doorGroups[name].map((g) => [g, real.joined(doorShapes[name][g])]))])) }
})

import type { ParkPlantId } from '../../../friends'
import { makeGeometry } from '../../../geometry'
import { house, otherX } from '../../../otherSide'
import { makeSeeThrough } from '../../../seeThrough'
import { seeThrough } from '../../../seeThrough.hot'
import { createGuard, pick, putDown, ring, type Guard } from '../gameplay/guard'
import { stepGuard } from '../gameplay/guard.hot'
import { levels, prices } from '../gameplay/levels'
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
  stage.setEnabled(true)
  // What a fight needs waits switched off.
  expect(own().filter((m) => m.isEnabled()).length).toBeLessThan(28)
  stage.setEnabled(false)
  expect(own().length).toBeLessThan(90)
  // The layers of a fight lie at the middle; their instances are over there.
  for (const mesh of own().filter((m) => !m.name.startsWith('guard '))) {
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

// --- the fight -----------------------------------------------------------------
type Layered = Mesh & { thinInstanceCount: number }
const layer = (name: string) => scene.meshes.find((m) => m.name === name) as Layered
const drawn = (name: string) => layer(name).isEnabled(false) ? layer(name).thinInstanceCount : 0
/** Where the nth of a layer is drawn, on the ground. */
const at = (name: string, n: number) => { const m = layer(name)._thinInstanceDataStorage.matrixData!; return [m[n * 16 + 12], m[n * 16 + 14]] }
const everyone = (Object.keys(prices) as ParkPlantId[]).map((id) => ({ id, hearts: 3 as const, lent: false }))
const draw = (g: Guard | null, dt = 1 / 60) => { stage.show(g); stage.step(dt, 1, camera.position, otherX, -5) }
function crowded(level = 2) {
  const g = createGuard({ ...levels[level], light: 9999 }, everyone, 3)
  everyone.forEach(({ id }, i) => { pick(g, id); putDown(g, otherX - 5 + i * 2, -24, 0) })
  g.me.z = -25
  ring(g)
  return g
}

it('a fight never makes new meshes', () => {
  stage.setEnabled(true)
  const g = crowded(), meshes = scene.meshes.length, materials = scene.materials.length
  let most = 0
  for (let i = 0; i < 60 * 40 && g.phase === 'wave'; i++) { stepGuard(g, 1 / 60); draw(g); most = Math.max(most, drawn('guard zombie body') + drawn('guard zombie-toc body')) }
  expect(most).toBeGreaterThan(2)
  expect([scene.meshes.length, scene.materials.length]).toEqual([meshes, materials])
})

it('zombies stand where the rules say, and whoever is gone is not drawn', () => {
  const g = crowded()
  for (let i = 0; i < 600; i++) { stepGuard(g, 1 / 60); draw(g) }
  const on = g.foes.filter((f) => f.on && f.kind === 'thuong')
  expect(on.length).toBeGreaterThan(0)
  expect(drawn('guard zombie body')).toBe(on.length)
  on.forEach((foe, i) => { const [x, z] = at('guard zombie body', i); expect(Math.hypot(x - foe.x, z - foe.z)).toBeLessThan(0.01) })
  for (const foe of g.foes) foe.on = false
  draw(g)
  expect(drawn('guard zombie body')).toBe(0)
  draw(null)
  expect(drawn('guard sen plant')).toBe(0)
})

it('a carried friend is shown faint in front, with a ring that says whether it may stand there', () => {
  const g = createGuard(levels[0], everyone)
  Object.assign(g.me, { x: otherX, z: -25, yaw: 0 })
  pick(g, 'duaHau')
  draw(g)
  expect(layer('guard held duaHau plant').visibility).toBeLessThan(1)
  expect([drawn('guard held duaHau plant'), drawn('guard duaHau plant'), drawn('guard free'), drawn('guard taken')]).toEqual([1, 0, 2, 0])
  expect(at('guard held duaHau plant', 0)[1]).toBeLessThan(-26)
  // Facing the wall of the garden, there is no room.
  Object.assign(g.me, { x: otherX + 8, z: -26.9 })
  draw(g)
  expect([drawn('guard free'), drawn('guard taken')]).toEqual([0, 2])
})

it('the street lights up with each level held', () => {
  const lit = () => scene.meshes.filter((m) => m.name.startsWith('held ') && m.isEnabled(false)).length
  stage.setHeld(0)
  const dark = lit()
  stage.setHeld(1)
  const one = lit()
  stage.setHeld(2)
  expect(dark).toBe(0)
  expect(one).toBeGreaterThan(dark)
  expect(lit()).toBeGreaterThan(one)
  stage.setHeld(0)
  expect(lit()).toBe(dark)
})

it('the gate over there loses its lamps with the fight', () => {
  const g = crowded(), glow = () => stage.gate.meshes.filter((m) => m.material?.name === 'gate lamp lit').length
  draw(g)
  const all = glow()
  g.lamps = 1
  draw(g)
  expect(glow()).toBeLessThan(all)
})
