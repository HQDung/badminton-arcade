import { atHome, mapsAhead } from './guard.ts'
// The levels that are open so far, and who may come along to guard the house.
import { fighterOf, friends, heartsOf, type FighterId, type FriendId, type FriendsSave } from '../../../friends.ts'
import { skills } from './skills.ts'
import type { Level, Mate } from './guard'

/** Light it takes to put a friend down. */
export const prices = Object.fromEntries(Object.entries(skills).map(([id, { price }]) => [id, price])) as Record<FighterId, number>

/** `light` to begin with, seconds between two zombies, how often they come all at once, and the crowd with how many of each kind are in it.
 *  A level is one round: they trickle in, rush, and leave a breath before it begins again (`pace` in guard.ts).
 *  Only level 1 is easy. From level 2 on it is hard for one alone and grows harder, so that friends are asked in (owner, 2026-12-30; `forMany`): less light in a drop,
 *  fewer `bites` to a place, zombies `thick` times as tough, and guardians `weary`, resting that many times as long. The numbers were measured with players that
 *  play by themselves and take only friends of that map. On 2027-01-01 the owner asked for a little less: `thick` and `weary` are 8 % lower than they were and one takes six bites
 *  instead of three, so that alone they win most of levels 2 to 12, about a third of 13 to 24 and hardly one of 25 to 30; whoever wears a skin wins far more often. Whoever changes a number measures it again, with one to four.
 *  Every map has three levels (owner, 2026-12-30), so the last one of map n is 3n. The first has the fewest ways, the second all of them, and the last none (`free`). */
export const levels: readonly Level[] = [
  { id: 1, map: 1, ways: [0], light: 475, gap: 2.4, lotus: 4, rushes: 1, crowd: { size: 12, tough: 0 } },
  { id: 2, map: 1, ways: [0, 1, 2], light: 225, drop: 10, gap: 0.9, lotus: 5, rushes: 2, bites: 3, thick: 2.58, weary: 3.22, crowd: { size: 36, tough: 22 } },
  { id: 3, map: 1, ways: [0, 1, 2], free: true, broken: true, light: 200, drop: 10, gap: 0.77, lotus: 6, rushes: 3, bites: 3, thick: 2.58, weary: 3.22, crowd: { size: 45, tough: 27 } },
  // Map 2, the pho street: hats first, then buckets out of all three alleys, and holes in the end.
  { id: 4, map: 2, ways: [0, 1], light: 275, drop: 13, gap: 1.15, lotus: 5, rushes: 2, bites: 5, thick: 1.56, weary: 2.02, crowd: { size: 26, tough: 11, hat: 6, bucket: 9 } },
  { id: 5, map: 2, ways: [0, 1, 2], light: 225, drop: 10, gap: 0.81, lotus: 6, rushes: 3, bites: 3, thick: 2.02, weary: 2.76, crowd: { size: 45, tough: 24, hat: 4, bucket: 17 } },
  { id: 6, map: 2, ways: [0, 1, 2], free: true, holes: true, light: 225, drop: 10, gap: 0.68, lotus: 6, rushes: 4, bites: 3, thick: 1.93, weary: 2.67, crowd: { size: 40, tough: 16, hat: 9, bucket: 15 } },
  // Map 3, the flooded park: runners, and a lake that takes friends only on lily pads.
  { id: 7, map: 3, ways: [0, 2], light: 250, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 3, thick: 2.58, weary: 3.59, crowd: { size: 45, tough: 14, bucket: 17, fast: 14 } },
  { id: 8, map: 3, ways: [0, 1, 2], light: 250, drop: 10, gap: 0.77, lotus: 6, rushes: 3, bites: 3, thick: 2.48, weary: 3.59, crowd: { size: 45, tough: 9, bucket: 17, fast: 19 } },
  // The dam has burst: after each rush but the last the water comes nearer (flood.ts).
  { id: 9, map: 3, ways: [0, 1, 2], free: true, dam: true, light: 225, drop: 10, gap: 0.68, lotus: 6, rushes: 4, bites: 3, thick: 2.48, weary: 3.5, crowd: { size: 45, tough: 14, bucket: 17, fast: 14 } },
  // Map 4, the cemetery island: they come from three sides, unseen until there is light.
  { id: 10, map: 4, ways: [0, 2], light: 250, drop: 10, gap: 0.95, lotus: 5, rushes: 2, bites: 3, thick: 2.39, weary: 3.4, crowd: { size: 37, tough: 20, bucket: 14 } },
  { id: 11, map: 4, ways: [0, 1, 2], light: 225, drop: 10, gap: 0.81, lotus: 6, rushes: 3, bites: 3, thick: 2.39, weary: 3.4, crowd: { size: 45, tough: 24, bucket: 17, fast: 4 } },
  { id: 12, map: 4, ways: [0, 1, 2], free: true, light: 225, drop: 10, gap: 0.77, lotus: 6, rushes: 4, bites: 3, thick: 2.76, weary: 3.96, crowd: { size: 45, tough: 19, bucket: 17, fast: 9 } },
  // Map 5, the dry safari: big ones out of nests that may be broken, and at the very end their chief.
  { id: 13, map: 5, ways: [0, 1], light: 300, drop: 12, gap: 1.1, lotus: 5, rushes: 2, bites: 4, thick: 1.66, weary: 2.12, crowd: { size: 33, tough: 9, bucket: 5, big: 12 } },
  { id: 14, map: 5, ways: [0, 1, 2], light: 325, drop: 13, gap: 1.03, lotus: 6, rushes: 3, bites: 4, thick: 1.56, weary: 2.02, crowd: { size: 39, tough: 11, bucket: 6, fast: 4, big: 13 } },
  { id: 15, map: 5, ways: [0, 1, 2], free: true, light: 325, drop: 11, gap: 0.81, lotus: 6, rushes: 4, bites: 4, thick: 1.66, weary: 2.21, crowd: { size: 45, tough: 13, bucket: 7, big: 17, boss: 1 } },
  // Map 6, the meadow of windmills: the wind turns after every rush.
  { id: 16, map: 6, ways: [0, 2], light: 275, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 4, thick: 1.75, weary: 2.39, crowd: { size: 43, tough: 4, bucket: 8, fast: 13, big: 18 } },
  { id: 17, map: 6, ways: [0, 1, 2], light: 300, drop: 10, gap: 0.85, lotus: 6, rushes: 3, bites: 3, thick: 1.93, weary: 2.58, crowd: { size: 45, tough: 7, bucket: 8, fast: 11, big: 19 } },
  { id: 18, map: 6, ways: [0, 1, 2], free: true, light: 300, drop: 10, gap: 0.72, lotus: 6, rushes: 4, bites: 3, thick: 1.93, weary: 2.58, crowd: { size: 45, tough: 14, hat: 4, bucket: 8, big: 19 } },
  // Map 7, the old school yard: the bell, and they come by fours.
  { id: 19, map: 7, ways: [0, 2], light: 275, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 3, thick: 1.93, weary: 2.58, crowd: { size: 45, tough: 14, hat: 4, bucket: 8, big: 19 } },
  { id: 20, map: 7, ways: [0, 1, 2], light: 325, drop: 10, gap: 0.9, lotus: 6, rushes: 2, bites: 3, thick: 2.02, weary: 2.67, crowd: { size: 43, tough: 13, hat: 5, bucket: 8, big: 17 } },
  { id: 21, map: 7, ways: [0, 1, 2], free: true, light: 300, drop: 10, gap: 0.77, lotus: 6, rushes: 4, bites: 3, thick: 2.12, weary: 2.94, crowd: { size: 45, tough: 9, bucket: 8, fast: 9, big: 19 } },
  // Map 8, the floating market: other ways open after every rush.
  { id: 22, map: 8, ways: [0, 1], light: 300, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 3, thick: 2.76, weary: 3.96, crowd: { size: 45, tough: 14, hat: 4, bucket: 8, big: 19 } },
  { id: 23, map: 8, ways: [0, 1, 2], light: 325, drop: 10, gap: 0.81, lotus: 6, rushes: 3, bites: 3, thick: 2.58, weary: 3.77, crowd: { size: 45, tough: 14, bucket: 8, big: 19 } },
  { id: 24, map: 8, ways: [0, 1, 2], free: true, light: 325, drop: 10, gap: 0.72, lotus: 6, rushes: 4, bites: 3, thick: 2.67, weary: 3.86, crowd: { size: 45, tough: 14, bucket: 8, fast: 4, big: 19 } },
  // Map 9, the desert: a sandstorm now and then, when friends see half as far.
  { id: 25, map: 9, ways: [0, 2], light: 300, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 3, thick: 3.22, weary: 4.78, crowd: { size: 45, tough: 14, hat: 4, bucket: 8, big: 19 } },
  { id: 26, map: 9, ways: [0, 1, 2], light: 325, drop: 10, gap: 0.85, lotus: 6, rushes: 2, bites: 3, thick: 3.22, weary: 4.78, crowd: { size: 45, tough: 14, bucket: 8, big: 19 } },
  { id: 27, map: 9, ways: [0, 1, 2], free: true, light: 325, drop: 10, gap: 0.72, lotus: 6, rushes: 4, bites: 3, thick: 3.22, weary: 4.78, crowd: { size: 45, tough: 14, bucket: 8, fast: 4, big: 19 } },
  // Map 10, the bamboo forest: hats and buckets, and bamboo to bring down on them. In its last level the storm brings it down on everybody.
  { id: 28, map: 10, ways: [0, 2], light: 300, drop: 10, gap: 0.81, lotus: 5, rushes: 2, bites: 3, thick: 2.76, weary: 3.96, crowd: { size: 45, tough: 3, hat: 16, bucket: 8, big: 18 } },
  { id: 29, map: 10, ways: [0, 1, 2], light: 325, drop: 10, gap: 0.72, lotus: 6, rushes: 3, bites: 3, thick: 2.58, weary: 3.77, crowd: { size: 45, tough: 5, hat: 13, bucket: 8, big: 19 } },
  { id: 30, map: 10, ways: [0, 1, 2], free: true, windy: true, light: 325, drop: 10, gap: 0.72, lotus: 6, rushes: 4, bites: 3, thick: 2.67, weary: 3.86, crowd: { size: 45, tough: 9, hat: 9, bucket: 8, big: 19 } },
  // Map 11, the old jungle: runners, and every third one climbs down a great tree half way along. In its last level it is night.
  { id: 31, map: 11, ways: [0, 2], light: 325, drop: 10, gap: 0.85, lotus: 5, rushes: 2, bites: 3, thick: 1.93, weary: 2.58, crowd: { size: 45, tough: 3, bucket: 8, fast: 16, big: 18 } },
  { id: 32, map: 11, ways: [0, 1, 2], light: 325, drop: 10, gap: 0.81, lotus: 6, rushes: 3, bites: 3, thick: 1.93, weary: 2.67, crowd: { size: 45, tough: 10, bucket: 8, fast: 10, big: 17 } },
  { id: 33, map: 11, ways: [0, 1, 2], free: true, night: true, light: 325, drop: 10, gap: 0.72, lotus: 6, rushes: 4, bites: 3, thick: 2.3, weary: 3.31, crowd: { size: 45, tough: 8, bucket: 8, fast: 10, big: 19 } },
]

/** The lesson before the first level (demo.hot.ts), which sends its own zombies; it has an empty map of its own and keeps nothing. */
export const demoLevel: Level = { id: 0, map: 0, ways: [0], light: 100, gap: 1, lotus: 5, rushes: 1, crowd: { size: 99, tough: 0 } }
export const demoMates: readonly Mate[] = (['chuoi', 'duaHau', 'ot'] as const).map((id) => ({ id, hearts: 1, lent: true }))

const lentFirst: readonly FighterId[] = ['chuoi', 'duaHau', 'ot']
/** All of one's own friends, those from later maps as well (owner, 2026-12-31), the melon always among them, and on level 1 the others of the first three on loan. */
export function matesFor(save: FriendsSave, level: number): Mate[] {
  return matesOf((id) => heartsOf(save, id), level)
}
/** The same from hearts alone, for a room on the server, which has nobody's save. */
export function matesOf(heartsNow: (id: FriendId) => 0 | 1 | 2 | 3, level: number): Mate[] {
  const mates: Mate[] = []
  for (const friend of friends) {
    const hearts = heartsNow(friend.id)
    if (hearts) mates.push({ id: fighterOf(friend.id), hearts, lent: false })
  }
  for (const id of level === 1 ? lentFirst : []) if (!mates.some((mate) => mate.id === id)) mates.push({ id, hearts: 1, lent: true })
  const here = levels.find((one) => one.id === level) ?? levels[0]
  // Those who suit the map, then those from later maps with the latest first, then the others.
  const rank = ({ id, lent }: Mate) => atHome(id, here) ? Infinity : lent ? 0 : mapsAhead(id, here)
  return mates.map((mate) => ({ mate, at: rank(mate) })).sort((a, b) => a.at === b.at ? 0 : b.at - a.at).map(({ mate }) => mate)
}
