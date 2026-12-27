import { expect, it, vi } from 'vitest'
import { bedSide, cart, houseShelf, levelTable, otherX, useMap } from '../../../otherSide'
import type { ParkPlantId } from '../../../friends'
import { levels, prices } from '../gameplay/levels'
import { makeHouseGuard, type GuardView } from './houseGuard'

const mates = (Object.keys(prices) as ParkPlantId[]).map((id) => ({ id, hearts: 1 as const, lent: false }))
function setUp(level = levels[0]) {
  const views: (GuardView | null)[] = [], kept = vi.fn(), happened = vi.fn(), house = makeHouseGuard({ view: (v) => views.push(v), kept, happened })
  house.start(level, mates, [], 1)
  house.setBook(true)
  house.enter()
  const stand = (x: number, z: number, yaw = 0, seconds = 1 / 60) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) house.step(1 / 60, { x, z, yaw }) }
  return { house, views, kept, happened, stand, last: () => views.at(-1)! }
}

it('says which one thing the button does, by where one stands', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -5)
  expect(last().act).toBe('swing')
  stand(levelTable.x, levelTable.z)
  expect(last().act).toBe('table')
  stand(houseShelf.x, houseShelf.z)
  expect(last().act).toBe('book')
  stand(otherX, -25)
  house.pick('chuoi')
  stand(otherX, -25)
  expect([last().act, last().room, last().carrying]).toEqual(['put', true, 'chuoi'])
  house.act()
  stand(otherX, -25)
  expect([last().act, last().placed]).toEqual(['lift', ['chuoi']])
})

it('puts a friend down in front, and tells who stands where', () => {
  const { house, kept, stand, last } = setUp()
  stand(otherX, -25)
  house.pick('duaHau')
  house.act()
  expect(kept).toHaveBeenLastCalledWith([{ id: 'duaHau', x: otherX, z: -26.35, yaw: 0 }])
  expect(last().light).toBe(550)
  house.act()
  expect(last().carrying).toBe('duaHau')
  expect(kept).toHaveBeenLastCalledWith([])
  // No room in front: it stays in hand.
  stand(otherX + 8, -31.4, Math.PI)
  house.act()
  expect([last().carrying, last().room]).toEqual(['duaHau', false])
})

it('starts from wherever one stands, and in a wave the button swings', () => {
  const { house, happened, stand, last } = setUp()
  stand(otherX, -5)
  house.begin()
  stand(otherX, -5)
  expect([last().phase, last().act]).toEqual(['wave', 'swing'])
  expect(happened.mock.calls.flat().reduce((a: number, b: number) => a | b, 0) & 1).toBe(1)
})

it('says which places have been taken, for the radar', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -5)
  expect(last().dark).toEqual([])
  house.guard!.areas[1].hold = house.guard!.areas[2].hold = 0
  stand(otherX, -5)
  expect(last().dark).toEqual([1, 2])
  house.guard!.areas[1].hold = 3
  stand(otherX, -5)
  expect(last().dark).toEqual([2])
})

it('is quiet while nothing changes, and says nothing in the city', () => {
  const { house, views, stand } = setUp()
  stand(otherX, -5, 0, 1)
  const count = views.length
  stand(otherX, -5, 0, 5)
  expect(views).toHaveLength(count)
  house.leave()
  expect(views.at(-1)).toBeNull()
  stand(otherX, -5)
  expect(views.at(-1)).toBeNull()
})

it('leaving in a wave calls it off; coming back finds the same friends', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -25)
  house.pick('ot')
  house.act()
  house.begin()
  stand(otherX, -5, 0, 4)
  house.leave()
  house.enter()
  stand(otherX, -5)
  expect([last().phase, last().wave, last().placed]).toEqual(['calm', 0, ['ot']])
})

it('goes on where it was after a walk outside: the wave, the light and everybody in place', () => {
  const { house, stand, last } = setUp(), g = house.guard!
  stand(otherX, -25)
  house.pick('ot')
  house.act()
  Object.assign(g, { wave: 2, lamps: 2, light: 75 })
  house.leave()
  expect(house.resume(1, mates.map((mate) => mate.id === 'ot' ? { ...mate, hearts: 3 } : mate))).toBe(true)
  house.enter()
  expect(house.guard).toBe(g)
  expect([last().wave, last().lamps, last().light, last().placed]).toEqual([2, 2, 75, ['ot']])
  // Whoever has grown a heart meanwhile fights with it.
  expect(g.posts.find((p) => p.on)!.hearts).toBe(3)
})

it('starts anew for another level, and after a win or a loss', () => {
  const { house } = setUp()
  expect(house.resume(2, mates)).toBe(false)
  for (const phase of ['won', 'lost'] as const) {
    house.guard!.phase = phase
    expect(house.resume(1, mates)).toBe(false)
  }
  expect(makeHouseGuard({ view: vi.fn(), kept: vi.fn(), happened: vi.fn() }).resume(1, mates)).toBe(false)
})

it('takes back whoever was bought with the light of a wave that was called off', () => {
  const { house, kept, stand } = setUp({ ...levels[0], light: prices.ot }), g = house.guard!
  stand(otherX, -25)
  house.pick('ot')
  house.act()
  house.begin()
  g.light += prices.duaHau
  stand(otherX, -15)
  house.pick('duaHau')
  house.act()
  expect(g.posts.filter((p) => p.on)).toHaveLength(2)
  house.leave()
  expect(g.posts.filter((p) => p.on).map(({ id }) => id)).toEqual(['ot'])
  expect(g.light).toBe(0)
  expect(kept.mock.lastCall![0]).toHaveLength(1)
})

it('tells the map who stands where, who is coming and what was taken', () => {
  const { house, stand } = setUp(), g = house.guard!
  stand(otherX, -25)
  house.pick('ot')
  house.act()
  g.areas[2].hold = 0
  Object.assign(g.foes[3], { on: true, hp: 2, x: otherX, z: -60 })
  Object.assign(g.foes[4], { on: true, hp: 0, x: otherX, z: -50 })
  expect(house.spots()).toEqual({ phase: 'calm', dark: [2], friends: [{ id: 'ot', x: otherX, z: -26.35, asleep: false }], foes: [{ index: 3, x: otherX, z: -60 }] })
  // One that is run after can be found again until it falls.
  stand(otherX, -25)
  expect([house.foe(3)?.z, house.foe(4), house.foe(-1)]).toEqual([-60, null, null])
  expect(makeHouseGuard({ view: vi.fn(), kept: vi.fn(), happened: vi.fn() }).spots()).toEqual({ phase: 'calm', dark: [], friends: [], foes: [] })
})

it('tells the HUD how many are still to fall, and that the gate was reached', () => {
  const { house, stand, last } = setUp(), g = house.guard!
  stand(otherX, -5)
  expect([last().left, last().struck]).toEqual([0, false])
  house.begin()
  expect(last().left).toBe(g.level.waves[0].size)
  g.struck = 0
  stand(otherX, -5)
  expect(last().struck).toBe(true)
})

it('the shelf opens nothing until the book is known', () => {
  const { house, stand, last } = setUp()
  house.setBook(false)
  stand(houseShelf.x, houseShelf.z)
  expect(last().act).toBe('swing')
  house.setBook(true)
  stand(houseShelf.x, houseShelf.z)
  expect(last().act).toBe('book')
})

it('stands still while paused', () => {
  const { house, stand } = setUp()
  house.begin()
  house.setPaused(true)
  stand(otherX, -5, 0, 5)
  expect(house.guard!.foes.some((f) => f.on)).toBe(false)
  house.setPaused(false)
  stand(otherX, -5, 0, 5)
  expect(house.guard!.foes.some((f) => f.on)).toBe(true)
})

it('moves the one who walks only when bitten or carried to bed', () => {
  const { house } = setUp(), me = { x: otherX, z: -5, yaw: 0 }
  house.step(1 / 60, me)
  expect(me).toEqual({ x: otherX, z: -5, yaw: 0 })
  house.guard!.me.pushX = 3
  house.step(1 / 60, me)
  expect(me.x).toBeGreaterThan(otherX)
  house.guard!.me.down = 0.01
  expect(house.down()).toBe(true)
  house.step(1 / 60, me)
  expect(me).toEqual({ ...bedSide, yaw: 0 })
})

it('pours the broth from beside the cart, once, and starts on a new map from its own place', () => {
  const { house, stand, last } = setUp(levels[3]), by = [cart.x0 - 0.7, cart.z0 - 0.5] as const
  try {
    stand(...by)
    expect(last().act).toBe('swing')
    house.begin()
    stand(...by)
    expect(last().act).toBe('pour')
    expect(house.act()).toBe('pour')
    stand(...by)
    expect(last().act).toBe('swing')
    // The table and the shelf stand in the house only.
    house.start(levels[4], mates, [], 1)
    stand(levelTable.x, levelTable.z)
    expect(last().act).toBe('swing')
    house.start(levels[0], mates, [], 1)
    expect([house.guard!.me.x, house.guard!.me.z]).toEqual([otherX, -7])
  } finally { useMap(1) }
})
