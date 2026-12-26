import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHESS_DRAW_CAP, CHESS_STAKE, CHESS_START_CHIPS, chessBotChoice, chessLegalMoves,
  type ChessView,
} from '../src/casiloChess'
import {
  parseCasiloServerMessage, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore'

type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: ChessView }
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }> & { game: 'chess' }
type ErrorMessage = Extract<CasiloServerMessage, { type: 'casilo_error' }>

function setup(options: CasiloRoomEngineOptions = {}, autoCreate = true) {
  const engine = new CasiloRoomEngine({
    reconnectGraceMs: 1000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000,
    ...options,
  })
  const client = () => {
    const messages: CasiloServerMessage[] = []
    const socket = {
      open: true,
      isOpen() { return this.open },
      close() { this.open = false; engine.handleClose(socket) },
      send(raw: string) {
        const parsed = parseCasiloServerMessage(raw)
        if (!parsed.ok) throw new Error(`server sent an invalid frame: ${parsed.code}`)
        messages.push(parsed.value)
      },
    }
    return {
      socket, messages,
      send(data: object) { engine.handleRawMessage(socket, JSON.stringify(data)) },
      last: () => messages.at(-1),
      clear() { messages.length = 0 },
      joined: () => messages.filter((m): m is Extract<CasiloServerMessage, { type: 'casilo_joined' }> => m.type === 'casilo_joined') as unknown as JoinedMessage[],
      views: () => messages.filter((m): m is Extract<CasiloServerMessage, { type: 'casilo_view' }> => m.type === 'casilo_view') as unknown as ViewMessage[],
      errors: () => messages.filter((m): m is ErrorMessage => m.type === 'casilo_error'),
      disconnect() { socket.open = false; engine.handleClose(socket) },
    }
  }
  const host = client()
  if (autoCreate) host.send({ v: 1, type: 'casilo_create', game: 'chess' })
  const opened = (host.last() ?? { code: '', reconnectToken: '' }) as JoinedMessage
  const guest = client()
  const join = (target = guest, token?: string, game = 'chess') => target.send({
    v: 1, type: 'casilo_join', game, code: opened.code, ...(token ? { reconnectToken: token } : {}),
  })
  return { engine, host, guest, opened, join, client }
}

const act = (client: { send(data: object): void }, matchId: string, seq: number, action: object) =>
  client.send({ v: 1, type: 'casilo_action', matchId, seq, action })
const rematch = (client: { send(data: object): void }, matchId: string, seq: number) =>
  client.send({ v: 1, type: 'casilo_rematch', matchId, seq })
const errorCodes = (client: { errors(): ErrorMessage[] }) => client.errors().map((m) => m.code)
const a1 = (x: number, y: number) => ({ x, y })
const MV = (x0: number, y0: number, x1: number, y1: number, promotion?: string) => ({
  type: 'move', from: a1(x0, y0), to: a1(x1, y1), ...(promotion ? { promotion } : {}),
})

afterEach(() => { vi.useRealTimers() })

describe('Casilô Cờ vua room engine — seating and views', () => {
  it('creates a chess room, refuses a code used by another game and starts game 1 on the second join', () => {
    vi.useFakeTimers()
    const { engine, host, join, client } = setup({}, false)
    host.send({ v: 1, type: 'casilo_create', game: 'chess' })
    const opened = host.joined()[0]!
    expect(opened).toMatchObject({ v: 1, type: 'casilo_joined', game: 'chess', seat: 0, role: 'player', matchId: null, view: null })
    expect(opened.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)
    expect(host.views()).toEqual([])

    // Another game's code check.
    const stranger = client()
    stranger.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code: opened.code })
    expect(errorCodes(stranger)).toEqual(['wrong_game'])
    stranger.send({ v: 1, type: 'casilo_join', game: 'chess', code: opened.code })
    expect(stranger.joined()[0]).toMatchObject({ game: 'chess', seat: 1, role: 'dealer', view: null })

    const hostView = host.views().at(-1)!
    const guestView = stranger.views().at(-1)!
    expect(hostView.game).toBe('chess')
    expect(hostView.view).toMatchObject({
      you: 'player', side: 'white', phase: 'playing', turn: 'white', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, inCheck: false, ply: 0, halfmoveClock: 0,
      lastMove: null, legal: ['move'], drawsInRow: 0, result: null, winner: null, matchEndReason: null,
      ep: null, castling: { whiteK: true, whiteQ: true, blackK: true, blackQ: true },
    })
    expect(guestView.view).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'white', legal: [], inCheck: false })
    expect(hostView.view.board).toHaveLength(64)
    expect(hostView.view.board.filter(Boolean)).toHaveLength(32)
    expect(guestView.view.board).toEqual(hostView.view.board)
    // 20 legal opening moves for white; kings on e1 (x 4, y 0) and e8 (x 4, y 7).
    expect(chessLegalMoves(chessFromView(hostView.view))).toHaveLength(20)
    // A third seat is refused.
    const third = client()
    third.send({ v: 1, type: 'casilo_join', game: 'chess', code: opened.code })
    expect(errorCodes(third)).toEqual(['room_full'])
    engine.dispose()
    void join
  })
})

/** Build the small position shape the pure rules read from a seat view. */
function chessFromView(view: ChessView) {
  return { board: view.board, turn: view.side, castling: view.castling, ep: view.ep }
}

describe('Casilô Cờ vua room engine — moves, the whole match and rematch', () => {
  it('alternates colours, broadcasts every move and runs a whole bot-driven match to the server verdict, then rematches fresh', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ maxMessagesPerSecond: 100_000 })
    join()
    const matchId = host.views().at(-1)!.matchId
    const hostView = () => host.views().at(-1)!.view
    const guestView = () => guest.views().at(-1)!.view
    let hostSeq = 0
    let guestSeq = 0

    // White moves first: 1. e4. The guest sees it and may move.
    act(host, matchId, ++hostSeq, MV(4, 1, 4, 3))
    expect(hostView()).toMatchObject({
      turn: 'black', ply: 1, halfmoveClock: 0, legal: [], ep: { x: 4, y: 2 },
      lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false },
    })
    expect(guestView()).toMatchObject({ turn: 'black', legal: ['move'], ep: { x: 4, y: 2 } })
    expect(guestView().board[3 * 8 + 4]).toEqual({ type: 'P', color: 'white' })
    expect(guestView().board[1 * 8 + 4]).toBeNull()
    // Black replies 1…e5.
    act(guest, matchId, ++guestSeq, MV(4, 6, 4, 4))
    expect(hostView()).toMatchObject({ turn: 'white', ply: 2, legal: ['move'], ep: { x: 4, y: 5 } })
    // 2. Nf3 — the halfmove clock counts quiet plies.
    act(host, matchId, ++hostSeq, MV(6, 0, 5, 2))
    expect(guestView()).toMatchObject({ turn: 'black', ply: 3, halfmoveClock: 1, lastMove: { color: 'white', piece: 'N' } })

    // Both seats play the legal bot from their own views until the server declares the match over.
    let guard = 0
    while (hostView().phase !== 'matchOver' && guard < 3000) {
      guard += 1
      const hv = hostView()
      const gv = guestView()
      if (hv.phase === 'gameOver') {
        // Either seat may ask for the next game; here the host's seat does (the guest would race otherwise).
        act(host, matchId, ++hostSeq, { type: 'nextHand' })
        continue
      }
      if (hv.turn === 'white') {
        const choice = chessBotChoice(hv)
        expect(choice, `host ply ${hv.ply}`).not.toBeNull()
        if (choice?.type === 'move') act(host, matchId, ++hostSeq, choice)
      } else {
        const choice = chessBotChoice(gv)
        expect(choice, `guest ply ${gv.ply}`).not.toBeNull()
        if (choice?.type === 'move') act(guest, matchId, ++guestSeq, choice)
      }
    }
    expect(guard).toBeLessThan(3000)
    const finalHost = hostView()
    const finalGuest = guestView()
    expect(finalHost.phase).toBe('matchOver')
    expect(finalGuest.phase).toBe('matchOver')
    expect(finalHost.chips.player + finalHost.chips.dealer).toBe(2 * CHESS_START_CHIPS)
    expect(finalGuest.chips).toEqual(finalHost.chips)
    expect(finalHost.winner).toBe(finalGuest.winner)
    expect(finalHost.matchEndReason).toBe(finalGuest.matchEndReason)
    if (finalHost.matchEndReason === 'draws') {
      expect(finalHost.winner).toBeNull()
      expect(finalHost.chips).toEqual({ player: 100, dealer: 100 })
      expect(finalHost.drawsInRow).toBe(CHESS_DRAW_CAP)
    } else {
      expect(finalHost.matchEndReason).toBe('chips')
      expect(['player', 'dealer']).toContain(finalHost.winner)
      const loser = finalHost.winner === 'player' ? 'dealer' : 'player'
      expect(finalHost.chips[loser]).toBeLessThan(CHESS_STAKE)
    }
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])
    expect(finalHost.result).not.toBeNull()
    expect(['checkmate', 'stalemate', 'fiftyMove', 'repetition', 'insufficientMaterial']).toContain(finalHost.result!.reason)

    // Rematch: both seats ask; fresh stacks, game 1 and the starting board, white to move.
    const finishedMatch = host.views().at(-1)!.matchId
    const beforeCount = host.views().length
    rematch(host, finishedMatch, ++hostSeq)
    expect(host.views().at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true)
    expect(hostView().phase).toBe('matchOver') // waits for the other seat
    expect(host.views().at(-1)!.matchId).toBe(finishedMatch)
    expect(host.views().length).toBeGreaterThanOrEqual(beforeCount)
    rematch(guest, finishedMatch, ++guestSeq)
    expect(host.views().at(-1)!.matchId).not.toBe(finishedMatch)
    expect(host.views().at(-1)!.matchId).toBe(guest.views().at(-1)!.matchId)
    expect(hostView()).toMatchObject({
      you: 'player', side: 'white', phase: 'playing', handNumber: 1, turn: 'white', legal: ['move'],
      chips: { player: 100, dealer: 100 }, stake: 25, ply: 0, halfmoveClock: 0, lastMove: null,
      drawsInRow: 0, result: null, winner: null, matchEndReason: null, ep: null,
      castling: { whiteK: true, whiteQ: true, blackK: true, blackQ: true },
    })
    expect(hostView().board.filter(Boolean)).toHaveLength(32)
    expect(guestView()).toMatchObject({ you: 'dealer', side: 'black', turn: 'white', legal: [], chips: { player: 100, dealer: 100 } })
    engine.dispose()
  })
})

describe('Casilô Cờ vua room engine — malicious commands, timeouts, forfeit and expiry', () => {
  it('refuses wrong-turn, illegal, malformed, stale, outsider, foreign-vocabulary and premature commands', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup()
    join()
    const matchId = host.views().at(-1)!.matchId
    const outsider = client()
    host.clear(); guest.clear()

    // Black is not first; an outsider is not seated.
    act(guest, matchId, 1, MV(4, 6, 4, 4))
    act(outsider, matchId, 1, MV(4, 1, 4, 3))
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    expect(errorCodes(outsider)).toEqual(['not_in_room'])

    // Off-board squares, missing squares and a bad promotion never parse into a command.
    act(host, matchId, 1, { type: 'move', from: { x: 8, y: 0 }, to: { x: 4, y: 3 } })
    act(host, matchId, 1, { type: 'move', from: { x: 4, y: 1 }, to: { x: 4, y: 8 } })
    act(host, matchId, 1, { type: 'move', from: { x: 4, y: 1 } })
    act(host, matchId, 1, { type: 'move' })
    act(host, matchId, 1, { type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion: 'K' })
    // Other games' vocabularies in a chess room.
    act(host, matchId, 1, { type: 'hit' })
    act(host, matchId, 1, { type: 'roll', delivery: 'hook' })
    act(host, matchId, 1, { type: 'pass' })
    // Illegal white moves: a black piece, an empty square, a blocked rook, a pawn three squares, a forbidden castle.
    act(host, matchId, 1, MV(4, 6, 4, 4)) // black pawn
    act(host, matchId, 1, MV(4, 2, 4, 3)) // empty square
    act(host, matchId, 1, MV(0, 0, 0, 2)) // rook blocked by its own pawn on a2
    act(host, matchId, 1, MV(4, 1, 4, 5)) // pawn three squares
    act(host, matchId, 1, MV(4, 0, 6, 0)) // castle blocked by pieces
    act(host, matchId, 1, { type: 'nextHand' }) // not between games
    act(host, 'other-match', 1, MV(4, 1, 4, 3))
    // Off-board squares for chess parse as board squares (the shared move shape allows 0..8 × 0..9) but the chess rules refuse them as illegal moves.
    expect(errorCodes(host)).toEqual([
      'illegal_action', 'illegal_action', 'invalid_message', 'invalid_message', 'invalid_message',
      'illegal_action', 'illegal_action', 'illegal_action',
      'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action',
      'match_mismatch',
    ])
    // A rematch while the game is live is a phase error.
    rematch(host, matchId, 2)
    expect(errorCodes(host).at(-1)).toBe('wrong_phase')
    // None of the refused commands changed the table or reached the guest.
    expect(guest.views()).toEqual([])
    // The legal move 1. e4 reaches the guest; replaying it is stale.
    host.clear(); guest.clear()
    act(host, matchId, 1, MV(4, 1, 4, 3))
    expect(guest.views()).toHaveLength(1)
    expect(guest.views()[0]!.view).toMatchObject({ turn: 'black', ply: 1, halfmoveClock: 0, legal: ['move'], ep: { x: 4, y: 2 } })
    expect(guest.views()[0]!.view.lastMove).toEqual({ color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false })
    act(host, matchId, 1, MV(4, 1, 4, 3))
    expect(errorCodes(host)).toEqual(['stale_sequence'])
    expect(guest.views()).toHaveLength(1)
    engine.dispose()
  })

  it('auto-plays legal moves for a timed-out seat and does not stall the game', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ turnTimeoutMs: 5000, reconnectGraceMs: 1000, roomTtlMs: 10_000_000, maxMessagesPerSecond: 100_000 })
    join()
    const hostView = () => host.views().at(-1)!.view
    const guestView = () => guest.views().at(-1)!.view
    // White (host) times out: the bot moves for white.
    vi.advanceTimersByTime(5000)
    expect(hostView().ply).toBe(1)
    expect(hostView().turn).toBe('black')
    expect(hostView().lastMove?.color).toBe('white')
    // Black (guest) times out: the bot moves for black.
    vi.advanceTimersByTime(5000)
    expect(hostView().ply).toBe(2)
    expect(hostView().turn).toBe('white')
    expect(hostView().lastMove?.color).toBe('black')
    // Keep the timeouts going: the game progresses without any command from either seat.
    for (let step = 0; step < 10; step += 1) vi.advanceTimersByTime(5000)
    expect(hostView().ply).toBeGreaterThan(8)
    expect(guestView().ply).toBe(hostView().ply)
    expect(hostView().chips.player + hostView().chips.dealer).toBe(200)
    engine.dispose()
  })

  it('pauses the timer while the seat that must move is away, reattaches inside the grace and awards a forfeit after it', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ reconnectGraceMs: 8000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000 })
    join()
    const hostView = () => host.views().at(-1)!.view
    const guestToken = guest.joined()[0]!.reconnectToken
    const roomCode = host.joined()[0]!.code
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, MV(4, 1, 4, 3)) // 1. e4; black to move
    expect(hostView()).toMatchObject({ turn: 'black', ply: 1 })
    host.clear(); guest.clear()
    guest.disconnect() // the seat that must move goes away
    // The timer pauses instead of moving for the absent seat.
    vi.advanceTimersByTime(4000)
    expect(host.views().length).toBe(1) // one view marking the guest away
    expect(host.views()[0]!.view).toMatchObject({ turn: 'black', ply: 1 })
    expect(host.views()[0]!.players.find((p) => p.seat === 1)?.connected).toBe(false)
    // Guest reconnects inside the grace window: same seat, same board, same turn.
    guest.socket.open = true
    join(guest, guestToken)
    const rejoined = guest.joined().at(-1)!
    expect(rejoined).toMatchObject({ code: roomCode, seat: 1, role: 'dealer', matchId })
    const rejoinedView = rejoined.view as ChessView
    expect(rejoinedView).toMatchObject({ you: 'dealer', side: 'black', turn: 'black', ply: 1, legal: ['move'], ep: { x: 4, y: 2 } })
    expect(rejoinedView.board[3 * 8 + 4]).toEqual({ type: 'P', color: 'white' })
    // The reattached socket counts sequences from 1 again: 1…e5.
    act(guest, matchId, 1, MV(4, 6, 4, 4))
    expect(host.views().at(-1)!.view).toMatchObject({ turn: 'white', ply: 2, lastMove: { color: 'black', piece: 'P' } })
    // Host disappears for good: after the grace window the dealer wins by forfeit.
    host.disconnect()
    vi.advanceTimersByTime(8001)
    const forfeit = guest.views().at(-1)!.view
    expect(forfeit.phase).toBe('matchOver')
    expect(forfeit.winner).toBe('dealer')
    expect(forfeit.matchEndReason).toBe('forfeit')
    expect(forfeit.legal).toEqual([])
    expect(guest.views().at(-1)!.players.map((p) => p.seat)).toEqual([1])
    // Leaving closes the room.
    guest.send({ v: 1, type: 'casilo_leave' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('closes a room at its TTL, clears every timer on dispose and rate-limits a flooding socket', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({
      roomIdleMs: 2000, roomTtlMs: 30000, turnTimeoutMs: 60000, maxMessagesPerSecond: 2,
    })
    join()
    vi.advanceTimersByTime(2500)
    expect(engine.getRoomCount()).toBe(1) // an active room never closes early
    vi.advanceTimersByTime(30000)
    expect(errorCodes(host)).toEqual(['room_expired'])
    expect(host.errors()[0]!.reason).toBe('closed')
    expect(errorCodes(guest)).toEqual(['room_expired'])
    expect(engine.getRoomCount()).toBe(0)

    const noisy = client()
    noisy.send({ v: 1, type: 'casilo_create', game: 'go' })
    expect(errorCodes(noisy)).toEqual(['unsupported_game'])
    noisy.send({ v: 1, type: 'casilo_create', game: 'chess' })
    const matchId = noisy.joined().at(-1)?.matchId ?? ''
    for (let seq = 1; seq <= 6; seq += 1) {
      noisy.send({ v: 1, type: 'casilo_action', matchId, seq, action: MV(4, 1, 4, 3) })
    }
    expect(noisy.errors().some((m) => m.code === 'rate_limited' && m.reason === 'retry')).toBe(true)
    expect(noisy.errors().at(-1)).toMatchObject({ code: 'rate_limited', reason: 'closed' })
    expect(noisy.socket.isOpen()).toBe(false)
    engine.dispose()
    expect(engine.getRoomCount()).toBe(0)
    vi.advanceTimersByTime(120000)
    expect(vi.getTimerCount()).toBe(0)
  })
})
