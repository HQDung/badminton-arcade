import { expect, it } from 'vitest'
import { cityLots, flightLot, freeLots } from './cityPlan'
import { gamePlaces, places } from './cityPlaces'
import { flightDoor, flightRing, flightSolids, flightWay } from './flightLayout'
import { callIn, lightAt, sprayFireworks, turnBeacon, turnCoins } from './flightCaller.hot'
import { callerSeat, callerSize, field, fireworks, flightBulbs, flightLandmark, lightSteps, signFace } from './flightShapes'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { cityBuildings, cityProps, cityStops, constrain, nearbyCityStop, route } from './walkmap'

const inside = (a: typeof flightLot, b: typeof flightLot) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.z0 >= b.z0 && a.z1 <= b.z1

it('takes lot 3, right behind the pho shop, and no other number moved', () => {
  expect(freeLots.map(({ free }) => free)).toEqual([1, 2, 4, 5, 7, 8, 9, 12, 13])
  expect(cityLots.filter(({ rect }) => rect === flightLot)).toHaveLength(1)
  const pho = cityBuildings.find(({ id }) => id === 'pho')!
  expect(flightLot.z1).toBeLessThan(pho.z0); expect(flightRing.x).toBeGreaterThan(pho.x0); expect(flightRing.x).toBeLessThan(pho.x1)
  for (const solid of flightSolids) expect(inside(solid, flightLot)).toBe(true)
  for (const { shape: { positions } } of flightLandmark()) for (let i = 0; i < positions.length; i += 3) {
    expect(Math.hypot(positions[i], positions[i + 2])).toBeLessThanOrEqual(flightRing.pool + 1e-6)
    expect(positions[i + 1]).toBeGreaterThanOrEqual(-0.01)
  }
})

it('has nothing on its way, and can be walked to from the bridge and the circus', () => {
  for (const { x, z } of [...cityProps.lamps, ...cityProps.trees]) expect(x > flightWay.x0 && x < flightWay.x1 && z > flightWay.z0 && z < flightWay.z1).toBe(false)
  expect(nearbyCityStop(flightDoor)).toBe('flappy-bird')
  expect(cityStops['flappy-bird']).toMatchObject(flightDoor)
  for (const from of [{ x: -41.5, z: 30.2 }, cityStops['rap-xiec']]) {
    const end = route(from, flightDoor, true).at(-1)!
    expect(Math.hypot(end.x - flightDoor.x, end.z - flightDoor.z)).toBeLessThan(0.6)
  }
  // Whoever walks straight at it stops at the edge of the pool.
  const at = { x: flightDoor.x, z: flightDoor.z }
  for (let i = 0; i < 60; i++) { at.z -= 0.1; constrain(at, true) }
  expect(Math.hypot(at.x - flightRing.x, at.z - flightRing.z)).toBeGreaterThan(2.5)
})

it('is a game on the map', () => {
  expect(gamePlaces).toContain('flappy-bird')
  expect(places.filter(({ id }) => id === 'flappy-bird')).toHaveLength(1)
})

it('has a sign whose words stay inside its blue field, with bulbs on both sides', () => {
  for (const { shape: { positions } } of signFace()) for (let i = 0; i < positions.length; i += 3) {
    expect(Math.abs(positions[i])).toBeLessThan(field.wide / 2 - 0.05); expect(Math.abs(positions[i + 1])).toBeLessThan(field.tall / 2 - 0.05)
  }
  const deep = flightBulbs().flat().map(({ positions }) => positions[2])
  expect(Math.max(...deep) - Math.min(...deep)).toBeGreaterThan(0.2)
})

it('has a bird that hops in the ring without leaving it, looks at who comes, and sits still when motion is reduced', () => {
  const scene = new Scene(new NullEngine()), node = (name: string) => new TransformNode(name, scene)
  const bird = { root: node('bird'), left: node('left'), right: node('right'), x: 0, z: 0, seat: callerSeat, size: callerSize }
  const top = flightRing.post + flightRing.radius * 2 - flightRing.tube, highest: number[] = []
  for (let now = 0; now < 6800; now += 10) {
    expect(callIn(bird, now, 0, 6, false)).toBe(true)
    expect(bird.root.position.y + 0.5 * bird.root.scaling.y).toBeLessThan(top)
    expect(bird.root.position.y - 0.5 * bird.root.scaling.y).toBeGreaterThan(flightRing.post + flightRing.tube - 0.05)
    highest.push(bird.root.position.y)
  }
  expect(Math.max(...highest) - Math.min(...highest)).toBeGreaterThan(1)
  callIn(bird, 0, 4, 6, true); expect(bird.root.rotation.y).toBeGreaterThan(0.4); expect(bird.root.position.y).toBe(callerSeat)
  callIn(bird, 0, 0, -6, true); expect(bird.root.rotation.y).toBe(0)
  expect(callIn(bird, 500, 0, 6, true)).toBe(false); expect(callIn(bird, 500, 0, 90, false)).toBe(false)
  scene.dispose()
})

it('has a light that runs round the sign, one step after the other', () => {
  expect(flightBulbs()).toHaveLength(lightSteps)
  const brightest = (seconds: number) => Array.from({ length: lightSteps }, (_, i) => lightAt(i, lightSteps, seconds)).reduce((best, level, i, all) => level > all[best] ? i : best, 0)
  const order = Array.from({ length: 12 }, (_, n) => brightest((n + 0.1) / lightSteps / 1.1))
  expect(order).toEqual([0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5])
  for (let t = 0; t < 5; t += 0.03) for (let i = 0; i < lightSteps; i++) { expect(lightAt(i, lightSteps, t)).toBeGreaterThan(0.1); expect(lightAt(i, lightSteps, t)).toBeLessThanOrEqual(1) }
})

it('has an alarm lamp that turns with under three flares a second, and only glows when motion is reduced', () => {
  const beams = { rotation: { y: 0 }, visibility: 0 }, levels: number[] = [], glass = { emissiveColor: { set: (r: number) => levels.push(r) } }
  for (let t = 0; t < 10; t += 0.01) turnBeacon(beams, glass, t, false)
  expect(beams.visibility).toBe(1)
  const flares = levels.filter((level, i) => i > 0 && i < levels.length - 1 && level > levels[i - 1] && level >= levels[i + 1]).length
  expect(flares / 10).toBeGreaterThan(1); expect(flares / 10).toBeLessThan(3)
  turnBeacon(beams, glass, 3.3, true)
  expect([beams.visibility, beams.rotation.y]).toEqual([0, 0])
})

it('has a firework on either side of the bird that sprays above the pool and under the sign', () => {
  const many = 176, data = new Float32Array(many * 16), { x, y, z } = fireworks
  let top = 0
  for (let t = 0; t < 12; t += 0.05) {
    sprayFireworks(data, 0, y, z, x, t, false)
    for (let i = 0; i < many; i++) {
      const at = i * 16, side = i < many / 2 ? -x : x
      expect(Math.hypot(data[at + 12] - side, data[at + 14] - z)).toBeLessThan(1.2)
      expect(data[at + 13]).toBeGreaterThan(0.4); expect(Math.hypot(data[at + 4], data[at + 5], data[at + 6])).toBeLessThanOrEqual(0.43)
      top = Math.max(top, data[at + 13])
    }
  }
  expect(top).toBeGreaterThan(2.4); expect(top).toBeLessThan(3.4)
  sprayFireworks(data, 0, y, z, x, 5, true); const rest = data.slice()
  sprayFireworks(data, 0, y, z, x, 9, true); expect(data).toEqual(rest)
})

it('has a big coin on each mast that turns, and stands still when motion is reduced', () => {
  const coins = [{ rotation: { y: 0 } }, { rotation: { y: 0 } }]
  turnCoins(coins, 1, false); expect(coins[0].rotation.y).toBeCloseTo(2.4)
  turnCoins(coins, 9, true); expect(coins[0].rotation.y).toBe(0)
})
