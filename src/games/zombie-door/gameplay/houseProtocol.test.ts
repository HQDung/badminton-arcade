import { expect, it } from 'vitest'
import { bigCrews, crews, forMany, share } from './forMany'
import { armsLength, createGuard, goodSpot, holdField, join, pick, pour, putDown, ring, useField, type Guard, type Mate } from './guard'
import { stepGuard } from './guard.hot'
import { parseHouseCommand } from './houseProtocol'
import { readState, writeState } from './houseState'
import { levels } from './levels'

const guest = { token: 'a'.repeat(64), mates: [{ id: 'duaHau', hearts: 2 }], open: 3 }
const read = (value: object) => parseHouseCommand(JSON.stringify(value))

it('reads whoever comes in, and refuses what cannot be', () => {
  expect(read({ type: 'house_create', name: ' Linh ', ...guest })).toMatchObject({ type: 'house_create', name: 'Linh', open: 3, mates: guest.mates })
  expect(read({ type: 'house_join', code: 'abc123', ...guest })).toMatchObject({ code: 'ABC123' })
  for (const bad of [{ token: 'x' }, { open: 0 }, { open: 99 }, { mates: [{ id: 'nobody', hearts: 1 }] }, { mates: [{ id: 'duaHau', hearts: 4 }] }, { mates: [guest.mates[0], guest.mates[0]] }, { mates: 'all' }])
    expect(read({ type: 'house_create', ...guest, ...bad })).toBeNull()
  expect(read({ type: 'house_join', ...guest, code: 'AB' })).toBeNull()
})
it('reads a place and a deed only when they are whole', () => {
  expect(read({ type: 'house_pose', round: 1, at: 0, x: 1, z: 2, yaw: 0 })).toEqual({ type: 'house_pose', round: 1, at: 0, x: 1, z: 2, yaw: 0 })
  expect(read({ type: 'house_pose', round: 1, at: 0, x: null, z: 2, yaw: 0 })).toBeNull()
  expect(read({ type: 'house_do', round: 1, seq: 1, what: 'pick' })).toBeNull()
  expect(read({ type: 'house_do', round: 1, seq: 1, what: 'win' })).toBeNull()
  expect(parseHouseCommand(JSON.stringify({ type: 'house_ready', ready: true, more: 'x'.repeat(1100) }))).toBeNull()
  expect(parseHouseCommand('{')).toBeNull()
})
it('sends a bigger and closer crowd against more people, and the very same level to one', () => {
  expect(forMany(levels[0], 1)).toBe(levels[0])
  expect([2, 3, 4].map((people) => forMany(levels[0], people).crowd.size)).toEqual([16, 20, 24])
  expect(forMany({ ...levels[0], crowd: { size: 24, tough: 6 } }, 2).crowd.tough).toBe(8)
  expect(forMany(levels[0], 2).gap).toBeLessThan(levels[0].gap)
})
it('from the second level on brings a bigger crowd, more light and a hardness of its own for every number of people', () => {
  for (const level of levels.slice(1)) for (const people of [2, 3, 4]) {
    const many = forMany(level, people), [size, before] = [many, level].map(({ crowd }) => Object.values(crowd).reduce((a, b) => a + b, 0)), hard = crews[level.id][people - 2]
    expect(size, `level ${level.id} for ${people}`).toBeGreaterThanOrEqual(before)
    expect(many.gap).toBeLessThanOrEqual(level.gap)
    expect(many.light).toBe(level.light + (people - 1) * share)
    expect(many.weary).toBeCloseTo(level.weary! * hard)
    expect(many.crowd.boss).toBe(level.crowd.boss)
  }
  // From the fifth on a hardness of its own as well, with no further way or place.
  for (const level of levels.slice(1)) {
    const hard = [4, 5, 6, 7, 8].map((people) => forMany(level, people).weary! / level.weary!), [five, six, eight] = bigCrews[level.id]
    expect(hard[2]).toBeCloseTo(six)
    expect(hard[4]).toBeCloseTo(eight)
    expect(hard[1]).toBeCloseTo(five)
    expect(hard[3]).toBeCloseTo((six + eight) / 2)
    expect(forMany(level, 8).extra).toBe(1)
  }
})
it('says all of every map in few bytes, with what several people did there', () => {
  for (const { id, map } of levels) {
    const g = together(id, 4), copy = together(id, 4), field = holdField()
    if (map === 3) g.pads.push({ x: 392, z: -40 })
    if (map === 4) g.lit[1] = true
    if (map === 2) { ring(g); pour(g) }
    if (g.nests.length) g.nests[0] = 2
    if (g.lanterns.length) Object.assign(g.people[2], { bearing: 1 })
    ring(g)
    if (g.culms.length) g.culms[0] = 0
    const sizes: number[] = []
    for (let i = 0; i < 400 && g.phase === 'wave'; i++) {
      useField(field)
      stepGuard(g, 0.05)
      Object.assign(field, holdField())
      if (i % 10) continue
      const text = JSON.stringify(writeState(g, heard(g), 1, i))
      sizes.push(text.length)
      readState(copy, JSON.parse(text), 3)
      expect(copy.foes.filter(({ on }) => on)).toHaveLength(g.foes.filter(({ on }) => on).length)
      expect([copy.pads, copy.lit, copy.nests, copy.broth.full, copy.people[2].bearing], `level ${id}`).toEqual([g.pads, g.lit, g.nests, g.broth.full, g.people[2].bearing])
      copy.culms.forEach((fallen, k) => expect(fallen).toBeCloseTo(g.culms[k], 1))
    }
    expect(Math.max(...sizes), `level ${id}`).toBeLessThan(3072)
  }
})

const mates: Mate[] = [{ id: 'duaHau', hearts: 2, lent: false }, { id: 'ot', hearts: 1, lent: false }, { id: 'chuoi', hearts: 1, lent: false }]
function together(level: number, people: number) {
  const g = createGuard(forMany({ ...levels[level - 1], light: 1500 }, people), mates, 11)
  while (g.people.length < people) join(g, mates)
  return g
}
const heard = (g: Guard) => g.people.map(() => ({ at: 1, seq: 1 }))
it('says all of a fight, so that a phone draws the same, in less than two kilobytes', () => {
  const g = together(3, 4), copy = together(3, 4), at = goodSpot(g)!
  for (let i = 0; i < 14; i++) {
    g.me = g.people[i % 4]
    pick(g, mates[i % 3].id)
    putDown(g, at.x + (i % 5 - 2) * 1.6, at.z - Math.floor(i / 5) * 1.6 - armsLength, 0)
  }
  ring(g)
  const field = holdField(), sizes: number[] = []
  for (let i = 1; i <= 1400 && g.phase === 'wave'; i++) {
    useField(field)
    stepGuard(g, 0.05)
    if (i % 2) continue
    const text = JSON.stringify(writeState(g, heard(g), 1, i))
    sizes.push(text.length)
    readState(copy, JSON.parse(text), 0)
    const seen = (one: Guard) => ({
      phase: one.phase, light: one.light, sent: one.sent, fallen: one.fallen, areas: one.areas.map(({ hold }) => hold),
      foes: one.foes.map((foe) => foe.on ? [foe.kind, foe.x.toFixed(1), foe.hp > 0, foe.still > 0, foe.armor > 0] : null),
      posts: one.posts.flatMap((post) => post.on ? [[post.id, post.by, post.hearts, post.asleep, post.x.toFixed(1)]] : []),
      shots: one.shots.filter(({ on }) => on).length, drops: one.drops.filter(({ on }) => on).length,
    })
    const near = (text: string) => text.replace(/-?\d+\.\d/g, (n) => String(Math.round(Number(n))))
    if (i % 100 === 0) expect(near(JSON.stringify(seen(copy))).length).toBe(near(JSON.stringify(seen(g))).length)
    expect(seen(copy).areas).toEqual(seen(g).areas)
    expect(seen(copy).foes.map((foe) => foe?.[0])).toEqual(seen(g).foes.map((foe) => foe?.[0]))
    expect([seen(copy).light, seen(copy).shots, seen(copy).drops, seen(copy).phase]).toEqual([seen(g).light, seen(g).shots, seen(g).drops, seen(g).phase])
  }
  sizes.sort((a, b) => a - b)
  console.info(`snapshot bytes: median ${sizes[sizes.length >> 1]}, most ${sizes.at(-1)}, seen ${sizes.length}`)
  expect(sizes[sizes.length >> 1]).toBeLessThan(2048)
})
