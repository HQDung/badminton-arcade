import type { FriendshipAction, ParkRelationship } from '../../src/multiplayer/park/relationship.ts'

export type Relation = 'pending' | 'friends' | 'blocked'
export type Link = { source: string; target: string; status: Relation }
export interface ParkStore {
  identify(token: string): Promise<string | null>
  links(profile: string): Promise<Link[]>
  change(source: string, target: string, action: FriendshipAction | 'block' | 'report'): Promise<boolean>
}

export function blocked(links: Link[], other: string) {
  return links.some(link => link.status === 'blocked' && (link.source === other || link.target === other))
}

export function friends(links: Link[], other: string) {
  return links.some(link => link.status === 'friends' && (link.source === other || link.target === other))
}

export function relationship(links: Link[], self: string, other: string): ParkRelationship {
  if (blocked(links, other)) return 'blocked'
  const link = links.find(item => item.source === other || item.target === other)
  if (!link) return 'none'
  if (link.status === 'friends') return 'friends'
  return link.source === self ? 'outgoing' : 'incoming'
}
