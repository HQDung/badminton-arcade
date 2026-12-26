import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BOWLING_ROLLS_PER_MATCH, bowlingRolls, type BowlingView,
} from '../src/casiloBowling'
import {
  parseCasiloServerMessage, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore'

/** The player's pairs draw 60 (170 straight), the dealer's draw 40 (180 straight): the dealer wins. */
function dealerBeatsStream(): number[] {
  return Array.from({ length: BOWLING_ROLLS_PER_MATCH }, (_, i) => {
    const playerSlot = i < 36 ? i % 4 === 0 || i % 4 === 1 : i <= 38
    return playerSlot ? 60 : 40
  })
}
/** Both seats draw the same value: 60 → 170 each (a push). */
const tieStream = (): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, () => 60)

type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: BowlingView }
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }> & { game: 'bowling' }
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
  if (autoCreate) host.send({ v: 1, type: 'casilo_create', game: 'bowling' })
  const opened = (host.last() ?? { code: '', reconnectToken: '' }) as JoinedMessage
  const guest = client()
  const join = (target = guest, token?: string, game = 'bowling') => target.send({
    v: 1, type: 'casilo_join', game, code: opened.code, ...(token ? { reconnectToken: token } : {}),
  })
  return { engine, host, guest, opened, join, client }
}

const act = (client: { send(data: object): void }, matchId: string, seq: number, action: object) =>
  client.send({ v: 1, type: 'casilo_action', matchId, seq, action })
const rematch = (client: { send(data: object): void }, matchId: string, seq: number) =>
  client.send({ v: 1, type: 'casilo_rematch', matchId, seq })
const errorCodes = (client: { errors(): ErrorMessage[] }) => client.errors().map((m) => m.code)

afterEach(() => { vi.useRealTimers() })

describe('Casilô Bowling room engine — seating and redacted views', () => {
  it('creates a bowling room, refuses a code used by another game, and starts game 1 on the second join', () => {
    vi.useFakeTimers()
    const { engine, host, join, client } = setup({ createBowlingRolls: () => dealerBeatsStream() }, false)
    host.send({ v: 1, type: 'casilo_create', game: 'bowling' })
    const opened = host.joined()[0]!
    expect(opened).toMatchObject({ v: 1, type: 'casilo_joined', game: 'bowling', seat: 0, role: 'player', matchId: null, view: null })
    expect(opened.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)
    expect(host.views()).toEqual([]) // alone at the table: no game yet

    // Another game's code check: a Tiến lên join on a bowling code is refused as the wrong game.
    const stranger = client()
    stranger.send({ v: 1, type: 'casilo_join', game: 'tien-len', code: opened.code })
    expect(errorCodes(stranger)).toEqual(['wrong_game'])
    stranger.send({ v: 1, type: 'casilo_join', game: 'bowling', code: opened.code })
    const joined = stranger.joined()[0]!
    expect(joined).toMatchObject({ game: 'bowling', seat: 1, role: 'dealer', view: null })

    // Both seats receive game 1: ten empty frames each, 100/100 chips, stake 25, the player to bowl.
    const hostView = host.views().at(-1)!
    const guestView = stranger.views().at(-1)!
    expect(hostView.game).toBe('bowling')
    expect(hostView.view).toMatchObject({
      you: 'player', phase: 'playing', turn: 'player', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, legal: ['roll'],
      totals: { player: null, dealer: null }, lastRoll: null, result: null, winner: null, matchEndReason: null,
    })
    expect(guestView.view).toMatchObject({
      you: 'dealer', phase: 'playing', turn: 'player', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, legal: [], lastRoll: null,
    })
    expect(hostView.view.frames.player).toHaveLength(10)
    expect(hostView.view.frames.dealer).toHaveLength(10)
    expect(hostView.view.frames.player.every((f) => f.rolls.length === 0 && f.symbols.length === 0 && f.total === null && f.cumulative === null)).toBe(true)
    expect(hostView.view.current).toEqual({ seat: 'player', frame: 1, roll: 1, standing: 10, rolls: [] })
    expect(guestView.view.current).toEqual(hostView.view.current)
    // The secret roll stream never travels to a seat.
    for (const seat of [hostView.view, guestView.view]) {
      const text = JSON.stringify(seat)
      expect(text).not.toContain('nextRollIndex')
      expect(Object.keys(seat)).not.toContain('rolls')
      expect(text).not.toContain('"rolls":[6') // the stream's own array is never in the view
    }
    // Another seat joining the same code is full (2/2).
    const third = client()
    third.send({ v: 1, type: 'casilo_join', game: 'bowling', code: opened.code })
    expect(errorCodes(third)).toEqual(['room_full'])
    engine.dispose()
    void join
  })
})

describe('Casilô Bowling room engine — frames, games, chip verdict and rematch', () => {
  it('alternates frames, settles a game with its stake, runs four games to the chip verdict and rematches fresh', () => {
    vi.useFakeTimers()
    let streamIndex = 0
    const streams = [dealerBeatsStream(), tieStream(), dealerBeatsStream(), dealerBeatsStream(), dealerBeatsStream(), dealerBeatsStream()]
    const { engine, host, guest, join } = setup({
      // The loop below drives a whole match inside one fake second.
      maxMessagesPerSecond: 100_000,
      createBowlingRolls: () => streams[Math.min(streamIndex++, streams.length - 1)]!,
    })
    join()
    const matchId = host.views().at(-1)!.matchId
    const hostView = () => host.views().at(-1)!.view
    const guestView = () => guest.views().at(-1)!.view
    let hostSeq = 0
    let guestSeq = 0
    const hostRoll = (delivery = 'straight') => act(host, matchId, ++hostSeq, { type: 'roll', delivery })
    const guestRoll = (delivery = 'straight') => act(guest, matchId, ++guestSeq, { type: 'roll', delivery })

    // Game 1 (dealer beats the player's straight): the player bowls first and completes the frame before the dealer.
    hostRoll()
    // Roll value 60 with the straight on a full rack: 7 + (60 % 3) = 7 pins, 3 standing.
    expect(hostView()).toMatchObject({ turn: 'player', lastRoll: { seat: 'player', frame: 1, roll: 1, delivery: 'straight', pins: 7 } })
    expect(hostView().current).toMatchObject({ seat: 'player', frame: 1, roll: 2, standing: 3 })
    expect(guestView().lastRoll).toMatchObject({ seat: 'player', pins: 7 })
    expect(guestView().frames.player[0]!.rolls).toEqual([7])
    expect(guestView().legal).toEqual([])
    hostRoll()
    expect(hostView()).toMatchObject({ turn: 'dealer', lastRoll: { seat: 'player', frame: 1, roll: 2, pins: 3, spare: true } })
    expect(guestView().legal).toEqual(['roll'])
    expect(guestView().current).toMatchObject({ seat: 'dealer', frame: 1, roll: 1, standing: 10 })
    guestRoll()
    // The dealer's rolls draw 40: 7 + (40 % 3) = 8 pins, 2 standing.
    expect(guestView()).toMatchObject({ turn: 'dealer', lastRoll: { seat: 'dealer', frame: 1, roll: 1, pins: 8 } })
    guestRoll()
    expect(hostView()).toMatchObject({ turn: 'player', lastRoll: { seat: 'dealer', frame: 1, roll: 2, pins: 2, spare: true } })
    expect(hostView().current).toMatchObject({ seat: 'player', frame: 2, roll: 1, standing: 10 })

    // Play the rest of the match through the wire: whoever may roll does, and the session seat starts each next game.
    let guard = 0
    while (hostView().phase !== 'matchOver' && guard < 400) {
      guard += 1
      const hv = hostView()
      const gv = guestView()
      if (hv.phase === 'gameOver') {
        // Either seat may start the next game; here the host's seat does.
        act(host, matchId, ++hostSeq, { type: 'nextHand' })
        continue
      }
      if (hv.turn === 'player') hostRoll()
      else if (gv.turn === 'dealer') guestRoll()
    }
    expect(guard).toBeLessThan(400)
    const finalHost = hostView()
    const finalGuest = guestView()
    expect(finalHost).toMatchObject({ phase: 'matchOver', winner: 'dealer', matchEndReason: 'chips', chips: { player: 0, dealer: 200 } })
    expect(finalGuest).toMatchObject({ phase: 'matchOver', winner: 'dealer', chips: { player: 0, dealer: 200 } })
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])
    // The tie game pushed: no chips moved, and the match took five streams (game 1 + pushed game 2 + three games).
    const gameOvers = host.views().filter((m) => m.view.phase === 'gameOver')
    expect(gameOvers.length).toBeGreaterThanOrEqual(4)
    const pushed = gameOvers.find((m) => m.view.result?.winner === null)
    expect(pushed).toBeDefined()
    expect(pushed!.view.result).toMatchObject({ winner: null, stake: 0, playerTotal: 170, dealerTotal: 170 })
    expect(streamIndex).toBe(5)

    // A seat that has no chips cannot cover the stake; the chip total stays 200 across the whole match.
    expect(finalHost.chips.player + finalHost.chips.dealer).toBe(200)

    // Rematch: both seats ask; fresh stacks and game 1 again, the already-played stream index moves on.
    const finishedMatch = host.views().at(-1)!.matchId
    const before = streamIndex
    rematch(host, finishedMatch, ++hostSeq)
    expect(host.views().at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true)
    expect(hostView().phase).toBe('matchOver') // waits for the other seat
    rematch(guest, finishedMatch, ++guestSeq)
    expect(host.views().at(-1)!.matchId).not.toBe(finishedMatch)
    expect(host.views().at(-1)!.matchId).toBe(guest.views().at(-1)!.matchId)
    expect(hostView()).toMatchObject({
      you: 'player', phase: 'playing', handNumber: 1, turn: 'player', legal: ['roll'],
      chips: { player: 100, dealer: 100 }, stake: 25, totals: { player: null, dealer: null }, result: null, winner: null,
    })
    expect(hostView().frames.player.every((f) => f.rolls.length === 0)).toBe(true)
    expect(guestView()).toMatchObject({ you: 'dealer', phase: 'playing', turn: 'player', chips: { player: 100, dealer: 100 } })
    expect(streamIndex).toBe(before + 1)
    engine.dispose()
  })
})

describe('Casilô Bowling room engine — malicious commands, timeouts, forfeit and expiry', () => {
  it('refuses out-of-turn, unknown-delivery, stale, outsider, foreign-vocabulary, premature and rematch-during-play commands', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({ createBowlingRolls: () => dealerBeatsStream() })
    join()
    const matchId = host.views().at(-1)!.matchId
    const outsider = client()
    host.clear(); guest.clear()

    // The dealer is not first.
    act(guest, matchId, 1, { type: 'roll', delivery: 'straight' })
    // A delivery that is not one of the three is not even a valid frame.
    act(host, matchId, 1, { type: 'roll', delivery: 'spin' })
    act(host, matchId, 1, { type: 'roll' })
    // Other games' vocabularies in a bowling room.
    act(host, matchId, 1, { type: 'hit' })
    act(host, matchId, 1, { type: 'fold' })
    act(host, matchId, 1, { type: 'play', cards: [{ rank: 3, suit: 0 }] })
    act(host, matchId, 1, { type: 'bet', stake: 10 })
    // A next game before the game has settled.
    act(host, matchId, 1, { type: 'nextHand' })
    // A command for another match.
    act(host, 'other-match', 1, { type: 'roll', delivery: 'straight' })
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    expect(errorCodes(host)).toEqual([
      'invalid_message', 'invalid_message', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action',
      'illegal_action', 'match_mismatch',
    ])
    // The outsider is not seated.
    act(outsider, matchId, 1, { type: 'roll', delivery: 'straight' })
    expect(errorCodes(outsider)).toEqual(['not_in_room'])
    // A rematch while the game is live is a phase error.
    rematch(host, matchId, 2)
    expect(errorCodes(host).at(-1)).toBe('wrong_phase')
    // None of the refused commands reached the other seat or changed the table.
    expect(host.views()).toEqual([])
    expect(guest.views()).toEqual([])
    engine.dispose()
  })

  it('lets the legal bot bowl a timed-out seat and start the next game, without any client command', () => {
    vi.useFakeTimers()
    let produced = 0
    const { engine, host, guest, join } = setup({
      turnTimeoutMs: 5000, reconnectGraceMs: 1000, roomTtlMs: 10_000_000,
      createBowlingRolls: () => { produced += 1; return bowlingRolls(9000 + produced) },
    })
    join()
    const hostView = () => host.views().at(-1)!.view
    expect(hostView()).toMatchObject({ phase: 'playing', turn: 'player', handNumber: 1 })
    // The player's seat times out: the legal bot bowls for it (hook on the full rack, straight on a leave).
    vi.advanceTimersByTime(5000)
    expect(hostView().lastRoll).not.toBeNull()
    expect(hostView().lastRoll!.seat).toBe('player')
    expect(hostView().frames.player[0]!.rolls.length).toBeGreaterThan(0)
    // Now the dealer's seat replies through the same timeouts until the match has a winner.
    const seenSeats = new Set<string>()
    let steps = 0
    for (; steps < 4000 && hostView().phase !== 'matchOver'; steps += 1) {
      vi.advanceTimersByTime(5000)
      const roll = hostView().lastRoll
      if (roll) seenSeats.add(`${roll.seat}`)
    }
    expect(steps).toBeLessThan(4000)
    const final = hostView()
    expect(final.phase).toBe('matchOver')
    expect(final.matchEndReason).toBe('chips')
    expect(['player', 'dealer']).toContain(final.winner)
    expect(final.chips[final.winner!]).toBeGreaterThanOrEqual(125)
    expect(final.chips[final.winner === 'player' ? 'dealer' : 'player']).toBeLessThan(25)
    expect(final.chips.player + final.chips.dealer).toBe(200)
    expect(final.handNumber).toBeGreaterThan(1)
    expect(seenSeats.size).toBe(2)
    expect(produced).toBeGreaterThan(1) // an auto next game consumed a fresh stream
    expect(guest.views().length).toBeGreaterThan(20)
    engine.dispose()
  })

  it('pauses the timer while the seat that must act is away, reattaches inside the grace and awards a forfeit after it', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      reconnectGraceMs: 8000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000,
      createBowlingRolls: () => dealerBeatsStream(),
    })
    join()
    const hostView = () => host.views().at(-1)!.view
    const hostToken = host.joined()[0]!.reconnectToken
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'roll', delivery: 'straight' }) // roll 60: 7 pins, still the player's turn
    expect(hostView().current).toMatchObject({ seat: 'player', roll: 2, standing: 3 })
    host.clear(); guest.clear()
    host.disconnect()
    // The disconnected seat holds the turn: the timer pauses instead of bowling for it.
    vi.advanceTimersByTime(4000)
    expect(host.views()).toEqual([]) // the host socket is closed: nothing is delivered to it
    // The guest sees the host marked away, and the table stays exactly where it was: no roll happened during those 4 s.
    expect(guest.views()).toHaveLength(1)
    expect(guest.views()[0]!.players.find((p) => p.seat === 0)?.connected).toBe(false)
    expect(guest.views()[0]!.view).toMatchObject({ phase: 'playing', turn: 'player', current: { seat: 'player', frame: 1, roll: 2, standing: 3, rolls: [7] } })
    // Reconnect inside the window: same seat, same frames, same cursor, sequences restart at 1.
    host.socket.open = true
    join(host, hostToken)
    const rejoined = host.joined().at(-1)!
    expect(rejoined).toMatchObject({ code: host.joined()[0]!.code, seat: 0, role: 'player', matchId })
    expect(rejoined.view).toMatchObject({ you: 'player', phase: 'playing', turn: 'player' })
    expect((rejoined.view as BowlingView).frames.player[0]!.rolls).toEqual([7])
    act(host, matchId, 1, { type: 'roll', delivery: 'straight' }) // spare 1 → the dealer's turn
    expect(guest.views().at(-1)!.view).toMatchObject({ turn: 'dealer' })
    // The guest now disappears for good: after the grace window the other seat wins by forfeit.
    guest.disconnect()
    vi.advanceTimersByTime(8001)
    const forfeit = hostView()
    expect(forfeit.phase).toBe('matchOver')
    expect(forfeit.winner).toBe('player')
    expect(forfeit.matchEndReason).toBe('forfeit')
    expect(host.views().at(-1)!.players.map((p) => p.seat)).toEqual([0])
    // Leaving closes the room.
    host.send({ v: 1, type: 'casilo_leave' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('closes a room at its TTL, clears every timer on dispose and rate-limits a flooding socket', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({
      roomIdleMs: 2000, roomTtlMs: 30000, turnTimeoutMs: 60000, maxMessagesPerSecond: 2,
      createBowlingRolls: () => dealerBeatsStream(),
    })
    join()
    // An active room never closes early.
    vi.advanceTimersByTime(2500)
    expect(engine.getRoomCount()).toBe(1)
    vi.advanceTimersByTime(30000)
    expect(errorCodes(host)).toEqual(['room_expired'])
    expect(host.errors()[0]!.reason).toBe('closed')
    expect(errorCodes(guest)).toEqual(['room_expired'])
    expect(engine.getRoomCount()).toBe(0)

    // An unsupported game name is refused at create time; a flood is warned then kicked.
    const noisy = client()
    noisy.send({ v: 1, type: 'casilo_create', game: 'chess' })
    expect(errorCodes(noisy)).toEqual(['unsupported_game'])
    noisy.socket.open = true
    noisy.send({ v: 1, type: 'casilo_create', game: 'bowling' })
    const matchId = noisy.joined().at(-1)?.matchId ?? ''
    for (let seq = 1; seq <= 6; seq += 1) {
      noisy.send({ v: 1, type: 'casilo_action', matchId, seq, action: { type: 'roll', delivery: 'hook' } })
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
