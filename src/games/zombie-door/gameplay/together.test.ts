import { expect, it } from 'vitest'
import { canStand, createGuard, dropLight, downFor, goodSpot, join, lift, mostPeople, needsFriend, news, pick, pull, putDown, restNow, ring, type Guard, type Mate, type Me } from './guard'
import { fullPower } from './heroes'
import { stepGuard } from './guard.hot'
import { setLantern, takeLantern } from './jungle'
import { levels } from './levels'
import { seatColors } from './houseProtocol'
import { CLUB_MAX_PLAYERS } from '../../../multiplayer/clubProtocol'
import type { FighterId } from '../../../friends'

const own = (id: FighterId, hearts: 1 | 2 | 3 = 1): Mate[] => [{ id, hearts, lent: false }]
/** A round of level 1 for several, with nobody coming but whom the test puts there. */
function room(...mates: Mate[][]): { g: Guard; people: Me[] } {
  const g = createGuard({ ...levels[0], light: 3000 }, mates[0], 5)
  for (const more of mates.slice(1)) join(g, more)
  return { g, people: g.people }
}
const as = (g: Guard, me: Me) => { g.me = me; return g }
function stand(g: Guard, me: Me, id: FighterId, x: number, z: number) {
  expect(pick(as(g, me), id) && putDown(g, x, z, 0)).toBe(true)
  return g.posts.findIndex((post) => post.on && post.x === x && post.z === z)
}
function fight(g: Guard) { g.phase = 'wave'; g.sent = 0; g.wait = 999 }
function zombie(g: Guard, x: number, z: number, hp = 50) {
  return Object.assign(g.foes.find((foe) => !foe.on)!, { on: true, kind: 'thuong', x, z, hp, way: 0, leg: 1, far: 30 })
}
const run = (g: Guard, seconds: number) => { for (let i = 0; i < seconds * 20; i++) stepGuard(g, 0.05) }
const open = { x: 400, z: -45 }

it('holds as many people as a city online, each clear of the others', () => {
  expect(mostPeople).toBe(CLUB_MAX_PLAYERS)
  const { g, people } = room(...Array.from({ length: mostPeople }, () => own('duaHau')))
  expect(people).toHaveLength(mostPeople)
  expect(join(g, own('ot'))).toBeNull()
  for (const a of people) for (const b of people) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1)
  expect(new Set(seatColors).size).toBe(mostPeople)
})

it('a zombie goes for the nearer one and never for whoever is away', () => {
  const { g, people: [a, b] } = room(own('duaHau'), own('duaHau'))
  fight(g)
  Object.assign(a, { x: open.x, z: open.z })
  Object.assign(b, { x: open.x + 0.5, z: open.z })
  zombie(g, open.x + 1.2, open.z)
  run(g, 0.8)
  expect([a.power, b.power]).toEqual([fullPower, fullPower - 1])
  expect([a.news & news.bite, b.news & news.bite, g.news & news.bite]).toEqual([0, news.bite, 0])
  b.here = false
  b.power = fullPower
  Object.assign(b, { x: open.x + 0.5, z: open.z, safe: 0 })
  Object.assign(a, { x: open.x - 12, z: open.z })
  run(g, 2)
  expect(b.power).toBe(fullPower)
})

it('one falls and wakes alone, the other keeps what they carry', () => {
  const { g, people: [a, b] } = room(own('duaHau'), own('ot'))
  fight(g)
  Object.assign(a, { x: open.x, z: open.z, power: 1 })
  Object.assign(b, { x: open.x - 15, z: open.z })
  pick(as(g, a), 'duaHau')
  pick(as(g, b), 'ot')
  zombie(g, open.x + 0.6, open.z)
  run(g, 0.7)
  expect([a.down > 0, a.carrying, b.down, b.carrying]).toEqual([true, null, 0, 'ot'])
  g.foes.forEach((foe) => { foe.on = false })
  run(g, downFor + 0.2)
  expect([a.down, a.power, b.power]).toEqual([0, fullPower, fullPower])
})

it('a drop flies to the nearer and is paid once', () => {
  const { g, people: [a, b] } = room(own('duaHau'), own('duaHau'))
  fight(g)
  Object.assign(a, { x: open.x - 9, z: open.z })
  Object.assign(b, { x: open.x + 3, z: open.z })
  Object.assign(g.drops[0], { on: true, x: open.x, z: open.z, t: 0 })
  const { light } = g
  run(g, 0.7)
  expect(g.drops[0].x).toBeGreaterThan(open.x)
  run(g, 2)
  expect(g.light).toBe(light + dropLight)
})

it('only the owner lifts or takes away, until they are gone for good', () => {
  const { g, people: [a, b] } = room(own('duaHau', 3), own('duaHau', 1))
  const first = stand(g, a, 'duaHau', open.x, open.z), second = stand(g, b, 'duaHau', open.x + 3, open.z)
  expect([g.posts[first].hearts, g.posts[second].hearts]).toEqual([3, 1])
  expect([lift(as(g, b), first), pull(g, first), g.posts[first].on]).toEqual([false, false, true])
  a.here = false
  expect(pull(g, first)).toBe(false)
  a.gone = true
  expect(lift(g, first)).toBe(true)
})

it('nobody can take what is only the other’s', () => {
  const { g, people: [a, b] } = room([...own('duaHau'), ...own('ot')], own('duaHau'))
  expect([pick(as(g, b), 'ot'), pick(as(g, a), 'ot')]).toEqual([false, true])
})

it('one melon of each slows both', () => {
  const { g, people: [a, b] } = room(own('duaHau'), own('duaHau'))
  stand(g, a, 'duaHau', open.x, open.z)
  const alone = restNow(g, 'duaHau')
  stand(g, b, 'duaHau', open.x + 3, open.z)
  expect(restNow(g, 'duaHau')).toBeGreaterThan(alone)
})

it.each([['animal:saola', 'power'], ['animal:dadieu', 'fast'], ['animal:tete', 'shield']] as const)('%s helps one person at a time', (id, what) => {
  const { g, people: [a, b] } = room(own(id), own('duaHau'))
  Object.assign(a, { x: open.x - 1.5, z: open.z, power: 1 })
  Object.assign(b, { x: open.x + 1, z: open.z, power: 1 })
  stand(g, a, id, open.x, open.z)
  fight(g)
  const before = [a[what], b[what]]
  run(g, 0.3)
  expect([a[what] > before[0], b[what] > before[1]]).toEqual([false, true])
})

it('each carries a lantern of their own', () => {
  const g = createGuard(levels[32], own('duaHau'), 5), a = g.me, b = join(g, own('duaHau'))!
  Object.assign(a, { x: g.lanterns[0].x, z: g.lanterns[0].z })
  Object.assign(b, { x: a.x, z: a.z })
  expect(takeLantern(as(g, a))).toBe(true)
  expect(takeLantern(as(g, b)) && b.bearing === a.bearing).toBe(false)
  a.x += 2
  stepGuard(g, 0.05)
  expect(g.lanterns[a.bearing].x).toBe(a.x)
  expect(setLantern(as(g, a))).toBe(true)
})

it('either one’s guardian lets the round begin', () => {
  const { g, people: [, b] } = room(own('duaHau'), own('duaHau')), at = goodSpot(g)!
  expect(needsFriend(g)).toBe(true)
  expect(canStand(g, at.x, at.z)).toBe(true)
  stand(g, b, 'duaHau', at.x, at.z)
  expect(needsFriend(g)).toBe(false)
  expect(ring(g)).toBe(true)
})

it('a zombie bites the hundredth guardian and those after it, never a place in their stead', () => {
  const { g, people: [a, b] } = room(own('duaHau'), own('duaHau'))
  stand(g, a, 'duaHau', open.x, open.z)
  const first = g.posts.findIndex(({ on }) => on)
  while (g.posts.length <= 103) g.posts.push({ ...g.posts[first], on: false })
  Object.assign(g.posts[103], { on: true })
  g.posts[first].on = false
  fight(g)
  for (const me of [a, b]) Object.assign(me, { x: open.x + 30, z: -5 })
  const held = g.areas.map((place) => place.hold)
  Object.assign(zombie(g, open.x + 0.5, open.z, 5000), { slow: 0 })
  run(g, 3)
  expect(g.posts[103].hits).toBeGreaterThan(0)
  expect(g.areas.map((place) => place.hold)).toEqual(held)
})
