import { expect, it } from 'vitest'
import { emptyFriends, fighterOf, friends, chapterOfFriend } from '../../../friends'
import { aheadBy, atHome, createGuard, crowding, later, mapsAhead, pick, putDown, reachNow, reachOf, restNow, restOf } from './guard'
import { demoLevel, levels, matesFor } from './levels'
import { skillOf } from './skills'
import { otherX } from '../../../otherSide'

const holds = ['plant:sauRieng', 'plant:duoc', 'plant:mo', 'plant:bui', 'plant:duongxi', 'animal:cong', 'animal:vang', 'animal:sutu', 'ghost:giay', 'ghost:thay']
const on = (map: number) => levels.find((level) => level.map === map)!

it('brings a friend back far faster on the map it was met on', () => {
  for (const { id } of friends) {
    const fighter = fighterOf(id), home = chapterOfFriend({ id }), away = on(home + 1)
    // Maps 9 to 16 have friends in the book but no ground to fight on yet.
    if (fighter === 'sen' || !levels.some((level) => level.map === home + 1)) continue
    expect(atHome(fighter, on(home)), id).toBe(true)
    expect(atHome(fighter, away), id).toBe(false)
    expect(restOf(fighter, on(home)), id).toBeCloseTo(restOf(fighter, away) / (away.weary ?? 1) * (on(home).weary ?? 1) * 0.35 / 1.5)
  }
})

// The lotus is where the light comes from: it keeps the level's own pace.
it('leaves the lotus as it is', () => {
  expect(atHome('sen', on(1))).toBe(false)
  expect(restOf('sen', on(1))).toBe(on(1).lotus)
})

it('lists those who suit the map first', () => {
  const save = { open: true, plays: 0, watered: {}, chapter: 8, hearts: Object.fromEntries(friends.map(({ id }) => [id, 1])) } as never
  const level = on(2), order = matesFor(save, level.id).map(({ id }) => atHome(id, level) ? 99 : mapsAhead(id, level))
  expect(order).toContain(99)
  expect(order).toContain(0)
  // Then those from later maps, the latest first, and last those from earlier ones.
  expect(order).toEqual([...order].sort((a, b) => b - a))
})

it('makes a friend from a later map a twentieth quicker than those who suit the map, for every map it is ahead, without end', () => {
  const home = (map: number) => fighterOf(friends.find(({ id }) => chapterOfFriend({ id }) === map && id !== 'plant:sen' && !holds.includes(id))!.id)
  for (let map = 2; map <= 12; map++) {
    const id = home(map), level = on(1), suits = skillOf(id).rest * 0.35 * (level.weary ?? 1)
    expect(mapsAhead(id, level)).toBe(map - 1)
    expect(suits / restOf(id, level), id).toBeCloseTo(1 + later * (map - 1))
  }
  // What the list says is what it does.
  expect(aheadBy('ot', on(1))).toBe(5)
  expect(aheadBy('plant:tre', on(1))).toBe(45)
  // From the same map or an earlier one there is nothing to gain.
  expect(mapsAhead(home(2), on(2))).toBe(0)
  expect(mapsAhead(home(2), on(5))).toBe(0)
  // Neither the lotus nor the lesson knows about it.
  expect(mapsAhead('sen', on(1))).toBe(0)
  expect(mapsAhead('ot', demoLevel)).toBe(0)
})

// The smell stops them for two seconds: were it back sooner, they would never move again and the level never end.
it('keeps those who stop zombies from ever being quicker than their own rest on an earlier map', () => {
  for (const id of ['sauRieng', 'animal:cong', 'ghost:giay', 'plant:bui', 'plant:duongxi'] as const) {
    expect(restOf(id, on(1)), id).toBe(skillOf(id).rest)
    expect(aheadBy(id, on(1)), id).toBe(0)
  }
  // Where everybody is weary they gain like the others.
  expect(restOf('animal:cong', levels[11])).toBeCloseTo(skillOf('animal:cong').rest * 0.35 * levels[11].weary! / 1.1)
})

it('gives a friend on loan nothing for coming from a later map', () => {
  const lent = createGuard(on(1), matesFor(emptyFriends(), 1)), own = createGuard(on(1), [{ id: 'ot', hearts: 1, lent: false }])
  expect(restNow(lent, 'ot')).toBeCloseTo(skillOf('ot').rest * 1.5)
  expect(restNow(own, 'ot')).toBeCloseTo(skillOf('ot').rest * 0.35 / 1.05)
})

it('slows a crowd of one later friend as little as those who suit the map', () => {
  const g = createGuard({ ...on(1), light: 900 }, [{ id: 'ot', hearts: 1, lent: false }]), one = restNow(g, 'ot')
  for (const z of [-10, -12, -15]) { expect(pick(g, 'ot')).toBe(true); expect(putDown(g, otherX, z, 0)).toBe(true) }
  expect(restNow(g, 'ot')).toBeCloseTo(one * (1 + 2 * crowding.home))
})

it('lets a friend from a later map see through the sandstorm', () => {
  const g = createGuard(on(9), [])
  g.phase = 'wave'
  g.blown = 12
  expect(reachNow(g, 'plant:tre', 1)).toBe(reachOf('plant:tre', 1))
  expect(reachNow(g, 'duaHau', 1)).toBe(reachOf('duaHau', 1) / 2)
})
