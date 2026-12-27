export type ParkRelationship = 'none' | 'incoming' | 'outgoing' | 'friends' | 'blocked'
export type FriendshipAction = 'friend' | 'accept' | 'decline' | 'cancel' | 'unfriend'

const actions: Record<ParkRelationship, readonly FriendshipAction[]> = {
  none: ['friend'],
  incoming: ['accept', 'decline'],
  outgoing: ['cancel'],
  friends: ['unfriend'],
  blocked: [],
}

export function friendshipActions(relationship: ParkRelationship) {
  return actions[relationship]
}
