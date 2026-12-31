import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  applyXiDach, freshXiDachDeck, newXiDachState, xiDachView, type XiDachCard, type XiDachState,
} from '../src/casiloXiDach'
import {
  parseCasiloServerMessage, type CasiloErrorCode, type CasiloServerMessage,
} from '../src/multiplayer/casiloProtocol'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore'

const SUITS: Record<string, number> = { S: 0, H: 1, D: 2, C: 3 }
const card = (code: string): XiDachCard => {
  const suit = SUITS[code.slice(-1)]!
  const rankText = code.slice(0, -1)
  const rank = rankText === 'A' ? 1 : rankText === 'J' ? 11 : rankText === 'Q' ? 12 : rankText === 'K' ? 13 : Number(rankText)
  return { rank, suit }
}
const key = (c: XiDachCard) => `${c.rank}-${c.suit}`
function deckTop(top: string): XiDachCard[] {
  const head = top.split(' ').filter(Boolean).map(card)
  const used = new Set(head.map(key))
  return [...head, ...freshXiDachDeck().filter((c) => !used.has(key(c)))]
}
/** Fixture deal order: player, dealer, player, dealer; `rest` are drawn next. */
const fixture = (player: string, dealer: string, rest = ''): string => {
  const p = player.split(' ').filter(Boolean)
  const d = dealer.split(' ').filter(Boolean)
  const out: string[] = []
  for (let i = 0; i < Math.max(p.length, d.length); i += 1) {
    if (p[i]) out.push(p[i]!)
    if (d[i]) out.push(d[i]!)
  }
  if (rest) out.push(...rest.split(' ').filter(Boolean))
  return out.join(' ')
}
function decks(...tops: string[]): () => XiDachCard[] {
  let index = 0
  return () => deckTop(tops[Math.min(index++, tops.length - 1)]!)
}

import type { XiDachView } from '../src/casiloXiDach.ts'
import type { HoldemView } from '../src/casiloHoldem.ts'
type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: XiDachView }
type HoldemViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }> & { view: HoldemView }
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }> & { view: XiDachView | null }
type ErrorMessage = Extract<CasiloServerMessage, { type: 'casilo_error' }>

function setup(options: CasiloRoomEngineOptions = {}) {
  const engine = new CasiloRoomEngine({
    reconnectGraceMs: 1000, turnTimeoutMs: 5000, roomIdleMs: 2000, roomTtlMs: 60000,
    ...options,
  })
  let tokens = 0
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
        // This fixture client reconciles immediately, as the table does after
        // its wallet effect, even if a reconnect delivered the terminal inside
        // casilo_joined. Specific protocol tests inspect individual frames.
        if (autoAcknowledge && (parsed.value.type === 'casilo_view' || parsed.value.type === 'casilo_joined') && (parsed.value.view?.phase === 'handOver' || parsed.value.view?.phase === 'matchOver') && parsed.value.matchId) {
          engine.handleRawMessage(socket, JSON.stringify({ v: 1, type: 'casilo_result_ack', matchId: parsed.value.matchId, handNumber: parsed.value.view.handNumber }))
        }
      },
    }
    return {
      socket, messages,
      send(data: object) { engine.handleRawMessage(socket, JSON.stringify(data)) },
      raw(data: string) { engine.handleRawMessage(socket, data) },
      last: () => messages.at(-1),
      clear() { messages.length = 0 },
      joined: () => messages.filter((m): m is Extract<CasiloServerMessage, { type: 'casilo_joined' }> => m.type === 'casilo_joined') as unknown as JoinedMessage[],
      views: () => messages.filter((m): m is Extract<CasiloServerMessage, { type: 'casilo_view' }> => m.type === 'casilo_view') as unknown as ViewMessage[],
      holdemViews: () => messages.filter((m): m is Extract<CasiloServerMessage, { type: 'casilo_view' }> => m.type === 'casilo_view') as unknown as HoldemViewMessage[],
      errors: () => messages.filter((m): m is ErrorMessage => m.type === 'casilo_error'),
      disconnect() { socket.open = false; engine.handleClose(socket) },
    }
  }
  const host = client()
  host.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
  const opened = host.last() as JoinedMessage
  const guest = client()
  const join = (target = guest, token?: string) => target.send({
    v: 1, type: 'casilo_join', game: 'xi-dach', code: opened.code,
    ...(token ? { reconnectToken: token } : {}),
  })
  return { engine, host, guest, opened, join, client }
}

const act = (client: { send(data: object): void }, matchId: string, seq: number, action: object) =>
  client.send({ v: 1, type: 'casilo_action', matchId, seq, action })
const rematch = (client: { send(data: object): void }, matchId: string, seq: number) =>
  client.send({ v: 1, type: 'casilo_rematch', matchId, seq })

const errorCodes = (client: { errors(): ErrorMessage[] }) => client.errors().map((m) => m.code)

afterEach(() => { vi.useRealTimers() })

describe('Casilô room engine — seating and redacted views', () => {
  it('creates a room, starts when the second seat joins, and never sends a seat its opponent cards', () => {
    vi.useFakeTimers()
    const { engine, host, guest, opened, join } = setup({ createDeck: decks(fixture('AS KD', '9H 7C', '2S 2H 2D')) })
    expect(opened).toMatchObject({ v: 1, type: 'casilo_joined', seat: 0, role: 'player', matchId: null, view: null })
    expect(opened.players).toEqual([{ seat: 0, role: 'player', connected: true, rematch: false }])
    expect(opened.code).toMatch(/^[A-HJ-NP-Z2-9]{4}$/)

    join()
    const guestJoined = guest.joined()[0]!
    expect(guestJoined).toMatchObject({ seat: 1, role: 'dealer', matchId: null, view: null })
    expect(guestJoined.reconnectToken).not.toBe(opened.reconnectToken)

    const hostView = host.views().at(-1)!
    const guestView = guest.views().at(-1)!
    expect(hostView.matchId).toBeTruthy()
    expect(hostView.matchId).toBe(guestView.matchId)
    expect(hostView.view.you).toBe('player')
    expect(hostView.view.legal).toEqual(['bet'])
    expect(guestView.view.you).toBe('dealer')
    expect(guestView.view.legal).toEqual([])
    expect(guestView.view.turn).toBe('player')
    expect(hostView.players).toHaveLength(2)
    engine.dispose()
  })

  it('redacts the betting seat from the dealer, then deals the bet hand to both', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ createDeck: decks(fixture('10S KD', '9H 7C', '2S 2H 2D')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    host.clear(); guest.clear()
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    const hostView = host.views().at(-1)!
    const guestView = guest.views().at(-1)!
    expect(hostView.view.yourHand).toEqual([card('10S'), card('KD')])
    expect(hostView.view.yourScore.total).toBe(20)
    expect(hostView.view.legal).toEqual(['hit', 'stand'])
    expect(guestView.view.yourHand).toEqual([card('9H'), card('7C')])
    expect(guestView.view.opponentCards).toBe(2)
    expect(guestView.view.reveal).toBeNull()
    expect(guestView.view.legal).toEqual([]) // still the player's turn
    const rawGuest = JSON.stringify(guestView.view)
    // The host's cards and the shoe never travel to the dealer seat.
    for (const hidden of [card('10S'), card('KD'), card('2S'), card('2H'), card('2D')]) {
      expect(rawGuest).not.toContain(`{"rank":${hidden.rank},"suit":${hidden.suit}}`)
    }
    expect(rawGuest).not.toContain('deck')
    engine.dispose()
  })

  it('ends every draw action in the online hand as soon as either seat has a natural', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ createDeck: decks(fixture('9S 7D', 'AH KC', '2S 2H 2D')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    const hostView = host.views().at(-1)!.view
    const guestView = guest.views().at(-1)!.view
    expect(hostView.phase).toBe('handOver')
    expect(hostView.legal).toContain('nextHand') // the fixture acknowledges both terminal views
    expect(hostView.reveal?.dealer.kind).toBe('xiDach')
    expect(hostView.result).toEqual({ outcome: 'dealer', reason: 'hand', stake: 8 })
    expect(guestView.phase).toBe('handOver')
    expect(guestView.legal).toEqual([])
    expect(guestView.reveal?.dealer.kind).toBe('xiDach')
    act(guest, matchId, 1, { type: 'hit' })
    act(host, matchId, 2, { type: 'hit' })
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    expect(errorCodes(host)).toEqual(['illegal_action'])
    expect(host.views().at(-1)!.view.reveal?.dealer.cards).toHaveLength(2)
    engine.dispose()
  })
})

describe('Casilô room engine — a whole match, rematch and role swap', () => {
  it('plays hands through the reducer, transfers chips, ends on chips and rematches with swapped roles', () => {
    vi.useFakeTimers()
    // Hand 1: xì dách beats 17. Hand 2: xì dách beats 17. ...
    const { engine, host, guest, join } = setup({ createDeck: decks(fixture('AS KD', '10S 7H'), fixture('AS KH', '10D 7C')) })
    join()
    const code = host.joined()[0]!.code
    let matchId = host.views().at(-1)!.matchId
    // Host 100 vs dealer 100; bet 20 repeatedly until the dealer cannot cover the minimum.
    let hostSeq = 0
    let guestSeq = 0
    const hostView = () => host.views().at(-1)!
    const guestView = () => guest.views().at(-1)!
    let hostHand: XiDachCard[] = []
    let guestHand: XiDachCard[] = []
    let guard = 0
    while (hostView().view.phase !== 'matchOver' && guard++ < 30) {
      const view = hostView().view
      expect(view.handNumber).toBeGreaterThan(0)
      if (view.phase === 'betting') {
        const stake = view.allowedStakes.at(-1)!
        act(host, matchId, ++hostSeq, { type: 'bet', stake })
        expect(['handOver', 'matchOver']).toContain(hostView().view.phase)
        expect(['handOver', 'matchOver']).toContain(guestView().view.phase)
        expect(guestView().view.chips.player + guestView().view.chips.dealer).toBe(200)
        hostHand = hostView().view.yourHand
        guestHand = guestView().view.yourHand
        expect(hostHand).toHaveLength(2)
        expect(guestHand).toHaveLength(2)
      } else if (view.phase === 'playerTurn') {
        act(host, matchId, ++hostSeq, { type: 'stand' })
        expect(guestView().view.phase).toBe('dealerTurn')
        expect(guestView().view.legal).toEqual(['hit', 'stand'])
      } else if (view.phase === 'dealerTurn') {
        act(guest, matchId, ++guestSeq, { type: 'stand' })
        expect(hostView().view.phase === 'handOver' || hostView().view.phase === 'matchOver').toBe(true)
        expect(hostView().view.reveal?.player.cards).toEqual(hostHand)
        expect(hostView().view.reveal?.dealer.cards).toEqual(guestHand)
        expect(guestView().view.reveal?.dealer.cards).toEqual(guestHand)
      } else if (view.phase === 'handOver') {
        expect(hostView().view.result).toMatchObject({ outcome: 'player', reason: 'hand' })
        expect(hostView().view.reveal?.player.cards).toEqual(hostHand)
        expect(hostView().view.reveal?.dealer.cards).toEqual(guestHand)
        expect(guestView().view.reveal?.dealer.cards).toEqual(guestHand)
        host.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: view.handNumber })
        guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: view.handNumber })
        act(host, matchId, ++hostSeq, { type: 'nextHand' })
        expect(hostView().view.phase).toBe('betting')
      }
    }
    expect(hostView().view.phase).toBe('matchOver')
    expect(hostView().view.winner).toBe('player')
    expect(hostView().view.matchEndReason).toBe('chips')
    expect(guestView().view.winner).toBe('player') // dealer sees the same verdict
    expect(hostView().view.chips).toEqual({ player: 200, dealer: 0 })

    // Rematch: both ask; roles swap and stacks reset.
    host.clear(); guest.clear()
    rematch(host, matchId, ++hostSeq)
    expect(hostView().players.find((p) => p.seat === 0)?.rematch).toBe(true)
    expect(hostView().view.phase).toBe('matchOver')
    rematch(guest, matchId, ++guestSeq)
    const nextHost = hostView()
    const nextGuest = guestView()
    expect(nextHost.matchId).not.toBe(matchId)
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view.you).toBe('dealer')
    expect(nextGuest.view.you).toBe('player')
    expect(nextHost.view.chips).toEqual({ player: 100, dealer: 100 })
    expect(nextHost.view.phase).toBe('betting')
    expect(nextGuest.view.legal).toEqual(['bet'])
    matchId = nextHost.matchId
    // The new bettor (the old guest) plays the first hand of the rematch.
    act(guest, matchId, ++guestSeq, { type: 'bet', stake: 8 })
    expect(hostView().view.you).toBe('dealer')
    expect(hostView().view.yourHand).toEqual([card('10D'), card('7C')])
    expect(guestView().view.you).toBe('player')
    expect(guestView().view.yourHand).toEqual([card('AS'), card('KH')])
    expect(guestView().view.legal).toEqual(['nextHand'])
    expect(guestView().view.phase).toBe('handOver') // xì dách for the new bettor
    expect(code).toBeTruthy()
    engine.dispose()
  })
})

describe('Casilô room engine — malicious, late and duplicated commands', () => {
  it('rejects wrong turn, wrong match, bad stake, stale sequence and outsiders without changing the table', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({ createDeck: decks(fixture('10S 7D', '9H 5C')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    const outsider = client()
    host.clear(); guest.clear()

    // Dealer tries to act on the player's turn.
    act(guest, matchId, 1, { type: 'stand' })
    expect(errorCodes(guest)).toEqual(['wrong_turn'])
    expect(host.messages).toEqual([]) // no state change broadcast
    expect(guest.views()).toEqual([])

    // A wrong match id and a wrong stake are refused the same way.
    act(host, 'another-match', 1, { type: 'bet', stake: 8 })
    act(host, matchId, 1, { type: 'bet', stake: 15 })
    expect(errorCodes(host)).toEqual(['match_mismatch', 'bad_stake'])
    expect(host.views()).toEqual([])
    expect(guest.views()).toEqual([])

    // A socket that is not seated cannot act.
    act(outsider, matchId, 1, { type: 'bet', stake: 8 })
    expect(errorCodes(outsider)).toEqual(['not_in_room'])

    // Legal bet, then the same sequence again and a duplicated command.
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    expect(host.views().at(-1)!.view.phase).toBe('playerTurn')
    guest.clear()
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    expect(errorCodes(host)).toEqual(['match_mismatch', 'bad_stake', 'stale_sequence'])
    expect(guest.views()).toEqual([])
    // The dealer may not stand on the player's turn even with a fresh sequence.
    act(guest, matchId, 1, { type: 'stand' })
    expect(errorCodes(guest).at(-1)).toBe('wrong_turn')
    // Host stands; guest must hit below 15 (dealer 14) and may not stand.
    act(host, matchId, 2, { type: 'stand' })
    expect(guest.views().at(-1)!.view.legal).toEqual(['hit'])
    guest.clear(); host.clear()
    act(guest, matchId, 2, { type: 'stand' })
    expect(errorCodes(guest).at(-1)).toBe('illegal_action')
    expect(host.views()).toEqual([])
    // Premature rematch is a phase error.
    rematch(host, matchId, 3)
    expect(errorCodes(host).at(-1)).toBe('wrong_phase')
    engine.dispose()
  })

  it('validates protocol version, game, size, code and room capacity', () => {
    vi.useFakeTimers()
    const { engine, host, guest, opened, join, client } = setup({ maxRooms: 1, maxMessageBytes: 512, createDeck: decks(fixture('10S 7D', '9H 10C')) })
    const third = client()
    third.send({ v: 2, type: 'casilo_create', game: 'xi-dach' })
    third.send({ v: 1, type: 'casilo_create', game: 'go' })
    third.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
    expect(errorCodes(third)).toEqual(['wrong_version', 'unsupported_game', 'server_busy'])
    const stranger = client()
    stranger.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: 'ZZZZ' })
    expect(errorCodes(stranger)).toEqual(['room_not_found'])
    stranger.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: 'bad' })
    expect(errorCodes(stranger).at(-1)).toBe('invalid_code')
    stranger.raw('not json')
    expect(errorCodes(stranger).at(-1)).toBe('invalid_message')
    stranger.raw('x'.repeat(600))
    expect(errorCodes(stranger).at(-1)).toBe('invalid_message')
    join()
    // Third seat on a full table is refused.
    third.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: opened.code })
    expect(errorCodes(third).at(-1)).toBe('room_full')
    // A wrong reconnect token cannot steal a seat.
    const thief = client()
    thief.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: opened.code, reconnectToken: 'wrong-token' })
    expect(errorCodes(thief).at(-1)).toBe('room_not_found')
    expect(engine.getRoomCount()).toBe(1)
    void host; void guest
    engine.dispose()
  })

  it('rate-limits a flooding socket and disconnects it', () => {
    let now = 0
    const { engine, guest, join } = setup({ maxMessagesPerSecond: 2, now: () => now, createDeck: decks(fixture('10S 7D', '9H 10C')) })
    join()
    const flood = guest
    flood.send({ v: 1, type: 'casilo_action', matchId: 'm', seq: 1, action: { type: 'stand' } }) // 2nd message in window (create/join count?)
    flood.send({ v: 1, type: 'casilo_action', matchId: 'm', seq: 2, action: { type: 'stand' } })
    flood.send({ v: 1, type: 'casilo_action', matchId: 'm', seq: 3, action: { type: 'stand' } })
    expect(flood.errors().some((m) => m.code === 'rate_limited' && m.reason === 'retry')).toBe(true)
    flood.send({ v: 1, type: 'casilo_action', matchId: 'm', seq: 4, action: { type: 'stand' } })
    expect(flood.errors().at(-1)).toMatchObject({ code: 'rate_limited', reason: 'closed' })
    expect(flood.socket.isOpen()).toBe(false)
    now = 2000
    engine.dispose()
  })
})

describe('Casilô room engine — expiry, reconnect grace, forfeit and disposal', () => {
  it('pauses the turn timer while the seat that must act is disconnected, then resumes on reconnect', () => {
    vi.useFakeTimers()
    const { engine, host, guest, opened, join } = setup({
      reconnectGraceMs: 10000, turnTimeoutMs: 5000,
      createDeck: decks(fixture('10S 7D', '9H 10C'), fixture('AS KH', '10S 9H')),
    })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    expect(host.views().at(-1)!.view.phase).toBe('playerTurn')
    guest.clear()
    host.disconnect()
    // Guest sees the seat drop offline; no action fires while the player is gone,
    // even past the normal turn timeout.
    expect(guest.views().at(-1)!.players.find((p) => p.seat === 0)?.connected).toBe(false)
    vi.advanceTimersByTime(6000)
    expect(guest.views().at(-1)!.view.phase).toBe('playerTurn')
    // Reconnect within the grace period: same seat, same token, same hand.
    host.socket.open = true
    join(host, opened.reconnectToken)
    const rejoined = host.joined().at(-1)!
    expect(rejoined).toMatchObject({ code: opened.code, seat: 0, role: 'player', matchId })
    expect(rejoined.view?.yourHand).toEqual([card('10S'), card('7D')])
    expect(guest.views().at(-1)!.players.find((p) => p.seat === 0)?.connected).toBe(true)
    // The resumed turn timer fires on schedule; the player's own seq restarts at 1.
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view.phase).toBe('dealerTurn') // auto-stand after the timeout
    act(guest, matchId, 1, { type: 'stand' }) // dealer 19 stands
    expect(host.views().at(-1)!.view.phase).toBe('handOver')
    host.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    act(host, matchId, 1, { type: 'nextHand' }) // fresh connection, fresh sequence
    expect(host.views().at(-1)!.view.phase).toBe('betting')
    engine.dispose()
  })

  it('keeps a replacement at a terminal result until both seats acknowledge', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join, client } = setup({ reconnectGraceMs: 1000, roomIdleMs: 60000 })
    join()
    const matchId = host.views().at(-1)!.matchId
    host.disconnect()
    vi.advanceTimersByTime(1001)
    // The fixture dealer has already reconciled the natural. Before the
    // replacement has processed it, the old match cannot be overwritten by
    // an automatic next hand or a rematch request.
    const replacement = client(false)
    join(replacement)
    guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    expect(replacement.views().at(-1)!.view.phase).toBe('matchOver')
    vi.advanceTimersByTime(5000)
    expect(replacement.views().at(-1)!).toMatchObject({ matchId, view: { phase: 'matchOver', winner: 'dealer' } })
    rematch(replacement, matchId, 1)
    expect(replacement.views().at(-1)!).toMatchObject({ matchId, view: { phase: 'matchOver', winner: 'dealer' } })
    replacement.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    rematch(replacement, matchId, 2)
    rematch(guest, matchId, 1)
    expect(replacement.views().at(-1)!.matchId).not.toBe(matchId)
    expect(['handOver', 'betting']).toContain(replacement.views().at(-1)!.view.phase)
    expect(replacement.views().at(-1)!.matchId).toBe(guest.views().at(-1)!.matchId)
    engine.dispose()
  })

  it('awards a forfeit when the grace period runs out, then cleans up when the winner leaves', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      reconnectGraceMs: 1000, turnTimeoutMs: 5000, roomIdleMs: 60000,
      // A natural settles immediately; an ordinary hand is required to test the player disconnecting on their turn.
      createDeck: decks(fixture('10S 7D', '9H 10C')),
    })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    host.disconnect()
    vi.advanceTimersByTime(999)
    expect(guest.views().at(-1)!.view.phase).toBe('playerTurn')
    vi.advanceTimersByTime(2)
    const forfeit = guest.views().at(-1)!
    expect(forfeit.view.phase).toBe('matchOver')
    expect(forfeit.view.winner).toBe('dealer') // the guest is the dealer
    expect(forfeit.view.matchEndReason).toBe('forfeit')
    expect(forfeit.players.map((p) => p.seat)).toEqual([1])
    const previousMatch = matchId
    host.socket.open = true
    join(host)
    expect(host.joined().at(-1)).toMatchObject({ seat: 0, role: 'player' })
    rematch(host, previousMatch, 1)
    rematch(guest, previousMatch, 1)
    const fresh = host.views().at(-1)!
    // The disconnected seat has a fresh identity: reconnect keeps that secret
    // seat identity even when the grace period has already expired.
    expect(fresh.matchId).not.toBe(previousMatch)
    expect(fresh.matchId).toBe(guest.views().at(-1)!.matchId)
    expect(fresh.view).toMatchObject({ phase: 'betting', chips: { player: 100, dealer: 100 } })
    expect(fresh.view.legal).toEqual([]) // the rematch swaps the bettor to the guest
    // Now the guest disconnects mid-hand and its grace expires.
    const secondMatch = fresh.matchId
    act(guest, secondMatch, 1, { type: 'bet', stake: 8 })
    guest.disconnect()
    vi.advanceTimersByTime(1000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'matchOver', winner: 'dealer', matchEndReason: 'forfeit' })
    expect(engine.getRoomCount()).toBe(1)
    host.send({ v: 1, type: 'casilo_leave' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('applies the automatic legal action on a turn timeout, hand after hand', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({
      turnTimeoutMs: 5000,
      createDeck: decks(fixture('10S 7D', '9H 10C'), fixture('AS KH', '10S 9H')),
    })
    join()
    const matchId = host.views().at(-1)!.matchId
    // Nobody bets: the player auto-bets the smallest stake (hand 1: 17 vs 19).
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'playerTurn', stake: 1 })
    expect(host.views().at(-1)!.view.yourHand).toEqual([card('10S'), card('7D')])
    // The player times out again: automatic stand → dealer's turn (19).
    vi.advanceTimersByTime(5000)
    expect(guest.views().at(-1)!.view.phase).toBe('dealerTurn')
    expect(guest.views().at(-1)!.view.legal).toEqual(['hit', 'stand'])
    // Dealer has 19 (≥ 15): automatic stand settles the hand for the dealer.
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view.phase).toBe('handOver')
    expect(host.views().at(-1)!.view.chips).toEqual({ player: 99, dealer: 101 })
    expect(host.views().at(-1)!.view.result).toMatchObject({ outcome: 'dealer', stake: 1 })
    host.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    // An autonomous test socket acknowledges results, so its timer may now advance.
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'betting', handNumber: 2, stake: 0 })
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'handOver', handNumber: 2, stake: 1 })
    expect(host.views().at(-1)!.view.yourKind).toBe('xiDach')
    expect(host.views().at(-1)!.view.chips).toEqual({ player: 100, dealer: 100 })
    expect(host.views().at(-1)!.view.result).toMatchObject({ outcome: 'player', reason: 'hand', stake: 1 })
    host.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 2 })
    guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 2 })
    vi.advanceTimersByTime(5000)
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'betting', handNumber: 3, stake: 0 })
    engine.dispose()
  })

  it('closes finished rooms with no rematch after the idle window and honours the room TTL', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ roomIdleMs: 2000, roomTtlMs: 60000, createDeck: decks(fixture('10S 7D', '9H 10C')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    act(host, matchId, 2, { type: 'stand' })
    act(guest, matchId, 1, { type: 'stand' })
    expect(host.views().at(-1)!.view.phase).toBe('handOver')
    // The idle window only counts once the match is over; an active hand does not expire.
    vi.advanceTimersByTime(2500)
    expect(engine.getRoomCount()).toBe(1)
    // Drive the match to chips exhaustion with the largest stake allowed.
    let hostSeq = 2
    let guestSeq = 1
    let guard = 0
    while (host.views().at(-1)!.view.phase !== 'matchOver' && guard++ < 40) {
      const view = host.views().at(-1)!.view
      if (view.phase === 'handOver') {
        host.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: view.handNumber })
        guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: view.handNumber })
        act(host, matchId, ++hostSeq, { type: 'nextHand' })
      }
      else if (view.phase === 'betting') act(host, matchId, ++hostSeq, { type: 'bet', stake: view.allowedStakes.at(-1)! })
      else if (view.phase === 'playerTurn') act(host, matchId, ++hostSeq, { type: 'stand' })
      else if (view.phase === 'dealerTurn') act(guest, matchId, ++guestSeq, { type: 'stand' })
    }
    expect(host.views().at(-1)!.view.phase).toBe('matchOver')
    host.clear(); guest.clear()
    vi.advanceTimersByTime(2000)
    expect(errorCodes(host)).toEqual(['room_expired'])
    expect(host.errors()[0]!.reason).toBe('closed')
    expect(errorCodes(guest)).toEqual(['room_expired'])
    expect(engine.getRoomCount()).toBe(0)
    // A second room that never finishes closes at its absolute TTL.
    host.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
    expect(engine.getRoomCount()).toBe(1)
    host.clear()
    vi.advanceTimersByTime(60000)
    expect(host.errors().at(-1)).toMatchObject({ code: 'room_expired', reason: 'closed' })
    expect(engine.getRoomCount()).toBe(0)
    engine.dispose()
  })

  it('holds a live seat on an explicit leave, then forfeits a disconnected seat and clears every timer on dispose', () => {
    vi.useFakeTimers()
    const { engine, host, guest, join } = setup({ reconnectGraceMs: 2000, createDeck: decks(fixture('10S 7D', '9H 10C')) })
    join()
    const matchId = host.views().at(-1)!.matchId
    act(host, matchId, 1, { type: 'bet', stake: 8 })
    guest.clear()
    const room = host.joined()[0]!
    host.clear()
    host.send({ v: 1, type: 'casilo_leave' })
    expect(host.errors()).toHaveLength(1)
    expect(host.errors()[0]!.code).toBe('round_active')
    expect(host.views()).toEqual([])
    expect(guest.views()).toEqual([])
    // The same authenticated socket may refresh its join without treating
    // that normal protocol message as a disconnect or an implicit forfeit.
    host.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: room.code, reconnectToken: room.reconnectToken })
    expect(host.joined()).toHaveLength(1)
    expect(host.errors()).toHaveLength(1)
    expect(host.views().at(-1)!.view.phase).toBe('playerTurn')
    // The accepted reserve and live turn still belong to this seat. Host may
    // stand legally (17), then only the real disconnect grace can forfeit it.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    expect(host.errors().at(-1)?.code).toBe('stale_sequence')
    expect(guest.views()).toHaveLength(1)
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'stand' } })
    expect(guest.views().at(-1)!.view.phase).toBe('dealerTurn')
    host.disconnect()
    vi.advanceTimersByTime(2000)
    expect(guest.views().at(-1)!.view).toMatchObject({ phase: 'matchOver', winner: 'dealer', matchEndReason: 'forfeit' })
    expect(guest.views().at(-1)!.players).toHaveLength(1)
    expect(engine.getRoomCount()).toBe(1)
    engine.dispose()
    expect(engine.getRoomCount()).toBe(0)
    guest.clear()
    vi.advanceTimersByTime(120000)
    expect(guest.messages).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })
})
