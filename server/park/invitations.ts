import { PARK_INVITE_MS, type ParkActivity } from '../../src/multiplayer/park/protocol.ts'

export type Invitation = { id: string; from: string; to: string; expires: number; activity: ParkActivity; room?: string }
export type MatchSeats = { code: string; host?: string; guest: string }
export type ActivityAdapter = (profiles: { host: string; guest: string; room?: string }) => MatchSeats | undefined

export class Invitations {
  private pending = new Map<string, Invitation>()
  private readonly clock: () => number
  private readonly id: () => string

  constructor(clock = Date.now, id: () => string = () => crypto.randomUUID()) {
    this.clock = clock
    this.id = id
  }

  expire(id?: string) {
    const expired = [...this.pending.values()].filter(item => (!id || item.id === id) && item.expires <= this.clock())
    for (const item of expired) this.pending.delete(item.id)
    return expired
  }
  offer(from: string, to: string, activity: ParkActivity = 'badminton', room?: string) {
    if (from === to || [...this.pending.values()].some(item =>
      [item.from, item.to].some(player => player === from || player === to))) return
    const item = { id: this.id(), from, to, activity, room, expires: this.clock() + PARK_INVITE_MS }
    this.pending.set(item.id, item)
    return item
  }
  answer(id: string, to: string) {
    const item = this.pending.get(id)
    if (!item || item.to !== to || item.expires <= this.clock()) return
    this.pending.delete(id)
    return item
  }
  remove(player: string) {
    const removed = [...this.pending.values()].filter(item => item.from === player || item.to === player)
    for (const item of removed) this.pending.delete(item.id)
    return removed
  }
}
