import { normalizePresenceLook } from '../src/characterAppearance.ts'
import type { PvpSocket } from './roomCore.ts'
import { gestures, land, newTower, position, roundMs, verdict, type Pair } from '../src/skyline.ts'

type Seat = { socket: PvpSocket | null; token: string; expiry?: ReturnType<typeof setTimeout> }
type Room = { state: Pair; seats: Seat[]; timer?: ReturnType<typeof setTimeout> }
function send(socket: PvpSocket | null, data: unknown) {
  if (socket?.isOpen()) socket.send(JSON.stringify(data))
}
function broadcast(room: Room) {
  room.state.online = room.seats.map((s) => !!s.socket)
  for (const seat of room.seats) send(seat.socket, { state: room.state, now: Date.now() })
}
function startRound(room: Room, delay: number) {
  const s = room.state
  s.start = Date.now() + delay
  s.dropped = [false, false]
  room.timer = setTimeout(
    () => {
      for (let i = 0; i < 2; i++) if (!s.dropped[i]) s.towers[i] = land(s.towers[i], null)
      if (s.round === 19) {
        s.phase = 'result'
        s.result = verdict(s.towers[0], s.towers[1])
        s.ready = [false, false]
      } else {
        s.round++
        if (room.seats.every((p) => p.socket)) startRound(room, 500)
        else s.paused = true
      }
      broadcast(room)
    },
    delay + roundMs + 150,
  )
}
export class Pairs {
  rooms = new Map<string, Room>()
  members = new Map<PvpSocket, Room>()
  clear(room: Room, reason: string) {
    clearTimeout(room.timer)
    for (const seat of room.seats) {
      clearTimeout(seat.expiry)
      if (seat.socket) {
        this.members.delete(seat.socket)
        send(seat.socket, { end: reason })
      }
    }
    this.rooms.delete(room.state.code)
  }
  close(socket: PvpSocket) {
    const room = this.members.get(socket)
    if (!room) return
    this.members.delete(socket)
    const seat = room.seats.find((s) => s.socket === socket)!
    seat.socket = null
    seat.expiry = setTimeout(
      () =>
        this.clear(
          room,
          room.state.phase === 'playing' ? 'Opponent disconnected · win by forfeit' : 'Room closed',
        ),
      15000,
    )
    broadcast(room)
  }
  handle(socket: PvpSocket, raw: string, code: () => string) {
    if (raw.length > 1024) return
    let m
    try {
      m = JSON.parse(raw)
    } catch {
      return
    }
    if (!m || typeof m !== 'object') return
    let room = this.members.get(socket)
    if (!room) {
      if (m.op === 'create' && (m.kind === 'city' || m.kind === 'duel')) {
        const id = code()
        room = {
          seats: [],
          state: {
            code: id,
            kind: m.kind,
            phase: m.kind === 'city' ? 'city' : 'ready',
            invite: -1,
            ready: [false, false],
            online: [],
            start: 0,
            round: 0,
            towers: [newTower(), newTower()],
            seed: 0,
            result: '',
            paused: false,
            dropped: [false, false],
          },
        }
        this.rooms.set(id, room)
      } else if (m.op === 'join') room = this.rooms.get(m.code)
      if (!room || room.state.kind !== m.kind) return send(socket, { end: 'Check room code and game type' })
      let seat = room.seats.find((s) => s.token === m.token && !s.socket)
      if (!seat) {
        if (m.token || room.seats.length >= 2) return send(socket, { end: 'Room full or expired' })
        seat = { socket, token: crypto.randomUUID() }
        room.seats.push(seat)
      }
      clearTimeout(seat.expiry)
      seat.socket = socket
      this.members.set(socket, room)
      if (room.state.paused && room.seats.every((s) => s.socket)) {
        room.state.paused = false
        startRound(room, 1200)
      }
      if (room.state.phase !== 'playing' && room.state.ready.every(Boolean) && room.seats.every((s) => s.socket))
        room.state.ready[room.seats.indexOf(seat)] = false
      send(socket, { seat: room.seats.indexOf(seat), token: seat.token, code: room.state.code })
      return broadcast(room)
    }
    const s = room.state,
      i = room.seats.findIndex((p) => p.socket === socket)
    if (m.op === 'leave')
      return this.clear(room, s.phase === 'playing' ? 'Opponent left · win by forfeit' : 'Room closed')
    if (m.op === 'ping') return send(socket, { pong: m.time, now: Date.now() })
    if (m.op === 'pose' && s.phase === 'city') {
      const { x, y, z, yaw, action, seq } = m
      if (
        [x, y, z, yaw].every((v) => Number.isFinite(v) && Math.abs(v) < 1000) &&
        Number.isSafeInteger(seq) &&
        (action === null || gestures.includes(action))
      )
        send(room.seats[1 - i]?.socket ?? null, { pose: { x, y, z, yaw, action, seq, look: normalizePresenceLook(m.look) } })
      return
    }
    if (m.op === 'city' && s.kind === 'city' && s.phase !== 'playing') {
      s.phase = 'city'
      s.invite = -1
      s.ready = [false, false]
    } else if (m.op === 'ready' && s.phase !== 'playing') {
      s.ready[i] = true
      if (s.phase === 'city') s.invite = i
      if (s.ready.every(Boolean) && room.seats.length === 2 && room.seats.every((p) => p.socket)) {
        s.phase = 'playing'
        s.seed = Math.floor(Math.random() * 10000)
        s.round = 0
        s.towers = [newTower(), newTower()]
        s.result = ''
        s.invite = -1
        startRound(room, 3000)
      }
    } else if (
      m.op === 'drop' &&
      s.phase === 'playing' &&
      !s.paused &&
      m.round === s.round &&
      m.start === s.start &&
      !s.dropped[i]
    ) {
      const elapsed = Date.now() - s.start
      if (elapsed < 0 || elapsed > roundMs + 150 || !Number.isFinite(m.at)) return
      const at = Math.min(elapsed, Math.max(0, elapsed - 150, m.at))
      if (at > roundMs) return
      s.dropped[i] = true
      s.towers[i] = land(s.towers[i], position(s.seed, s.round, at))
    } else return
    broadcast(room)
  }
}
