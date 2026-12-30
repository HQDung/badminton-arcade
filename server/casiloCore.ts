// Authoritative Casilô room engine. Runs the shared Xì dách, Hold'em, Tiến lên
// and ten-pin bowling reducers on the server: it owns shuffling, the full deck,
// both hands, the secret bowling roll stream and the legal transitions. Sockets only ever receive their own seat's redacted
// view, and every command is checked for sender, room, game, phase, turn,
// legal action, amount and per-seat sequence before it can change anything.
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../src/multiplayer/protocol.ts'
import {
  CASILO_PROTOCOL_VERSION, casiloErrorText, parseCasiloClientMessage,
  type CasiloErrorCode, type CasiloGame, type CasiloSeatInfo, type CasiloServerMessage, type CasiloView,
} from '../src/multiplayer/casiloProtocol.ts'
import { guardCardRoundLeave } from '../src/casiloRound.ts'
import {
  applyXiDach, newXiDachState, randomXiDachSeed, shuffledXiDachDeck,
  xiDachAllowedStakes, xiDachLegal, xiDachTurn, xiDachView, type XiDachAction, type XiDachCard, type XiDachView,
  type XiDachCommand, type XiDachRole, type XiDachState,
} from '../src/casiloXiDach.ts'
import {
  applyHoldem, holdemLegalInfo, holdemTurn, holdemView, newHoldemMatch, randomHoldemSeed,
  shuffledHoldemDeck, type HoldemAction, type HoldemCard, type HoldemCommand, type HoldemRole,
  type HoldemState, type HoldemView,
} from '../src/casiloHoldem.ts'
import {
  applyTienLen, newTienLenMatch, randomTienLenSeed, shuffledTienLenDeck, tienLenBotChoice,
  tienLenTurn, tienLenView, type TienLenAction, type TienLenCard, type TienLenCommand, type TienLenView,
  type TienLenState,
} from '../src/casiloTienLen.ts'
import {
  applyBowling, bowlingBotChoice, bowlingRolls, bowlingTurn, bowlingView, newBowlingMatch,
  randomBowlingSeed, type BowlingAction, type BowlingCommand, type BowlingState,
} from '../src/casiloBowling.ts'
import {
  applyXiangqi, newXiangqiMatch, xiangqiBotChoice, xiangqiTurn, xiangqiView,
  type XiangqiAction, type XiangqiCommand, type XiangqiState,
} from '../src/casiloXiangqi.ts'
import {
  applyChess, chessBotChoice, chessTurn, chessView, newChessMatch,
  type ChessAction, type ChessCommand, type ChessState,
} from '../src/casiloChess.ts'
import type { PvpSocket } from './roomCore.ts'

export type CasiloRoomEngineOptions = {
  /** How long a disconnected seat keeps its place before forfeiting. */
  reconnectGraceMs?: number
  /** Automatic legal action (stand, forced draw, next bet; or Hold'em check/fold, next hand) after this long. */
  turnTimeoutMs?: number
  /** A finished match with no rematch closes after this long. */
  roomIdleMs?: number
  /** Absolute lifetime of any room, whatever happens. */
  roomTtlMs?: number
  maxMessagesPerSecond?: number
  maxRooms?: number
  maxMessageBytes?: number
  now?: () => number
  /** Server-owned Xì dách shuffle; injectable so tests can replay exact deals. */
  createDeck?: () => XiDachCard[]
  /** Server-owned Hold'em shuffle; injectable so tests can replay exact deals. */
  createHoldemDeck?: () => HoldemCard[]
  /** Server-owned Tiến lên shuffle; injectable so tests can replay exact deals. */
  createTienLenDeck?: () => TienLenCard[]
  /** Server-owned bowling roll stream; injectable so tests can replay exact rolls. */
  createBowlingRolls?: () => number[]
  newMatchId?: () => string
  newToken?: () => string
}

type CasiloRole = XiDachRole
type Table =
  | { game: 'xi-dach'; state: XiDachState }
  | { game: 'holdem'; state: HoldemState }
  | { game: 'tien-len'; state: TienLenState }
  | { game: 'bowling'; state: BowlingState }
  | { game: 'xiangqi'; state: XiangqiState }
  | { game: 'chess'; state: ChessState }
type WireCommand = XiDachCommand | HoldemCommand | TienLenCommand | BowlingCommand | XiangqiCommand | ChessCommand
type WireAction = XiDachAction | HoldemAction | TienLenAction | BowlingAction | XiangqiAction | ChessAction

type Seat = {
  seat: 0 | 1
  role: CasiloRole
  token: string
  socket: PvpSocket | null
  connected: boolean
  rematch: boolean
  graceTimer: ReturnType<typeof setTimeout> | null
  /** The terminal hand this replacement entered after its wager was resolved. */
  inheritedHand: number | null
  /** Last accepted command sequence for this seat on its current connection. */
  lastSeq: number
}

type Room = {
  code: string
  game: CasiloGame
  seats: [Seat | null, Seat | null]
  matchId: string | null
  table: Table | null
  serverSeq: number
  turnTimer: ReturnType<typeof setTimeout> | null
  /** Seat whose turn the timer covers; null while paused or between hands. */
  turnSeat: 0 | 1 | null
  idleTimer: ReturnType<typeof setTimeout> | null
  ttlTimer: ReturnType<typeof setTimeout> | null
  closed: boolean
  /** Authoritative stacks before blinds for every current Hold'em hand. */
  holdemStartingChips: Record<CasiloRole, number> | null
  /** Card seats that have confirmed processing of this terminal hand. */
  settlementPending: Set<CasiloRole>
  /** Socket callbacks can answer a terminal view synchronously, unlike real I/O.
   * Serialize their receipts until every seat has the same terminal snapshot. */
  callbackDepth: number
  deferredReceipts: Array<{ socket: PvpSocket; matchId: string; handNumber: number }>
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

const tableOver = (table: Table | null): boolean => table !== null && table.state.phase === 'matchOver'
const tableTurn = (table: Table): CasiloRole | null => {
  if (table.game === 'xi-dach') return xiDachTurn(table.state)
  if (table.game === 'holdem') return holdemTurn(table.state)
  if (table.game === 'tien-len') return tienLenTurn(table.state)
  if (table.game === 'bowling') return bowlingTurn(table.state)
  if (table.game === 'xiangqi') return xiangqiTurn(table.state)
  return chessTurn(table.state)
}
const tableView = (table: Table, role: CasiloRole): CasiloView => {
  if (table.game === 'xi-dach') return xiDachView(table.state, role)
  if (table.game === 'holdem') return holdemView(table.state, role)
  if (table.game === 'tien-len') return tienLenView(table.state, role)
  if (table.game === 'bowling') return bowlingView(table.state, role)
  if (table.game === 'xiangqi') return xiangqiView(table.state, role)
  return chessView(table.state, role)
}

/** Which game a wire command belongs to; nextHand exists in every vocabulary. */
function commandGame(command: WireCommand): CasiloGame | 'both' {
  switch (command.type) {
    case 'hit': case 'stand': return 'xi-dach'
    case 'fold': case 'check': case 'call': case 'allIn': case 'raise': return 'holdem'
    case 'bet': return 'stake' in command ? 'xi-dach' : 'holdem'
    case 'play': case 'pass': return 'tien-len'
    case 'roll': return 'bowling'
    case 'move': return 'both' // board games: the room decides which rules apply
    case 'nextHand': return 'both'
  }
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
  private readonly createHoldemDeck: () => HoldemCard[]
  private readonly createTienLenDeck: () => TienLenCard[]
  private readonly createBowlingRolls: () => number[]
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
    this.createHoldemDeck = options.createHoldemDeck ?? (() => shuffledHoldemDeck(randomHoldemSeed()))
    this.createTienLenDeck = options.createTienLenDeck ?? (() => shuffledTienLenDeck(randomTienLenSeed()))
    this.createBowlingRolls = options.createBowlingRolls ?? (() => bowlingRolls(randomBowlingSeed()))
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

  private nextHandAllowed(room: Room): boolean {
    return room.settlementPending.size === 0 && room.seats.every((seat) => seat?.connected)
  }

  private inheritedHand(room: Room, seat: Seat): true | undefined {
    const phase = room.table?.state.phase
    return seat.inheritedHand !== null && seat.inheritedHand === room.table?.state.handNumber
      && (phase === 'handOver' || phase === 'matchOver') ? true : undefined
  }

  private viewFor(room: Room, seat: Seat): CasiloView | null {
    if (!room.table) return null
    let view = tableView(room.table, seat.role)
    if (room.table.game === 'holdem' && room.holdemStartingChips) {
      // A terminal may be the first packet an original seat actually receives.
      // Its escrow cannot reconstruct the opening from chips that include awards.
      const holdem = view as HoldemView
      view = {
        ...holdem,
        startingChips: room.holdemStartingChips[seat.role],
        opponentStartingChips: room.holdemStartingChips[seat.role === 'player' ? 'dealer' : 'player'],
      }
    }
    if (view.phase !== 'handOver' || this.nextHandAllowed(room)) return view
    // Do not advertise an action that the settlement gate would reject. The
    // last ACK broadcasts a fresh snapshot with nextHand enabled.
    if (room.table.game === 'holdem') {
      const holdem = view as HoldemView
      return { ...holdem, legal: { ...holdem.legal, actions: holdem.legal.actions.filter((action) => action !== 'nextHand') } }
    }
    if (room.table.game === 'xi-dach') {
      const cards = view as XiDachView
      return { ...cards, legal: cards.legal.filter((action) => action !== 'nextHand') }
    }
    const cards = view as TienLenView
    return { ...cards, legal: cards.legal.filter((action) => action !== 'nextHand') }
  }

  private sendJoined(room: Room, seat: Seat): void {
    this.emitToSocket(room, () => this.send(seat.socket, {
      v: CASILO_PROTOCOL_VERSION, type: 'casilo_joined', game: room.game,
      code: room.code, seat: seat.seat, role: seat.role, reconnectToken: seat.token,
      matchId: room.matchId, serverSeq: room.serverSeq, players: this.seatsInfo(room),
      view: this.viewFor(room, seat), inheritedHand: this.inheritedHand(room, seat),
    }))
  }

  private sendView(room: Room, seat: Seat): void {
    if (!room.table || !room.matchId || !seat.connected) return
    room.serverSeq += 1
    this.emitToSocket(room, () => this.send(seat.socket, {
      v: CASILO_PROTOCOL_VERSION, type: 'casilo_view', game: room.table!.game,
      matchId: room.matchId!, serverSeq: room.serverSeq, view: this.viewFor(room, seat)!, players: this.seatsInfo(room),
      inheritedHand: this.inheritedHand(room, seat),
    }))
  }

  /** Push each connected seat its own redacted view of the current match. */
  private broadcastViews(room: Room): void {
    if (!room.table || !room.matchId) return
    room.serverSeq += 1
    this.emitToSocket(room, () => {
      for (const seat of room.seats) {
        if (!seat || !seat.connected || !room.table || !room.matchId) continue
        const view = this.viewFor(room, seat)!
        this.send(seat.socket, {
          v: CASILO_PROTOCOL_VERSION, type: 'casilo_view', game: room.table.game,
          matchId: room.matchId, serverSeq: room.serverSeq, view, players: this.seatsInfo(room),
          inheritedHand: this.inheritedHand(room, seat),
        })
      }
    })
  }

  private emitToSocket(room: Room, emit: () => void): void {
    room.callbackDepth += 1
    try { emit() } finally {
      room.callbackDepth -= 1
      // Flush in browser-event order. In particular, a nextHand from a
      // reentrant second-seat ACK cannot be overwritten by the old broadcast.
      if (room.callbackDepth === 0) {
        while (room.deferredReceipts.length > 0 && !room.closed) {
          const pending = room.deferredReceipts.shift()!
          this.handleResultAck(pending.socket, pending.matchId, pending.handNumber)
        }
      }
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

  private seatIndexOfRole(room: Room, role: CasiloRole): 0 | 1 | null {
    const seat = room.seats.find((entry) => entry?.role === role)
    return seat ? seat.seat : null
  }

  private scheduleTurn(room: Room): void {
    this.clearTurnTimer(room)
    if (room.closed || !room.table || !room.matchId) return
    const role = tableTurn(room.table)
    if (!role) {
      this.scheduleIdle(room)
      return
    }
    const index = this.seatIndexOfRole(room, role)
    if (index === null) return
    const seat = room.seats[index]
    if (!seat || !seat.connected) return // paused until the seat reconnects
    if ((guardCardRoundLeave(room.table) || room.table.state.phase === 'handOver')
      && room.seats.some((entry) => !entry?.connected)) return // preserve the missing settlement snapshot
    if (room.table.state.phase === 'handOver' && room.settlementPending.has(seat.role)) return
    room.turnSeat = index
    const matchId = room.matchId
    const handNumber = room.table.state.handNumber
    room.turnTimer = setTimeout(() => this.expireTurn(room, matchId, index, handNumber), this.turnTimeoutMs)
  }

  private scheduleIdle(room: Room): void {
    this.clearIdleTimer(room)
    if (room.closed) return
    room.idleTimer = setTimeout(() => this.closeRoom(room, 'room_expired'), this.roomIdleMs)
  }

  /** Default legal action when a seat lets its turn time run out. */
  private autoAction(table: Table): WireAction | null {
    if (table.game === 'chess') {
      const role = tableTurn(table)
      if (!role) return null
      // Chess is perfect information: the legal bot reads the public board in the seat's view.
      return chessBotChoice(chessView(table.state, role))
    }
    if (table.game === 'xiangqi') {
      const role = tableTurn(table)
      if (!role) return null
      // Cờ tướng is perfect information: the legal bot reads the public board in the seat's view.
      return xiangqiBotChoice(xiangqiView(table.state, role))
    }
    if (table.game === 'bowling') {
      const role = tableTurn(table)
      if (!role) return null
      // The legal bot reads only the seat's redacted view; between games it starts the next one.
      const choice = bowlingBotChoice(bowlingView(table.state, role))
      if (!choice) return null
      return choice.type === 'nextHand' ? { type: 'nextHand', rolls: this.createBowlingRolls() } : choice
    }
    if (table.game === 'tien-len') {
      const role = tableTurn(table)
      if (!role) return null
      // The legal bot reads only the seat's redacted view; between hands it deals the next one.
      const choice = tienLenBotChoice(tienLenView(table.state, role))
      if (!choice) return null
      return choice.type === 'nextHand' ? { type: 'nextHand', deck: this.createTienLenDeck() } : choice
    }
    if (table.game === 'xi-dach') {
      const state = table.state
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
    const state = table.state
    if (state.phase === 'handOver') return { type: 'nextHand', deck: this.createHoldemDeck() }
    if (state.phase === 'matchOver' || !holdemTurn(state)) return null
    // A timed-out seat checks when it is free, and folds to any bet.
    const legal = holdemLegalInfo(state)
    if (legal.canCheck) return { type: 'check' }
    if (legal.canFold) return { type: 'fold' }
    return null
  }

  /** Mark a terminal card snapshot for replay until both wallets acknowledge it. */
  private storeState(room: Room, table: Table): { ok: true } {
    const previous = room.table
    if (table.game === 'holdem' && previous?.game === 'holdem'
      && table.state.handNumber !== previous.state.handNumber) {
      // The previous hand's final chips already include its award; collect
      // the outstanding commitments, but never infer a baseline from a result.
      room.holdemStartingChips = {
        player: previous.state.chips.player + previous.state.committed.player,
        dealer: previous.state.chips.dealer + previous.state.committed.dealer,
      }
    }
    if ((table.state.phase === 'handOver' || table.state.phase === 'matchOver') && this.isCardTable(table)) {
      // NextHand may itself deal an all-in terminal. A different hand number
      // must not clear that new snapshot's own two-seat receipt barrier.
      room.settlementPending = new Set<CasiloRole>(['player', 'dealer'])
    }
    room.table = table
    return { ok: true }
  }

  /** Apply one action in the room's game vocabulary and swap in the new state. */
  private applyAndStore(room: Room, role: CasiloRole, action: WireAction): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table) return { ok: false, code: 'wrong_phase' }
    if (action.type === 'nextHand' && table.state.phase === 'handOver'
      && (room.seats.some((seat) => !seat?.connected) || room.settlementPending.size > 0)) {
      // A connected old document may already be unloading. Both seats must
      // confirm their terminal reconciliation before replacing its snapshot.
      return { ok: false, code: room.settlementPending.size > 0 ? 'settlement_pending' : 'opponent_away' }
    }
    if (table.game === 'xi-dach') {
      const result = applyXiDach(table.state, role, action as XiDachAction)
      if (!result.ok) return { ok: false, code: result.code }
      return this.storeState(room, { game: 'xi-dach', state: result.state })
    }
    if (table.game === 'holdem') {
      const result = applyHoldem(table.state, role, action as HoldemAction)
      if (!result.ok) return { ok: false, code: result.code }
      return this.storeState(room, { game: 'holdem', state: result.state })
    }
    if (table.game === 'tien-len') {
      const result = applyTienLen(table.state, role, action as TienLenAction)
      if (!result.ok) return { ok: false, code: result.code }
      return this.storeState(room, { game: 'tien-len', state: result.state })
    }
    if (table.game === 'bowling') {
      const result = applyBowling(table.state, role, action as BowlingAction)
      if (!result.ok) return { ok: false, code: result.code }
      room.settlementPending.clear()
      room.table = { game: 'bowling', state: result.state }
      return { ok: true }
    }
    if (table.game === 'xiangqi') {
      const result = applyXiangqi(table.state, role, action as XiangqiAction)
      if (!result.ok) return { ok: false, code: result.code }
      room.settlementPending.clear()
      room.table = { game: 'xiangqi', state: result.state }
      return { ok: true }
    }
    const result = applyChess(table.state, role, action as ChessAction)
    if (!result.ok) return { ok: false, code: result.code }
    room.settlementPending.clear()
    room.table = { game: 'chess', state: result.state }
    return { ok: true }
  }

  private expireTurn(room: Room, matchId: string, seatIndex: 0 | 1, handNumber: number): void {
    room.turnTimer = null
    room.turnSeat = null
    if (room.closed || room.matchId !== matchId || !room.table || room.table.state.handNumber !== handNumber) return
    if (tableOver(room.table)) return
    const role = tableTurn(room.table)
    if (!role) return
    const seat = room.seats[seatIndex]
    if (!seat || !seat.connected || seat.role !== role) return
    const action = this.autoAction(room.table)
    if (!action) return
    const applied = this.applyAndStore(room, role, action)
    if (!applied.ok) return
    this.afterStateChange(room)
  }

  private afterStateChange(room: Room): void {
    if (!room.table) return
    const table = room.table
    const terminal = table.state.phase === 'handOver' || table.state.phase === 'matchOver'
    // Install the receipt barrier before delivering a terminal frame. Real
    // sockets reply later; the deterministic test transport may reply inline.
    if (terminal && this.isCardTable(table)) room.settlementPending = new Set<CasiloRole>(['player', 'dealer'])
    if (tableOver(room.table)) {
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
    first.inheritedHand = null
    second.inheritedHand = null
    first.rematch = false
    second.rematch = false
    room.matchId = this.newMatchId()
    room.settlementPending.clear()
    room.turnSeat = null
    if (room.game === 'xi-dach') {
      if (swapRoles) {
        const previous = first.role
        first.role = second.role
        second.role = previous
      } else {
        first.role = 'player'
        second.role = 'dealer'
      }
      room.table = { game: 'xi-dach', state: newXiDachState() }
    } else if (room.game === 'holdem') {
      // Hold'em seats are symmetric; the button rotates hand by hand inside the state.
      first.role = 'player'
      second.role = 'dealer'
      room.table = { game: 'holdem', state: newHoldemMatch(this.createHoldemDeck(), 'player') }
    } else if (room.game === 'tien-len') {
      // Tiến lên seats are symmetric too; the 3♠ holder opens, then winners lead.
      first.role = 'player'
      second.role = 'dealer'
      room.table = { game: 'tien-len', state: newTienLenMatch(this.createTienLenDeck()) }
    } else if (room.game === 'bowling') {
      // Bowling seats are symmetric; the player bowls first in every frame, stacks carry game to game.
      first.role = 'player'
      second.role = 'dealer'
      room.table = { game: 'bowling', state: newBowlingMatch(this.createBowlingRolls()) }
    } else if (room.game === 'xiangqi') {
      // Cờ tướng: the seat holder plays red (first), the guest plays black; stacks carry game to game.
      first.role = 'player'
      second.role = 'dealer'
      room.table = { game: 'xiangqi', state: newXiangqiMatch() }
    } else {
      // Cờ vua: the seat holder plays white (first), the guest plays black; stacks carry game to game.
      first.role = 'player'
      second.role = 'dealer'
      room.table = { game: 'chess', state: newChessMatch() }
    }
    const table = room.table
    if (!table) return
    room.holdemStartingChips = table.game === 'holdem'
      ? { player: table.state.chips.player + table.state.committed.player, dealer: table.state.chips.dealer + table.state.committed.dealer }
      : null
    if (table.state.phase === 'handOver' || table.state.phase === 'matchOver') room.settlementPending = new Set<CasiloRole>(['player', 'dealer'])
    this.scheduleTurn(room)
    this.broadcastViews(room)
  }

  private maybeRematch(room: Room): void {
    const first = room.seats[0]
    const second = room.seats[1]
    if (!first?.connected || !second?.connected || room.settlementPending.size > 0) return
    if (!tableOver(room.table)) return
    if (!first.rematch || !second.rematch) return
    // A Xì dách rematch swaps the seats' roles so both get to be the bettor;
    // Hold'em keeps the seats and starts a new match with fresh stacks.
    this.startMatch(room, room.game === 'xi-dach')
  }

  private concludeForfeit(room: Room, loserIndex: 0 | 1): void {
    const other = room.seats[1 - loserIndex]
    if (!room.table || tableOver(room.table)) return
    const winner = other?.role ?? null
    if (room.table.game === 'xi-dach') {
      room.table = { game: 'xi-dach', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
    } else if (room.table.game === 'holdem') {
      room.table = { game: 'holdem', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
    } else if (room.table.game === 'tien-len') {
      room.table = { game: 'tien-len', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
    } else if (room.table.game === 'bowling') {
      room.table = { game: 'bowling', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
    } else if (room.table.game === 'xiangqi') {
      room.table = { game: 'xiangqi', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
    } else {
      room.table = { game: 'chess', state: { ...room.table.state, phase: 'matchOver', winner, matchEndReason: 'forfeit' } }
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
    if (room.table && !tableOver(room.table)) {
      const awaitingNextHand = room.table.state.phase === 'handOver'
      this.concludeForfeit(room, index)
      // A settled hand changes its terminal semantics when its opponent leaves.
      // The replacement never owed the departed seat's settlement receipt.
      if (this.isCardTable(room.table)) room.settlementPending = new Set<CasiloRole>(awaitingNextHand ? [other.role] : ['player', 'dealer'])
      this.broadcastViews(room)
      return
    }
    if (room.table) this.broadcastViews(room)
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

  private isCardTable(table: Table): boolean {
    return table.game === 'xi-dach' || table.game === 'holdem' || table.game === 'tien-len'
  }

  private liveCardSeat(socket: PvpSocket): boolean {
    const membership = this.memberships.get(socket)
    const room = membership && this.rooms.get(membership.code)
    return room?.table != null && guardCardRoundLeave(room.table)
  }

  private handleCreate(socket: PvpSocket, game: CasiloGame): void {
    if (this.liveCardSeat(socket)) { this.sendError(socket, 'round_active'); return }
    this.leaveSocket(socket)
    if (this.rooms.size >= this.maxRooms) {
      this.sendError(socket, 'server_busy')
      return
    }
    const code = defaultGenerateCode(new Set(this.rooms.keys()))
    const seat: Seat = {
      seat: 0, role: 'player', token: this.newToken(), socket, connected: true,
      rematch: false, graceTimer: null, lastSeq: 0, inheritedHand: null,
    }
    const room: Room = {
      code, game, seats: [seat, null], matchId: null, table: null, serverSeq: 0,
      callbackDepth: 0, deferredReceipts: [], holdemStartingChips: null,
      turnTimer: null, turnSeat: null, idleTimer: null,
      ttlTimer: null, closed: false, settlementPending: new Set<CasiloRole>(),
    }
    room.ttlTimer = setTimeout(() => this.closeRoom(room, 'room_expired'), this.roomTtlMs)
    this.rooms.set(code, room)
    this.memberships.set(socket, { code, seat: 0 })
    this.sendJoined(room, seat)
  }

  private handleJoin(socket: PvpSocket, code: string, game: CasiloGame, reconnectToken?: string): void {
    const membership = this.memberships.get(socket)
    const live = this.liveCardSeat(socket)
    if (live && membership?.code !== code) { this.sendError(socket, 'round_active'); return }
    const room = this.rooms.get(code)
    if (!room) {
      this.sendError(socket, 'room_not_found')
      return
    }
    if (room.game !== game) {
      this.sendError(socket, 'wrong_game')
      return
    }
    const assigned = reconnectToken ? room.seats.find((entry) => entry?.token === reconnectToken) : null
    if (live && (!membership || !assigned || assigned !== room.seats[membership.seat])) {
      // A forged or another seat's token does not cancel a committed hand.
      this.sendError(socket, 'round_active')
      return
    }
    if (reconnectToken) {
      const seat = assigned
      if (!seat) {
        this.sendError(socket, 'room_not_found')
        return
      }
      if (seat.socket === socket && membership?.code === code && room.seats[membership.seat] === seat) {
        // A duplicated join on this authenticated socket is not a disconnect.
        // Refresh the view idempotently without reopening its action sequence.
        // The client does not reset its own counter when it was never detached.
        this.sendJoined(room, seat)
        if (room.table) this.broadcastViews(room)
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
      if (room.table) {
        this.broadcastViews(room)
        this.maybeRematch(room)
        if (!tableOver(room.table)) this.scheduleTurn(room)
      }
      return
    }
    const open = room.seats[0] === null ? 0 : room.seats[1] === null ? 1 : null
    if (open === null) {
      this.sendError(socket, 'room_full')
      return
    }
    this.leaveSocket(socket)
    // Xì dách swaps betting roles on rematch; seat index is not a role.
    const inheritedRole = room.table?.game === 'xi-dach'
      ? room.seats[1 - open]?.role === 'player' ? 'dealer' : 'player'
      : open === 0 ? 'player' : 'dealer'
    const seat: Seat = {
      seat: open, role: inheritedRole, token: this.newToken(), socket,
      connected: true, rematch: false, graceTimer: null, lastSeq: 0, inheritedHand: null,
    }
    room.seats[open] = seat
    if (room.table && this.isCardTable(room.table)) seat.inheritedHand = room.table.state.handNumber
    this.memberships.set(socket, { code, seat: open })
    this.sendJoined(room, seat)
    if (room.table?.game === 'xi-dach' || room.table?.game === 'holdem' || room.table?.game === 'tien-len') {
      // A replacement inherits the replayable result; it must not erase an
      // outstanding result owed to the surviving seat.
      this.broadcastViews(room)
      return
    }
    if (room.seats[0] && room.seats[1]) {
      // Both seats are here: a new match starts with fresh stacks.
      this.startMatch(room, false)
    }
  }

  private handleXiDachAction(room: Room, seat: Seat, command: XiDachCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'xi-dach') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') this.clearTurnTimer(room)
    const state = table.state
    if (command.type === 'nextHand' && state.phase === 'handOver' && room.settlementPending.has(seat.role)) {
      // Replaying this legal claim must retain the missing dealer receipt; it
      // cannot install a new betting view which would erase that terminal.
      this.broadcastViews(room)
      return { ok: false, code: 'settlement_pending' }
    }
    if (command.type === 'bet') {
      // Validate before shuffling, so a refused stake never consumes a deck.
      const turn = xiDachTurn(state)
      if (turn === null) return { ok: false, code: 'wrong_phase' }
      if (turn !== seat.role) return { ok: false, code: 'wrong_turn' }
      if (!xiDachLegal(state, seat.role).includes('bet')) return { ok: false, code: 'illegal_action' }
      if (!Number.isInteger(command.stake) || !xiDachAllowedStakes(state).includes(command.stake)) {
        return { ok: false, code: 'bad_stake' }
      }
      return this.applyAndStore(room, seat.role, { type: 'bet', stake: command.stake, deck: this.createDeck() })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleHoldemAction(room: Room, seat: Seat, command: HoldemCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'holdem') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') {
      if (table.state.phase !== 'handOver') return { ok: false, code: 'illegal_action' }
      return this.applyAndStore(room, seat.role, { type: 'nextHand', deck: this.createHoldemDeck() })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleTienLenAction(room: Room, seat: Seat, command: TienLenCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'tien-len') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') {
      if (table.state.phase !== 'handOver') return { ok: false, code: 'illegal_action' }
      return this.applyAndStore(room, seat.role, { type: 'nextHand', deck: this.createTienLenDeck() })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleBowlingAction(room: Room, seat: Seat, command: BowlingCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'bowling') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') {
      if (table.state.phase !== 'gameOver') return { ok: false, code: 'illegal_action' }
      return this.applyAndStore(room, seat.role, { type: 'nextHand', rolls: this.createBowlingRolls() })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleXiangqiAction(room: Room, seat: Seat, command: XiangqiCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'xiangqi') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') {
      if (table.state.phase !== 'gameOver') return { ok: false, code: 'illegal_action' }
      return this.applyAndStore(room, seat.role, { type: 'nextHand' })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleChessAction(room: Room, seat: Seat, command: ChessCommand): { ok: true } | { ok: false; code: CasiloErrorCode } {
    const table = room.table
    if (!table || table.game !== 'chess') return { ok: false, code: 'wrong_phase' }
    if (command.type === 'nextHand') {
      if (table.state.phase !== 'gameOver') return { ok: false, code: 'illegal_action' }
      return this.applyAndStore(room, seat.role, { type: 'nextHand' })
    }
    return this.applyAndStore(room, seat.role, command)
  }

  private handleAction(socket: PvpSocket, matchId: string, seq: number, command: WireCommand): void {
    const membership = this.memberships.get(socket)
    if (!membership) return this.sendError(socket, 'not_in_room')
    const room = this.rooms.get(membership.code)
    const seat = room?.seats[membership.seat] ?? null
    if (!room || !seat || seat.socket !== socket) return this.sendError(socket, 'not_in_room')
    if (!room.table || !room.matchId) return this.sendError(socket, 'wrong_phase')
    if (matchId !== room.matchId) return this.sendError(socket, 'match_mismatch')
    if (seq <= seat.lastSeq) return this.sendError(socket, 'stale_sequence')
    // A command from the other game's vocabulary is not legal at this table.
    const target = commandGame(command)
    if (target !== 'both' && target !== room.game) return this.sendError(socket, 'illegal_action')
    const result = room.game === 'xi-dach'
      ? this.handleXiDachAction(room, seat, command as XiDachCommand)
      : room.game === 'holdem'
        ? this.handleHoldemAction(room, seat, command as HoldemCommand)
        : room.game === 'tien-len'
          ? this.handleTienLenAction(room, seat, command as TienLenCommand)
          : room.game === 'bowling'
            ? this.handleBowlingAction(room, seat, command as BowlingCommand)
            : room.game === 'xiangqi'
              ? this.handleXiangqiAction(room, seat, command as XiangqiCommand)
              : this.handleChessAction(room, seat, command as ChessCommand)
    if (!result.ok) return this.sendError(socket, result.code)
    seat.lastSeq = seq
    this.afterStateChange(room)
  }

  private handleRematch(socket: PvpSocket, matchId: string, seq: number): void {
    const membership = this.memberships.get(socket)
    if (!membership) return this.sendError(socket, 'not_in_room')
    const room = this.rooms.get(membership.code)
    const seat = room?.seats[membership.seat] ?? null
    if (!room || !seat || seat.socket !== socket) return this.sendError(socket, 'not_in_room')
    if (!room.table || !room.matchId) return this.sendError(socket, 'wrong_phase')
    if (matchId !== room.matchId) return this.sendError(socket, 'match_mismatch')
    if (seq <= seat.lastSeq) return this.sendError(socket, 'stale_sequence')
    if (!tableOver(room.table)) return this.sendError(socket, 'wrong_phase')
    if (room.table.state.phase === 'matchOver' && this.isCardTable(room.table)
      && room.settlementPending.size > 0) {
      seat.rematch = false
      this.broadcastViews(room)
      return
    }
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
        this.handleCreate(socket, message.game)
        return
      case 'casilo_join':
        this.handleJoin(socket, message.code, message.game, message.reconnectToken)
        return
      case 'casilo_action':
        this.handleAction(socket, message.matchId, message.seq, message.action)
        return
      case 'casilo_rematch':
        this.handleRematch(socket, message.matchId, message.seq)
        return
      case 'casilo_result_ack': {
        this.handleResultAck(socket, message.matchId, message.handNumber)
        return
      }
      case 'casilo_leave':
        if (this.liveCardSeat(socket)) { this.sendError(socket, 'round_active'); return }
        this.send(socket, { v: 1, type: 'casilo_left' })
        this.leaveSocket(socket)
        return
    }
  }

  private handleResultAck(socket: PvpSocket, matchId: string, handNumber: number): void {
    const membership = this.memberships.get(socket)
    const room = membership ? this.rooms.get(membership.code) : null
    const seat = membership ? room?.seats[membership.seat] : null
    if (!room?.table || !seat || seat.socket !== socket || room.matchId !== matchId
      || room.table.state.handNumber !== handNumber || !this.isCardTable(room.table)) return
    if (room.callbackDepth > 0) {
      // A receipt can be repeated while its terminal frame is being
      // redelivered. Keep only the first one; echoing every repeat would
      // recursively ACK fresh frames until the rate limiter closes the seat.
      if (room.settlementPending.has(seat.role)
        && !room.deferredReceipts.some((pending) => pending.socket === socket && pending.matchId === matchId && pending.handNumber === handNumber)) {
        room.deferredReceipts.push({ socket, matchId, handNumber })
      }
      return
    }
    const replay = room.settlementPending.has(seat.role)
    if (!replay) return
    room.settlementPending.delete(seat.role)
    // A terminal view is replayable: a reconnecting document may have paid
    // its wager but missed the result packet. Re-delivery is idempotent at
    // the reducer/wallet and lets it acknowledge the exact same hand.
    if (replay && room.settlementPending.size === 0) {
      if (room.table.state.phase === 'matchOver') this.maybeRematch(room)
      this.broadcastViews(room)
    } else this.sendView(room, seat)
    if (room.table.state.phase === 'handOver') this.scheduleTurn(room)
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
    if (room.table) this.broadcastViews(room)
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
