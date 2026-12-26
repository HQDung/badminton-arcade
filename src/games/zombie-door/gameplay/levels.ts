// The levels that are open so far, and who may come along to hold the door.
import { heartsOf, plantFriend, type FriendsSave, type ParkPlantId } from '../../../friends'
import type { LevelRules, TeamPlant } from './battle'

export const teamSize = 4

const waves = (...sizes: (readonly [size: number, tough: number])[]) => sizes.map(([size, tough]) => ({ size, tough }))

export const levels: readonly LevelRules[] = [
  { id: 1, gap: 5, waves: waves([5, 0], [8, 0], [12, 0]) },
  { id: 2, gap: 3.4, waves: waves([8, 0], [13, 0], [18, 0]) },
  { id: 3, gap: 2.8, waves: waves([10, 2], [16, 4], [22, 7]) },
]

// The picked plants that are friends, and a lent melon for whoever would have
// nothing to throw.
export function teamFor(save: FriendsSave, picked: readonly ParkPlantId[]): TeamPlant[] {
  const team: TeamPlant[] = []
  for (const id of new Set(picked)) {
    const hearts = heartsOf(save, plantFriend(id))
    if (hearts && team.length < teamSize) team.push({ id, hearts })
  }
  if (!team.some(({ id }) => id !== 'sen')) team.push({ id: 'duaHau', hearts: 1 })
  return team
}
