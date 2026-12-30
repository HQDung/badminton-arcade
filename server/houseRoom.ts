// Two to four people guard one house together. The room runs the fight; phones send where they walk and what they press.
import { nearestPost } from '../src/games/zombie-door/app/houseGuard.hot.ts'
import { heartsOf, emptyFriends, fighterOf, type FriendId } from '../src/friends.ts'
import { otherGate, settleOver } from '../src/otherSide.ts'
import { fell } from '../src/games/zombie-door/gameplay/culms.ts'
import { forMany, roomLevels } from '../src/games/zombie-door/gameplay/forMany.ts'
import {
  armsLength, createGuard, drop, floatPad, holdField, join, kindle, lift, mostPeople, needsFriend, pick, pour, pull, putDown, ring, swing, useField, type Field, type Guard,
} from '../src/games/zombie-door/gameplay/guard.ts'
import { stepGuard } from '../src/games/zombie-door/gameplay/guard.hot.ts'
import { throwsBeam, parseHouseCommand, type Brought, type HouseCommand, type HouseError, type HouseEvent, type HouseLaid } from '../src/games/zombie-door/gameplay/houseProtocol.ts'
import { writeState } from '../src/games/zombie-door/gameplay/houseState.ts'
import { setLantern, takeLantern } from '../src/games/zombie-door/gameplay/jungle.ts'
import { levels, matesOf } from '../src/games/zombie-door/gameplay/levels.ts'
import type { FighterId } from '../src/friends.ts'
import type { PvpSocket } from './roomCore.ts'
import { blocked, type ParkStore } from './park/relationships.ts'

const tickMs = 50, waveEvery = 2, calmEvery = 4
/** A phone that says nothing for this long counts as away; one whose line is cut may come back within `returnMs`. */
const quietMs = 3000, returnMs = 15_000
/** A phone says nothing while its player watches the zombies flood the city, nor while it raises a map for the first time. */
const filmMs = 120_000, loadMs = 30_000
const perSecond = 25
/** Metres a second one can run beyond the gate (lobby.ts), half as much again for a late message, and a step to spare. */
const fastest = 2.85 * 2.2 * 1.5, slack = 1

type Seat = {
  id: string; profile: string; name?: string; look?: string | null; socket?: PvpSocket; mates: Brought[]; open: number
  ready: boolean; start: boolean; reconnectUntil: number; heardAt: number; /** Has said something in this round: its map stands. */ spoke: boolean
  // Where they last were by their own word, how often the room has put them somewhere, and their last deed.
  walkedAt: number; at: number; seq: number
  budget: number; budgetAt: number
}
type Room = {
  code: string; seats: Seat[]; reserved: Map<string, { ticket: string; expires: number }>; privateMatch: boolean
  phase: 'lobby' | 'play'; round: number; level: number; tick: number
  /** Who plays this round, in the order of `guard.people`. */
  playing: Seat[]; guard?: Guard; field?: Field; laid?: HouseLaid; lost?: HouseEvent
  timer?: ReturnType<typeof setInterval>
}

const mostOpen = (open: number) => roomLevels.reduce((best, level) => level <= open ? level : best, roomLevels[0])
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1

/** Whom somebody has on a level: their own, the melon always among them, as alone. */
function matesNow(brought: readonly Brought[], level: number) {
  const hearts = new Map<FighterId, 1 | 2 | 3>(brought.map(({ id, hearts }) => [id, hearts])), first = emptyFriends()
  return matesOf((id: FriendId) => hearts.get(fighterOf(id)) ?? heartsOf(first, id), level)
}

export class HouseRoomEngine {
  private readonly rooms = new Map<string, Room>()
  private readonly sockets = new Map<PvpSocket, { room: Room; seat: Seat }>()
  private readonly pending = new WeakSet<PvpSocket>()
  private disposed = false
  private readonly store?: ParkStore

  constructor(store?: ParkStore) {
    this.store = store
  }

  private newRoom() {
    if (this.rooms.size >= 256) return
    let code: string
    do { code = crypto.randomUUID().slice(0, 6).toUpperCase() } while (this.rooms.has(code))
    const room: Room = { code, seats: [], reserved: new Map(), privateMatch: false, phase: 'lobby', round: 0, level: 1, tick: 0, playing: [] }
    this.rooms.set(code, room)
    return room
  }

  private inviteRoom(code: string, host: string, guest: string) {
    const room = this.rooms.get(code)
    if (!room || room.phase !== 'lobby' || !room.seats.some((seat) => seat.profile === host && seat.socket) || room.seats.some((seat) => seat.profile === guest)) return
    this.expireReservations(room)
    if (room.seats.length + room.reserved.size < mostPeople && !room.reserved.has(guest)) return room
  }

  canInvite(code: string, host: string, guest: string) {
    return !!this.inviteRoom(code, host, guest)
  }

  reserveParkMatch({ host, guest, room: code }: { host: string; guest: string; room?: string }) {
    const expires = Date.now() + 30_000, ticket = crypto.randomUUID()
    if (code) {
      const room = this.inviteRoom(code, host, guest)
      if (!room) return
      room.reserved.set(guest, { ticket, expires })
      for (const seat of room.seats) seat.ready = false
      this.tell(room)
      this.schedule(room)
      return { code, guest: ticket }
    }
    const room = this.newRoom()
    if (!room) return
    const hostTicket = crypto.randomUUID()
    room.privateMatch = true
    room.reserved.set(host, { ticket: hostTicket, expires })
    room.reserved.set(guest, { ticket, expires })
    this.schedule(room)
    return { code: room.code, host: hostTicket, guest: ticket }
  }

  private send(socket: PvpSocket | undefined, event: HouseEvent) {
    if (socket?.isOpen()) socket.send(JSON.stringify(event))
  }
  private fail(socket: PvpSocket, code: HouseError) {
    this.send(socket, { type: 'house_error', code })
  }
  private toAll(room: Room, event: HouseEvent) {
    const data = JSON.stringify(event)
    for (const { socket } of room.seats) if (socket?.isOpen()) socket.send(data)
  }
  private here(room: Room, seat: Seat) {
    const phase = room.guard?.phase, patience = phase === 'lost' || phase === 'won' ? filmMs : seat.spoke ? quietMs : loadMs
    return !!seat.socket && (room.phase === 'lobby' || Date.now() - seat.heardAt < patience)
  }
  private tell(room: Room) {
    this.toAll(room, {
      type: 'house_room', phase: room.phase, round: room.round, level: room.level, open: mostOpen(room.seats[0]?.open ?? 1), reserved: room.reserved.size,
      seats: room.seats.map((seat) => ({ id: seat.id, name: seat.name, look: seat.look, ready: seat.ready, start: seat.start, here: this.here(room, seat) })),
    })
  }

  /** Everything that touches the fight goes through here, for the ground it lies on is one for the whole process. Nothing in it may wait. */
  private within<T>(room: Room, what: (g: Guard) => T): T | undefined {
    if (!room.guard || !room.field) return
    useField(room.field)
    const result = what(room.guard)
    room.field = holdField()
    return result
  }
  private snapshot(room: Room) {
    this.within(room, (g) => {
      this.toAll(room, writeState(g, room.playing, room.round, room.tick))
      g.news = 0
      for (const me of g.people) me.news = 0
    })
  }

  /** Lays the level out for whoever is in the room; those who stood on the same map stand there again as far as the light goes. */
  private lay(room: Room) {
    const before = room.guard, stood = before?.posts.filter(({ on }) => on).map(({ id, hx, hz, yaw, by }) => ({ id, x: hx, z: hz, yaw, seat: room.playing[by] })) ?? []
    room.seats = room.seats.filter((seat) => seat.socket || seat.reconnectUntil > Date.now())
    room.playing = [...room.seats]
    room.round++
    room.phase = 'play'
    room.lost = undefined
    const level = levels[room.level - 1], seed = random(), people = room.playing.map(({ id, name, look, mates }) => ({ seat: id, name, look, mates: matesNow(mates, room.level) }))
    const g = room.guard = createGuard(forMany(level, people.length), people[0].mates, seed)
    for (const { mates } of people.slice(1)) join(g, mates)
    people.forEach(({ look }, i) => { g.people[i].beams = throwsBeam(look) })
    room.field = holdField()
    room.laid = { type: 'house_laid', round: room.round, level: room.level, seed, people }
    if (before?.level.map === level.map) for (const { id, x, z, yaw, seat } of stood) {
      const me = g.people[room.playing.indexOf(seat)]
      if (!me) continue
      g.me = me
      if (pick(g, id) && !putDown(g, x, z, yaw)) drop(g)
    }
    g.news = 0
    const now = Date.now()
    room.playing.forEach((seat, i) => {
      Object.assign(seat, { ready: false, start: false, walkedAt: now, at: seat.at + 1, seq: 0, heardAt: now, spoke: false })
      g.people[i].here = !!seat.socket
    })
    this.toAll(room, room.laid)
    this.tell(room)
    this.snapshot(room)
    this.schedule(room)
  }

  /** The round begins, or goes on to the next, once everybody who is here has pressed. */
  private everybody(room: Room) {
    const there = room.playing.filter((seat, i) => !room.guard?.people[i].gone && this.here(room, seat))
    return there.length > 0 && there.every((seat) => seat.start)
  }
  private onward(room: Room) {
    const g = room.guard
    if (room.phase !== 'play' || !g || !this.everybody(room)) return
    if (g.phase === 'calm') {
      if (needsFriend(g)) return
      this.within(room, () => {
        // Whoever has just been knocked over does not hold the others up.
        g.me = g.people.find((me) => me.here && !me.gone && !me.down) ?? g.me
        ring(g)
      })
      for (const seat of room.playing) seat.start = false
      this.tell(room)
      this.snapshot(room)
    } else if (g.phase === 'lost') this.lay(room)
  }

  private schedule(room: Room) {
    room.timer ??= setInterval(() => this.step(room), tickMs)
  }
  private step(room: Room) {
    const now = Date.now(), waiting = room.reserved.size
    this.expireReservations(room, now)
    if (room.reserved.size !== waiting) this.tell(room)
    const staying = room.seats.filter((seat) => seat.socket || seat.reconnectUntil > now)
    if (staying.length !== room.seats.length) {
      const left = room.seats.filter((seat) => !staying.includes(seat))
      room.seats = staying
      this.gone(room, left)
    }
    if (!room.reserved.size && !room.seats.length) return this.drop(room)
    const g = room.guard
    if (room.phase === 'play' && g) {
      let changed = false
      room.playing.forEach((seat, i) => {
        const here = this.here(room, seat)
        if (g.people[i].gone || g.people[i].here === here) return
        g.people[i].here = here
        changed = true
      })
      if (changed) {
        this.tell(room)
        this.onward(room)
      }
      this.play(room)
    } else if (!room.reserved.size && room.seats.every((seat) => seat.socket)) {
      clearInterval(room.timer)
      room.timer = undefined
    }
  }
  private play(room: Room) {
    const g = room.guard!, before = g.phase
    room.tick++
    this.within(room, () => {
      const lying = g.people.map((me) => me.down > 0)
      stepGuard(g, tickMs / 1000)
      // They wake in bed: the room has put them there.
      g.people.forEach((me, i) => { if (lying[i] && !me.down) this.placed(room.playing[i]) })
    })
    if (g.phase === 'lost' && before !== 'lost') {
      room.lost = { type: 'house_lost', round: room.round, level: room.level, seed: random() }
      this.toAll(room, room.lost)
    }
    if (g.phase !== before || room.tick % (g.phase === 'calm' || g.phase === 'won' ? calmEvery : waveEvery) === 0) this.snapshot(room)
  }
  private placed(seat: Seat) {
    seat.at++
    seat.walkedAt = Date.now()
  }

  private expireReservations(room: Room, now = Date.now()) {
    for (const [profile, { expires }] of room.reserved) if (expires <= now) room.reserved.delete(profile)
    if (!room.reserved.size && room.seats.length) room.privateMatch = false
  }
  private drop(room: Room) {
    clearInterval(room.timer)
    this.rooms.delete(room.code)
    for (const { socket } of room.seats) if (socket) this.sockets.delete(socket)
  }

  async handleRawMessage(socket: PvpSocket, raw: string) {
    if (this.disposed) return
    const member = this.sockets.get(socket)
    if (member && !this.pays(member.seat)) return
    const command = parseHouseCommand(raw)
    if (!command) return this.fail(socket, 'invalid')
    if (!member) return this.enter(socket, command)
    member.seat.heardAt = Date.now()
    member.seat.spoke = true
    this.command(socket, member.room, member.seat, command)
  }
  /** Whether one more message is allowed: `perSecond`, and as many at once. */
  private pays(seat: Seat) {
    const now = Date.now()
    seat.budget = Math.min(perSecond, seat.budget + (now - seat.budgetAt) / 1000 * perSecond)
    seat.budgetAt = now
    if (seat.budget < 1) return false
    seat.budget--
    return true
  }

  private async enter(socket: PvpSocket, command: HouseCommand) {
    if (command.type !== 'house_create' && command.type !== 'house_join') return this.fail(socket, 'unauthorized')
    if (!this.store) return this.fail(socket, 'unavailable')
    if (this.pending.has(socket)) return
    this.pending.add(socket)
    try {
      const profile = await this.store.identify(command.token)
      if (!socket.isOpen() || this.disposed) return
      if (!profile) return this.fail(socket, 'unauthorized')
      const links = await this.store.links(profile)
      if (!socket.isOpen() || this.disposed) return
      const room = command.type === 'house_create' ? this.newRoom() : this.rooms.get(command.code)
      if (!room) return this.fail(socket, 'unavailable')
      const now = Date.now()
      let seat = room.seats.find((one) => one.profile === profile)
      if (command.type === 'house_join' && command.resume && seat?.id !== command.resume) return this.fail(socket, 'unavailable')
      if (seat && !seat.socket && seat.reconnectUntil <= now) return this.fail(socket, 'unavailable')
      if (!seat) {
        if (room.phase !== 'lobby') return this.fail(socket, 'in_progress')
        if (room.seats.some((other) => blocked(links, other.profile))) return this.fail(socket, 'unauthorized')
        this.expireReservations(room)
        const reservation = room.reserved.get(profile), ticket = command.type === 'house_join' ? command.ticket : undefined
        if ((reservation || ticket || room.privateMatch) && (!reservation || ticket !== reservation.ticket)) return this.fail(socket, 'unauthorized')
        if (room.seats.length + room.reserved.size - Number(!!reservation) >= mostPeople) return this.fail(socket, 'full')
        room.reserved.delete(profile)
        if (!room.reserved.size) room.privateMatch = false
        seat = {
          id: crypto.randomUUID(), profile, name: command.name, look: command.look, mates: command.mates, open: command.open, ready: false, start: false,
          reconnectUntil: 0, heardAt: now, spoke: false, walkedAt: now, at: 0, seq: 0, budget: perSecond, budgetAt: now,
        }
        if (!room.seats.length) room.level = mostOpen(seat.open)
        room.seats.push(seat)
        // Whoever was ready was ready to go without this one.
        for (const one of room.seats) one.ready = false
      } else if (seat.socket && seat.socket !== socket) {
        this.sockets.delete(seat.socket)
        seat.socket.close(4001, 'House session replaced')
      }
      seat.socket = socket
      seat.heardAt = now
      this.sockets.set(socket, { room, seat })
      this.send(socket, { type: 'house_joined', code: room.code, seat: seat.id })
      if (room.phase === 'play' && room.laid) {
        // A phone that comes back may have been loaded anew: the room says where it stands and it counts its deeds from there.
        seat.seq = 0
        this.placed(seat)
        this.send(socket, room.laid)
        if (room.lost) this.send(socket, room.lost)
      }
      this.tell(room)
      this.schedule(room)
      if (room.phase === 'play') this.snapshot(room)
    } catch {
      this.fail(socket, 'unavailable')
    } finally {
      this.pending.delete(socket)
    }
  }

  private command(socket: PvpSocket, room: Room, seat: Seat, command: HouseCommand) {
    if (command.type === 'house_leave') return this.detach(socket, true)
    if (room.phase === 'lobby') {
      if (command.type === 'house_level') {
        if (room.seats[0] !== seat || !roomLevels.includes(command.level) || command.level > seat.open) return
        room.level = command.level
        for (const one of room.seats) one.ready = false
        this.tell(room)
      } else if (command.type === 'house_ready') {
        this.expireReservations(room)
        seat.ready = command.ready && !room.reserved.size
        if (room.seats.length > 1 && room.seats.every((one) => one.socket && one.ready)) this.lay(room)
        else this.tell(room)
      }
      return
    }
    const g = room.guard, me = g?.people[room.playing.indexOf(seat)]
    if (!g || !me || !('round' in command) || command.round !== room.round) return
    if (command.type === 'house_start') {
      if (g.phase !== 'calm' || needsFriend(g)) return
      seat.start = true
      this.tell(room)
      this.onward(room)
    } else if (command.type === 'house_next') {
      if (g.phase === 'won') {
        // Either may lead on. Past the last level a room can play, everybody is back in the waiting room.
        const next = roomLevels.find((level) => level > room.level)
        if (next) {
          room.level = next
          this.lay(room)
        } else this.rest(room)
      } else if (g.phase === 'lost') {
        // Nobody's film is cut short by somebody who has seen enough.
        seat.start = true
        this.tell(room)
        this.onward(room)
      }
    } else if (command.type === 'house_pose') {
      if (command.at !== seat.at || me.down) return
      const now = Date.now(), far = Math.hypot(command.x - me.x, command.z - me.z)
      if (far > slack + fastest * (me.fast > 0 ? 2 : 1) * (now - seat.walkedAt) / 1000) {
        this.placed(seat)
        return
      }
      seat.walkedAt = now
      me.yaw = command.yaw
      this.within(room, () => Object.assign(me, settleOver({ x: command.x, z: Math.min(command.z, otherGate.z) })))
    } else if (command.type === 'house_do') {
      if (command.seq <= seat.seq) return
      seat.seq = command.seq
      this.within(room, () => {
        g.me = me
        this.act(g, command)
      })
      this.snapshot(room)
    }
  }
  private act(g: Guard, { what, id }: Extract<HouseCommand, { type: 'house_do' }>) {
    const { me } = g, x = me.x - Math.sin(me.yaw) * armsLength, z = me.z - Math.cos(me.yaw) * armsLength
    switch (what) {
      case 'swing': return void swing(g)
      case 'pick': return void pick(g, id!)
      case 'put': return void putDown(g, x, z, me.yaw)
      case 'lift': return void lift(g, nearestPost(g))
      case 'pull': return void pull(g, nearestPost(g))
      case 'drop': return drop(g)
      case 'pad': return void floatPad(g)
      case 'kindle': return void kindle(g)
      case 'pour': return void pour(g)
      case 'fell': return void fell(g)
      case 'takeLamp': return void takeLantern(g)
      case 'setLamp': return void setLantern(g)
    }
  }

  /** Back to the waiting room, with those who are still there. */
  private rest(room: Room) {
    Object.assign(room, { phase: 'lobby', guard: undefined, field: undefined, laid: undefined, lost: undefined, playing: [] })
    for (const seat of room.seats) seat.ready = seat.start = false
    this.tell(room)
  }
  /** What is left behind belongs to whoever stays. The next in line hosts, with the levels open to them. */
  private gone(room: Room, left: readonly Seat[]) {
    for (const seat of left) {
      const me = room.guard?.people[room.playing.indexOf(seat)]
      if (me) Object.assign(me, { gone: true, here: false, carrying: null, bearing: -1 })
    }
    if (room.phase === 'lobby' && room.seats[0]) {
      if (room.level > room.seats[0].open) room.level = mostOpen(room.seats[0].open)
      for (const seat of room.seats) seat.ready = false
    }
    this.tell(room)
    this.onward(room)
  }

  private detach(socket: PvpSocket, leave: boolean) {
    const member = this.sockets.get(socket)
    if (!member) return
    this.sockets.delete(socket)
    const { room, seat } = member
    seat.socket = undefined
    seat.ready = false
    seat.reconnectUntil = leave ? 0 : Date.now() + returnMs
    if (leave) {
      room.seats = room.seats.filter((one) => one !== seat)
      this.gone(room, [seat])
    } else this.tell(room)
    this.schedule(room)
  }
  handleClose(socket: PvpSocket) { this.detach(socket, false) }

  dispose() {
    this.disposed = true
    for (const room of this.rooms.values()) this.drop(room)
  }
}
