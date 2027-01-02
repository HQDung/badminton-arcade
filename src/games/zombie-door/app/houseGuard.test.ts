import { placeOpen, putDown } from '../gameplay/guard'
import { expect, it, vi } from 'vitest'
import { areas, cart, houseShelf, levelTable, otherSolids, otherX, useMap, ways } from '../../../otherSide'
import type { ParkPlantId } from '../../../friends'
import { levels, prices } from '../gameplay/levels'
import { tourLong, lostFor } from './houseLook.hot'
import { makeHouseGuard, type GuardView } from './houseGuard'

const mates = (Object.keys(prices) as ParkPlantId[]).map((id) => ({ id, hearts: 1 as const, lent: false }))
function setUp(level = levels[0]) {
  const views: (GuardView | null)[] = [], happened = vi.fn(), house = makeHouseGuard({ view: (v) => views.push(v), happened })
  house.start(level, mates, 1)
  house.setBook(true)
  house.enter()
  const stand = (x: number, z: number, yaw = 0, seconds = 1 / 60) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 60) house.step(1 / 60, { x, z, yaw }) }
  return { house, views, happened, stand, last: () => views.at(-1)! }
}

/** A friend is put down first, as the game asks. */
const place = ({ house, stand }: Pick<ReturnType<typeof setUp>, 'house' | 'stand'>) => {
  stand(otherX, -25)
  house.pick('ot')
  house.act()
}

it('keeps the blow on the big button, and what one stands beside on a small one', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -5)
  expect(last().act).toBe('swing')
  stand(levelTable.x, levelTable.z)
  expect([last().act, last().here]).toEqual(['swing', 'table'])
  stand(houseShelf.x, houseShelf.z)
  expect([last().act, last().here]).toEqual(['swing', 'book'])
  stand(otherX, -25)
  house.pick('chuoi')
  stand(otherX, -25)
  expect([last().act, last().here, last().room, last().carrying]).toEqual(['put', null, true, 'chuoi'])
  house.act()
  stand(otherX, -25)
  expect([last().act, last().here, last().placed]).toEqual(['swing', 'lift', ['chuoi']])
  // Pressed again and again, the big one never digs up who has just been put down.
  expect(house.act()).toBe('swing')
  expect(last().placed).toEqual(['chuoi'])
})

it('puts a friend down in front', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -25)
  house.pick('duaHau')
  house.act()
  expect(house.guard!.posts.find(({ on }) => on)).toMatchObject({ id: 'duaHau', x: otherX, z: -26.35, yaw: 0 })
  expect(last().light).toBe(425)
  expect(house.use()).toBe('lift')
  expect(last().carrying).toBe('duaHau')
  expect(last().placed).toEqual([])
  // No room in front: it stays in hand.
  stand(otherX + 8, -31.4, Math.PI)
  house.act()
  expect([last().carrying, last().room]).toEqual(['duaHau', false])
})

it('starts from wherever one stands, and in a wave the button swings', () => {
  const { house, happened, stand, last } = setUp()
  place({ house, stand })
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

it('walking out is starting over: nobody stands, all the light is back and no tour again', () => {
  for (const wave of [false, true]) {
    const { house, stand, last } = setUp()
    house.welcome()
    house.skip()
    place({ house, stand })
    stand(otherX, -25)
    if (wave) {
      house.begin()
      house.guard!.light += 300
      stand(otherX, -5, 0, 4)
    } else house.pick('ot')
    house.leave()
    // Nobody is seen standing there through the arch either.
    expect(house.spots()).toMatchObject({ phase: 'calm', friends: [], foes: [] })
    const grown = mates.map((mate) => mate.id === 'ot' ? { ...mate, hearts: 3 as const } : mate)
    expect(house.resume(1, grown)).toBe(true)
    house.enter()
    stand(otherX, -5)
    expect([last().phase, last().rush, last().placed, last().carrying, last().light, last().toured]).toEqual(['calm', 0, [], null, levels[0].light, true])
    expect(house.guard!.mates).toBe(grown)
  }
})

it('a level played again after a loss begins with nobody standing', () => {
  const { house, stand, last } = setUp()
  place({ house, stand })
  house.guard!.phase = 'lost'
  house.leave()
  expect(house.resume(1, mates)).toBe(false)
  house.start(levels[0], mates, 2)
  house.enter()
  expect([last().phase, last().placed, last().light]).toEqual(['calm', [], levels[0].light])
})

it('starts anew for another level, and after a win or a loss', () => {
  const { house } = setUp()
  expect(house.resume(2, mates)).toBe(false)
  for (const phase of ['won', 'lost'] as const) {
    house.guard!.phase = phase
    expect(house.resume(1, mates)).toBe(false)
  }
  expect(makeHouseGuard({ view: vi.fn(), happened: vi.fn() }).resume(1, mates)).toBe(false)
})

it('tells the map who stands where, who is coming and what was taken', () => {
  const { house, stand } = setUp(), g = house.guard!
  stand(otherX, -25)
  house.pick('ot')
  house.act()
  g.areas[2].hold = 0
  Object.assign(g.foes[3], { on: true, hp: 2, x: otherX, z: -60 })
  Object.assign(g.foes[4], { on: true, hp: 0, x: otherX, z: -50 })
  expect(house.spots()).toEqual({ phase: 'calm', ways: [0], places: [0], dark: [2], friends: [{ id: 'ot', x: otherX, z: -26.35, asleep: false }], foes: [{ index: 3, x: otherX, z: -60 }] })
  // One that is run after can be found again until it falls.
  stand(otherX, -25)
  expect([house.foe(3)?.z, house.foe(4), house.foe(-1)]).toEqual([-60, null, null])
  expect(makeHouseGuard({ view: vi.fn(), happened: vi.fn() }).spots()).toEqual({ phase: 'calm', dark: [], friends: [], foes: [] })
})

it('tells the HUD how many are still to fall, and that the gate was reached', () => {
  const { house, stand, last } = setUp(), g = house.guard!
  stand(otherX, -5)
  expect([last().left, last().struck]).toEqual([0, false])
  place({ house, stand })
  house.begin()
  expect(last().left).toBe(g.level.crowd.size)
  g.struck = 0
  stand(otherX, -5)
  expect(last().struck).toBe(true)
})

it('the shelf opens nothing until the book is known', () => {
  const { house, stand, last } = setUp()
  house.setBook(false)
  stand(houseShelf.x, houseShelf.z)
  expect(last().here).toBeNull()
  house.setBook(true)
  stand(houseShelf.x, houseShelf.z)
  expect([last().act, last().here]).toEqual(['swing', 'book'])
})

it('stands still while paused', () => {
  const { house, stand } = setUp()
  place({ house, stand })
  house.begin()
  house.setPaused(true)
  stand(otherX, -5, 0, 5)
  expect(house.guard!.foes.some((f) => f.on)).toBe(false)
  house.setPaused(false)
  stand(otherX, -5, 0, 5)
  expect(house.guard!.foes.some((f) => f.on)).toBe(true)
})

it('moves the one who walks only when bitten, and lets them get up where they fell', () => {
  const { house } = setUp(), me = { x: otherX, z: -5, yaw: 0 }
  house.step(1 / 60, me)
  expect(me).toEqual({ x: otherX, z: -5, yaw: 0 })
  house.guard!.me.pushX = 3
  house.step(1 / 60, me)
  expect(me.x).toBeGreaterThan(otherX)
  house.guard!.me.pushX = 0
  house.guard!.me.down = 0.01
  const fell = { ...me }
  expect(house.down()).toBe(true)
  house.step(1 / 60, me)
  expect(house.down()).toBe(false)
  expect(me).toEqual(fell)
})

it('pours the broth from beside the cart, once, and starts on a new map from its own place', () => {
  const { house, stand, last } = setUp(levels[3]), by = [cart.x0 - 0.7, cart.z0 - 0.5] as const
  try {
    stand(...by)
    expect(last().here).toBeNull()
    house.guard!.posts[0].on = true
    house.begin()
    stand(...by)
    expect([last().act, last().here]).toEqual(['swing', 'pour'])
    expect(house.use()).toBe('pour')
    stand(...by)
    expect(last().here).toBeNull()
    // The table and the shelf stand in the house only.
    house.start(levels[4], mates, 1)
    stand(levelTable.x, levelTable.z)
    expect(last().here).toBeNull()
    house.start(levels[0], mates, 1)
    expect([house.guard!.me.x, house.guard!.me.z]).toEqual([otherX, -7])
  } finally { useMap(1) }
})

it('begins no level until somebody who fights stands guard, and leaves it to the player where', () => {
  const { house, stand, last } = setUp()
  stand(otherX, -25)
  house.begin()
  expect([last().phase, last().needs]).toEqual(['calm', true])
  // The lotus only makes light.
  house.pick('sen')
  expect(house.guard!.hint).toBeNull()
  house.act()
  expect([last().placed, last().needs, house.guard!.hint]).toEqual([['sen'], true, null])
  stand(otherX, -20)
  house.pick('ot')
  house.act()
  expect(last().needs).toBe(false)
  house.begin()
  expect(last().phase).toBe('wave')
})

it('knows when whoever is carried would land on the plot of the lesson', () => {
  const { house, stand, last } = learn(2)
  stand(otherX, -50)
  const { x, z } = house.guard!.hint!
  expect(last().spot).toBe(false)
  stand(x, z + 1.35)
  expect(last().spot).toBe(true)
})

it('never leaves anybody stuck: with no light for a friend the level can begin', () => {
  const { house, stand, last } = setUp({ ...levels[0], light: 0 })
  stand(otherX, -5)
  expect(last().needs).toBe(false)
  house.begin()
  expect(last().phase).toBe('wave')
})

it('tells which place is being bitten, and for how long', () => {
  const { house, stand, last } = setUp()
  place({ house, stand })
  house.begin()
  stand(otherX, -5)
  expect(last().hit).toBe(-1)
  house.guard!.areas[1].hurt = 0
  stand(otherX, -5)
  expect(last().hit).toBe(1)
  stand(otherX, -5, 0, 2.1)
  expect(last().hit).toBe(-1)
})

it('tours a new map while everything waits, then gives the view back', () => {
  const { house, stand, views, last } = setUp()
  house.welcome()
  expect([last().look, last().beat, last().toured, house.look.share]).toEqual([1, 1, false, 0])
  expect(house.act()).toBeNull()
  stand(otherX, -5, 0, tourLong() - 0.3)
  expect(house.look.share).toBeLessThan(0.3)
  stand(otherX, -5, 0, 0.5)
  expect([last().look, last().toured, house.look.share]).toEqual([0, true, 0])
  expect([...new Set(views.map((view) => view!.beat))]).toEqual([0, 1, 2, 3])
  expect(house.guard!.foes.some(({ on }) => on)).toBe(false)
})

it('the tour can be skipped, a loss cannot', () => {
  const { house, stand, last } = setUp()
  house.welcome()
  stand(otherX, -5, 0, 1)
  house.skip()
  expect([last().look, last().toured, house.guard!.foes.some(({ on }) => on)]).toEqual([0, true, false])
  place({ house, stand })
  house.begin()
  for (const place of house.guard!.areas) place.hold = 0
  stand(otherX, -5)
  house.skip()
  expect(last().look).toBe(2)
})

it('on every map the tour is one shot from above: the ways, then every place, then the gate', () => {
  for (const level of levels.filter(({ map }, i) => levels.findIndex((one) => one.map === map) === i)) {
    const { house, stand } = setUp(level), { look } = house, seen: number[] = []
    house.welcome()
    let x = look.eyeX, y = look.eyeY, z = look.eyeZ, high = 0, painted = 0, was = [0, 0, 0]
    for (let t = 0; t < tourLong() - 0.1; t += 1 / 60) {
      stand(otherX, -5)
      if (!look.on) break
      // One take: always moving, never a jump, no jerk where it passes a stop, and never down among the walls.
      const vx = (look.eyeX - x) * 60, vy = (look.eyeY - y) * 60, vz = (look.eyeZ - z) * 60, speed = Math.hypot(vx, vy, vz), at = `map ${level.map} at ${look.t.toFixed(2)}`
      expect(speed, at).toBeLessThan(30)
      expect(speed, at).toBeGreaterThan(look.t < tourLong() - 3.4 ? 0.5 : 0.3)
      if (t > 0) expect(Math.hypot(vx - was[0], vy - was[1], vz - was[2]), at).toBeLessThan(1)
      was = [vx, vy, vz]
      expect(look.eyeY).toBeGreaterThan(12)
      ;[x, y, z] = [look.eyeX, look.eyeY, look.eyeZ]
      high = Math.max(high, y)
      painted = Math.max(painted, look.beat === 1 ? look.drawn : 0)
      if (look.place >= 0 && seen.at(-1) !== look.place) seen.push(look.place)
    }
    expect(high, `map ${level.map}`).toBeGreaterThan(34)
    expect(painted, `map ${level.map}`).toBe(1)
    // Only the places this level holds.
    const held = areas.filter((_, i) => placeOpen(house.guard!, i))
    expect(seen, `map ${level.map}`).toHaveLength(held.length)
    expect(house.guard!.foes.some(({ on }) => on)).toBe(false)
  }
  useMap(1)
})

it('leaves the camera alone when a place falls, and follows them all into the arch once the last one has', () => {
  const { house, stand, last } = setUp(levels[1]), g = house.guard!
  place({ house, stand })
  house.begin()
  g.wait = 999
  for (const [i, left] of [[1, 2], [2, 1], [0, 0]] as const) {
    const { lamp } = areas[i]
    g.areas[i].hold = 1
    Object.assign(g.foes[i], { on: true, hp: 99, x: lamp.x + 0.6, z: lamp.z - 0.6, way: i, leg: 1, camp: -1, goal: -1, trail: null, bite: 0.45, still: 0 })
    stand(otherX - 10, -40, 0, 0.1)
    if (left) expect([last().standing, last().look, last().struck]).toEqual([left, 0, true])
  }
  // Told as lost only once it has been seen.
  expect([g.phase, last().phase, last().look]).toEqual(['lost', 'wave', 2])
  const from = g.foes[g.through].z
  stand(otherX - 10, -40, 0, lostFor + 0.1)
  expect(from).toBeLessThan(0)
  expect(g.foes[g.through].z).toBeGreaterThan(0)
  // The others are right behind it.
  expect(g.foes.filter(({ on, z }) => on && z > -4)).toHaveLength(3)
  expect([house.look.share, last().phase]).toEqual([1, 'lost'])
  house.leave()
  expect([house.look.on, g.foes.some(({ on }) => on)]).toEqual([0, false])
})

it('tells a loss at once when its film is skipped, and only once', () => {
  const { house, stand, views } = setUp()
  place({ house, stand })
  house.begin()
  for (const place of house.guard!.areas) place.hold = 0
  stand(otherX, -5, 0, 0.1)
  expect([views.at(-1)!.phase, views.at(-1)!.look]).toEqual(['wave', 2])
  house.skip()
  expect(views.at(-1)!.phase).toBe('lost')
  stand(otherX, -5, 0, 1)
  expect(views.filter((view, i) => view?.phase === 'lost' && views[i - 1]?.phase !== 'lost')).toHaveLength(1)
})

it('tells a loss even to whoever walks off while the camera is away', () => {
  const { house, stand, views } = setUp()
  place({ house, stand })
  house.begin()
  for (const place of house.guard!.areas) place.hold = 0
  stand(otherX, -5)
  house.leave()
  expect(views.slice(-2).map((view) => view?.phase ?? null)).toEqual(['lost', null])
})

/** Plays the lesson up to a step; `x`, `z` is where the first friend goes, the good spot unless given. */
function learn(until: number, at?: { x: number; z: number }) {
  const all = setUp(), { house, stand, last } = all
  house.demo(1)
  const put = (id: 'chuoi' | 'ot', to?: { x: number; z: number }) => {
    house.pick(id)
    stand(otherX, -3)
    const { x, z } = to ?? house.guard!.hint!
    // Away from the green ring the button does nothing.
    stand(otherX - 6, -4)
    house.act()
    expect(house.guard!.carrying).toBe(id)
    if (to) putDown(house.guard!, x, z, 0)
    stand(x, z + 1.35)
    house.act()
    stand(x, z + 1.35, 0, 0.1)
  }
  const wait = (step: number, most: number) => { for (let t = 0; t < most && last().demo !== step; t += 0.1) stand(otherX - 6, -4, 0, 0.1) }
  // The banana is the one the lesson lets one take (`pointed` in GuardHud.tsx).
  if (until > 1) { house.pick('chuoi'); stand(otherX, -3) }
  if (until > 2) put('chuoi', at)
  if (until > 3) wait(4, 60)
  if (until > 4) put('ot')
  if (until > 5) { house.next(); stand(otherX, -3, 0, 2); house.next(); stand(otherX, -3, 0, 2) }
  return { ...all, wait }
}

it('the lesson: take, put, watch, put again, read, swing, and be overrun', () => {
  for (const step of [1, 2, 3, 4, 5, 6]) expect(learn(step).last().demo, `step ${step}`).toBe(step)
  const { house, stand, last } = learn(6), g = house.guard!
  // The friends look on: only the racket beats this one.
  stand(otherX - 6, -4, 0, 6)
  expect([last().demo, g.fallen]).toEqual([6, 2])
  for (let t = 0; t < 40 && last().demo === 6; t += 1 / 60) {
    const foe = g.hint
    if (foe) stand(foe.x, foe.z + 1, 0)
    else stand(otherX, -4)
    house.act()
  }
  expect(last().demo).toBe(7)
  expect(g.me.power).toBe(g.me.hero.power)
  // Nobody can hold this, and it does not take long to see.
  let long = 0
  for (; long < 40 && last().phase !== 'lost'; long += 0.1) stand(otherX - 6, -4, 0, 0.1)
  expect(long).toBeGreaterThan(5)
  expect(long).toBeLessThan(30)
  expect([last().phase, last().look, last().demo]).toEqual(['lost', 2, 7])
  // Nothing of it is kept, and the level after it is as it was.
  house.start(levels[0], mates, 1)
  expect([last().demo, last().level, last().light, last().placed]).toEqual([0, 1, levels[0].light, []])
})

it('nobody is stuck in the lesson: a friend put far from the way, or put away again', () => {
  const far = learn(3, { x: otherX - 20, z: -8 })
  far.wait(4, 70)
  expect(far.last().demo).toBe(4)
  expect(far.last().light).toBeGreaterThanOrEqual(75)
  const { house, stand, last } = learn(2)
  house.drop()
  stand(otherX, -3)
  expect(last().demo).toBe(1)
})

it('walking out of the lesson, even as it is lost, tells no loss and keeps nobody', () => {
  const { house, views } = learn(5)
  for (const place of house.guard!.areas) place.hold = 0
  house.leave()
  expect(views.at(-1)).toBeNull()
  expect(views.some((view) => view?.phase === 'lost')).toBe(false)
  expect(house.resume(1, mates)).toBe(false)
})

it('goes on when a friend is taken and put down between two frames', () => {
  const { house, stand, last } = learn(1), g = house.guard!
  house.pick('ot')
  putDown(g, otherX, -6, 0)
  stand(otherX, -3)
  expect(last().demo).toBe(3)
})

it('one lamp: on the ring, then the friend, then the zombie, and none while a button is the thing', () => {
  const at = { x: 0, z: 0 }
  expect(learn(1).house.sight(at)).toBe('night')
  const carrying = learn(2), ring = { ...carrying.house.guard!.hint! }
  expect([carrying.house.sight(at), at]).toEqual(['ring', ring])
  // Held over the ring, the ring stays lit until the friend is put down.
  carrying.stand(ring.x, ring.z + 1.35)
  expect([carrying.house.sight(at), at]).toEqual(['set', ring])
  const { house } = learn(3), post = house.guard!.posts.find(({ on }) => on)!
  expect([house.sight(at), at]).toEqual(['friend', { x: post.x, z: post.z }])
  // In the dark while the buttons are read; then the camera goes to the place, and home again.
  const told = learn(5)
  expect(told.house.sight(at)).toBe('night')
  told.house.next()
  told.stand(otherX, -18, 0, 2)
  expect([told.house.sight(at), at, told.last().demo, told.last().look, told.house.look.share]).toEqual(['place', { ...areas[0].lamp }, 5, 4, 1])
  told.house.next()
  told.stand(otherX, -18, 0, 2)
  expect([told.last().demo, told.last().look]).toEqual([6, 0])
  const hand = learn(6)
  hand.stand(otherX - 6, -4, 0, 3)
  const foe = hand.house.guard!.hint!
  expect([hand.house.sight(at), at, hand.last().spot]).toEqual(['foe', { x: foe.x, z: foe.z }, false])
  // Up to it: now the racket is the thing.
  hand.stand(foe.x, foe.z + 1.2)
  expect(hand.last().spot).toBe(true)
  house.start(levels[0], mates, 1)
  expect(house.sight(at)).toBe('none')
})

it('knows when a newcomer has walked in from the gate', () => {
  const { stand, last } = setUp()
  stand(otherX, -2)
  expect(last().yard).toBe(false)
  stand(otherX, -6)
  expect(last().yard).toBe(true)
})

it('is told where one comes in, so that the lesson never opens right at the gate', () => {
  const { house, last } = setUp()
  house.leave()
  house.start(levels[0], mates, 1)
  house.enter({ x: otherX, z: -1 })
  expect(last().yard).toBe(false)
})

it('the crowd of the lesson is watched in one shot that goes along with it to the arch, and the place is seen falling', () => {
  const { house, stand, last } = learn(6), g = house.guard!
  for (let t = 0; t < 40 && last().demo === 6; t += 1 / 60) {
    if (g.hint) stand(g.hint.x, g.hint.z + 1, 0)
    else stand(otherX, -4)
    house.act()
  }
  const at = () => { const { eyeX, eyeY, eyeZ, atX, atY, atZ } = house.look; return [eyeX, eyeY, eyeZ, atX, atY, atZ] }
  stand(otherX - 6, -4)
  expect([last().demo, last().look]).toEqual([7, 3])
  expect(house.act()).toBeNull()
  let fell = 0
  const start = at()
  let before = at(), far = 0
  for (let t = 0; t < 40 && last().phase !== 'lost'; t += 1 / 60) {
    stand(otherX - 6, -4)
    const now = at()
    far = Math.max(far, Math.hypot(...now.map((v, i) => v - before[i])))
    before = now
    if (!fell && g.phase === 'lost') fell = t
    expect(g.me.down + g.me.hero.power - g.me.power).toBe(0)
  }
  // No jump anywhere, not as the loss takes over either; from before the crowd to behind it, at the gate.
  expect(far).toBeLessThan(0.25)
  expect(start[2]).toBeGreaterThan(start[5] + 5)
  expect(before[2]).toBeLessThan(before[5] - 5)
  expect(before[5]).toBeGreaterThan(-1.5)
  expect(fell).toBeGreaterThan(6)
  expect(fell).toBeLessThan(25)
})

it('the gate is shut during the lesson and says so for a moment, and open in the game', () => {
  const { house, stand, last } = learn(3)
  expect([house.closed(), last().shut]).toEqual([true, false])
  house.bump()
  expect([last().shut, last().demo]).toEqual([true, 3])
  stand(otherX, -3, 0, 3)
  expect(last().shut).toBe(false)
  house.start(levels[0], mates, 1)
  expect(house.closed()).toBe(false)
})

it('the first blow turns to the zombie, whichever way one faces', () => {
  const { house, stand, last } = learn(6), g = house.guard!
  for (let t = 0; t < 40 && last().demo === 6; t += 1 / 60) {
    // Always with the back to it.
    if (g.hint) stand(g.hint.x, g.hint.z + 1, Math.PI)
    else stand(otherX, -4)
    house.act()
  }
  expect(last().demo).toBe(7)
})

it('has every level laid out still to be toured, but not the one that was left waiting', () => {
  const { house, last } = setUp()
  house.welcome()
  house.skip()
  house.leave()
  expect(house.resume(levels[0].id, mates)).toBe(true)
  house.enter()
  expect(last().toured).toBe(true)
  // The next level of the same map is a map of its own.
  house.start(levels[1], mates, 1)
  expect([levels[1].map, last().toured]).toEqual([levels[0].map, false])
  house.welcome()
  house.skip()
  // And the same level again, chosen or after a loss.
  house.start(levels[1], mates, 1)
  expect(last().toured).toBe(false)
})

it('flies past the places row by row towards the gate, each row from left to right', () => {
  for (const level of levels.filter(({ free }) => !free).concat(levels.filter(({ broken }) => broken))) {
    const { house, stand } = setUp(level), seen: number[] = []
    house.welcome()
    for (let t = 0; t < tourLong(); t += 0.1) {
      stand(otherX, -5, 0, 0.1)
      if (house.look.place >= 0 && seen.at(-1) !== house.look.place) seen.push(house.look.place)
    }
    const at = seen.map((i) => areas[i].lamp)
    expect(seen.length).toBeGreaterThan(0)
    for (let i = 1; i < at.length; i++) {
      // Either farther down towards the gate, or to the right in the same row.
      const lower = at[i].z - at[i - 1].z > 3, rightward = Math.abs(at[i].z - at[i - 1].z) <= 3 && at[i].x > at[i - 1].x
      expect([level.id, lower || rightward]).toEqual([level.id, true])
    }
  }
})

it('turns the walker to whoever is nearest until the blow lands, and no longer', () => {
  const { house, stand } = setUp()
  place({ house, stand })
  const me = { x: otherX, z: -22, yaw: 0 }, g = house.guard!
  Object.assign(g, { phase: 'wave', wait: 999 })
  Object.assign(g.foes[0], { on: true, hp: 9, x: otherX, z: -21, still: 99, safe: 0, rise: 0 })
  house.step(1 / 60, me)
  expect(me.yaw).toBe(0)
  house.act()
  for (let t = 0; t < 0.2; t += 1 / 60) house.step(1 / 60, me)
  expect(Math.abs(me.yaw)).toBeGreaterThan(3)
  expect(g.foes[0].hp).toBeLessThan(9)
  me.yaw = 1
  house.step(1 / 60, me)
  expect(me.yaw).toBe(1)
})
