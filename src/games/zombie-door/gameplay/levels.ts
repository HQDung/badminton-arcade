// The levels that are open so far, and who may come along to guard the house.
import { heartsOf, parkPlantIds, plantFriend, type FriendsSave, type ParkPlantId } from '../../../friends'
import type { Level, Mate } from './guard'

/** Light it takes to put a friend down. */
export const prices: Record<ParkPlantId, number> = { chuoi: 25, sen: 25, duaHau: 50, chomChom: 50, ot: 75, sauRieng: 75 }

/** `light` to begin with, seconds between two zombies, and the waves with how many of each are strong. */
export const levels: readonly Level[] = [
  { id: 1, ways: [0, 3, 4], light: 150, gap: 2.4, lotus: 4, waves: [{ size: 4, tough: 0 }, { size: 6, tough: 0 }, { size: 8, tough: 0 }] },
  { id: 2, ways: [0, 1, 2, 3, 4], light: 150, gap: 2, lotus: 5, waves: [{ size: 6, tough: 0 }, { size: 8, tough: 0 }, { size: 10, tough: 0 }] },
  { id: 3, ways: [0, 1, 2, 3, 4], light: 200, gap: 1.7, lotus: 6, waves: [{ size: 8, tough: 2 }, { size: 10, tough: 3 }, { size: 12, tough: 4 }] },
]

const lentFirst: readonly ParkPlantId[] = ['chuoi', 'duaHau', 'ot']
/** One's own friends, three on loan for level 1, and a melon for whoever has nobody that fights. */
export function matesFor(save: FriendsSave, level: number): Mate[] {
  const mates: Mate[] = []
  for (const id of parkPlantIds) {
    const hearts = heartsOf(save, plantFriend(id))
    if (hearts) mates.push({ id, hearts, lent: false })
  }
  for (const id of level === 1 ? lentFirst : mates.some(({ id }) => id !== 'sen') ? [] : ['duaHau'] as const) if (!mates.some((mate) => mate.id === id)) mates.push({ id, hearts: 1, lent: true })
  return mates
}
