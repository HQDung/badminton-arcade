import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  freshHoldemDeck, type HoldemCard, type HoldemView,
} from '../src/casiloHoldem'
import {
  parseCasiloServerMessage, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): HoldemCard => {
  const suit = SUITS[code.slice(-1)]!
  const text = code.slice(0, -1)
  const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
  return { rank, suit }
}
const key = (c: HoldemCard) => `${c.rank}-${c.suit}`
function deckTop(top: string): HoldemCard[] {
  const head = top.split(' ').filter(Boolean).map(card)
  const used = new Set(head.map(key))
  return [...head, ...freshHoldemDeck().filter((c) => !used.has(key(c)))]
}
/** Deal order: button (small blind), big blind, button, big blind, then the board. */
const fixture = (sbHole: string, bbHole: string, board = ''): string => {
  const sb = sbHole.split(' ').filter(Boolean)
  const bb = bbHole.split(' ').filter(Boolean)
  return [sb[0], bb[0], sb[1], bb[1], ...board.split(' ').filter(Boolean)].join(' ')
}
function decks(...tops: string[]): () => HoldemCard[] {
  let index = 0
  return () => deckTop(tops[Math.min(index++, tops.length - 1)]!)
}

type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: HoldemView }
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }> & { game: 'holdem' }
type ErrorMessage = Extract<CasiloServerMessage, { type: 'casilo_error' }>

function setup(options: CasiloRoomEngineOptions = {}) {
  const engine = new CasiloRoomEngine({
    reconnectGraceMs: 1000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000,
    ...options,
  })
  const client = (autoAcknowledge = true) => {
    const messages: CasiloServerMessage[] = []
    const socket = {
      open: true,
      isOpen() { return this.open },
      close() { this.open = false; engine.handleClose(socket) },
      send(raw: string) {
        const parsed = parseCasiloServerMessage(raw)
        if (!parsed.ok) throw new Error(`server sent an invalid frame: ${parsed.code}`)
        messages.push(parsed.value)
        // A normal table acknowledges after reconciling its wallet, including
        // a terminal snapshot delivered by a reconnection's joined packet.
        if (autoAcknowledge && (parsed.value.type === 'casilo_view' || parsed.value.type === 'casilo_joined') && (parsed.value.view?.phase === 'handOver' || parsed.value.view?.phase === 'matchOver') && parsed.value.matchId) {
          engine.handleRawMessage(socket, JSON.stringify({ v: 1, type: 'casilo_result_ack', matchId: parsed.value.matchId, handNumber: parsed.value.view.handNumber }))
        }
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
  host.send({ v: 1, type: 'casilo_create', game: 'holdem' })
  const opened = host.last() as JoinedMessage
  const guest = client()
  const join = (target = guest, token?: string, game = 'holdem') => target.send({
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

describe('Casilô Hold’em room engine — seating and redacted views', () => {
  it('creates a Hold’em room, refuses a code used for another game, and starts heads-up preflop on the second join', () => {
    vi.useFakeTimers()
    const { engine, host, guest, opened, join, client } = setup({ createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')) })
    expect(opened).toMatchObject({ v: 1, type: 'casilo_joined', game: 'holdem', seat: 0, role: 'player', matchId: null, view: null })
    expect(opened.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)

    // A Xì dách join with this code is refused as the wrong game.
    const stranger = client()
    stranger.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: opened.code })
    expect(errorCodes(stranger)).toEqual(['wrong_game'])
    stranger.send({ v: 1, type: 'casilo_join', game: 'holdem', code: opened.code })
    const strangerJoined = stranger.joined()[0]!
    expect(strangerJoined).toMatchObject({ game: 'holdem', seat: 1, role: 'dealer', view: null })
    // The second seat gets its cards in the match-start view that follows.
    expect(stranger.views().at(-1)!.view).toMatchObject({ you: 'dealer', phase: 'preflop' })
    guest.clear()

    const fresh = setup({ createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')) })
    fresh.join()
    const hostJoin = fresh.host.joined()[0]!
    const guestJoin = fresh.guest.joined()[0]!
    expect(hostJoin.game).toBe('holdem')
    expect(guestJoin.game).toBe('holdem')
    const hostView = fresh.host.views().at(-1)!
    const guestView = fresh.guest.views().at(-1)!
    expect(hostView.game).toBe('holdem')
    expect(hostView.matchId).toBe(guestView.matchId)
    expect(hostView.view).toMatchObject({
      you: 'player', phase: 'preflop', turn: 'player', handNumber: 1,
      chips: { player: 98, dealer: 96 }, pot: 6, committed: { player: 2, dealer: 4 },
      button: 'player', blinds: { small: 2, big: 4 }, board: [],
      yourHole: [card('AS'), card('KH')], opponentHoleCards: 2, reveal: null, result: null,
    })
    expect(hostView.view.legal.actions).toEqual(['fold', 'call', 'raise', 'allIn'])
    expect(hostView.view.legal).toMatchObject({ callAmount: 2, minRaiseTo: 8, maxRaiseTo: 100 })
    expect(guestView.view).toMatchObject({
      you: 'dealer', phase: 'preflop', turn: 'player',
      yourHole: [card('QS'), card('JH')], opponentHoleCards: 2, reveal: null,
    })
    // The dealer seat only knows its own cards: no player hole cards, no shoe.
    const guestText = JSON.stringify(guestView.view)
    for (const hidden of [card('AS'), card('KH'), card('2S'), card('3H'), card('4D')]) {
      expect(guestText).not.toContain(`{"rank":${hidden.rank},"suit":${hidden.suit}}`)
    }
    expect(guestText).not.toContain('deck')
    // A Xì dách command in a Hold'em room is refused as illegal.
    act(fresh.guest, hostView.matchId, 1, { type: 'stand' })
    expect(errorCodes(fresh.guest)).toEqual(['illegal_action'])
    fresh.engine.dispose()
    engine.dispose()
    void host; void guest; void join
  })
})

describe('Casilô Hold’em room engine — hands, showdown, all-in and rematch', () => {
  it('plays a hand to showdown through the reducer, reveals both hands, then runs an all-in match and rematches', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      createHoldemDeck: decks(
        fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S'),
        fixture('AC AD', 'KC KD', '2H 3D 4S 9C 7H'),
        fixture('2C 3D', 'AS AH', '9C 8H 2H 6S KH'),
      ),
    })
    join()
    const matchId = host.views().at(-1)!.matchId
    const hostView = () => host.views().at(-1)!.view
    const guestView = () => guest.views().at(-1)!.view
    // Preflop: button (host/player) calls, big blind checks.
    act(host, matchId, 1, { type: 'call' })
    expect(hostView()).toMatchObject({ phase: 'preflop', turn: 'dealer', pot: 8 })
    expect(guestView()).toMatchObject({ phase: 'preflop', turn: 'dealer' })
    expect(guestView().legal.actions).toEqual(['fold', 'check', 'raise', 'allIn'])
    act(guest, matchId, 1, { type: 'check' })
    expect(hostView().phase).toBe('flop')
    expect(hostView().board).toEqual([card('2S'), card('3H'), card('4D')])
    expect(hostView().turn).toBe('dealer') // big blind first after the flop
    expect(guestView().turn).toBe('dealer')
    expect(guestView().yourValue).not.toBeNull()
    // Flop, turn, river: both check; only the big blind has a bet option first.
    let guestSeq = 1
    let hostSeq = 1
    for (let street = 0; street < 3; street += 1) {
      expect(guestView().turn).toBe('dealer')
      act(guest, matchId, ++guestSeq, { type: 'check' })
      expect(hostView().turn).toBe('player')
      act(host, matchId, ++hostSeq, { type: 'check' })
    }
    expect(hostView().phase).toBe('handOver')
    expect(hostView().result).toMatchObject({ outcome: 'player', reason: 'showdown', potTotal: 8, awarded: { player: 8, dealer: 0 } })
    expect(hostView().reveal?.player.hole).toEqual([card('AS'), card('KH')])
    expect(hostView().reveal?.dealer.hole).toEqual([card('QS'), card('JH')])
    expect(guestView().reveal?.player.hole).toEqual([card('AS'), card('KH')])
    expect(hostView().reveal?.player.value.category).toBe('straight') // wheel with the ace
    expect(hostView().chips).toEqual({ player: 104, dealer: 96 })
    expect(hostView().legal.actions).toEqual(['nextHand'])
    expect(guestView().legal.actions).toEqual(['nextHand'])

    // Next hand: either seat may ask; the button rotates to the dealer and the next deck is dealt.
    host.clear(); guest.clear()
    act(guest, matchId, ++guestSeq, { type: 'nextHand' })
    expect(hostView()).toMatchObject({ phase: 'preflop', handNumber: 2, button: 'dealer', turn: 'dealer' })
    expect(hostView().yourHole).toEqual([card('KC'), card('KD')]) // new big blind (player) gets the big blind's cards
    expect(guestView().yourHole).toEqual([card('AC'), card('AD')])
    expect(hostView().committed).toEqual({ player: 4, dealer: 2 })
    expect(hostView().chips).toEqual({ player: 100, dealer: 94 })
    expect(hostView().reveal).toBeNull()

    // Hand 2: the new button (guest/dealer) shoves all-in to 96; the host calls 92 and keeps 8 behind.
    act(guest, matchId, ++guestSeq, { type: 'allIn' })
    expect(hostView().legal).toMatchObject({ canCall: true, callAmount: 92, canRaise: false, canAllIn: false })
    act(host, matchId, ++hostSeq, { type: 'call' })
    expect(hostView().phase).toBe('handOver')
    expect(hostView().board).toHaveLength(5)
    expect(hostView().result?.reason).toBe('showdown')
    // Board 2H 3D 4S 9C 7H: the dealer's pair of aces (AC AD) beats the host's king-high.
    expect(hostView().result?.outcome).toBe('dealer')
    expect(hostView().result?.potTotal).toBe(192)
    expect(hostView().chips).toEqual({ player: 8, dealer: 192 })

    // Hand 3: the host posts the small blind, shoves the last 8 chips and is busted by the dealer's aces.
    act(host, matchId, ++hostSeq, { type: 'nextHand' })
    expect(hostView()).toMatchObject({ phase: 'preflop', handNumber: 3, button: 'player', chips: { player: 6, dealer: 188 } })
    act(host, matchId, ++hostSeq, { type: 'allIn' })
    act(guest, matchId, ++guestSeq, { type: 'call' })
    expect(hostView().phase).toBe('matchOver')
    expect(hostView().board).toHaveLength(5)
    expect(hostView().result?.outcome).toBe('dealer')
    expect(hostView().winner).toBe('dealer')
    expect(hostView().matchEndReason).toBe('chips')
    expect(hostView().chips).toEqual({ player: 0, dealer: 200 })
    const finalMatch = host.views().at(-1)!.matchId

    // Rematch: both seats ask; stacks reset and the seats keep their roles.
    host.clear(); guest.clear()
    rematch(host, finalMatch, ++hostSeq)
    expect(host.views().at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true)
    expect(hostView().phase).toBe('matchOver')
    rematch(guest, finalMatch, ++guestSeq)
    expect(host.views().at(-1)!.matchId).not.toBe(finalMatch)
    expect(hostView()).toMatchObject({ you: 'player', phase: 'preflop', handNumber: 1, button: 'player', chips: { player: 98, dealer: 96 } })
    expect(guestView().you).toBe('dealer')
    expect(hostView().legal.actions).toEqual(['fold', 'call', 'raise', 'allIn'])
    engine.dispose()
  })

  it('ends a hand on a fold without revealing any hole cards', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    host.clear(); guest.clear()
    act(host, matchId, 1, { type: 'fold' })
    const view = guest.views().at(-1)!.view
    expect(view.phase).toBe('handOver')
    expect(view.result).toMatchObject({ outcome: 'dealer', reason: 'fold', potTotal: 6, foldedBy: 'player' })
    expect(view.reveal).toBeNull()
    expect(view.chips).toEqual({ player: 98, dealer: 102 })
    const raw = JSON.stringify(view)
    expect(raw).not.toContain('"rank":1,"suit":0') // the folder's ace stays hidden
    expect(raw).not.toContain('"rank":13,"suit":1') // and so does the king
    engine.dispose()
  })
})

describe('Casilô Hold’em room engine — malicious commands, timeouts, forfeit and expiry', () => {
  it('refuses out-of-turn, over-stack, stale, foreign and premature-rematch commands without changing the table', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({ createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    const outsider = client()
    host.clear(); guest.clear()

    act(guest, matchId, 1, { type: 'check' }) // dealer is not first preflop
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    act(host, matchId, 1, { type: 'raise', to: 7 }) // below the minimum raise (8)
    act(host, matchId, 1, { type: 'raise', to: 500 }) // over the stack
    act(host, 'other-match', 1, { type: 'call' })
    act(host, matchId, 1, { type: 'bet', to: 20 }) // bet instead of raise facing the blind
    expect(errorCodes(host)).toEqual(['bad_amount', 'bad_amount', 'match_mismatch', 'illegal_action'])
    expect(host.views()).toEqual([])
    expect(guest.views()).toEqual([])
    act(outsider, matchId, 1, { type: 'call' })
    expect(errorCodes(outsider)).toEqual(['not_in_room'])

    // Legal raise to 8; the same frame again is a stale sequence.
    act(host, matchId, 1, { type: 'raise', to: 8 })
    expect(guest.views().at(-1)!.view.legal).toMatchObject({ callAmount: 4, minRaiseTo: 12, maxRaiseTo: 100 })
    const guestCount = guest.views().length
    act(host, matchId, 1, { type: 'raise', to: 8 })
    expect(errorCodes(host).at(-1)).toBe('stale_sequence')
    expect(guest.views()).toHaveLength(guestCount)
    // Dealer tries a short raise (not all-in): refused.
    act(guest, matchId, 1, { type: 'raise', to: 11 })
    expect(errorCodes(guest).at(-1)).toBe('bad_amount')
    expect(guest.views()).toHaveLength(guestCount)
    // Premature rematch is a phase error; acting after the match is over is too.
    rematch(host, matchId, 2)
    expect(errorCodes(host).at(-1)).toBe('wrong_phase')
    engine.dispose()
  })

  it('auto-folds a timed-out seat facing a bet and auto-deals the next hand between hands', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      turnTimeoutMs: 5000,
      createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S'), fixture('2C 3D', '4C 5D', 'AS KS QS JS 10S')),
    })
    join()
    // Nobody acts preflop: the button (host/player) times out facing the big blind and folds.
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'handOver', result: { outcome: 'dealer', reason: 'fold', foldedBy: 'player' } })
    expect(host.views().at(-1)!.view.chips).toEqual({ player: 98, dealer: 102 })
    // Between hands the timer deals the next hand: button moves to the dealer (guest).
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'preflop', handNumber: 2, button: 'dealer', turn: 'dealer' })
    expect(guest.views().at(-1)!.view.legal.actions).toEqual(['fold', 'call', 'raise', 'allIn'])
    // Hand 2 blinds: the dealer posts 2 (100 behind) and the player posts 4 (94 behind).
    expect(host.views().at(-1)!.view.chips).toEqual({ player: 94, dealer: 100 })
    // The guest (button/small blind) times out facing 2 more chips and folds; host wins the 6-chip pot.
    vi.advanceTimersByTime(5000)
    expect(guest.views().at(-1)!.view).toMatchObject({ phase: 'handOver', result: { outcome: 'player', reason: 'fold', foldedBy: 'dealer' } })
    expect(guest.views().at(-1)!.view.chips).toEqual({ player: 100, dealer: 100 })
    engine.dispose()
  })

  it('checks automatically when the timed-out seat owes nothing', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ turnTimeoutMs: 5000, createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'call' })
    expect(host.views().at(-1)!.view.turn).toBe('dealer')
    // Dealer's option to check for free: timing out checks, not folds, and the flop is dealt.
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view.phase).toBe('flop')
    expect(host.views().at(-1)!.view.board).toHaveLength(3)
    expect(guest.views().at(-1)!.view.result).toBeNull()
    engine.dispose()
  })

  it('awards a forfeit after the reconnect grace, pauses the timer while a seat is away and resets on reconnect', () => {
    vi.useFakeTimers()
    const { engine, host, guest, opened, join } = setup({
      reconnectGraceMs: 8000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000,
      createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S'), fixture('2C 3D', '4C 5D', 'AS KS QS JS 10S')),
    })
    join()
    const guestToken = guest.joined()[0]!.reconnectToken
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'call' })
    expect(guest.views().at(-1)!.view.turn).toBe('dealer')
    guest.clear()
    guest.disconnect()
    expect(host.views().at(-1)!.players.find((p) => p.seat === 1)?.connected).toBe(false)
    // The timer pauses while the seat that must act is away.
    vi.advanceTimersByTime(6000)
    expect(host.views().at(-1)!.view.phase).toBe('preflop')
    expect(host.views().at(-1)!.view.turn).toBe('dealer')
    // Reconnect inside the grace window: same seat, same cards, same hand.
    guest.socket.open = true
    join(guest, guestToken)
    const rejoined = guest.joined().at(-1)!
    expect(rejoined).toMatchObject({ code: opened.code, seat: 1, role: 'dealer', matchId })
    expect(rejoined.view).toMatchObject({ phase: 'preflop', yourHole: [card('QS'), card('JH')] })
    // The reattached connection counts its commands from 1 again.
    act(guest, matchId, 1, { type: 'check' })
    expect(host.views().at(-1)!.view.phase).toBe('flop')
    // Host disappears for good: after the grace window the dealer wins by forfeit.
    host.disconnect()
    vi.advanceTimersByTime(8001)
    const forfeit = guest.views().at(-1)!.view
    expect(forfeit.phase).toBe('matchOver')
    expect(forfeit.winner).toBe('dealer')
    expect(forfeit.matchEndReason).toBe('forfeit')
    expect(guest.views().at(-1)!.players.map((p) => p.seat)).toEqual([1])
    guest.send({ v: 1, type: 'casilo_leave' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('closes a finished Hold’em room after the idle window and an over-age room at its TTL', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      roomIdleMs: 2000, roomTtlMs: 30000,
      createHoldemDeck: decks(fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S')),
    })
    join()
    // An active room never closes early.
    vi.advanceTimersByTime(2500)
    expect(engine.getRoomCount()).toBe(1)
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'allIn' })
    act(guest, matchId, 1, { type: 'call' })
    expect(host.views().at(-1)!.view.phase).toBe('matchOver')
    host.clear(); guest.clear()
    vi.advanceTimersByTime(2000)
    expect(errorCodes(host)).toEqual(['room_expired'])
    expect(host.errors()[0]!.reason).toBe('closed')
    expect(errorCodes(guest)).toEqual(['room_expired'])
    expect(engine.getRoomCount()).toBe(0)
    // A new room that never finishes closes at its absolute TTL.
    host.socket.open = true
    host.send({ v: 1, type: 'casilo_create', game: 'holdem' })
    expect(engine.getRoomCount()).toBe(1)
    host.clear()
    vi.advanceTimersByTime(30000)
    expect(host.errors().at(-1)).toMatchObject({ code: 'room_expired', reason: 'closed' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('rate-limits a flooding socket and clears every timer on dispose', () => {
    vi.useFakeTimers()
    let now = 0
    const { engine, host, guest, join } = setup({ maxMessagesPerSecond: 2, now: () => now, createHoldemDeck: decks(fixture('AS KH', 'QS JH')) })
    join()
    for (let seq = 1; seq <= 5; seq += 1) {
      guest.send({ v: 1, type: 'casilo_action', matchId: 'm', seq, action: { type: 'check' } })
    }
    expect(guest.errors().some((m) => m.code === 'rate_limited' && m.reason === 'retry')).toBe(true)
    expect(guest.errors().at(-1)).toMatchObject({ code: 'rate_limited', reason: 'closed' })
    expect(guest.socket.isOpen()).toBe(false)
    host.clear(); guest.clear()
    engine.dispose()
    expect(engine.getRoomCount()).toBe(0)
    vi.advanceTimersByTime(120000)
    expect(host.messages).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
    void now
  })
})
