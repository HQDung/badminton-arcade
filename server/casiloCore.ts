// Authoritative Casilô room engine. Runs the shared Xì dách reducer on the
// server: it owns shuffling, the full deck, both hands and the legal
// transitions. Sockets only ever receive their own seat's redacted view, and
// every command is checked for sender, room, game, phase, turn, legal action,
// stake amount and per-seat sequence before it can change anything.
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../src/multiplayer/protocol.ts'
import {
  CASILO_PROTOCOL_VERSION, casiloErrorText, parseCasiloClientMessage,
  type CasiloErrorCode, type CasiloSeatInfo, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol.ts'
import {
  applyXiDach, newXiDachState, randomXiDachSeed, shuffledXiDachDeck,
  xiDachAllowedStakes, xiDachLegal, xiDachTurn, xiDachView, type XiDachAction, type XiDachCard,
  type XiDachCommand, type XiDachRole, type XiDachState,
} from '../src/casiloXiDach.ts'
import type { PvpSocket } from './roomCore.ts'

export type CasiloRoomEngineOptions = {
  /** How long a disconnected seat keeps its place before forfeiting. */
  reconnectGraceMs?: number
  /** Automatic legal action (stand, or the dealer's forced draw / next bet) after this long. */
  turnTimeoutMs?: number
  /** A finished match with no rematch closes after this long. */
  roomIdleMs?: number
  /** Absolute lifetime of any room, whatever happens. */
  roomTtlMs?: number
  maxMessagesPerSecond?: number
  maxRooms?: number
  maxMessageBytes?: number
  now?: () => number
  /** Server-owned shuffle; injectable so tests can replay exact deals. */
  createDeck?: () => XiDachCard[]
  newMatchId?: () => string
  newToken?: () => string
}

type Seat = {
  seat: 0 | 1
  role: XiDachRole
  token: string
  socket: PvpSocket | null
  connected: boolean
  rematch: boolean
  graceTimer: ReturnType<typeof setTimeout> | null
  /** Last accepted command sequence for this seat on its current connection. */
  lastSeq: number
}

type Room = {
  code: string
  seats: [Seat | null, Seat | null]
  matchId: string | null
  state: XiDachState | null
  serverSeq: number
  turnTimer: ReturnType<typeof setTimeout> | null
  /** Seat whose turn the timer covers; null while paused or between hands. */
  turnSeat: 0 | 1 | null
  idleTimer: ReturnType<typeof setTimeout> | null
  ttlTimer: ReturnType<typeof setTimeout> | null
  closed: boolean
}

type Membership = { code: string; seat: 0 | 1 }
type RateLimit = { start: number; count: number }

function defaultToken(): string {
  return globalThis.crypto.randomUUID()
}

function defaultGenerateCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const bytes = new Uint8Array(ROOM_CODE_LENGTH)
    globalThis.crypto.getRandomValues(bytes)
    let code = ''
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) code += ROOM_CODE_ALPHABET[bytes[i]! % ROOM_CODE_ALPHABET.length]
    if (!existing.has(code)) return code
  }
  throw new Error('Could not generate a new Casilô room code')
}

export class CasiloRoomEngine {
  private readonly rooms = new Map<string, Room>()
  private readonly memberships = new Map<PvpSocket, Membership>()
  private readonly rateLimits = new Map<PvpSocket, RateLimit>()
  private readonly reconnectGraceMs: number
  private readonly turnTimeoutMs: number
  private readonly roomIdleMs: number
  private readonly roomTtlMs: number
  private readonly maxMessagesPerSecond: number
  private readonly maxRooms: number
  private readonly maxMessageBytes: number
  private readonly now: () => number
  private readonly createDeck: () => XiDachCard[]
  private readonly newMatchId: () => string
  private readonly newToken: () => string
  private readonly startedAt: number

  constructor(options: CasiloRoomEngineOptions = {}) {
    this.reconnectGraceMs = options.reconnectGraceMs ?? 20_000
    this.turnTimeoutMs = options.turnTimeoutMs ?? 45_000
    this.roomIdleMs = options.roomIdleMs ?? 120_000
    this.roomTtlMs = options.roomTtlMs ?? 30 * 60_000
    this.maxMessagesPerSecond = options.maxMessagesPerSecond ?? 30
    this.maxRooms = options.maxRooms ?? 200
    this.maxMessageBytes = options.maxMessageBytes ?? 2048
    this.now = options.now ?? (() => Date.now())
    this.createDeck = options.createDeck ?? (() => shuffledXiDachDeck(randomXiDachSeed()))
    this.newMatchId = options.newMatchId ?? defaultToken
    this.newToken = options.newToken ?? defaultToken
    this.startedAt = this.now()
  }

  getRoomCount(): number {
    return this.rooms.size
  }

  getUptimeMs(): number {
    return Math.max(0, this.now() - this.startedAt)
  }

  private send(socket: PvpSocket | null, message: CasiloServerMessage): void {
    if (socket && socket.isOpen()) socket.send(JSON.stringify(message))
  }

  private sendError(socket: PvpSocket, code: CasiloErrorCode, reason?: 'retry' | 'closed'): void {
    this.send(socket, {
      v: CASILO_PROTOCOL_VERSION, type: 'casilo_error', code, message: casiloErrorText[code],
      ...(reason === undefined ? {} : { reason }),
    })
  }

  private seatsInfo(room: Room): CasiloSeatInfo[] {
    const list: CasiloSeatInfo[] = []
    for (const seat of room.seats) {
      if (seat) list.push({ seat: seat.seat, role: seat.role, connected: seat.connected, rematch: seat.rematch })
    }
    return list
  }

  private viewFor(room: Room, seat: Seat) {
    return room.state ? xiDachView(room.state, seat.role) : null
  }

  private sendJoined(room: Room, seat: Seat): void {
    this.send(seat.socket, {
      v: CASILO_PROTOCOL_VERSION, type: 'casilo_joined',
      code: room.code, seat: seat.seat, role: seat.role, reconnectToken: seat.token,
      matchId: room.matchId, serverSeq: room.serverSeq, players: this.seatsInfo(room),
      view: this.viewFor(room, seat),
    })
  }

  /** Push each connected seat its own redacted view of the current match. */
  private broadcastViews(room: Room): void {
    if (!room.state || !room.matchId) return
    room.serverSeq += 1
    for (const seat of room.seats) {
      if (!seat || !seat.connected) continue
      const view = xiDachView(room.state, seat.role)
      this.send(seat.socket, {
        v: CASILO_PROTOCOL_VERSION, type: 'casilo_view',
        matchId: room.matchId, serverSeq: room.serverSeq, view, players: this.seatsInfo(room),
      })
    }
  }

  private clearTurnTimer(room: Room): void {
    if (room.turnTimer) clearTimeout(room.turnTimer)
    room.turnTimer = null
    room.turnSeat = null
  }

  private clearIdleTimer(room: Room): void {
    if (room.idleTimer) clearTimeout(room.idleTimer)
    room.idleTimer = null
  }

  private clearRoomTimers(room: Room): void {
    this.clearTurnTimer(room)
    this.clearIdleTimer(room)
    if (room.ttlTimer) clearTimeout(room.ttlTimer)
    room.ttlTimer = null
    for (const seat of room.seats) {
      if (seat?.graceTimer) clearTimeout(seat.graceTimer)
      if (seat) seat.graceTimer = null
    }
  }

  private destroyRoom(room: Room): void {
    room.closed = true
    this.clearRoomTimers(room)
    for (const seat of room.seats) {
      if (seat?.socket && this.memberships.get(seat.socket)?.code === room.code) this.memberships.delete(seat.socket)
    }
    this.rooms.delete(room.code)
  }

  private closeRoom(room: Room, code: CasiloErrorCode): void {
    if (room.closed) return
    for (const seat of room.seats) {
      if (seat?.socket) this.sendError(seat.socket, code, 'closed')
    }
    this.destroyRoom(room)
  }

  private seatIndexOfRole(room: Room, role: XiDachRole): 0 | 1 | null {
    const seat = room.seats.find((entry) => entry?.role === role)
    return seat ? seat.seat : null
  }

  private scheduleTurn(room: Room): void {
    this.clearTurnTimer(room)
    if (room.closed || !room.state || !room.matchId) return
    const role = xiDachTurn(room.state)
    if (!role) {
      this.scheduleIdle(room)
      return
    }
    const index = this.seatIndexOfRole(room, role)
    if (index === null) return
    const seat = room.seats[index]
    if (!seat || !seat.connected) return // paused until the seat reconnects
    room.turnSeat = index
    const matchId = room.matchId
    const handNumber = room.state.handNumber
    room.turnTimer = setTimeout(() => this.expireTurn(room, matchId, index, handNumber), this.turnTimeoutMs)
  }

  private scheduleIdle(room: Room): void {
    this.clearIdleTimer(room)
    if (room.closed) return
    room.idleTimer = setTimeout(() => this.closeRoom(room, 'room_expired'), this.roomIdleMs)
  }

  /** Default legal action when a seat lets its turn time run out. */
  private autoAction(state: XiDachState): XiDachAction | null {
    if (state.phase === 'betting') {
      const stakes = xiDachAllowedStakes(state)
      return stakes.length ? { type: 'bet', stake: stakes[0]!, deck: this.createDeck() } : null
    }
    if (state.phase === 'playerTurn') {
      return xiDachLegal(state, 'player').includes('stand') ? { type: 'stand' } : { type: 'hit' }
    }
    if (state.phase === 'dealerTurn') {
      return xiDachLegal(state, 'dealer').includes('stand') ? { type: 'stand' } : { type: 'hit' }
    }
    if (state.phase === 'handOver') return { type: 'nextHand' }
    return null
  }

  private expireTurn(room: Room, matchId: string, seatIndex: 0 | 1, handNumber: number): void {
    room.turnTimer = null
    room.turnSeat = null
    if (room.closed || room.matchId !== matchId || !room.state || room.state.handNumber !== handNumber) return
    if (room.state.phase === 'matchOver') return
    const role = xiDachTurn(room.state)
    if (!role) return
    const seat = room.seats[seatIndex]
    if (!seat || !seat.connected || seat.role !== role) return
    const action = this.autoAction(room.state)
    if (!action) return
    const applied = applyXiDach(room.state, role, action)
    if (!applied.ok) return
    room.state = applied.state
    this.afterStateChange(room)
  }

  private afterStateChange(room: Room): void {
    if (!room.state) return
    if (room.state.phase === 'matchOver') {
      this.clearTurnTimer(room)
      this.scheduleIdle(room)
    } else {
      this.clearIdleTimer(room)
      this.scheduleTurn(room)
    }
    this.broadcastViews(room)
  }

  private startMatch(room: Room, swapRoles: boolean): void {
    const first = room.seats[0]
    const second = room.seats[1]
    if (!first || !second) return
    this.clearIdleTimer(room)
    this.clearTurnTimer(room)
    if (swapRoles) {
      const previous = first.role
      first.role = second.role
      second.role = previous
    } else {
      first.role = 'player'
      second.role = 'dealer'
    }
    first.rematch = false
    second.rematch = false
    room.matchId = this.newMatchId()
    room.state = newXiDachState()
    room.turnSeat = null
    this.scheduleTurn(room)
    this.broadcastViews(room)
  }

  private maybeRematch(room: Room): void {
    const first = room.seats[0]
    const second = room.seats[1]
    if (!first?.connected || !second?.connected) return
    if (room.state?.phase !== 'matchOver') return
    if (!first.rematch || !second.rematch) return
    // Rematch swaps the seats' roles so both get to be the bettor.
    this.startMatch(room, true)
  }

  private concludeForfeit(room: Room, loserIndex: 0 | 1): void {
    const other = room.seats[1 - loserIndex]
    if (!room.state || room.state.phase === 'matchOver') return
    room.state = {
      ...room.state,
      phase: 'matchOver',
      winner: other?.role ?? null,
      matchEndReason: 'forfeit',
    }
    this.clearTurnTimer(room)
    this.scheduleIdle(room)
  }

  /** Remove a seat for good: the opponent wins by forfeit, or the room closes. */
  private dropSeat(room: Room, index: 0 | 1): void {
    const seat = room.seats[index]
    if (!seat) return
    if (seat.graceTimer) clearTimeout(seat.graceTimer)
    seat.graceTimer = null
    room.seats[index] = null
    const other = room.seats[1 - index]
    if (!other) {
      this.destroyRoom(room)
      return
    }
    if (room.turnSeat === index) this.clearTurnTimer(room)
    if (room.state && room.state.phase !== 'matchOver') {
      this.concludeForfeit(room, index)
      this.broadcastViews(room)
      return
    }
    if (room.state) this.broadcastViews(room)
  }

  /** Explicit leave or a replace-in-place detach: no reconnect grace. */
  private leaveSocket(socket: PvpSocket): void {
    const membership = this.memberships.get(socket)
    if (!membership) return
    this.memberships.delete(socket)
    const room = this.rooms.get(membership.code)
    if (!room) return
    const seat = room.seats[membership.seat]
    if (!seat || seat.socket !== socket) return
    seat.socket = null
    seat.connected = false
    this.dropSeat(room, membership.seat)
  }

  private expireSeat(room: Room, index: 0 | 1): void {
    const seat = room.seats[index]
    if (!seat || seat.connected || room.closed) return
    seat.graceTimer = null
    this.dropSeat(room, index)
  }

  private handleCreate(socket: PvpSocket): void {
    this.leaveSocket(socket)
    if (this.rooms.size >= this.maxRooms) {
      this.sendError(socket, 'server_busy')
      return
    }
    const code = defaultGenerateCode(new Set(this.rooms.keys()))
    const seat: Seat = {
      seat: 0, role: 'player', token: this.newToken(), socket, connected: true,
      rematch: false, graceTimer: null, lastSeq: 0,
    }
    const room: Room = {
      code, seats: [seat, null], matchId: null, state: null, serverSeq: 0,
      turnTimer: null, turnSeat: null, idleTimer: null, ttlTimer: null, closed: false,
    }
    room.ttlTimer = setTimeout(() => this.closeRoom(room, 'room_expired'), this.roomTtlMs)
    this.rooms.set(code, room)
    this.memberships.set(socket, { code, seat: 0 })
    this.sendJoined(room, seat)
  }

  private handleJoin(socket: PvpSocket, code: string, reconnectToken?: string): void {
    const room = this.rooms.get(code)
    if (!room) {
      this.sendError(socket, 'room_not_found')
      return
    }
    if (reconnectToken) {
      const seat = room.seats.find((entry) => entry?.token === reconnectToken) ?? null
      if (!seat) {
        this.sendError(socket, 'room_not_found')
        return
      }
      this.leaveSocket(socket)
      if (seat.graceTimer) clearTimeout(seat.graceTimer)
      seat.graceTimer = null
      if (seat.socket && seat.socket !== socket) {
        const previous = seat.socket
        this.memberships.delete(previous)
        previous.close(1000, 'Reconnected')
      }
      seat.socket = socket
      seat.connected = true
      seat.lastSeq = 0 // a fresh connection counts its own commands from 1
      this.memberships.set(socket, { code, seat: seat.seat })
      this.sendJoined(room, seat)
      if (room.state) {
        this.broadcastViews(room)
        this.maybeRematch(room)
        if (room.state.phase !== 'matchOver') this.scheduleTurn(room)
      }
      return
    }
    const open = room.seats[0] === null ? 0 : room.seats[1] === null ? 1 : null
    if (open === null) {
      this.sendError(socket, 'room_full')
      return
    }
    this.leaveSocket(socket)
    const seat: Seat = {
      seat: open, role: open === 0 ? 'player' : 'dealer', token: this.newToken(), socket,
      connected: true, rematch: false, graceTimer: null, lastSeq: 0,
    }
    room.seats[open] = seat
    this.memberships.set(socket, { code, seat: open })
    this.sendJoined(room, seat)
    if (room.seats[0] && room.seats[1]) {
      // Both seats are here: a new match starts with fresh stacks.
      this.startMatch(room, false)
    }
  }

  private handleAction(socket: PvpSocket, matchId: string, seq: number, command: XiDachCommand): void {
    const membership = this.memberships.get(socket)
    if (!membership) return this.sendError(socket, 'not_in_room')
    const room = this.rooms.get(membership.code)
    const seat = room?.seats[membership.seat] ?? null
    if (!room || !seat || seat.socket !== socket) return this.sendError(socket, 'not_in_room')
    if (!room.state || !room.matchId) return this.sendError(socket, 'wrong_phase')
    if (matchId !== room.matchId) return this.sendError(socket, 'match_mismatch')
    if (seq <= seat.lastSeq) return this.sendError(socket, 'stale_sequence')
    let action: XiDachAction
    if (command.type === 'bet') {
      // Validate before shuffling, so a refused stake never consumes a deck.
      const turn = xiDachTurn(room.state)
      if (turn === null) return this.sendError(socket, 'wrong_phase')
      if (turn !== seat.role) return this.sendError(socket, 'wrong_turn')
      if (!xiDachLegal(room.state, seat.role).includes('bet')) return this.sendError(socket, 'illegal_action')
      if (!Number.isInteger(command.stake) || !xiDachAllowedStakes(room.state).includes(command.stake)) {
        return this.sendError(socket, 'bad_stake')
      }
      action = { type: 'bet', stake: command.stake, deck: this.createDeck() }
    } else {
      action = command
    }
    const applied = applyXiDach(room.state, seat.role, action)
    if (!applied.ok) return this.sendError(socket, applied.code)
    seat.lastSeq = seq
    room.state = applied.state
    this.afterStateChange(room)
  }

  private handleRematch(socket: PvpSocket, matchId: string, seq: number): void {
    const membership = this.memberships.get(socket)
    if (!membership) return this.sendError(socket, 'not_in_room')
    const room = this.rooms.get(membership.code)
    const seat = room?.seats[membership.seat] ?? null
    if (!room || !seat || seat.socket !== socket) return this.sendError(socket, 'not_in_room')
    if (!room.state || !room.matchId) return this.sendError(socket, 'wrong_phase')
    if (matchId !== room.matchId) return this.sendError(socket, 'match_mismatch')
    if (seq <= seat.lastSeq) return this.sendError(socket, 'stale_sequence')
    if (room.state.phase !== 'matchOver') return this.sendError(socket, 'wrong_phase')
    seat.lastSeq = seq
    seat.rematch = true
    if (room.seats[0]?.connected && room.seats[1]?.connected && room.seats[0]?.rematch && room.seats[1]?.rematch) {
      this.maybeRematch(room)
    } else {
      this.broadcastViews(room)
    }
  }

  private checkRateLimit(socket: PvpSocket): 'ok' | 'warn' | 'kick' {
    const current = this.now()
    let state = this.rateLimits.get(socket)
    if (!state || current - state.start >= 1000) {
      state = { start: current, count: 1 }
      this.rateLimits.set(socket, state)
      return 'ok'
    }
    state.count += 1
    if (state.count > this.maxMessagesPerSecond * 2) return 'kick'
    if (state.count > this.maxMessagesPerSecond) return 'warn'
    return 'ok'
  }

  handleRawMessage(socket: PvpSocket, raw: string): void {
    const rate = this.checkRateLimit(socket)
    if (rate === 'kick') {
      this.sendError(socket, 'rate_limited', 'closed')
      this.leaveSocket(socket)
      this.rateLimits.delete(socket)
      socket.close(1008, 'rate_limited')
      return
    }
    if (rate === 'warn') {
      this.sendError(socket, 'rate_limited', 'retry')
      return
    }
    if (typeof raw !== 'string' || raw.length > this.maxMessageBytes) {
      this.sendError(socket, 'invalid_message')
      return
    }
    const parsed = parseCasiloClientMessage(raw)
    if (!parsed.ok) {
      this.sendError(socket, parsed.code)
      return
    }
    const message = parsed.value
    switch (message.type) {
      case 'casilo_create':
        this.handleCreate(socket)
        return
      case 'casilo_join':
        this.handleJoin(socket, message.code, message.reconnectToken)
        return
      case 'casilo_action':
        this.handleAction(socket, message.matchId, message.seq, message.action)
        return
      case 'casilo_rematch':
        this.handleRematch(socket, message.matchId, message.seq)
        return
      case 'casilo_leave':
        this.leaveSocket(socket)
        return
    }
  }

  handleClose(socket: PvpSocket): void {
    this.rateLimits.delete(socket)
    const membership = this.memberships.get(socket)
    if (!membership) return
    this.memberships.delete(socket)
    const room = this.rooms.get(membership.code)
    const seat = room?.seats[membership.seat] ?? null
    if (!room || !seat || seat.socket !== socket) return
    seat.socket = null
    seat.connected = false
    if (room.turnSeat === seat.seat) this.clearTurnTimer(room)
    seat.graceTimer = setTimeout(() => this.expireSeat(room, seat.seat), this.reconnectGraceMs)
    if (room.state) this.broadcastViews(room)
  }

  dispose(): void {
    for (const room of [...this.rooms.values()]) {
      room.closed = true
      this.clearRoomTimers(room)
    }
    this.rooms.clear()
    this.memberships.clear()
    this.rateLimits.clear()
  }
}

