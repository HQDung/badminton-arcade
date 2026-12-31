import { raceJumpButton } from '../src/games/wheelchair-race/gameplay/raceJump.ts'
import {
  createRaceSimulation, raceTickMs, stepRaceSimulation, triggerSimulationTrick, type RaceSimulation,
} from '../src/games/wheelchair-race/gameplay/raceSimulation.ts'
import {
  parseRaceRoomCommand, raceRoomCapacity, type RaceEmoteId, type RaceRoomEvent, type RaceRoomError,
} from '../src/games/wheelchair-race/gameplay/raceRoomProtocol.ts'
import { useSimulationItem } from '../src/games/wheelchair-race/gameplay/raceSimulationItems.ts'
import { racePrize } from '../src/games/wheelchair-race/track/grandPrix.ts'
import {
  evaluatePushOff, PUSH_OFF_BOOST_MS, PUSH_OFF_EARLY_WOBBLE_MS, type PaceClass, type PushOffOutcome,
} from '../src/games/wheelchair-race/gameplay/raceRules.ts'
import { resetManualDriftState } from '../src/games/wheelchair-race/gameplay/raceTuning.ts'
import type { RaceTrackId } from '../src/games/wheelchair-race/track/tracks.ts'
import type { PvpSocket } from './roomCore.ts'
import { blocked, type ParkStore } from './park/relationships.ts'

type Seat = {
  id: string
  profile: string
  name?: string
  look?: string | null
  socket?: PvpSocket
  pace: PaceClass
  ready: boolean
  steer: number
  throttle: number | undefined
  brake: number | undefined
  drift: boolean | undefined
  seq: number
  inputAt: number
  reconnectUntil: number
  pushOff?: PushOffOutcome
  emote?: RaceEmoteId
  emoteUntil?: number
}
type StateEvent = Extract<RaceRoomEvent, { type: 'race_state' }>
type Room = {
  code: string
  seats: Seat[]
  reserved: Map<string, { ticket: string; expires: number }>
  privateMatch: boolean
  phase: StateEvent['phase']
  round: number
  roundId?: string
  result?: StateEvent['result']
  countdownMs: number
  pace: PaceClass
  trackId: RaceTrackId
  laps: number
  timer?: ReturnType<typeof setInterval>
  simulation?: RaceSimulation
}

export class RaceRoomEngine {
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
    const room: Room = {
      code, seats: [], reserved: new Map(), privateMatch: false, phase: 'lobby', round: 0, countdownMs: 0,
      pace: 'brisk', trackId: 'city', laps: 1,
    }
    this.rooms.set(code, room)
    return room
  }

  private inviteRoom(code: string, host: string, guest: string) {
    const room = this.rooms.get(code)
    if (!room || room.phase !== 'lobby' || !room.seats.some(seat => seat.profile === host && seat.socket)
      || room.seats.some(seat => seat.profile === guest)) return
    this.expireReservations(room)
    if (room.seats.length + room.reserved.size < raceRoomCapacity && !room.reserved.has(guest)) return room
  }

  canInvite(code: string, host: string, guest: string) {
    return !!this.inviteRoom(code, host, guest)
  }

  reserveParkMatch({ host, guest, room: code }: { host: string; guest: string; room?: string }) {
    const expires = Date.now() + 30_000
    if (code) {
      const current = this.inviteRoom(code, host, guest)
      if (!current) return
      const ticket = crypto.randomUUID()
      current.reserved.set(guest, { ticket, expires })
      for (const seat of current.seats) seat.ready = false
      this.broadcast(current)
      this.schedule(current)
      return { code, guest: ticket }
    }
    const room = this.newRoom()
    if (!room) return
    const hostTicket = crypto.randomUUID()
    const guestTicket = crypto.randomUUID()
    room.privateMatch = true
    room.reserved.set(host, { ticket: hostTicket, expires })
    room.reserved.set(guest, { ticket: guestTicket, expires })
    this.schedule(room)
    return { code: room.code, host: hostTicket, guest: guestTicket }
  }

  private send(socket: PvpSocket | undefined, event: RaceRoomEvent) {
    if (socket?.isOpen()) socket.send(JSON.stringify(event))
  }

  private fail(socket: PvpSocket, code: RaceRoomError) {
    this.send(socket, { type: 'race_error', code })
  }

  private broadcast(room: Room) {
    const simulation = room.simulation
    const wallNow = Date.now()
    const event: StateEvent = {
      type: 'race_state', phase: room.phase, round: room.round, countdownMs: room.countdownMs,
      trackId: room.trackId, laps: room.laps, pace: room.pace,
      result: room.result, reservedSeats: room.reserved.size,
      tick: simulation?.tick ?? 0, order: simulation?.order ?? [],
      seats: room.seats.map(({ id, name, look, pace, ready, socket, emote, emoteUntil }) => ({
        id, name, look, pace, ready, connected: !!socket,
        emote: emoteUntil && emoteUntil > wallNow ? emote : undefined,
      })),
      items: simulation && { lanterns: simulation.items.lanterns, hazards: simulation.items.hazards },
      cars: simulation?.cars.map(car => {
        const { id, total, lat, speed, heading, velS, velLat, lap, finishTick, bot, fallSec, item, charges, itemReadyAt, usedItem, itemUseCount, xuCount, coinMask, coinsCollected, pickupSeq, drafting, trickUntil, driftReleaseTick, driftReleaseLevel, turboLevel } = car
        const now = simulation.tick * raceTickMs
        const driftHop = car.bot ? 0 : car.manualDrift.hopLift
        return { id, total, lat, speed, heading, velS, velLat, lap, finishTick, bot, fallSec, item, charges, itemReadyAt, usedItem, itemUseCount, xuCount, coinMask, coinsCollected, pickupSeq, drafting, trickUntil, driftReleaseTick, driftReleaseLevel, carveLevel: car.carve.level, carveSign: car.carve.sign,
          jump: { active: car.jump.active, gap: car.jump.gap, elapsed: car.jump.elapsed, trickAt: car.jump.trickAt },
          ...(driftHop > 0 ? { driftHop } : {}), ...(turboLevel > 0 ? { turboLevel } : {}),
          boost: now < car.boostUntil || now < car.draftBoostUntil || now < car.turboUntil, kite: now < car.kiteUntil, wobble: now < car.wobbleUntil, carve: car.carve.active }
      }) ?? [],
    }
    const data = JSON.stringify(event)
    for (const seat of room.seats) if (seat.socket?.isOpen()) seat.socket.send(data)
  }

  private drop(room: Room) {
    clearInterval(room.timer)
    this.rooms.delete(room.code)
    for (const seat of room.seats) if (seat.socket) this.sockets.delete(seat.socket)
  }

  private expireReservations(room: Room, now = Date.now()) {
    for (const [profile, reservation] of room.reserved)
      if (reservation.expires <= now) room.reserved.delete(profile)
    if (!room.reserved.size && room.seats.length) room.privateMatch = false
  }

  private schedule(room: Room) {
    room.timer ??= setInterval(() => {
      const now = Date.now()
      const reservedBefore = room.reserved.size
      this.expireReservations(room, now)
      if (room.reserved.size !== reservedBefore) this.broadcast(room)
      if (room.phase !== 'running') {
        room.seats = room.seats.filter(seat => seat.socket || seat.reconnectUntil > now)
      }
      if (!room.reserved.size && !room.seats.some(seat => seat.socket || seat.reconnectUntil > now)) {
        this.drop(room)
        return
      }
      if (room.phase === 'countdown') {
        room.countdownMs -= raceTickMs
        if (room.countdownMs === 0) {
          for (const seat of room.seats) {
            const car = room.simulation!.cars.find(item => item.id === seat.id)
            if (car && seat.pushOff === 'boost') car.boostUntil = PUSH_OFF_BOOST_MS
            else if (car && seat.pushOff === 'wobble') car.wobbleUntil = PUSH_OFF_EARLY_WOBBLE_MS
            seat.pushOff = undefined
          }
          room.phase = 'running'
        }
        if (room.countdownMs % 250 === 0) this.broadcast(room)
      } else if (room.phase === 'running') {
        const simulation = room.simulation!
        const inputs = new Map<string, { steer: number; throttle?: number; brake?: number; drift?: boolean; driftCancel?: boolean }>()
        for (const seat of room.seats) {
          if (!seat.socket) continue
          if (now - seat.inputAt < 750) {
            inputs.set(seat.id, { steer: seat.steer, throttle: seat.throttle, brake: seat.brake, drift: seat.drift })
          } else {
            // Stale input must cancel held drift instead of releasing a free mini-turbo.
            seat.drift = false
            inputs.set(seat.id, { steer: 0, throttle: 0, brake: 0, drift: false, driftCancel: true })
          }
        }
        stepRaceSimulation(simulation, inputs)
        if (simulation.cars.every(car => car.finishTick !== null) || simulation.tick >= 6000) {
          room.phase = 'finished'
          room.result = {
            id: room.roundId!,
            rewards: Object.fromEntries(simulation.order.flatMap((id, index) =>
              simulation.cars.some(car => car.id === id && car.humanFinish) ? [[id, racePrize(index + 1)]] : [])),
          }
        }
        this.broadcast(room)
      } else if (!room.reserved.size && room.seats.every(seat => seat.socket)) {
        clearInterval(room.timer)
        room.timer = undefined
      }
    }, raceTickMs)
  }

  async handleRawMessage(socket: PvpSocket, raw: string) {
    if (this.disposed) return
    const command = parseRaceRoomCommand(raw)
    if (!command) return this.fail(socket, 'invalid')
    const membership = this.sockets.get(socket)
    if (!membership) {
      if (command.type !== 'race_create' && command.type !== 'race_join' && command.type !== 'race_quick_match') return this.fail(socket, 'unauthorized')
      if (!this.store) return this.fail(socket, 'unavailable')
      if (this.pending.has(socket)) return
      this.pending.add(socket)
      try {
        const profile = await this.store.identify(command.token)
        if (!socket.isOpen() || this.disposed) return
        if (!profile) return this.fail(socket, 'unauthorized')
        const links = await this.store.links(profile)
        if (!socket.isOpen() || this.disposed) return
        let room: Room | undefined
        if (command.type === 'race_create') {
          room = this.newRoom()
        } else if (command.type === 'race_quick_match') {
          for (const candidate of this.rooms.values()) {
            this.expireReservations(candidate)
            if (candidate.privateMatch || candidate.phase !== 'lobby') continue
            if (candidate.seats.some(other => blocked(links, other.profile))) continue
            if (candidate.seats.some(item => item.profile === profile) ||
              candidate.seats.length + candidate.reserved.size < raceRoomCapacity) {
              room = candidate
              break
            }
          }
          room ??= this.newRoom()
        } else {
          room = this.rooms.get(command.code)
        }
        if (!room) return this.fail(socket, 'unavailable')
        let seat = room.seats.find(item => item.profile === profile)
        if (command.type === 'race_join' && command.resume &&
          (seat?.id !== command.resume || (!seat.socket && seat.reconnectUntil <= Date.now()))) return this.fail(socket, 'unavailable')
        if (seat && !seat.socket && seat.reconnectUntil <= Date.now()) return this.fail(socket, 'unavailable')
        if (!seat) {
          if (room.phase !== 'lobby') return this.fail(socket, 'in_progress')
          if (room.seats.some(other => blocked(links, other.profile))) return this.fail(socket, 'unauthorized')
          this.expireReservations(room)
          const reservation = room.reserved.get(profile)
          const ticket = command.type === 'race_join' ? command.ticket : undefined
          if ((reservation || ticket || room.privateMatch) && (!reservation || ticket !== reservation.ticket))
            return this.fail(socket, 'unauthorized')
          if (room.seats.length + room.reserved.size - Number(!!reservation) >= raceRoomCapacity) return this.fail(socket, 'full')
          room.reserved.delete(profile)
          if (!room.reserved.size) room.privateMatch = false
          seat = { id: crypto.randomUUID(), profile, name: command.name, look: command.look, pace: room.pace, ready: false, steer: 0, throttle: 0, brake: 0, drift: false, seq: -1, inputAt: 0, reconnectUntil: 0 }
          room.seats.push(seat)
        } else {
          if (seat.socket && seat.socket !== socket) {
            this.sockets.delete(seat.socket)
            seat.socket.close(4001, 'Race session replaced')
          }
          const car = room.simulation?.cars.find(item => item.id === seat!.id)
          if (car) {
            car.bot = false
            resetManualDriftState(car.manualDrift)
            car.carve.active = false
            car.carve.level = 0
            car.carve.sign = 0
          }
        }
        seat.seq = -1
        seat.steer = 0
        seat.throttle = 0
        seat.brake = 0
        seat.drift = false
        seat.socket = socket
        this.sockets.set(socket, { room, seat })
        this.send(socket, { type: 'race_joined', code: room.code, seat: seat.id })
        this.broadcast(room)
      } catch {
        this.fail(socket, 'unavailable')
      } finally {
        this.pending.delete(socket)
      }
      return
    }
    const { room, seat } = membership
    if (command.type === 'race_leave') return this.detach(socket, true)
    if (command.type === 'race_item') {
      if (room.phase === 'running' && command.round === room.round && room.simulation) {
        const car = room.simulation!.cars.find(item => item.id === seat.id)
        if (car) useSimulationItem(room.simulation, car, room.simulation.tick * raceTickMs)
      }
      return
    }
    // Legacy trick messages cannot establish a fresh input edge.
    if (command.type === 'race_trick') return
    if (command.type === 'race_input') {
      if (room.phase === 'running' && command.round === room.round && command.seq > seat.seq) {
        seat.seq = command.seq
        seat.steer = command.steer
        if (command.throttle === undefined && command.brake === undefined) {
          seat.throttle = undefined
          seat.brake = undefined
        } else {
          seat.throttle = command.throttle ?? 0
          seat.brake = command.brake ?? 0
        }
        const jumpCar = room.simulation?.cars.find(item => item.id === seat.id)
        if (jumpCar && !jumpCar.bot) {
          if (command.driftCancel) raceJumpButton(jumpCar.jump, false, true)
          else if (command.drift) triggerSimulationTrick(room.simulation!, jumpCar)
          else raceJumpButton(jumpCar.jump, false)
        }
        if (command.driftCancel) {
          seat.drift = false
          const car = room.simulation?.cars.find(item => item.id === seat.id)
          if (car && !car.bot) {
            resetManualDriftState(car.manualDrift)
            car.carve.active = false
            car.carve.level = 0
            car.carve.sign = 0
          }
        } else {
          seat.drift = command.drift ?? false
        }
        seat.inputAt = Date.now()
      }
      return
    }
    if (command.type === 'race_rematch' && room.phase === 'finished') {
      room.phase = 'lobby'
      room.simulation = undefined
      room.result = undefined
      room.seats = room.seats.filter(item => item.socket)
      for (const item of room.seats) { item.ready = false; item.pushOff = undefined }
      this.broadcast(room)
      return
    }
    if (command.type === 'race_push_off') {
      if (room.phase === 'countdown' && !seat.pushOff) seat.pushOff = evaluatePushOff(room.countdownMs)
      return
    }
    if (command.type === 'race_emote') {
      if (room.phase === 'lobby' || room.phase === 'finished') {
        seat.emote = command.emote
        seat.emoteUntil = Date.now() + 4000
        this.broadcast(room)
      }
      return
    }
    if (room.phase !== 'lobby') return
    if (command.type === 'race_car') {
      if (room.seats[0]?.id === seat.id) {
        room.pace = command.pace
        for (const item of room.seats) { item.pace = room.pace; item.ready = false }
      } else {
        seat.pace = room.pace
      }
    } else if (command.type === 'race_config') {
      if (room.seats[0]?.id !== seat.id) return
      if (command.pace !== undefined) room.pace = command.pace
      if (command.trackId !== undefined) room.trackId = command.trackId
      if (command.laps !== undefined) room.laps = command.laps
      for (const item of room.seats) { item.pace = room.pace; item.ready = false }
    } else if (command.type === 'race_ready') {
      this.expireReservations(room)
      if (room.reserved.size) return
      seat.ready = command.ready
      if (!room.reserved.size && room.seats.length >= 2 && room.seats.every(item => item.socket && item.ready)) {
        room.phase = 'countdown'
        room.round++
        room.roundId = crypto.randomUUID()
        room.countdownMs = 3000
        room.simulation = createRaceSimulation(room.seats.map(item => ({ id: item.id, pace: room.pace })),
          crypto.getRandomValues(new Uint32Array(1))[0], 6, room.laps, room.trackId)
        for (const item of room.seats) { item.seq = -1; item.steer = 0; item.throttle = 0; item.brake = 0; item.drift = false; item.inputAt = 0; item.pushOff = undefined }
        this.schedule(room)
      }
    } else return
    this.broadcast(room)
  }

  private detach(socket: PvpSocket, leave: boolean) {
    const membership = this.sockets.get(socket)
    if (!membership) return
    this.sockets.delete(socket)
    const { room, seat } = membership
    seat.socket = undefined
    seat.ready = false
    seat.drift = false
    seat.reconnectUntil = leave ? 0 : Date.now() + 15_000
    if (room.phase === 'countdown') {
      room.phase = 'lobby'
      room.countdownMs = 0
      room.simulation = undefined
    }
    if (room.phase === 'running') {
      const car = room.simulation!.cars.find(item => item.id === seat.id)
      if (car) {
        car.bot = true
        resetManualDriftState(car.manualDrift)
        car.carve.active = false
        car.carve.level = 0
        car.carve.sign = 0
      }
    } else if (leave) room.seats = room.seats.filter(item => item !== seat)
    this.broadcast(room)
    this.schedule(room)
  }

  handleClose(socket: PvpSocket) { this.detach(socket, false) }

  dispose() {
    this.disposed = true
    for (const room of this.rooms.values()) this.drop(room)
  }
}
