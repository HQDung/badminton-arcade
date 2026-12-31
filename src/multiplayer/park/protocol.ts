import type { FriendshipAction, ParkRelationship } from './relationship.ts'

export const PARK_INVITE_MS = 20_000

export type ParkActivity = 'badminton' | 'race' | 'house'
/** Those one can be invited to while a room of theirs is open already. */
const rooms: readonly unknown[] = ['race', 'house']

export type ParkAccess = { token: string; meet: boolean }
export type ParkAction = FriendshipAction | 'wave' | 'block' | 'report' | 'invite'
export type ParkCommand =
  | { type: 'park_action'; action: ParkAction; target: string; activity?: ParkActivity; room?: string }
  | { type: 'park_reply'; invite: string; accept: boolean }
  | { type: 'park_busy'; busy: boolean }
  | { type: 'park_meet'; meet: boolean }
export type ParkEvent = {
  type: 'park_event'; kind: ParkAction | 'invite' | 'accepted' | 'declined' | 'expired' | 'busy' | 'match' | 'failed' | 'relationships' | 'race_friends' | 'withdrawn'
  friends?: { playerId: string; name: string }[]
  relationships?: Record<string, ParkRelationship>; player?: string; target?: string; invite?: string; code?: string; ticket?: string; activity?: ParkActivity
}

const actions: readonly string[] = ['wave', 'friend', 'accept', 'decline', 'cancel', 'unfriend', 'block', 'report', 'invite']
export function parseParkCommand(m: Record<string, unknown>): ParkCommand | null {
  if (m.type === 'park_action' && typeof m.action === 'string' && actions.includes(m.action)
    && typeof m.target === 'string' && m.target.length <= 40) {
    const activity = m.activity
    if (m.room !== undefined) {
      if (m.action === 'invite' && rooms.includes(activity) && typeof m.room === 'string' && /^[A-Z0-9]{6}$/.test(m.room))
        return { type: m.type, action: m.action, target: m.target, activity: activity as ParkActivity, room: m.room }
      return null
    }
    if (activity === undefined) return { type: m.type, action: m.action as ParkAction, target: m.target }
    if (m.action === 'invite' && (activity === 'badminton' || rooms.includes(activity)))
      return { type: m.type, action: m.action, target: m.target, activity: activity as ParkActivity }
  }
  if (m.type === 'park_reply' && typeof m.invite === 'string' && m.invite.length <= 40 && typeof m.accept === 'boolean')
    return { type: m.type, invite: m.invite, accept: m.accept }
  if (m.type === 'park_busy' && typeof m.busy === 'boolean') return { type: m.type, busy: m.busy }
  if (m.type === 'park_meet' && typeof m.meet === 'boolean') return { type: m.type, meet: m.meet }
  return null
}

export function parseParkAccess(value: unknown): ParkAccess | undefined {
  if (!value || typeof value !== 'object') return
  const { token, meet } = value as Record<string, unknown>
  if (typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
    && typeof meet === 'boolean') return { token, meet }
}

export function parkSocketUrl(path: '/ws' | '/ws/park', page = location.href) {
  const url = new URL(path, page)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.href
}
