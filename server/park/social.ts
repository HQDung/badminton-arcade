import type { ClubPlayerSnapshot } from '../../src/multiplayer/clubProtocol.ts'
import { PARK_INVITE_MS, type ParkCommand, type ParkEvent, type ParkAccess } from '../../src/multiplayer/park/protocol.ts'
import { Invitations, type Invitation, type ActivityAdapter } from './invitations.ts'
import { blocked, relationship, type Link, type ParkStore } from './relationships.ts'

export type ParkMember = {
  access: Omit<ParkAccess, 'token'>; profile: string; links: Link[]; busy: boolean; nextAction: number
}
export type SocialPeer = { player: ClubPlayerSnapshot; park?: ParkMember; notify: (event: ParkEvent) => void; online: boolean }

type CanInvite = (code: string, host: string, guest: string) => boolean

export class ParkSocial {
  private readonly invites = new Invitations()
  private writes: Promise<unknown> = Promise.resolve()
  readonly store: ParkStore
  private readonly activities: Partial<Record<Invitation['activity'], ActivityAdapter>>
  private readonly canInvite: Partial<Record<Invitation['activity'], CanInvite>>

  constructor(store: ParkStore, activities: Partial<Record<Invitation['activity'], ActivityAdapter>>,
    canInvite: Partial<Record<Invitation['activity'], CanInvite>> = {}) {
    this.store = store
    this.activities = activities
    this.canInvite = canInvite
  }

  async identify(access: ParkAccess): Promise<ParkMember | undefined> {
    const profile = await this.store.identify(access.token)
    if (!profile) return
    return { profile, access: { meet: access.meet }, links: await this.store.links(profile), busy: false, nextAction: 0 }
  }

  sync(self: SocialPeer, peers: SocialPeer[]) {
    if (!self.park) return
    const { profile, links } = self.park
    self.notify({ type: 'park_event', kind: 'relationships', relationships: Object.fromEntries(
      peers.flatMap(peer => peer !== self && peer.park && !blocked(links, peer.park.profile)
        ? [[peer.player.playerId, relationship(links, profile, peer.park.profile)]] : []),
    ) })
  }

  private endInvites(items: Invitation[], peers: SocialPeer[], kind: 'expired' | 'withdrawn') {
    for (const item of items)
      for (const peer of peers) if (item.from === peer.player.playerId || item.to === peer.player.playerId)
        peer.notify({ type: 'park_event', kind, invite: item.id })
  }

  leave(player: string, peers: SocialPeer[]) {
    this.endInvites(this.invites.remove(player), peers, 'withdrawn')
  }

  async command(self: SocialPeer, peers: SocialPeer[], message: ParkCommand, refresh: () => void) {
    const identity = self.park
    if (!identity) return
    const notify = (kind: ParkEvent['kind']) => self.notify({ type: 'park_event', kind })
    if (message.type === 'park_meet') { identity.access.meet = message.meet; return }
    if (message.type === 'park_busy') {
      identity.busy = message.busy
      if (message.busy) this.leave(self.player.playerId, peers)
      return
    }
    const now = Date.now()
    if (identity.nextAction > now && message.type !== 'park_reply') return notify('busy')
    identity.nextAction = now + 1200
    const answer = message.type === 'park_reply' ? this.invites.answer(message.invite, self.player.playerId) : undefined
    const other = peers.find(peer => peer.player.playerId === (message.type === 'park_action' ? message.target : answer?.from))
    if (!other?.park || !other.online || other === self || blocked(identity.links, other.park.profile) || blocked(other.park.links, identity.profile)) return notify('failed')
    if (message.type === 'park_reply') {
      if (!message.accept) {
        other.notify({ type: 'park_event', kind: 'declined', invite: answer?.id })
        return
      }
      if (identity.busy || (other.park.busy && !answer?.room)) return notify('busy')
      if (!answer || (answer.room &&
        relationship(identity.links, identity.profile, other.park.profile) !== 'friends')) return notify('failed')
      const seats = this.activities[answer.activity]?.({ host: other.park.profile, guest: identity.profile, room: answer.room })
      if (!seats) {
        other.notify({ type: 'park_event', kind: 'failed', invite: answer.id })
        return notify('failed')
      }
      identity.busy = other.park.busy = true
      other.notify(seats.host ? { type: 'park_event', kind: 'match', activity: answer.activity, code: seats.code, ticket: seats.host }
        : { type: 'park_event', kind: 'accepted', invite: answer.id })
      self.notify({ type: 'park_event', kind: 'match', activity: answer.activity, code: seats.code, ticket: seats.guest })
      return
    }
    const { action } = message
    const room = action === 'invite' ? message.room : undefined
    if (room && relationship(identity.links, identity.profile, other.park.profile) !== 'friends') return notify('failed')
    if (!room && Math.hypot(self.player.x - other.player.x, self.player.z - other.player.z) > 5) return notify('failed')
    if (action === 'invite') {
      if ((!room && identity.busy) || other.park.busy) return notify('busy')
      const activity = message.activity ?? 'badminton'
      if (!this.activities[activity] || (room && !this.canInvite[activity]?.(room, identity.profile, other.park.profile)))
        return notify('failed')
      const request = this.invites.offer(self.player.playerId, other.player.playerId, activity, room)
      if (!request) return notify('busy')
      other.notify({ type: 'park_event', kind: 'invite', activity, invite: request.id, player: self.player.name })
      setTimeout(() => this.endInvites(this.invites.expire(request.id), peers, 'expired'), PARK_INVITE_MS + 1)
      self.notify({ type: 'park_event', kind: 'invite', activity, invite: request.id })
      return
    }
    if (action !== 'wave') {
      const theirIdentity = other.park
      const write = this.writes.then(async () => {
        if (blocked(identity.links, theirIdentity.profile)) return false
        const changed = await this.store.change(identity.profile, theirIdentity.profile, action)
        const [ownLinks, theirLinks] = await Promise.all([
          this.store.links(identity.profile), this.store.links(theirIdentity.profile),
        ])
        identity.links = ownLinks
        theirIdentity.links = theirLinks
        this.sync(self, peers)
        this.sync(other, peers)
        return changed
      })
      this.writes = write.catch(() => undefined)
      const changed = await write
      if (action === 'block' && changed) {
        this.leave(self.player.playerId, peers)
        this.leave(other.player.playerId, peers)
        refresh()
      }
      if (!changed) return notify('failed')
    }
    notify(action)
    if (action !== 'block' && action !== 'report')
      other.notify({ type: 'park_event', kind: action, player: self.player.name, ...(action === 'friend' && { target: self.player.playerId }) })
  }
}
