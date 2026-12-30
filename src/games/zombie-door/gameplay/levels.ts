import { atHome } from './guard'
// The levels that are open so far, and who may come along to guard the house.
import { chapterOfFriend, fighterOf, friends, heartsOf, type FighterId, type FriendsSave } from '../../../friends'
import { skills } from './skills'
import type { Level, Mate } from './guard'

/** Light it takes to put a friend down. */
export const prices = Object.fromEntries(Object.entries(skills).map(([id, { price }]) => [id, price])) as Record<FighterId, number>

/** `light` to begin with, seconds between two zombies, how often they come all at once, and the crowd with how many of each kind are in it.
 *  A level is one round: they trickle in, rush, and leave a breath before it begins again (`pace` in guard.ts).
 *  Every map has three levels (owner, 2026-12-30), so the last one of map n is 3n. The first has the fewest ways, the second all of them, and the last none (`free`). */
export const levels: readonly Level[] = [
  { id: 1, map: 1, ways: [0], light: 475, gap: 2.4, lotus: 4, rushes: 1, crowd: { size: 12, tough: 0 } },
  { id: 2, map: 1, ways: [0, 1, 2], light: 400, gap: 2, lotus: 5, rushes: 2, crowd: { size: 16, tough: 0 } },
  { id: 3, map: 1, ways: [0, 1, 2], free: true, broken: true, light: 350, gap: 1.7, lotus: 6, rushes: 3, crowd: { size: 24, tough: 6 } },
  // Map 2, the pho street: hats first, then buckets out of all three alleys, and holes in the end.
  { id: 4, map: 2, ways: [0, 1], light: 425, gap: 2, lotus: 5, rushes: 2, crowd: { size: 16, tough: 0, hat: 4 } },
  { id: 5, map: 2, ways: [0, 1, 2], light: 425, gap: 1.8, lotus: 6, rushes: 3, crowd: { size: 30, tough: 5, hat: 5, bucket: 8 } },
  { id: 6, map: 2, ways: [0, 1, 2], free: true, holes: true, light: 400, gap: 1.5, lotus: 6, rushes: 4, crowd: { size: 40, tough: 9, hat: 9, bucket: 9 } },
  // Map 3, the flooded park: runners, and a lake that takes friends only on lily pads.
  { id: 7, map: 3, ways: [0, 2], light: 475, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 20, tough: 2, fast: 6 } },
  { id: 8, map: 3, ways: [0, 1, 2], light: 475, gap: 1.7, lotus: 6, rushes: 3, crowd: { size: 24, tough: 5, fast: 10, hat: 3 } },
  // The dam has burst: after each rush but the last the water comes nearer (flood.ts).
  { id: 9, map: 3, ways: [0, 1, 2], free: true, dam: true, light: 425, gap: 1.5, lotus: 6, rushes: 4, crowd: { size: 44, tough: 10, fast: 14, bucket: 6 } },
  // Map 4, the cemetery island: they come from three sides, unseen until there is light.
  { id: 10, map: 4, ways: [0, 2], light: 475, gap: 2.1, lotus: 5, rushes: 2, crowd: { size: 16, tough: 2 } },
  { id: 11, map: 4, ways: [0, 1, 2], light: 425, gap: 1.8, lotus: 6, rushes: 3, crowd: { size: 24, tough: 5, fast: 4, hat: 3, bucket: 2 } },
  { id: 12, map: 4, ways: [0, 1, 2], free: true, light: 425, gap: 1.7, lotus: 6, rushes: 4, crowd: { size: 34, tough: 8, fast: 7, bucket: 3 } },
  // Map 5, the dry safari: big ones out of nests that may be broken, and at the very end their chief.
  { id: 13, map: 5, ways: [0, 1], light: 500, gap: 2, lotus: 5, rushes: 2, crowd: { size: 20, tough: 4, big: 3 } },
  { id: 14, map: 5, ways: [0, 1, 2], light: 500, gap: 1.8, lotus: 6, rushes: 3, crowd: { size: 24, tough: 5, fast: 3, big: 5 } },
  { id: 15, map: 5, ways: [0, 1, 2], free: true, light: 550, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 34, tough: 7, big: 6, boss: 1 } },
  // Map 6, the meadow of windmills: the wind turns after every rush.
  { id: 16, map: 6, ways: [0, 2], light: 500, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 24, tough: 5, fast: 7, hat: 3 } },
  { id: 17, map: 6, ways: [0, 1, 2], light: 550, gap: 1.9, lotus: 6, rushes: 3, crowd: { size: 24, tough: 7, fast: 6, hat: 3, big: 1 } },
  { id: 18, map: 6, ways: [0, 1, 2], free: true, light: 550, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 36, tough: 8, hat: 4, big: 4 } },
  // Map 7, the old school yard: the bell, and they come by fours.
  { id: 19, map: 7, ways: [0, 2], light: 500, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 24, tough: 5, hat: 4 } },
  { id: 20, map: 7, ways: [0, 1, 2], light: 575, gap: 2, lotus: 6, rushes: 2, crowd: { size: 22, tough: 7, hat: 3, bucket: 4 } },
  { id: 21, map: 7, ways: [0, 1, 2], free: true, light: 550, gap: 1.7, lotus: 6, rushes: 4, crowd: { size: 38, tough: 9, fast: 8, big: 3 } },
  // Map 8, the floating market: other ways open after every rush.
  { id: 22, map: 8, ways: [0, 1], light: 550, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 24, tough: 6, hat: 3, bucket: 3 } },
  { id: 23, map: 8, ways: [0, 1, 2], light: 575, gap: 1.8, lotus: 6, rushes: 3, crowd: { size: 24, tough: 8, bucket: 4, big: 1 } },
  { id: 24, map: 8, ways: [0, 1, 2], free: true, light: 575, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 40, tough: 9, fast: 6, big: 5 } },
  // Map 9, the desert: a sandstorm now and then, when friends see half as far.
  { id: 25, map: 9, ways: [0, 2], light: 525, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 26, tough: 6, hat: 3, bucket: 3 } },
  { id: 26, map: 9, ways: [0, 1, 2], light: 575, gap: 1.9, lotus: 6, rushes: 2, crowd: { size: 24, tough: 8, bucket: 4, big: 1 } },
  { id: 27, map: 9, ways: [0, 1, 2], free: true, light: 575, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 42, tough: 10, fast: 6, big: 5 } },
  // Map 10, the bamboo forest: hats and buckets, and bamboo to bring down on them. In its last level the storm brings it down on everybody.
  { id: 28, map: 10, ways: [0, 2], light: 550, gap: 1.8, lotus: 5, rushes: 2, crowd: { size: 28, tough: 6, hat: 10, bucket: 3 } },
  { id: 29, map: 10, ways: [0, 1, 2], light: 575, gap: 1.6, lotus: 6, rushes: 3, crowd: { size: 31, tough: 7, hat: 9, bucket: 5 } },
  { id: 30, map: 10, ways: [0, 1, 2], free: true, windy: true, light: 575, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 40, tough: 9, hat: 8, bucket: 4, big: 2 } },
  // Map 11, the old jungle: runners, and every third one climbs down a great tree half way along. In its last level it is night.
  { id: 31, map: 11, ways: [0, 2], light: 575, gap: 1.9, lotus: 5, rushes: 2, crowd: { size: 26, tough: 5, fast: 9 } },
  { id: 32, map: 11, ways: [0, 1, 2], light: 575, gap: 1.8, lotus: 6, rushes: 3, crowd: { size: 28, tough: 7, fast: 6, bucket: 4, big: 4 } },
  { id: 33, map: 11, ways: [0, 1, 2], free: true, night: true, light: 575, gap: 1.6, lotus: 6, rushes: 4, crowd: { size: 42, tough: 10, fast: 9, big: 5 } },
]

/** The lesson before the first level (demo.hot.ts), which sends its own zombies; it has an empty map of its own and keeps nothing. */
export const demoLevel: Level = { id: 0, map: 0, ways: [0], light: 100, gap: 1, lotus: 5, rushes: 1, crowd: { size: 99, tough: 0 } }
export const demoMates: readonly Mate[] = (['chuoi', 'duaHau', 'ot'] as const).map((id) => ({ id, hearts: 1, lent: true }))

const lentFirst: readonly FighterId[] = ['chuoi', 'duaHau', 'ot']
/** One's own friends met on this level's map or before it, the melon always among them, and on level 1 the others of the first three on loan. */
export function matesFor(save: FriendsSave, level: number): Mate[] {
  const map = levels.find((one) => one.id === level)?.map ?? 1, mates: Mate[] = []
  for (const friend of friends) {
    const hearts = heartsOf(save, friend.id)
    if (hearts && chapterOfFriend(friend) <= map) mates.push({ id: fighterOf(friend.id), hearts, lent: false })
  }
  for (const id of level === 1 ? lentFirst : []) if (!mates.some((mate) => mate.id === id)) mates.push({ id, hearts: 1, lent: true })
  const here = levels.find((one) => one.id === level) ?? levels[0]
  return mates.sort((a, b) => Number(atHome(b.id, here)) - Number(atHome(a.id, here)))
}
