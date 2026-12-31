import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  XIANGQI_DRAW_CAP, XIANGQI_STAKE, XIANGQI_START_CHIPS, xiangqiBotChoice, xiangqiLegalMoves,
  type XiangqiView,
} from '../src/casiloXiangqi'
import {
  parseCasiloServerMessage, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore'

type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: XiangqiView }
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }> & { game: 'xiangqi' }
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
  if (autoCreate) host.send({ v: 1, type: 'casilo_create', game: 'xiangqi' })
  const opened = (host.last() ?? { code: '', reconnectToken: '' }) as JoinedMessage
  const guest = client()
  const join = (target = guest, token?: string, game = 'xiangqi') => target.send({
    v: 1, type: 'casilo_join', game, code: opened.code, ...(token ? { reconnectToken: token } : {}),
  })
  return { engine, host, guest, opened, join, client }
}

const act = (client: { send(data: object): void }, matchId: string, seq: number, action: object) =>
  client.send({ v: 1, type: 'casilo_action', matchId, seq, action })
const rematch = (client: { send(data: object): void }, matchId: string, seq: number) =>
  client.send({ v: 1, type: 'casilo_rematch', matchId, seq })
const errorCodes = (client: { errors(): ErrorMessage[] }) => client.errors().map((m) => m.code)
const MV = (x0: number, y0: number, x1: number, y1: number) => ({ type: 'move', from: { x: x0, y: y0 }, to: { x: x1, y: y1 } })

afterEach(() => { vi.useRealTimers() })

describe('Casilô Cờ tướng room engine — seating and views', () => {
  it('creates a cờ tướng room, refuses a code used by another game and deals the 32-piece board on the second join', () => {
    vi.useFakeTimers()
    const { engine, host, join, client } = setup({}, false)
    host.send({ v: 1, type: 'casilo_create', game: 'xiangqi' })
    const opened = host.joined()[0]!
    expect(opened).toMatchObject({ v: 1, type: 'casilo_joined', game: 'xiangqi', seat: 0, role: 'player', matchId: null, view: null })
    expect(opened.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)
    expect(host.views()).toEqual([])

    // Another game's code check.
    const stranger = client()
    stranger.send({ v: 1, type: 'casilo_join', game: 'bowling', code: opened.code })
    expect(errorCodes(stranger)).toEqual(['wrong_game'])
    stranger.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code: opened.code })
    expect(stranger.joined()[0]).toMatchObject({ game: 'xiangqi', seat: 1, role: 'dealer', view: null })

    const hostView = host.views().at(-1)!
    const guestView = stranger.views().at(-1)!
    expect(hostView.game).toBe('xiangqi')
    expect(hostView.view).toMatchObject({
      you: 'player', side: 'red', phase: 'playing', turn: 'red', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, inCheck: false, ply: 0, quietPlies: 0,
      lastMove: null, legal: ['move'], drawsInRow: 0, result: null, winner: null, matchEndReason: null,
    })
    expect(guestView.view).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'red', legal: [], inCheck: false })
    expect(hostView.view.board).toHaveLength(90)
    expect(hostView.view.board.filter(Boolean)).toHaveLength(32)
    expect(guestView.view.board).toEqual(hostView.view.board)
    // The opening has 44 legal moves for red; red's general sits at (4,0), black's at (4,9).
    expect(xiangqiLegalMoves(hostView.view.board, 'red')).toHaveLength(44)
    expect(hostView.view.board[0 * 9 + 4]).toEqual({ type: 'K', color: 'red' })
    expect(hostView.view.board[9 * 9 + 4]).toEqual({ type: 'K', color: 'black' })
    // A third seat is refused.
    const third = client()
    third.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code: opened.code })
    expect(errorCodes(third)).toEqual(['room_full'])
    engine.dispose()
    void join
  })
})

describe('Casilô Cờ tướng room engine — moves, the whole match and rematch', () => {
  it('alternates colours, broadcasts every move and runs a whole bot-driven match to the server verdict, then rematches fresh', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ maxMessagesPerSecond: 100_000 })
    join()
    const matchId = host.views().at(-1)!.matchId
    const hostView = () => host.views().at(-1)!.view
    const guestView = () => guest.views().at(-1)!.view
    let hostSeq = 0
    let guestSeq = 0

    // Red moves first: the soldier at (4,3) steps to (4,4). The guest sees it and may move.
    act(host, matchId, ++hostSeq, MV(4, 3, 4, 4))
    expect(hostView()).toMatchObject({
      turn: 'black', ply: 1, quietPlies: 0, legal: [],
      lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null },
    })
    expect(guestView()).toMatchObject({ turn: 'black', legal: ['move'] })
    expect(guestView().board[4 * 9 + 4]).toEqual({ type: 'P', color: 'red' })
    expect(guestView().board[3 * 9 + 4]).toBeNull()
    // Black replies: soldier (4,6)→(4,5). Then red's cannon captures the black horse over the black cannon.
    act(guest, matchId, ++guestSeq, MV(4, 6, 4, 5))
    expect(hostView()).toMatchObject({ turn: 'red', ply: 2, legal: ['move'], lastMove: { color: 'black', from: { x: 4, y: 6 }, to: { x: 4, y: 5 }, piece: 'P', captured: null } })
    act(host, matchId, ++hostSeq, MV(1, 2, 1, 9))
    expect(guestView().board[9 * 9 + 1]).toEqual({ type: 'C', color: 'red' })
    expect(guestView().lastMove).toMatchObject({ color: 'red', piece: 'C', captured: 'H' })
    expect(guestView().quietPlies).toBe(0) // a capture resets the quiet counter

    // Now both seats play the legal bot from their own views until the server declares the match over.
    const fromHost = () => hostView()
    const fromGuest = () => guestView()
    let guard = 0
    while (hostView().phase !== 'matchOver' && guard < 3000) {
      guard += 1
      const hv = fromHost()
      const gv = fromGuest()
      if (hv.phase === 'gameOver') {
        // Either seat may ask for the next game; here the host's seat does (the guest would race otherwise).
        act(host, matchId, ++hostSeq, { type: 'nextHand' })
        continue
      }
      if (hv.turn === 'red') {
        const choice = xiangqiBotChoice(hv)
        expect(choice, `host ${hv.ply}`).not.toBeNull()
        if (choice?.type === 'move') act(host, matchId, ++hostSeq, choice)
      } else {
        const choice = xiangqiBotChoice(gv)
        expect(choice, `guest ${gv.ply}`).not.toBeNull()
        if (choice?.type === 'move') act(guest, matchId, ++guestSeq, choice)
      }
    }
    expect(guard).toBeLessThan(3000)
    const finalHost = hostView()
    const finalGuest = guestView()
    expect(finalHost.phase).toBe('matchOver')
    expect(finalGuest.phase).toBe('matchOver')
    expect(finalHost.chips.player + finalHost.chips.dealer).toBe(2 * XIANGQI_START_CHIPS)
    expect(finalGuest.chips).toEqual(finalHost.chips)
    expect(finalHost.winner).toBe(finalGuest.winner)
    expect(finalHost.matchEndReason).toBe(finalGuest.matchEndReason)
    if (finalHost.matchEndReason === 'draws') {
      expect(finalHost.winner).toBeNull()
      expect(finalHost.chips).toEqual({ player: 100, dealer: 100 })
      expect(finalHost.drawsInRow).toBe(XIANGQI_DRAW_CAP)
    } else {
      expect(finalHost.matchEndReason).toBe('chips')
      expect(['player', 'dealer']).toContain(finalHost.winner)
      const loser = finalHost.winner === 'player' ? 'dealer' : 'player'
      expect(finalHost.chips[loser]).toBeLessThan(XIANGQI_STAKE)
    }
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])
    // Between games the reducer reported the reason and the stake; the last one is on the match-over view.
    expect(finalHost.result).not.toBeNull()
    expect(['checkmate', 'stalemate', 'noProgress']).toContain(finalHost.result!.reason)

    // Rematch: both seats ask; fresh stacks, game 1 and the starting board, red to move.
    const finishedMatch = host.views().at(-1)!.matchId
    const overseasCount = host.views().length
    rematch(host, finishedMatch, ++hostSeq)
    expect(host.views().at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true)
    expect(hostView().phase).toBe('matchOver') // waits for the other seat
    expect(host.views().at(-1)!.matchId).toBe(finishedMatch) // no new match while one seat waits
    expect(host.views().length).toBeGreaterThanOrEqual(overseasCount)
    rematch(guest, finishedMatch, ++guestSeq)
    expect(host.views().at(-1)!.matchId).not.toBe(finishedMatch)
    expect(host.views().at(-1)!.matchId).toBe(guest.views().at(-1)!.matchId)
    expect(hostView()).toMatchObject({
      you: 'player', side: 'red', phase: 'playing', handNumber: 1, turn: 'red', legal: ['move'],
      chips: { player: 100, dealer: 100 }, stake: 25, ply: 0, quietPlies: 0, lastMove: null,
      drawsInRow: 0, result: null, winner: null, matchEndReason: null,
    })
    expect(hostView().board.filter(Boolean)).toHaveLength(32)
    expect(guestView()).toMatchObject({ you: 'dealer', side: 'black', turn: 'red', legal: [], chips: { player: 100, dealer: 100 } })
    engine.dispose()
  }, 90_000)
})

describe('Casilô Cờ tướng room engine — malicious commands, timeouts, forfeit and expiry', () => {
  it('refuses wrong-turn, illegal, malformed, stale, outsider, foreign-vocabulary and premature commands', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup()
    join()
    const matchId = host.views().at(-1)!.matchId
    const outsider = client()
    host.clear(); guest.clear()

    // Black is not first; an outsider is not seated.
    act(guest, matchId, 1, MV(4, 6, 4, 5))
    act(outsider, matchId, 1, MV(4, 3, 4, 4))
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    expect(errorCodes(outsider)).toEqual(['not_in_room'])

    // Off-board squares and missing squares never parse into a move command.
    act(host, matchId, 1, { type: 'move', from: { x: 9, y: 0 }, to: { x: 3, y: 1 } })
    act(host, matchId, 1, { type: 'move', from: { x: 4, y: 0 }, to: { x: 4, y: 10 } })
    act(host, matchId, 1, { type: 'move', from: { x: 4, y: 0 } })
    act(host, matchId, 1, { type: 'move' })
    // Other games' vocabularies in a cờ tướng room.
    act(host, matchId, 1, { type: 'hit' })
    act(host, matchId, 1, { type: 'fold' })
    act(host, matchId, 1, { type: 'roll', delivery: 'hook' })
    act(host, matchId, 1, { type: 'pass' })
    // Illegal red moves: a black piece, an empty square, an advisor off its palace diagonal, a horse through a blocked leg.
    act(host, matchId, 1, MV(4, 6, 4, 5)) // black soldier is not red's
    act(host, matchId, 1, MV(0, 1, 0, 2)) // empty square
    act(host, matchId, 1, MV(3, 0, 2, 1)) // advisor outside its palace diagonal
    act(host, matchId, 1, MV(1, 0, 3, 1)) // horse leg (2,0) is occupied by the elephant
    act(host, matchId, 1, { type: 'nextHand' }) // not between games
    act(host, 'other-match', 1, MV(4, 3, 4, 4))
    expect(errorCodes(host)).toEqual([
      'invalid_message', 'invalid_message', 'invalid_message', 'invalid_message',
      'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action',
      'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'match_mismatch',
    ])
    // A rematch while the game is live is a phase error.
    rematch(host, matchId, 2)
    expect(errorCodes(host).at(-1)).toBe('wrong_phase')
    // None of the refused commands changed the table or reached the guest.
    expect(guest.views()).toEqual([])
    // The legal red move reaches the guest; replaying it is stale.
    host.clear(); guest.clear()
    act(host, matchId, 1, MV(4, 3, 4, 4))
    expect(guest.views()).toHaveLength(1)
    expect(guest.views()[0]!.view).toMatchObject({ turn: 'black', ply: 1, quietPlies: 0, legal: ['move'] })
    expect(guest.views()[0]!.view.lastMove).toEqual({ color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null })
    act(host, matchId, 1, MV(4, 3, 4, 4))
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
    // Red (host) times out: the bot moves for red.
    vi.advanceTimersByTime(5000)
    expect(hostView().ply).toBe(1)
    expect(hostView().turn).toBe('black')
    expect(hostView().lastMove?.color).toBe('red')
    // Black (guest) times out: the bot moves for black.
    vi.advanceTimersByTime(5000)
    expect(hostView().ply).toBe(2)
    expect(hostView().turn).toBe('red')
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
    act(host, matchId, 1, MV(4, 3, 4, 4)) // red soldier forward; black to move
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
    const rejoinedView = rejoined.view as XiangqiView
    expect(rejoinedView).toMatchObject({ you: 'dealer', side: 'black', turn: 'black', ply: 1, legal: ['move'] })
    expect(rejoinedView.board[4 * 9 + 4]).toEqual({ type: 'P', color: 'red' })
    // The reattached socket counts sequences from 1 again.
    act(guest, matchId, 1, MV(4, 6, 4, 5))
    expect(host.views().at(-1)!.view).toMatchObject({ turn: 'red', ply: 2 })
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
    noisy.send({ v: 1, type: 'casilo_create', game: 'xiangqi' })
    const matchId = noisy.joined().at(-1)?.matchId ?? ''
    for (let seq = 1; seq <= 6; seq += 1) {
      noisy.send({ v: 1, type: 'casilo_action', matchId, seq, action: MV(4, 3, 4, 4) })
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
