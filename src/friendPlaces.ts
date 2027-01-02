// Where one runs to for each friend of the book: the bed of a park plant, the mother tree of a
// safari plant, the middle of where an animal lives, the place a ghost comes out at. No DOM, no Babylon.
import type { FriendHome, FriendId, FriendsSave } from './friends'
import { canBefriend, chapterOfFriend, friends, heartsOf, parkPlantIds, plantFriend } from './friends'
import { spiritCast, spiritIds } from './games/cemetery/gameplay/cemeterySpirits'
import { mothers, safariPlantIds, type Mothers } from './safariFriends'
import { habitats, safariLand, safariOpen, type HabitatId } from './safariLand'
import { cityArrival, cityStops, parkPlan, type Point } from './walkmap'

export type FriendStop = 'park' | 'nghia-trang' | 'safari'
export const friendStop = (home: FriendHome): FriendStop => home === 'park' ? 'park' : home === 'cemetery' ? 'nghia-trang' : 'safari'

let trees: Mothers | undefined

/** Without a ticket the boom is down, so a friend of the safari is run to only as far as the ticket desk. */
export function friendSpot(id: FriendId): Point {
  const { home } = friends.find((friend) => friend.id === id)!
  const bed = parkPlantIds.find((plant) => plantFriend(plant) === id)
  if (bed) return { x: parkPlan.beds[bed].x, z: parkPlan.beds[bed].z - parkPlan.beds[bed].rz - 0.9 }
  if (home === 'cemetery') {
    const spirit = spiritIds.find((one) => id === `ghost:${one}`)
    // The other ghosts have no place of their own: they find whoever strolls in past the gate.
    const { x, z } = spirit ? spiritCast[spirit].home : cityStops['nghia-trang']
    return { x, z }
  }
  if (!safariOpen()) return cityArrival('safari')
  const tree = safariPlantIds.find((plant) => id === `plant:${plant}`)
  if (tree) return (trees ??= mothers(safariLand()))[tree]
  // Animals roam, but some of each kind keep near the middle of their own land.
  return landSpot(home as HabitatId)
}

/** The middle of a land of the safari picked on the map, or the ticket desk as long as the boom is down. */
export function landSpot(id: HabitatId): Point {
  if (!safariOpen()) return cityArrival('safari')
  const { x, z } = habitats.find((habitat) => habitat.id === id)!
  return { x, z }
}

/** Who is still to be befriended in each land, one at a time: the map shows their face there, and a tap on the land runs to them.
 *  Only those of the newest map that still has some: all of them at once were a muddle (owner, 2027-01-02). */
export function landFriends(save: FriendsSave): Partial<Record<HabitatId, FriendId>> {
  const missing = friends.filter(({ id, home }) => home !== 'park' && home !== 'cemetery' && !heartsOf(save, id) && canBefriend(save, id))
  const newest = Math.max(...missing.map(chapterOfFriend)), lands: Partial<Record<HabitatId, FriendId>> = {}
  for (const friend of missing) if (chapterOfFriend(friend) === newest) lands[friend.home as HabitatId] ??= friend.id
  return lands
}
