import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { countPlay, emptyFriends, openHearts, parkPlantIds, pleasePlant, shakePlant, waterPlant, type FriendsSave, type ParkPlantId } from './friends'
import { makeGeometry } from './geometry'
import { makeParkStage, wishes, type ParkSpot } from './parkStage'
import { parkPlan } from './walkmap'

const beside = (id: ParkPlantId) => ({ x: parkPlan.beds[id].x + parkPlan.beds[id].rx + 1, z: parkPlan.beds[id].z })
const pump = { x: parkPlan.pump.x + 1.2, z: parkPlan.pump.z }
const far = { x: 0, z: 0 }

function park(start: FriendsSave) {
  const scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  let save = start
  const spots: (ParkSpot | null)[] = []
  const done = vi.fn((plant: ParkPlantId, act: string) => {
    save = (act === 'shake' ? shakePlant : act === 'water' ? waterPlant : pleasePlant)(save, plant)
    stage.setFriends(save)
  })
  const stage = makeParkStage(scene, makeGeometry(scene), parkPlan, { spot: (spot) => spots.push(spot), done })
  stage.setFriends(save)
  const stay = (at: { x: number; z: number }, seconds = 0.2) => { for (let t = 0; t < seconds; t += 0.05) stage.step(0.05, at.x, at.z) }
  return { scene, stage, stay, done, spots, save: () => save, set: (next: FriendsSave) => { save = next; stage.setFriends(next) } }
}
const opened = { ...({ ...openHearts(emptyFriends()), chapter: 7 }), chapter: 7 }
const at2 = (id: ParkPlantId) => countPlay(waterPlant(shakePlant(opened, id), id))

it('has nothing to offer before the hearts are open', () => {
  const { stage, stay, done } = park(emptyFriends())
  for (const id of parkPlantIds) {
    stay(beside(id))
    expect(stage.spot()).toBeNull()
    stage.act()
  }
  stay(beside('ot'), 6)
  expect(done).not.toHaveBeenCalled()
})

it('gives one heart for a shake, however often it is pressed', () => {
  const { stage, stay, done, spots } = park(opened)
  stay(beside('ot'))
  expect(stage.spot()).toEqual({ plant: 'ot', act: 'shake' })
  for (let i = 0; i < 5; i++) stage.act()
  expect(done).not.toHaveBeenCalled()
  stay(beside('ot'), 3)
  expect(done.mock.calls).toEqual([['ot', 'shake']])
  // Now it wants water, and there is no can in the hand.
  expect(stage.spot()).toBeNull()
  expect(spots.filter(Boolean)).toHaveLength(1)
})

it('fetches water at the pump, one can for one plant', () => {
  const { stage, stay, done } = park(opened)
  // The melon is a friend from the start, so one plant wants water at once.
  stay(pump)
  expect(park({ ...opened, hearts: {} }).stage.spot()?.act).not.toBe('pump')
  const dry = park(shakePlant(shakePlant(opened, 'ot'), 'chuoi'))
  dry.stay(pump)
  expect(dry.stage.spot()).toEqual({ act: 'pump' })
  dry.stage.act()
  dry.stay(pump, 1)
  expect(dry.stage.spot()?.act).not.toBe('pump')
  dry.stay(beside('ot'))
  expect(dry.stage.spot()).toEqual({ plant: 'ot', act: 'water' })
  dry.stage.act()
  dry.stay(beside('ot'), 3)
  expect(dry.done.mock.calls).toEqual([['ot', 'water']])
  dry.stay(beside('chuoi'))
  expect(dry.stage.spot()).toBeNull()
  expect(done).not.toHaveBeenCalled()
})

it('leaves the can behind on the way out of the park', () => {
  const { stage, stay } = park(shakePlant(opened, 'ot'))
  stay(pump)
  stage.act()
  stay(pump, 1)
  stay(far)
  stay(beside('ot'))
  expect(stage.spot()).toBeNull()
  stay(pump)
  expect(stage.spot()).toEqual({ act: 'pump' })
})

it('carries the can at the right hand, whichever way the visitor faces', () => {
  const { scene, stage, stay } = park(shakePlant(opened, 'ot'))
  stay(pump)
  stage.act()
  const can = scene.getMeshByName('watering can')!
  for (const heading of [0, Math.PI / 2, -2]) {
    for (let i = 0; i < 80; i++) stage.step(0.05, pump.x, pump.z, heading)
    expect(can.position.x - pump.x).toBeCloseTo(Math.cos(heading) * 0.5, 1)
    expect(can.position.z - pump.z).toBeCloseTo(-Math.sin(heading) * 0.5, 1)
  }
})

it('waits for a game to be played before it can be pleased', () => {
  const { stage, stay } = park(waterPlant(shakePlant(opened, 'ot'), 'ot'))
  stay(beside('ot'))
  expect(stage.spot()).toBeNull()
})

it('is pleased after as many touches as it wants', () => {
  for (const id of parkPlantIds) {
    const wish = wishes[id]
    if (!('taps' in wish)) continue
    const { stage, stay, done } = park(at2(id))
    stay(beside(id))
    for (let n = 1; n <= wish.taps; n++) {
      expect(stage.spot(), `${id} ${n}`).toEqual({ plant: id, act: 'please' })
      stage.act()
      stage.act()
      expect(done).not.toHaveBeenCalled()
      stay(beside(id), 4)
    }
    expect(done.mock.calls, id).toEqual([[id, 'please']])
    expect(stage.spot()).toBeNull()
  }
})

it('wants five seconds of company in one go, for the durian', () => {
  const { stay, stage, done } = park(at2('sauRieng'))
  stay(beside('sauRieng'), 4)
  expect(stage.spot()).toBeNull()
  stay(beside('ot'), 1)
  stay(beside('sauRieng'), 4)
  expect(done).not.toHaveBeenCalled()
  stay(beside('sauRieng'), 1.5)
  expect(done.mock.calls).toEqual([['sauRieng', 'please']])
})

it('forgets half a wish when the visitor walks off', () => {
  const { stage, stay, done } = park(at2('duaHau'))
  stay(beside('duaHau'))
  stage.act()
  stay(beside('duaHau'), 2)
  stay(far)
  stay(beside('duaHau'))
  stage.act()
  stay(beside('duaHau'), 2)
  expect(done).not.toHaveBeenCalled()
})

it('makes nothing new while it runs', () => {
  const { scene, stage, stay, set } = park(opened)
  const meshes = scene.meshes.length, materials = scene.materials.length
  for (const id of parkPlantIds) {
    set(at2(id))
    stay(beside(id))
    stage.act()
    stay(beside(id), 5)
  }
  expect(scene.meshes.length).toBe(meshes)
  expect(scene.materials.length).toBe(materials)
})

it('is not drawn for a camera far away', () => {
  const { scene, stage, stay } = park(opened)
  const camera = new FreeCamera('eye', new Vector3(0, 3, 0), scene)
  scene.activeCamera = camera
  const seen = () => scene.meshes.filter((mesh) => mesh.isEnabled()).length
  stay(far)
  expect(seen()).toBe(0)
  camera.position.set(beside('ot').x, 4, beside('ot').z + 8)
  stay(beside('ot'))
  expect(seen()).toBeGreaterThan(5)
  stage.setEnabled(false)
  stay(beside('ot'))
  expect(seen()).toBe(0)
})
