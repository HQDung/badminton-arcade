import { expect, it } from 'vitest'
import { areaMost, biteAfterWin, cureOne, readBite, rollBite, writeBite, type Mortal } from './bitten'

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
  const bite = { level: 1, who: ['a', 'b'] }
  expect(cureOne(bite, 'zz')).toBe(bite)
  expect(cureOne(bite, 'a')).toEqual({ level: 1, who: ['b'] })
  expect(cureOne({ level: 1, who: ['b'] }, 'b')).toBeNull()
  expect(cureOne(null, 'b')).toBeNull()
})

it('is over once the lost level is held, not an earlier one', () => {
  const bite = { level: 2, who: ['a'] }
  expect(biteAfterWin(bite, 1)).toBe(bite)
  expect(biteAfterWin(bite, 2)).toBeNull()
  expect(biteAfterWin(bite, 3)).toBeNull()
})

it('is kept between visits, and a broken save bites nobody', () => {
  const bite = { level: 3, who: ['street1', 'park4'] }
  expect(readBite(writeBite(bite), folk)).toEqual(bite)
  expect(readBite(writeBite(null), folk)).toBeNull()
  expect(readBite('{"level":3,"who":["street1","gone",7]}', folk)).toEqual({ level: 3, who: ['street1'] })
  for (const raw of [null, undefined, '', '{', 'null', '[]', '{"level":0,"who":["street1"]}', '{"level":1,"who":"x"}', '{"level":1,"who":["gone"]}']) expect(readBite(raw, folk)).toBeNull()
})

it('always bites somebody, not only a few ducks', () => {
  const town = folk.map((one) => ({ ...one, beast: one.beast || one.area === 'plaza' }))
  for (let i = 1; i < 300; i++) {
    const { who } = rollBite(1, town, dice(i * 9973331 % 2147483647))
    expect(who.some((id) => !town.find((one) => one.id === id)!.beast)).toBe(true)
    expect(new Set(who.map(areaOf)).size).toBeLessThanOrEqual(areaMost)
  }
})
