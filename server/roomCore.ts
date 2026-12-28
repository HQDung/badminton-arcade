import { Pairs } from './pairs.ts'
import { pvpShuttlePoint, viewSide } from '../src/games/badminton/multiplayer/pvpScene.ts'
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  parseClientMessage,
  type ClientMessage,
  type MatchEndReason,
  type NextShot,
  type PlayerRole,
  type RoomPhase,
  type PvpVenue,
  type RoomPlayerInfo,
  type ServerMessage,
  type ShotQuality,
} from '../src/multiplayer/protocol.ts'
import { shooterPerfectWindowMs, streakTimingWindows } from '../src/games/badminton/gameplay/timingWindows.ts'

export type PvpSocket = {
  isOpen(): boolean
  send(data: string): void
  close(code?: number, reason?: string): void
}

export type PvpRoomEngineOptions = {
  reconnectGraceMs?: number
  networkCompensationMs?: number
  countdownMs?: number
  firstShotFlightMs?: number
  baseShotFlightMs?: number
  minShotFlightMs?: number
  maxMessagesPerSecond?: number
  now?: () => number
}

type PlayerSlot = {
  role: PlayerRole
  socket: PvpSocket | null
  reconnectToken: string
  connected: boolean
  ready: boolean
  rematch: boolean
  disconnectTimer: ReturnType<typeof setTimeout> | null
}

type Room = {
  code: string
  readonly venue: PvpVenue
  state: RoomPhase
  players: Record<PlayerRole, PlayerSlot | null>
  streak: number
  currentShot: NextShot | null
  shotTimer: ReturnType<typeof setTimeout> | null
  reservation?: { host: string; guest: string; expires: number }
  nextStarter: PlayerRole
}

type RateLimitState = {
  windowStart: number
  count: number
}

// After the hit window, classify a late press before treating silence as a miss.
const LATE_INPUT_GRACE_MS = 120

function oppositeRole(role: PlayerRole): PlayerRole {
  return role === 'host' ? 'guest' : 'host'
}

function randomUint32(): number {
  const buf = new Uint32Array(1)
  globalThis.crypto.getRandomValues(buf)
  return buf[0]!
}

function randomIntRange(min: number, maxExclusive: number): number {
  const span = maxExclusive - min
  return min + (randomUint32() % span)
}

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let code = ''
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      code += ROOM_CODE_ALPHABET[randomIntRange(0, ROOM_CODE_ALPHABET.length)]
    }
    if (!existing.has(code)) return code
  }
  throw new Error('Could not generate a new room code')
}

function generateToken(): string {
  const bytes = new Uint8Array(12)
  globalThis.crypto.getRandomValues(bytes)
  let out = ''
  for (const b of bytes) {
    out += b.toString(16).padStart(2, '0')
  }
  return out
}

function sendJson(socket: PvpSocket | null, message: ServerMessage): void {
  if (!socket || !socket.isOpen()) return
  socket.send(JSON.stringify(message))
}

export class PvpRoomEngine {
  private pairs = new Pairs()
  private readonly reconnectGraceMs: number
  private readonly networkCompensationMs: number
  private readonly perfectCompensationMs: number
  private readonly countdownMs: number
  private readonly firstShotFlightMs: number
  private readonly baseShotFlightMs: number
  private readonly minShotFlightMs: number
  private readonly maxMessagesPerSecond: number
  private readonly now: () => number
  private readonly startedAt: number

  private readonly rooms = new Map<string, Room>()
  private readonly socketMembership = new Map<PvpSocket, { roomCode: string; role: PlayerRole }>()
  private readonly rateLimits = new Map<PvpSocket, RateLimitState>()

  constructor(options: PvpRoomEngineOptions = {}) {
    this.reconnectGraceMs = options.reconnectGraceMs ?? 20_000
    this.networkCompensationMs = options.networkCompensationMs ?? 100
    this.perfectCompensationMs = Math.min(35, Math.round(this.networkCompensationMs * 0.35))
    this.countdownMs = options.countdownMs ?? 5000
    this.firstShotFlightMs = options.firstShotFlightMs ?? 2300
    this.baseShotFlightMs = options.baseShotFlightMs ?? 1500
    this.minShotFlightMs = options.minShotFlightMs ?? 795
    this.maxMessagesPerSecond = options.maxMessagesPerSecond ?? 30
    this.now = options.now ?? (() => Date.now())
    this.startedAt = this.now()
  }

  reserveParkMatch() {
    for (const [key, room] of this.rooms) {
      if (room.reservation && room.reservation.expires <= this.now() && !room.players.host && !room.players.guest) this.rooms.delete(key)
    }
    const code = generateRoomCode(new Set([...this.rooms.keys(), ...this.pairs.rooms.keys()]))
    const host = generateToken()
    const guest = generateToken()
    const room: Room = {
      code, venue: 'stadium', state: 'waiting', players: { host: null, guest: null },
      streak: 0, currentShot: null, shotTimer: null, nextStarter: 'host',
      reservation: { host, guest, expires: this.now() + 30_000 },
    }
    this.rooms.set(code, room)
    return { code, host, guest }
  }

  private shotWindows(streak: number) {
    const windows = streakTimingWindows(streak)
    return {
      goodWindow: windows.goodWindow,
      perfectWindowMs: shooterPerfectWindowMs(windows.perfectWindow, this.perfectCompensationMs),
    }
  }

  getRoomCount(): number {
    return this.rooms.size + this.pairs.rooms.size
  }

  getUptimeMs(): number {
    return Math.max(0, this.now() - this.startedAt)
  }

  handleRawMessage(socket: PvpSocket, rawText: string): void {
    const rate = this.checkRateLimit(socket)
    if (rate === 'kick') {
      sendJson(socket, { type: 'error', code: 'rate_limited', reason: 'closed', message: 'Too many requests. Connection closed.' })
      socket.close(1008, 'rate_limited')
      return
    }
    if (rate === 'warn') {
      sendJson(socket, { type: 'error', code: 'rate_limited', reason: 'retry', message: 'Too many requests. Try again in a moment.' })
      return
    }

    if(this.pairs.members.has(socket)||(!this.socketMembership.has(socket)&&rawText.startsWith('pair1:'))) {
      this.pairs.handle(socket,rawText.slice(6),()=>generateRoomCode(new Set([...this.rooms.keys(),...this.pairs.rooms.keys()])))
      return
    }
    const parsed = parseClientMessage(rawText)
    if (!parsed.ok) {
      sendJson(socket, { type: 'error', code: 'invalid_payload', message: parsed.error })
      return
    }

    this.handleMessage(socket, parsed.value)
  }

  handleClose(socket: PvpSocket): void {
    this.pairs.close(socket)
    this.rateLimits.delete(socket)
    const membership = this.socketMembership.get(socket)
    if (!membership) return
    this.socketMembership.delete(socket)
    const room = this.rooms.get(membership.roomCode)
    if (!room) return
    const slot = room.players[membership.role]
    if (!slot || slot.socket !== socket) return

    slot.socket = null
    slot.connected = false
    this.broadcastRoomState(room)

    this.clearPlayerDisconnectTimer(slot)
    slot.disconnectTimer = setTimeout(() => {
      if (!slot.connected) {
        this.removePlayerFromRoom(room, membership.role, 'timeout')
      }
    }, this.reconnectGraceMs)
  }

  dispose(): void {
    for(const room of this.pairs.rooms.values()) this.pairs.clear(room,'Room closed')
    for (const room of this.rooms.values()) {
      this.clearShotTimer(room)
      this.clearPlayerDisconnectTimer(room.players.host)
      this.clearPlayerDisconnectTimer(room.players.guest)
    }
    this.rooms.clear()
    this.socketMembership.clear()
    this.rateLimits.clear()
  }

  private roomPlayersList(room: Room): RoomPlayerInfo[] {
    const list: RoomPlayerInfo[] = []
    for (const role of ['host', 'guest'] as const) {
      const slot = room.players[role]
      if (slot) {
        list.push({
          role: slot.role,
          connected: slot.connected,
          ready: slot.ready,
          rematch: slot.rematch,
        })
      }
    }
    return list
  }

  private broadcast(room: Room, message: ServerMessage): void {
    sendJson(room.players.host?.socket ?? null, message)
    sendJson(room.players.guest?.socket ?? null, message)
  }

  private broadcastRoomState(room: Room): void {
    this.broadcast(room, {
      type: 'room_state',
      venue: room.venue,
      roomCode: room.code,
      state: room.state,
      players: this.roomPlayersList(room),
      streak: room.streak,
      currentShot: room.currentShot,
    })
  }

  private clearShotTimer(room: Room): void {
    if (room.shotTimer) {
      clearTimeout(room.shotTimer)
      room.shotTimer = null
    }
  }

  private clearPlayerDisconnectTimer(slot: PlayerSlot | null): void {
    if (slot?.disconnectTimer) {
      clearTimeout(slot.disconnectTimer)
      slot.disconnectTimer = null
    }
  }

  private cleanupRoomIfEmpty(room: Room): void {
    const hasAny = Boolean(room.players.host || room.players.guest)
    if (!hasAny) {
      this.clearShotTimer(room)
      this.rooms.delete(room.code)
    }
  }

  private endMatch(room: Room, winner: PlayerRole, reason: MatchEndReason): void {
    this.clearShotTimer(room)
    room.state = 'finished'
    room.currentShot = null
    if (room.players.host) {
      room.players.host.ready = false
      room.players.host.rematch = false
    }
    if (room.players.guest) {
      room.players.guest.ready = false
      room.players.guest.rematch = false
    }
    this.broadcast(room, {
      type: 'match_end',
      winner,
      reason,
      streak: room.streak,
    })
    this.broadcastRoomState(room)
  }

  private scheduleShotDeadline(room: Room, shot: NextShot): void {
    this.clearShotTimer(room)
    const delayMs = Math.max(1, shot.deadlineAt + LATE_INPUT_GRACE_MS - this.now())
    room.shotTimer = setTimeout(() => this.expireShot(room, shot), delayMs)
  }

  private expireShot(room: Room, shot: NextShot): void {
    if (room.state !== 'playing' || room.currentShot?.shotId !== shot.shotId) return
    this.broadcast(room, {
      type: 'shot_result',
      shotId: shot.shotId,
      hitter: shot.targetPlayer,
      side: viewSide(shot.side, shot.targetPlayer),
      quality: 'miss',
      nextShot: null,
      streak: room.streak,
    })
    this.endMatch(room, oppositeRole(shot.targetPlayer), 'miss')
  }

  private startMatch(room: Room): void {
    this.clearShotTimer(room)
    const serverStartAt = this.now() + this.countdownMs
    const seed = randomIntRange(1, 2_147_483_647)
    const firstTurn = room.nextStarter
    room.nextStarter = oppositeRole(room.nextStarter)
    room.streak = 0
    room.state = 'playing'
    if (room.players.host) {
      room.players.host.ready = false
      room.players.host.rematch = false
    }
    if (room.players.guest) {
      room.players.guest.ready = false
      room.players.guest.rematch = false
    }

    const { goodWindow, perfectWindowMs } = this.shotWindows(0)
    const contactAt = serverStartAt + this.firstShotFlightMs
    const firstShot: NextShot = {
      shotId: 1,
      targetPlayer: firstTurn,
      side: seed % 2 === 0 ? 'left' : 'right',
      perfectWindowMs,
      launchedAt: serverStartAt,
      contactAt,
      deadlineAt: contactAt + goodWindow + this.networkCompensationMs,
    }
    room.currentShot = firstShot
    this.scheduleShotDeadline(room, firstShot)

    this.broadcast(room, {
      type: 'match_start',
      venue: room.venue,
      roomCode: room.code,
      seed,
      serverStartAt,
      firstTurn,
      firstShot,
    })
    this.broadcastRoomState(room)
  }

  private maybeStartMatch(room: Room): void {
    const host = room.players.host
    const guest = room.players.guest
    if (!host?.connected || !guest?.connected) return
    if ((room.state === 'waiting' || room.state === 'ready') && host.ready && guest.ready) {
      this.startMatch(room)
    } else if (room.state === 'finished' && host.rematch && guest.rematch) {
      this.startMatch(room)
    }
  }

  private removePlayerFromRoom(room: Room, role: PlayerRole, reason: 'leave' | 'timeout'): void {
    const slot = room.players[role]
    if (!slot) return
    this.clearPlayerDisconnectTimer(slot)
    if (slot.socket) {
      this.socketMembership.delete(slot.socket)
    }
    room.players[role] = null

    const otherRole = oppositeRole(role)
    const otherSlot = room.players[otherRole]

    if (room.state === 'playing' && otherSlot) {
      this.endMatch(room, otherRole, 'disconnect')
    } else if (otherSlot) {
      room.state = 'waiting'
      otherSlot.ready = false
      otherSlot.rematch = false
      this.broadcastRoomState(room)
    }

    if (reason === 'leave' || reason === 'timeout') {
      this.cleanupRoomIfEmpty(room)
    }
  }

  private detachSocketIfPresent(socket: PvpSocket): void {
    const membership = this.socketMembership.get(socket)
    if (!membership) return
    const room = this.rooms.get(membership.roomCode)
    this.socketMembership.delete(socket)
    if (!room) return
    this.removePlayerFromRoom(room, membership.role, 'leave')
  }

  private handleMessage(socket: PvpSocket, msg: ClientMessage): void {
    switch (msg.type) {
      case 'ping':
        sendJson(socket, { type: 'pong', clientAt: msg.clientAt, serverAt: this.now() })
        return

      case 'create_room': {
        this.detachSocketIfPresent(socket)
        const code = generateRoomCode(new Set([...this.rooms.keys(),...this.pairs.rooms.keys()]))
        const token = msg.reconnectToken ?? generateToken()
        const hostSlot: PlayerSlot = {
          role: 'host',
          socket,
          reconnectToken: token,
          connected: true,
          ready: false,
          rematch: false,
          disconnectTimer: null,
        }
        const room: Room = {
          code,
          venue: msg.venue ?? 'stadium',
          state: 'waiting',
          players: { host: hostSlot, guest: null },
          streak: 0,
          currentShot: null,
          shotTimer: null,
          nextStarter: 'host',
        }
        this.rooms.set(code, room)
        this.socketMembership.set(socket, { roomCode: code, role: 'host' })
        sendJson(socket, { type: 'room_created', roomCode: code, role: 'host', reconnectToken: token })
        this.broadcastRoomState(room)
        return
      }

      case 'join_room': {
        const room = this.rooms.get(msg.roomCode)
        if (!room) {
          sendJson(socket, { type: 'error', code: 'room_not_found', message: `Room ${msg.roomCode} was not found.` })
          return
        }
        if (this.socketMembership.get(socket)?.roomCode === room.code) {
          sendJson(socket, { type: 'error', code: 'already_in_room', message: 'You are already in this room.' })
          return
        }

        if (msg.reconnectToken) {
          for (const role of ['host', 'guest'] as const) {
            const slot = room.players[role]
            if (slot && !slot.connected && slot.reconnectToken === msg.reconnectToken) {
              this.detachSocketIfPresent(socket)
              this.clearPlayerDisconnectTimer(slot)
              slot.socket = socket
              slot.connected = true
              this.socketMembership.set(socket, { roomCode: room.code, role })
              sendJson(socket, {
                type: 'room_joined',
                roomCode: room.code,
                role,
                reconnectToken: slot.reconnectToken,
              })
              this.broadcastRoomState(room)
              this.maybeStartMatch(room)
              return
            }
          }
        }

        const reservation = room.reservation
        const reservedRole = reservation && msg.reconnectToken
          ? (['host', 'guest'] as const).find(role => reservation[role] === msg.reconnectToken)
          : undefined
        if (reservation && (!reservedRole || room.players[reservedRole] || reservation.expires <= this.now())) {
          sendJson(socket, { type: 'error', code: 'room_full', message: 'The park match seat is unavailable.' })
          return
        }
        const openRole: PlayerRole | null = reservedRole ?? (!room.players.guest
          ? 'guest'
          : !room.players.host
            ? 'host'
            : null)

        if (!openRole) {
          sendJson(socket, { type: 'error', code: 'room_full', message: `Room ${msg.roomCode} is full.` })
          return
        }

        this.detachSocketIfPresent(socket)
        const token = msg.reconnectToken ?? generateToken()
        room.players[openRole] = {
          role: openRole,
          socket,
          reconnectToken: token,
          connected: true,
          ready: false,
          rematch: false,
          disconnectTimer: null,
        }
        this.socketMembership.set(socket, { roomCode: room.code, role: openRole })

        const joinedHost = room.players.host
        const joinedGuest = room.players.guest
        if (joinedHost && joinedGuest) {
          if (room.state === 'finished') {
            this.clearShotTimer(room)
            room.state = 'waiting'
            room.currentShot = null
            room.streak = 0
            joinedHost.ready = false
            joinedHost.rematch = false
            joinedGuest.ready = false
            joinedGuest.rematch = false
          }
          if (room.state === 'waiting') room.state = 'ready'
        }

        sendJson(socket, { type: 'room_joined', roomCode: room.code, role: openRole, reconnectToken: token })
        this.broadcastRoomState(room)
        return
      }

      case 'ready': {
        const membership = this.socketMembership.get(socket)
        if (!membership) {
          sendJson(socket, { type: 'error', code: 'not_in_room', message: 'You are not in a room.' })
          return
        }
        const room = this.rooms.get(membership.roomCode)
        const slot = room?.players[membership.role]
        if (!room || !slot) return
        if (room.state !== 'waiting' && room.state !== 'ready') {
          sendJson(socket, { type: 'error', code: 'invalid_state', reason: 'not_ready', message: 'The room is not ready.' })
          return
        }
        slot.ready = msg.ready ?? true
        this.broadcastRoomState(room)
        this.maybeStartMatch(room)
        return
      }

      case 'swing': {
        const membership = this.socketMembership.get(socket)
        if (!membership) {
          sendJson(socket, { type: 'error', code: 'not_in_room', message: 'You are not in a room.' })
          return
        }
        const room = this.rooms.get(membership.roomCode)
        if (!room || room.state !== 'playing' || !room.currentShot) return

        const shot = room.currentShot
        if (msg.shotId !== shot.shotId || membership.role !== shot.targetPlayer) {
          return
        }

        const serverNow = this.now()
        if (serverNow < shot.launchedAt) {
          return
        }
        if (serverNow >= shot.deadlineAt + LATE_INPUT_GRACE_MS) {
          this.expireShot(room, shot)
          return
        }
        const offset = serverNow - shot.contactAt
        const { goodWindow, perfectWindowMs } = this.shotWindows(room.streak)
        const absOffset = Math.abs(offset)

        let quality: ShotQuality
        if (absOffset <= perfectWindowMs) {
          quality = 'perfect'
        } else if (absOffset <= goodWindow + this.networkCompensationMs) {
          quality = 'good'
        } else if (offset < 0) {
          quality = 'early'
        } else {
          quality = 'late'
        }

        this.clearShotTimer(room)

        if (quality === 'perfect' || quality === 'good') {
          room.streak += 1
          const nextWindows = this.shotWindows(room.streak)
          const speedScale = Math.max(0.53, 0.93 ** room.streak)
          const flightMs = Math.max(this.minShotFlightMs, Math.round(this.baseShotFlightMs * speedScale))
          const contactAt = serverNow + flightMs
          const nextShot: NextShot = {
            shotId: shot.shotId + 1,
            targetPlayer: oppositeRole(membership.role),
            side: viewSide(msg.side, membership.role),
            from: pvpShuttlePoint(shot, 'host', serverNow),
            perfectWindowMs: nextWindows.perfectWindowMs,
            launchedAt: serverNow,
            contactAt,
            deadlineAt: contactAt + nextWindows.goodWindow + this.networkCompensationMs,
          }
          room.currentShot = nextShot
          this.scheduleShotDeadline(room, nextShot)
          this.broadcast(room, {
            type: 'shot_result',
            shotId: shot.shotId,
            hitter: membership.role,
            side: msg.side,
            quality,
            nextShot,
            streak: room.streak,
          })
          return
        }

        room.currentShot = null
        this.broadcast(room, {
          type: 'shot_result',
          shotId: shot.shotId,
          hitter: membership.role,
          side: msg.side,
          quality,
          nextShot: null,
          streak: room.streak,
        })
        this.endMatch(room, oppositeRole(membership.role), 'miss')
        return
      }

      case 'rematch': {
        const membership = this.socketMembership.get(socket)
        if (!membership) {
          sendJson(socket, { type: 'error', code: 'not_in_room', message: 'You are not in a room.' })
          return
        }
        const room = this.rooms.get(membership.roomCode)
        const slot = room?.players[membership.role]
        if (!room || !slot) return
        if (room.state !== 'finished') {
          sendJson(socket, { type: 'error', code: 'invalid_state', reason: 'rematch', message: 'You can request a rematch once the match ends.' })
          return
        }
        slot.rematch = true
        this.broadcastRoomState(room)
        this.maybeStartMatch(room)
        return
      }

      case 'leave': {
        this.detachSocketIfPresent(socket)
        return
      }
    }
  }

  private checkRateLimit(socket: PvpSocket): 'ok' | 'warn' | 'kick' {
    const current = this.now()
    let state = this.rateLimits.get(socket)
    if (!state || current - state.windowStart >= 1000) {
      state = { windowStart: current, count: 1 }
      this.rateLimits.set(socket, state)
      return 'ok'
    }
    state.count += 1
    if (state.count > this.maxMessagesPerSecond * 2) return 'kick'
    if (state.count > this.maxMessagesPerSecond) return 'warn'
    return 'ok'
  }
}
