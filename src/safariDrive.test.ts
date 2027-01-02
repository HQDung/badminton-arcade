import { expect, it } from 'vitest'
import { friends } from './friends'
import { mothers } from './safariFriends'
import { habitats, onSafari, safariDesk, safariGateX, safariLand, settleOnLand } from './safariLand'
import { animalKinds } from './safariKinds'
import { driveTo, giveRide, makeSafari, nearestTo, stepIn, stepSafari, swat, throwFood } from './safariSim'

const begin = () => {
  const safari = makeSafari()
  giveRide(safari, 'jeep')
  stepIn(safari, safari.own!)
  return safari
}
const ride = (safari: ReturnType<typeof makeSafari>, x: number, z: number, near: number) => {
  driveTo(safari, x, z, near)
  for (let t = 0; t < 120 && safari.drive.goal; t += 1 / 20) stepSafari(safari, 1 / 20)
  const car = safari.visitor.car!
  return Math.hypot(car.x - x, car.z - z)
}

it('drives from the desk to every plant of the safari, stops beside it and stays there', () => {
  const all = mothers(safariLand()), late: string[] = []
  for (const [id, { x, z }] of Object.entries(all)) {
    const safari = begin(), left = ride(safari, x, z, 7), car = safari.visitor.car!
    expect(safari.drive.there, id).toBe(true)
    if (left > 7.5) late.push(`${id} ${left.toFixed(0)}`)
    const at = { x: car.x, z: car.z }
    for (let t = 0; t < 4; t += 1 / 20) stepSafari(safari, 1 / 20)
    expect(Math.hypot(car.x - at.x, car.z - at.z), id).toBeLessThan(6)
    expect(Math.abs(car.speed), id).toBeLessThan(0.5)
  }
  expect(late).toEqual([])
}, 60_000)

it('gets to the middle of every habitat from every other', () => {
  const late: string[] = [], safari = begin()
  for (const { id, x, z } of habitats) {
    const to = settleOnLand({ x, z }), left = ride(safari, to.x, to.z, 3)
    if (left > 3.5) late.push(`${id} ${left.toFixed(0)}`)
  }
  expect(late).toEqual([])
  expect(onSafari(safariDesk.x, safariDesk.z) || safariDesk.x > safariGateX).toBe(true)
  expect(friends.length).toBe(77)
}, 60_000)

it('lets a fierce one somebody came for wait, eat and come up to them, and hunt nobody', () => {
  const safari = makeSafari(), bear = safari.animals.find((a) => a.id === 'gautrang')!, { visitor } = safari
  expect(animalKinds.gautrang.fierce).toBe(true)
  for (let t = 0; t < 1; t += 1 / 20) stepSafari(safari, 1 / 20)
  Object.assign(visitor, { x: bear.x, z: bear.z + 8, yaw: Math.PI, hunted: false })
  safari.sought = bear
  const at = { x: bear.x, z: bear.z }
  for (let t = 0; t < 5; t += 1 / 20) stepSafari(safari, 1 / 20)
  expect(Math.hypot(bear.x - at.x, bear.z - at.z)).toBeLessThan(1)
  expect(visitor.hunted).toBe(false)
  safari.bag.fish = 1
  expect(throwFood(safari, true)).toBe(true)
  for (let t = 0; t < 14; t += 1 / 20) stepSafari(safari, 1 / 20)
  expect(bear.tame).toBeGreaterThan(0)
  expect(Math.hypot(bear.x - visitor.x, bear.z - visitor.z)).toBeLessThan(4.5)
})

it('drives a fierce one off for a moment with a blow before one, and not with one behind', () => {
  const safari = makeSafari(), lion = safari.animals.find((a) => a.id === 'sutu')!
  Object.assign(safari, { animals: [lion] })
  Object.assign(lion, { mode: 'hunt', jump: 0 })
  expect(swat(safari, lion.x, lion.z + 1.5, Math.PI, 2.5)).toBe(0)
  expect(lion.mode).toBe('hunt')
  // So the blow turns to it first.
  expect(nearestTo(safari, lion.x, lion.z + 1.5, 2.5)).toEqual({ x: lion.x, z: lion.z })
  expect(nearestTo(safari, lion.x, lion.z + 30, 2.5)).toBeNull()
  expect(swat(safari, lion.x, lion.z + 1.5, 0, 2.5)).toBe(1)
  expect(lion.mode).toBe('flee')
  expect(lion.cool).toBeGreaterThan(5)
})
