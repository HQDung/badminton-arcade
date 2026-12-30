import { expect, it } from 'vitest'
import { areaMost, biteAfterWin, cureOne, flood, readBites, rollBite, writeBites, type Mortal, floodTogether, seeded } from './bitten'
import { cityFolk } from './cityFolk'

const folk: Mortal[] = (['street', 'square', 'park', 'lane', 'plaza'] as const).flatMap((area) =>
  Array.from({ length: 5 }, (_, i) => ({ id: `${area}${i}`, area, beast: i > 2 })))
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const areaOf = (id: string) => folk.find((one) => one.id === id)!.area

it('bites other people and animals, in other places and numbers, each time', () => {
  const rolls = Array.from({ length: 200 }, (_, i) => rollBite(2, folk, dice((i + 1) * 9973331 % 2147483647)))
  const lists = new Set(rolls.map((bite) => bite.who.slice().sort().join()))
  expect(lists.size).toBeGreaterThan(150)
  expect(new Set(rolls.map((bite) => bite.who.length)).size).toBeGreaterThan(4)
  expect(new Set(rolls.flatMap((bite) => bite.who)).size).toBe(folk.length)
  for (const { who, level } of rolls) {
    const areas = new Set(who.map(areaOf))
    expect(level).toBe(2)
    expect(areas.size).toBeGreaterThan(0)
    expect(areas.size).toBeLessThanOrEqual(areaMost)
    expect(new Set(who).size).toBe(who.length)
  }
  // Both kinds get bitten, people and animals.
  expect(rolls.some(({ who }) => who.some((id) => Number(id.at(-1)) > 2))).toBe(true)
  expect(rolls.some(({ who }) => who.some((id) => Number(id.at(-1)) < 3))).toBe(true)
})

it('cures one at a time, and is over with the last', () => {
  const bites = [{ level: 1, who: ['a', 'b'] }, { level: 2, who: ['c'] }]
  expect(cureOne(bites, 'zz')).toBe(bites)
  expect(cureOne(bites, 'a')).toEqual([{ level: 1, who: ['b'] }, { level: 2, who: ['c'] }])
  expect(cureOne(bites, 'c')).toEqual([{ level: 1, who: ['a', 'b'] }])
})

it('is over only once the lost level itself is held', () => {
  const bites = [{ level: 2, who: ['a'] }, { level: 3, who: ['b'] }]
  expect(biteAfterWin(bites, 1)).toBe(bites)
  expect(biteAfterWin(bites, 3)).toEqual([{ level: 2, who: ['a'] }])
  expect(biteAfterWin(bites, 2)).toEqual([{ level: 3, who: ['b'] }])
})

it('leaves the bitten of another level as they are when a level is lost', () => {
  for (let i = 1; i < 300; i++) {
    const random = dice(i * 9973331 % 2147483647)
    let bites = flood([], 3, folk, random)
    const third = bites[0].who
    bites = flood(bites, 1, folk, random)
    bites = flood(bites, 2, folk, random)
    expect(bites.map((bite) => bite.level)).toEqual([3, 1, 2])
    expect(bites[0].who).toEqual(expect.arrayContaining(third.filter((id) => !bites[1].who.includes(id) && !bites[2].who.includes(id))))
    const all = bites.flatMap((bite) => bite.who)
    expect(new Set(all).size).toBe(all.length)
    // Never the whole map, however many levels are lost.
    expect(new Set(all.map(areaOf)).size).toBeLessThanOrEqual(areaMost)
    expect(bites[2].who.length).toBeGreaterThan(0)
  }
  // The same level lost again bites others.
  expect(flood([{ level: 1, who: ['street0'] }], 1, folk, dice(9973331)).map((bite) => bite.level)).toEqual([1])
})

it('is kept between visits, and a broken save bites nobody', () => {
  const bites = [{ level: 3, who: ['street1', 'park4'] }, { level: 1, who: ['lane1'] }]
  expect(readBites(writeBites(bites), folk)).toEqual(bites)
  expect(readBites(writeBites([]), folk)).toEqual([])
  for (const raw of [undefined, null, '', '{', '7', '{}', '[1,null]', '[{"level":0,"who":["street1"]}]', '[{"level":1,"who":["nobody"]}]', '[{"level":1,"who":"street1"}]']) expect(readBites(raw, folk), String(raw)).toEqual([])
  // One broken entry does not take the others along, and nobody is bitten twice.
  expect(readBites('[7,{"level":2,"who":["park1","x"]},{"level":1,"who":["park1","park2"]}]', folk)).toEqual([{ level: 2, who: ['park1'] }, { level: 1, who: ['park2'] }])
})

it('always bites somebody, not only a few ducks', () => {
  const town = folk.map((one) => ({ ...one, beast: one.beast || one.area === 'plaza' }))
  for (let i = 1; i < 300; i++) {
    const { who } = rollBite(1, town, dice(i * 9973331 % 2147483647))
    expect(who.some((id) => !town.find((one) => one.id === id)!.beast)).toBe(true)
    expect(new Set(who.map(areaOf)).size).toBeLessThanOrEqual(areaMost)
  }
})

it('leaves a city full of zombies after a loss, but never all of it', () => {
  for (let i = 1; i < 300; i++) {
    const { who } = flood([], 1, cityFolk, dice(i * 9973331 % 2147483647))[0]
    expect(who.length).toBeGreaterThanOrEqual(20)
    expect(who.length).toBeLessThan(cityFolk.length * 0.85)
  }
})

it('costs every city of a room the same, each as far as it can bear', () => {
  for (let seed = 1; seed < 200; seed++) {
    const { who } = rollBite(3, cityFolk, seeded(seed))
    expect(rollBite(3, cityFolk, seeded(seed)).who).toEqual(who)
    // A city with nobody ill keeps them all, under the level that is that player's own.
    expect(new Set(floodTogether([], who, 1, cityFolk)[0].who)).toEqual(new Set(who))
    // One that has some already never has more than the map may bear, nor anybody twice, and forgets nobody else.
    const before = flood([], 2, cityFolk, seeded(seed + 1000)), after = floodTogether(before, who, 3, cityFolk), ill = after.flatMap((bite) => bite.who)
    expect(after[0]).toEqual(before[0])
    expect(new Set(ill).size).toBe(ill.length)
    expect(new Set(cityFolk.filter(({ id }) => ill.includes(id)).map(({ area }) => area)).size).toBeLessThanOrEqual(areaMost)
  }
})
