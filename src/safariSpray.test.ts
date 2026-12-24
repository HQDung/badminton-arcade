import { beforeEach, expect, it } from 'vitest'
import { carNote } from './SafariOverlay'
import { groundY, safariLand } from './safariLand'
import { giveRide, makeSafari, stepIn, stepSafari, type Safari } from './safariSim'
import { bendTrunk, trunkTip } from './safariSpray.hot'

type Puff = { look: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
let safari: Safari
let puffs: Puff[]
let sounds: string[]
beforeEach(() => {
  safari = makeSafari()
  puffs = []
  sounds = []
  safari.puff = (look, x, y, z, vx, vy, vz, _size, life) => { puffs.push({ look, x, y, z, vx, vy, vz, life }) }
  safari.sound = (name) => { sounds.push(name) }
})
const run = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) stepSafari(safari, 1 / 30) }
const of = (look: string) => puffs.filter((puff) => puff.look === look)
// One car on the road, with no animal about but those asked for.
const drive = (id: 'jeep' | 'truck') => {
  giveRide(safari, id)
  const car = safari.own!
  const { x, z } = safariLand().road[260]
  Object.assign(car, { x, z, y: groundY(x, z) })
  stepIn(safari, car)
  safari.drive.auto = false
  return car
}

it('lifts the trunk forward and up from hanging down', () => {
  bendTrunk(0, 0, 0, 0, 1, 0, 0)
  const low = trunkTip[1]
  expect(low).toBeGreaterThan(0.4)
  bendTrunk(0, 0, 0, 0, 1, 1, 0)
  expect(trunkTip[1]).toBeGreaterThan(low + 1)
  expect(trunkTip[2]).toBeGreaterThan(3)
})

it('raises the trunk first, then brings the water down on the visitor', () => {
  const voi = safari.animals.find(({ id }) => id === 'voi')!
  safari.animals = [voi]
  Object.assign(voi, { cool: 0, yaw: 0 })
  Object.assign(safari.visitor, { x: voi.x, z: voi.z + 9, y: groundY(voi.x, voi.z + 9) })
  run(0.6)
  expect(of('water')).toHaveLength(0)
  expect(voi.lift).toBeGreaterThan(0.8)
  run(1)
  const drops = of('water')
  expect(drops.length).toBeGreaterThan(60)
  expect(sounds).toContain('spray')
  const off = drops.map((d) => Math.hypot(d.x + d.vx * d.life - safari.visitor.x, d.z + d.vz * d.life - safari.visitor.z))
  expect(off.reduce((a, b) => a + b) / off.length).toBeLessThan(1.2)
  run(4)
  expect(voi.spray).toBe(0)
  expect(voi.lift).toBeLessThan(0.1)
})

it('gives up when the visitor leaves, and lowers the trunk', () => {
  const voi = safari.animals.find(({ id }) => id === 'voi')!
  safari.animals = [voi]
  Object.assign(voi, { cool: 0, yaw: 0 })
  Object.assign(safari.visitor, { x: voi.x, z: voi.z + 9 })
  run(0.5)
  safari.visitor.z += 25
  run(1.5)
  expect(voi.spray).toBe(0)
  expect(voi.lift).toBeLessThan(0.1)
})

it('shows wear in steps: nothing, steam, then thick smoke, and none once mended', () => {
  safari.animals = []
  const car = drive('jeep')
  car.scars = 2
  run(2)
  expect(of('steam').length + of('smoke').length).toBe(0)
  car.scars = 3
  run(2)
  expect(of('steam').length).toBeGreaterThan(4)
  expect(of('smoke')).toHaveLength(0)
  car.scars = 6
  run(3)
  expect(of('smoke').length).toBeGreaterThan(30)
  expect(sounds).toContain('cough')
  car.scars = 0
  puffs.length = 0
  run(2)
  expect(of('steam').length + of('smoke').length).toBe(0)
})

it('washes a worn car clean', () => {
  const voi = safari.animals.find(({ id }) => id === 'voi')!
  safari.animals = [voi]
  const car = drive('jeep')
  Object.assign(voi, { x: car.x, z: car.z - 8, homeX: car.x, homeZ: car.z - 8, cool: 0, yaw: 0 })
  car.scars = 6
  run(3.5)
  expect(car.scars).toBe(0)
  expect(sounds).toContain('mend')
})

it('tells how whole the car is and points to the nearest hut', () => {
  safari.animals = []
  const car = drive('jeep')
  expect(carNote(safari, 0, null)).toMatchObject({ car: 'jeep', left: 5, state: 'ok' })
  car.scars = 4
  const { stop } = safariLand().huts[0]
  // The camera south of the car looks north: a hut straight ahead, then one to the right.
  Object.assign(car, { x: stop.x, z: stop.z + 10 })
  expect(carNote(safari, 0, null)).toMatchObject({ left: 2, turn: expect.closeTo(0) })
  Object.assign(car, { x: stop.x - 10, z: stop.z })
  expect(carNote(safari, 0, null).turn).toBe(90)
  car.scars = 3
  expect(carNote(safari, 0, null).left).toBe(3)
})
