import { atHome } from './guard'
// The levels that are open so far, and who may come along to guard the house.
import { chapterOfFriend, fighterOf, friends, heartsOf, type FighterId, type FriendsSave } from '../../../friends'
import { skills } from './skills'
import type { Level, Mate } from './guard'

/** Light it takes to put a friend down. */
export const prices = Object.fromEntries(Object.entries(skills).map(([id, { price }]) => [id, price])) as Record<FighterId, number>

/** `light` to begin with, seconds between two zombies, and the waves with how many of each are strong. */
export const levels: readonly Level[] = [
  { id: 1, map: 1, ways: [0], light: 475, gap: 2.4, lotus: 4, waves: [{ size: 4, tough: 0 }, { size: 6, tough: 0 }, { size: 8, tough: 0 }] },
  { id: 2, map: 1, ways: [0, 1], light: 400, gap: 2, lotus: 5, waves: [{ size: 6, tough: 0 }, { size: 8, tough: 0 }, { size: 10, tough: 0 }] },
  { id: 3, map: 1, ways: [0, 1, 2], light: 350, gap: 1.7, lotus: 6, waves: [{ size: 8, tough: 2 }, { size: 10, tough: 3 }, { size: 12, tough: 4 }] },
  // Map 2, the pho street: hats first, buckets later, the side alley from level 5.
  { id: 4, map: 2, ways: [0, 1], light: 425, gap: 2, lotus: 5, waves: [{ size: 6, tough: 0 }, { size: 8, tough: 0, hat: 3 }, { size: 10, tough: 0, hat: 4 }] },
  { id: 5, map: 2, ways: [0, 1, 2], light: 425, gap: 1.9, lotus: 5, waves: [{ size: 8, tough: 0, hat: 3 }, { size: 10, tough: 1, hat: 4 }, { size: 12, tough: 2, hat: 5 }] },
  { id: 6, map: 2, ways: [0, 1, 2], light: 425, gap: 1.8, lotus: 6, waves: [{ size: 8, tough: 0, bucket: 2 }, { size: 10, tough: 1, hat: 3, bucket: 2 }, { size: 12, tough: 2, hat: 3, bucket: 3 }] },
  { id: 7, map: 2, ways: [0, 1, 2], light: 400, gap: 1.6, lotus: 6, waves: [{ size: 10, tough: 2, hat: 3 }, { size: 12, tough: 3, hat: 3, bucket: 3 }, { size: 14, tough: 3, hat: 4, bucket: 4 }] },
  { id: 8, map: 2, ways: [0, 1, 2], light: 400, gap: 1.5, lotus: 6, waves: [{ size: 10, tough: 2, hat: 3, bucket: 2 }, { size: 14, tough: 4, hat: 4, bucket: 3 }, { size: 16, tough: 5, hat: 4, bucket: 5 }] },
  // Map 3, the flooded park: runners, and a lake that takes friends only on lily pads.
  { id: 9, map: 3, ways: [0, 2], light: 475, gap: 1.9, lotus: 5, waves: [{ size: 8, tough: 0, fast: 2 }, { size: 10, tough: 1, fast: 3 }, { size: 12, tough: 2, fast: 4 }] },
  { id: 10, map: 3, ways: [0, 1, 2], light: 475, gap: 1.8, lotus: 5, waves: [{ size: 8, tough: 1, fast: 3 }, { size: 12, tough: 2, fast: 4, hat: 2 }, { size: 14, tough: 2, fast: 6 }] },
  { id: 11, map: 3, ways: [0, 1, 2], light: 425, gap: 1.6, lotus: 6, waves: [{ size: 10, tough: 2, fast: 4 }, { size: 12, tough: 2, fast: 4, bucket: 2 }, { size: 16, tough: 3, fast: 6, hat: 3 }] },
  { id: 12, map: 3, ways: [0, 1, 2], light: 425, gap: 1.5, lotus: 6, waves: [{ size: 12, tough: 3, fast: 4 }, { size: 14, tough: 3, fast: 6, bucket: 3 }, { size: 18, tough: 4, fast: 8, bucket: 3 }] },
  // Map 4, the cemetery island: they come from three sides, unseen until there is light.
  { id: 13, map: 4, ways: [0, 2], light: 475, gap: 2.1, lotus: 5, waves: [{ size: 6, tough: 0 }, { size: 8, tough: 1 }, { size: 10, tough: 2 }] },
  { id: 14, map: 4, ways: [0, 1, 2], light: 475, gap: 2, lotus: 5, waves: [{ size: 8, tough: 1 }, { size: 10, tough: 2, hat: 3 }, { size: 12, tough: 3, fast: 3 }] },
  { id: 15, map: 4, ways: [0, 1, 2], light: 425, gap: 1.8, lotus: 6, waves: [{ size: 10, tough: 2, hat: 3 }, { size: 12, tough: 3, bucket: 3 }, { size: 14, tough: 3, fast: 4, bucket: 2 }] },
  { id: 16, map: 4, ways: [0, 1, 2], light: 425, gap: 1.7, lotus: 6, waves: [{ size: 12, tough: 3, fast: 3 }, { size: 14, tough: 4, hat: 3, bucket: 3 }, { size: 16, tough: 5, fast: 4, bucket: 3 }] },
  // Map 5, the dry safari: big ones out of nests that may be broken, and at the very end their chief.
  { id: 17, map: 5, ways: [0, 1], light: 500, gap: 2, lotus: 5, waves: [{ size: 8, tough: 1, big: 1 }, { size: 10, tough: 2, big: 1 }, { size: 12, tough: 3, big: 2 }] },
  { id: 18, map: 5, ways: [0, 1, 2], light: 500, gap: 1.8, lotus: 6, waves: [{ size: 10, tough: 2, big: 2 }, { size: 12, tough: 3, big: 2, hat: 3 }, { size: 14, tough: 3, big: 3, fast: 3 }] },
  { id: 19, map: 5, ways: [0, 1, 2], light: 475, gap: 1.7, lotus: 6, waves: [{ size: 12, tough: 3, big: 2, bucket: 2 }, { size: 14, tough: 4, big: 3, fast: 4 }, { size: 16, tough: 4, big: 4, bucket: 3 }] },
  { id: 20, map: 5, ways: [0, 1, 2], light: 550, gap: 1.6, lotus: 6, waves: [{ size: 12, tough: 3, big: 3 }, { size: 16, tough: 5, big: 3, bucket: 4 }, { size: 16, tough: 4, big: 3, boss: 1 }] },
  // Map 6, the meadow of windmills: the wind turns between waves.
  { id: 21, map: 6, ways: [0, 2], light: 500, gap: 1.9, lotus: 5, waves: [{ size: 10, tough: 2, fast: 3 }, { size: 12, tough: 3, hat: 3 }, { size: 14, tough: 3, fast: 4, hat: 3 }] },
  { id: 22, map: 6, ways: [0, 1, 2], light: 500, gap: 1.8, lotus: 6, waves: [{ size: 12, tough: 3, big: 1 }, { size: 14, tough: 4, bucket: 3 }, { size: 16, tough: 4, fast: 6, hat: 3 }] },
  { id: 23, map: 6, ways: [0, 1, 2], light: 550, gap: 1.6, lotus: 6, waves: [{ size: 12, tough: 3, big: 2 }, { size: 16, tough: 5, bucket: 3, fast: 4 }, { size: 18, tough: 5, big: 2, hat: 4 }] },
  // Map 7, the old school yard: the bell, and they come by fours.
  { id: 24, map: 7, ways: [0, 2], light: 500, gap: 1.9, lotus: 5, waves: [{ size: 8, tough: 2 }, { size: 12, tough: 3, fast: 4 }, { size: 16, tough: 3, hat: 4 }] },
  { id: 25, map: 7, ways: [0, 1, 2], light: 550, gap: 1.8, lotus: 6, waves: [{ size: 12, tough: 3, hat: 3 }, { size: 16, tough: 4, fast: 6 }, { size: 16, tough: 4, bucket: 4 }] },
  { id: 26, map: 7, ways: [0, 1, 2], light: 550, gap: 1.7, lotus: 6, waves: [{ size: 12, tough: 4, big: 1 }, { size: 16, tough: 5, bucket: 3 }, { size: 20, tough: 5, fast: 8, big: 2 }] },
  // Map 8, the floating market: other ways open with every wave.
  { id: 27, map: 8, ways: [0, 1], light: 550, gap: 1.9, lotus: 5, waves: [{ size: 10, tough: 2, hat: 3 }, { size: 12, tough: 3, fast: 4 }, { size: 14, tough: 4, bucket: 3 }] },
  { id: 28, map: 8, ways: [0, 1], light: 550, gap: 1.7, lotus: 6, waves: [{ size: 12, tough: 3, big: 1 }, { size: 16, tough: 4, fast: 5 }, { size: 16, tough: 5, bucket: 4 }] },
  { id: 29, map: 8, ways: [0, 1, 2], light: 575, gap: 1.6, lotus: 6, waves: [{ size: 14, tough: 4, big: 2 }, { size: 16, tough: 5, bucket: 4, fast: 4 }, { size: 20, tough: 5, big: 3, fast: 6 }] },
  // Map 9, the desert: a sandstorm now and then, when friends see half as far.
  { id: 30, map: 9, ways: [0, 2], light: 525, gap: 1.9, lotus: 5, waves: [{ size: 10, tough: 2, hat: 3 }, { size: 12, tough: 3, fast: 4 }, { size: 16, tough: 4, bucket: 3 }] },
  { id: 31, map: 9, ways: [0, 1, 2], light: 550, gap: 1.7, lotus: 6, waves: [{ size: 12, tough: 3, big: 1 }, { size: 16, tough: 4, fast: 6, hat: 3 }, { size: 18, tough: 5, bucket: 4 }] },
  { id: 32, map: 9, ways: [0, 1, 2], light: 575, gap: 1.6, lotus: 6, waves: [{ size: 14, tough: 4, big: 2 }, { size: 18, tough: 5, bucket: 4, fast: 4 }, { size: 20, tough: 6, big: 3, fast: 6 }] },
]

/** The lesson before the first level (demo.hot.ts), which sends its own zombies; it has an empty map of its own and keeps nothing. */
export const demoLevel: Level = { id: 0, map: 0, ways: [0], light: 100, gap: 1, lotus: 5, waves: [{ size: 99, tough: 0 }] }
export const demoMates: readonly Mate[] = (['chuoi', 'duaHau', 'ot'] as const).map((id) => ({ id, hearts: 1, lent: true }))

const lentFirst: readonly FighterId[] = ['chuoi', 'duaHau', 'ot']
const fighters: readonly FighterId[] = ['duaHau', 'chuoi', 'ot', 'sauRieng', 'chomChom']
/** One's own friends met on this level's map or before it, three on loan for level 1, and a melon for whoever has nobody that fights. */
export function matesFor(save: FriendsSave, level: number): Mate[] {
  const map = levels.find((one) => one.id === level)?.map ?? 1, mates: Mate[] = []
  for (const friend of friends) {
    const hearts = heartsOf(save, friend.id)
    if (hearts && chapterOfFriend(friend) <= map) mates.push({ id: fighterOf(friend.id), hearts, lent: false })
  }
  for (const id of level === 1 ? lentFirst : mates.some((mate) => fighters.includes(mate.id)) ? [] : ['duaHau'] as const) if (!mates.some((mate) => mate.id === id)) mates.push({ id, hearts: 1, lent: true })
  const here = levels.find((one) => one.id === level) ?? levels[0]
  return mates.sort((a, b) => Number(atHome(b.id, here)) - Number(atHome(a.id, here)))
}
