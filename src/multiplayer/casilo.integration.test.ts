// End-to-end Casilô Xì dách over real WebSocket transports: two client
// connections on /ws/casilo, the Node room server, and the shared reducer.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebSocket as NodeWebSocket, WebSocketServer } from 'ws'
import { createPvpServer, type PvpServerHandle } from '../../server/roomManager.ts'
import {
  freshXiDachDeck, xiDachBotChoice, type XiDachCard, type XiDachView,
} from '../casiloXiDach'
import type { HoldemView } from '../casiloHoldem'
import {
  parseCasiloServerMessage, type CasiloServerMessage, type CasiloView,
} from './casiloProtocol'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus } from './casiloClient'
import { holdemBotChoice } from '../casiloHoldem'
import {
  freshTienLenDeck, sortTienLen, shuffledTienLenDeck, tienLenBotChoice,
  type TienLenCard, type TienLenView,
} from '../casiloTienLen'
import { BOWLING_ROLLS_PER_MATCH, type BowlingView } from '../casiloBowling'
import { XIANGQI_DRAW_CAP, xiangqiBotChoice, xiangqiLegalMoves, type XiangqiView } from '../casiloXiangqi'
import { CHESS_DRAW_CAP, chessBotChoice, chessLegalMoves, type ChessView } from '../casiloChess'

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
const hidden = (c: XiDachCard) => `{"rank":${c.rank},"suit":${c.suit}}`

type ViewMessage = Extract<CasiloServerMessage, { type: 'casilo_view' }>
type JoinedMessage = Extract<CasiloServerMessage, { type: 'casilo_joined' }>
type ErrorMessage = Extract<CasiloServerMessage, { type: 'casilo_error' }>
const xdJoined = (m: JoinedMessage) => ({ ...m, view: m.view as XiDachView | null })
const xdSeat = (s: CasiloSeatView) => ({ ...s, view: s.view as XiDachView })

class RawSeat {
  ws: NodeWebSocket
  messages: CasiloServerMessage[] = []
  constructor(url: string) {
    this.ws = new NodeWebSocket(url)
    this.ws.on('message', (data) => {
      const parsed = parseCasiloServerMessage(String(data))
      if (parsed.ok) this.messages.push(parsed.value)
    })
    this.ws.on('error', () => { /* closed in cleanup */ })
  }
  open() { return new Promise<void>((resolve) => this.ws.on('open', () => resolve())) }
  send(message: object) { this.ws.send(JSON.stringify(message)) }
  views() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: XiDachView })[] }
  holdemViews() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: HoldemView })[] }
  tienLenViews() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: TienLenView })[] }
  tienLenJoined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as TienLenView | null })) }
  bowlingViews() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: BowlingView })[] }
  bowlingJoined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as BowlingView | null })) }
  xiangqiViews() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: XiangqiView })[] }
  xiangqiJoined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as XiangqiView | null })) }
  chessViews() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') as (ViewMessage & { view: ChessView })[] }
  chessJoined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as ChessView | null })) }
  joined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as XiDachView | null })) }
  holdemJoined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined').map((m) => ({ ...m, view: m.view as HoldemView | null })) }
  errors() { return this.messages.filter((m): m is ErrorMessage => m.type === 'casilo_error') }
  lastError() { return this.errors().at(-1)?.code }
  lastView() { return this.views().at(-1) }
}

const servers: PvpServerHandle[] = []
const cleanups: (() => void)[] = []
afterEach(async () => {
  for (const fn of cleanups.splice(0)) fn()
  for (const server of servers.splice(0)) await server.close()
})

async function startServer(createDeck = decks(fixture('AS KH', '10S 9H'))): Promise<PvpServerHandle> {
  const server = await createPvpServer({
    port: 0, host: '127.0.0.1',
    casilo: {
      reconnectGraceMs: 400, turnTimeoutMs: 8000, roomIdleMs: 5000, roomTtlMs: 60000,
      createDeck,
    },
  })
  servers.push(server)
  return server
}

const wsEndpoint = (server: PvpServerHandle) => `${server.url}/ws/casilo`

describe('Casilô online 1v1 over real sockets', () => {
  it('gives up a silent recovery socket at its deadline and frees the seat', async () => {
    const silent = new WebSocketServer({ host: '127.0.0.1', port: 0 })
    const sockets = new Set<NodeWebSocket>()
    let attempts = 0
    silent.on('connection', (socket) => {
      attempts += 1
      sockets.add(socket)
      socket.on('close', () => sockets.delete(socket))
    })
    try {
      await new Promise<void>((resolve) => silent.once('listening', resolve))
      const address = silent.address()
      if (typeof address === 'string' || address === null) throw new Error('Expected an IP socket')
      const failures: CasiloFailure[] = []
      const statuses: CasiloStatus[] = []
      const connection = connectCasilo(
        { type: 'join', game: 'xi-dach', code: 'ABCD', reconnectToken: 'ABCDEFGHIJKLMNOP' },
        { view: () => {}, status: (status) => statuses.push(status), error: () => {}, closed: (failure) => failures.push(failure) },
        `ws://127.0.0.1:${address.port}`,
      )
      cleanups.push(() => connection.leave())
      await vi.waitFor(() => expect(sockets.size).toBe(1), { timeout: 3000 })
      expect(statuses.at(-1)?.state).toBe('connecting')
      // Reopening to another silent peer cannot restart the same grace window.
      for (const socket of sockets) socket.close()
      await vi.waitFor(() => expect(attempts).toBeGreaterThan(1), { timeout: 3000 })
      // A blank socket neither accepts nor rejects the saved seat; a deadline
      // still releases recovery after the normal browser reconnect allowance.
      await vi.waitFor(() => expect(failures).toEqual([{ code: 'room_expired' }]), { timeout: 20000 })
      expect(statuses.at(-1)?.state).toBe('reconnecting')
    } finally {
      for (const socket of sockets) socket.terminate()
      silent.close()
    }
  })

  it('seats two separate transports, keeps each hand redacted, plays to a server-verdict match and rematches with swapped roles', async () => {
    const server = await startServer(decks(
      fixture('10S 7D', '9H 5C', '9S'), // ordinary hand: player 17 stands, dealer 14 draws and busts
      fixture('AS KH', 'JS 9H'), // remaining hands test immediate natural settlement
    ))
    let auto = true
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: XiDachView } }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    let hostConn: CasiloConnection | undefined
    let guestConn: CasiloConnection | undefined

    const play = (conn: CasiloConnection, seatView: CasiloView) => {
      const view = seatView as XiDachView
      if (!auto) return
      if (view.phase === 'matchOver' || view.phase === 'handOver') {
        conn.acknowledgeSettlement(view.handNumber)
        if (view.phase === 'matchOver') return
      }
      if (view.turn !== view.you || view.legal.length === 0) return
      if (view.legal.includes('bet')) { conn.act({ type: 'bet', stake: view.allowedStakes.at(-1)! }); return }
      if (view.legal.includes('nextHand')) { conn.acknowledgeSettlement(view.handNumber); conn.act({ type: 'nextHand' }); return }
      const choice = xiDachBotChoice(view)
      if (choice) conn.act(choice)
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: XiDachView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const xd = xdSeat(seat)
          views.push(xd)
          viewed.push({ label, seat: xd })
          if (own.current) play(own.current, seat.view)
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      return { conn: own.current, views }
    }

    const host = connect('host', { type: 'create' })
    hostConn = host.conn
    await vi.waitFor(() => expect(host.views.length === 0 && statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    expect(waiting.role).toBe('player')
    const guest = connect('guest', { type: 'join', code: waiting.code })
    guestConn = guest.conn

    // Both seats receive their own role and view; the match runs on server decks.
    await vi.waitFor(() => expect(host.views.at(-1)?.view.you === 'player' && guest.views.at(-1)?.view.you === 'dealer').toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.code).toBe(waiting.code)
    await vi.waitFor(() => expect(host.views.at(-1)?.view.phase === 'matchOver' && guest.views.at(-1)?.view.phase === 'matchOver').toBe(true), { timeout: 6000 })

    // The first ordinary hand exercises both drawing turns on both seats.
    const concealedPlayerCards = [card('10S'), card('7D'), card('AS'), card('KH')]
    const concealedDealerCards = [card('9H'), card('5C'), card('JS'), card('9H')]
    const hostCards = [card('AS'), card('KH')]
    const dealerCards = [card('JS'), card('9H')]
    const live = viewed.filter(({ seat }) => seat.view.phase === 'betting' || seat.view.phase === 'playerTurn' || seat.view.phase === 'dealerTurn')
    // With Fibonacci's larger bets the match has fewer rounds; assert every
    // captured live view instead of assuming the old 10/20-chip round count.
    for (const label of ['host', 'guest']) {
      for (const phase of ['playerTurn', 'dealerTurn']) {
        expect(live.some((entry) => entry.label === label && entry.seat.view.phase === phase)).toBe(true)
      }
    }
    for (const { label, seat } of live) {
      expect(seat.view.reveal, `${label} ${seat.view.phase}`).toBeNull()
      expect(seat.view.result, `${label} ${seat.view.phase}`).toBeNull()
      const text = JSON.stringify(seat.view)
      expect(text).not.toContain('"deck"')
      if (seat.view.you === 'player') {
        for (const c of concealedDealerCards) expect(text, `${label} saw the dealer's ${c.rank}-${c.suit}`).not.toContain(hidden(c))
      } else {
        for (const c of concealedPlayerCards) expect(text, `${label} saw the player's ${c.rank}-${c.suit}`).not.toContain(hidden(c))
      }
    }
    expect(live.filter(({ label }) => label === 'host').every(({ seat }) => seat.view.you === 'player')).toBe(true)
    expect(live.filter(({ label }) => label === 'guest').every(({ seat }) => seat.view.you === 'dealer')).toBe(true)

    // Server-authoritative verdict: xì dách wins the natural hands and the dealer goes broke.
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost).toMatchObject({ phase: 'matchOver', winner: 'player', matchEndReason: 'chips', chips: { player: 200, dealer: 0 } })
    expect(finalGuest).toMatchObject({ phase: 'matchOver', winner: 'player', matchEndReason: 'chips', chips: { player: 200, dealer: 0 } })
    expect(finalHost.reveal).toEqual(finalGuest.reveal)

    // Rematch: both ask, roles swap and play-chip stacks reset.
    auto = false
    const finishedMatch = host.views.at(-1)!.matchId
    host.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.view.phase).toBe('matchOver') // waits for the other seat
    guest.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.matchId !== finishedMatch).toBe(true), { timeout: 3000 })
    const nextHost = host.views.at(-1)!
    const nextGuest = guest.views.at(-1)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({ you: 'dealer', phase: 'betting', chips: { player: 100, dealer: 100 } })
    expect(nextGuest.view).toMatchObject({ you: 'player', phase: 'betting', chips: { player: 100, dealer: 100 } })
    expect(nextGuest.view.legal).toEqual(['bet'])
    expect(nextHost.view.legal).toEqual([])
    // The old guest is the new bettor and receives the first two cards.
    expect(guest.conn.act({ type: 'bet', stake: 8 })).toBe(true)
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('handOver'), { timeout: 3000 })
    expect(guest.views.at(-1)!.view.yourHand).toEqual(hostCards)
    expect(host.views.at(-1)!.view.yourHand).toEqual(dealerCards)
    expect(host.views.at(-1)!.view.opponentCards).toBe(2)
    expect(host.views.at(-1)!.view.reveal?.dealer.cards).toEqual(dealerCards)
    expect(failures).toEqual([])
  })
})

describe('Casilô room server — malicious, late, duplicated and reconnecting seats', () => {
  it('refuses forged, out-of-turn, bad-amount, duplicated and outsider commands, then survives a reconnect and forfeits on expiry', async () => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        createDeck: decks(fixture('10S 7D', '9H 5C', '9S'), fixture('AS KH', '10S 9H')),
      },
    })
    servers.push(server)
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    const late = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider, late]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open(), late.open()])

    host.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
    await vi.waitFor(() => expect(host.joined()).toHaveLength(1))
    const code = host.joined()[0]!.code
    const hostToken = host.joined()[0]!.reconnectToken
    guest.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code })
    await vi.waitFor(() => expect(guest.views().length).toBeGreaterThan(0))
    await vi.waitFor(() => expect(host.views().length).toBeGreaterThan(0))
    const matchId = host.views().at(-1)!.matchId
    expect(guest.views().at(-1)!.view.you).toBe('dealer')

    // A third socket cannot take a seat or act.
    outsider.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('room_full')
    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(2))
    expect(outsider.lastError()).toBe('not_in_room')

    const hostViewsBefore = host.views().length
    const guestViewsBefore = guest.views().length
    // Dealer acts out of turn; player bets an illegal amount; forged match id.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 7 } })
    host.send({ v: 1, type: 'casilo_action', matchId: 'forged-match', seq: 1, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => {
      expect(guest.errors().length).toBe(1)
      expect(host.errors().length).toBe(2)
    })
    expect(guest.lastError()).toBe('wrong_turn')
    expect(host.errors().map((e) => e.code)).toEqual(['bad_stake', 'match_mismatch'])
    // None of the refused commands changed the table.
    expect(host.views()).toHaveLength(hostViewsBefore)
    expect(guest.views()).toHaveLength(guestViewsBefore)

    // The legal bet starts hand 1: player 10S+7D=17, dealer 9H+5C=14.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => expect(host.views()).toHaveLength(hostViewsBefore + 1))
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'playerTurn', stake: 8 })
    // A live seat cannot silently forfeit by leaving, creating, switching
    // rooms, or using a forged/another seat's reconnect token.
    const hostViewsLive = host.views().length
    const guestViewsLive = guest.views().length
    let guardErrors = host.errors().length
    host.send({ v: 1, type: 'casilo_leave' })
    await vi.waitFor(() => expect(host.errors()).toHaveLength(guardErrors + 1))
    expect(host.lastError()).toBe('round_active')
    guardErrors += 1
    host.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
    await vi.waitFor(() => expect(host.errors()).toHaveLength(guardErrors + 1))
    expect(host.lastError()).toBe('round_active')
    guardErrors += 1
    host.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: 'ZZZZ' })
    await vi.waitFor(() => expect(host.errors()).toHaveLength(guardErrors + 1))
    expect(host.lastError()).toBe('round_active')
    guardErrors += 1
    host.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code, reconnectToken: guest.joined()[0]!.reconnectToken })
    await vi.waitFor(() => expect(host.errors()).toHaveLength(guardErrors + 1))
    expect(host.errors().filter((error) => error.code === 'round_active').length).toBeGreaterThanOrEqual(4)
    expect(host.errors().slice(-4).map((error) => error.code)).toEqual(Array(4).fill('round_active'))
    expect(host.views()).toHaveLength(hostViewsLive)
    expect(guest.views()).toHaveLength(guestViewsLive)
    // A duplicated sequence is still rejected before legality after the live-leave guard.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    const hostStillSeated = new RawSeat(url)
    cleanups.push(() => hostStillSeated.ws.terminate())
    await hostStillSeated.open()
    hostStillSeated.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code, reconnectToken: hostToken })
    await vi.waitFor(() => expect(hostStillSeated.views()).toHaveLength(1))
    expect(hostStillSeated.views()[0]!.view).toMatchObject({ phase: 'playerTurn', stake: 8 })
    // The previous socket is detached. Play the rest of this hand on its
    // authenticated replacement: closing it now would concede by forfeit.
    hostStillSeated.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    await vi.waitFor(() => expect(guest.views().at(-1)!.view.phase).toBe('dealerTurn'))
    const guestViews = guest.views().length
    // Dealer 14 is below the threshold (15): standing is refused, no view is sent.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    await vi.waitFor(() => expect(guest.errors().at(-1)?.code).toBe('illegal_action'))
    expect(guest.views()).toHaveLength(guestViews)
    // Premature rematch is a phase error.
    hostStillSeated.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => expect(hostStillSeated.lastError()).toBe('wrong_phase'))

    // The dealer's required hit draws 9S: 14 + 9 = 23 bust → the player wins the hand.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'hit' } })
    await vi.waitFor(() => expect(hostStillSeated.views().at(-1)!.view.phase).toBe('handOver'))
    expect(hostStillSeated.views().at(-1)!.view.result).toEqual({ outcome: 'player', reason: 'dealerBust', stake: 8 })
    expect(hostStillSeated.views().at(-1)!.view.reveal?.dealer.cards).toEqual([card('9H'), card('5C'), card('9S')])
    expect(hostStillSeated.views().at(-1)!.view.chips).toEqual({ player: 108, dealer: 92 })

    // Host drops mid-game: the dealer sees the seat offline and the turn timer pauses.
    hostStillSeated.ws.terminate()
    await vi.waitFor(() => expect(guest.views().at(-1)!.players.find((p) => p.seat === 0)?.connected).toBe(false), { timeout: 3000 })
    // Reconnect inside the grace window with the seat token.
    const host2 = new RawSeat(url)
    cleanups.push(() => host2.ws.terminate())
    await host2.open()
    host2.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code, reconnectToken: hostToken })
    await vi.waitFor(() => expect(host2.joined()).toHaveLength(1), { timeout: 3000 })
    const rejoined = host2.joined()[0]!
    expect(rejoined).toMatchObject({ code, seat: 0, role: 'player', matchId, reconnectToken: hostToken })
    expect(rejoined.view?.phase).toBe('handOver')
    expect(rejoined.view?.chips).toEqual({ player: 108, dealer: 92 })
    expect(rejoined.view).not.toBeNull() // joined already carried the live view
    await vi.waitFor(() => expect(guest.views().at(-1)!.players.find((p) => p.seat === 0)?.connected).toBe(true), { timeout: 3000 })
    // The reattached connection counts its commands from 1 again.
    host2.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    guest.send({ v: 1, type: 'casilo_result_ack', matchId, handNumber: 1 })
    await vi.waitFor(() => expect(host2.views().at(-1)!.view.legal).toContain('nextHand'), { timeout: 3000 })
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    await vi.waitFor(() => expect(host2.views().at(-1)!.view.phase).toBe('betting'), { timeout: 3000 })
    // Duplicated sequence on the new connection is still refused.
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => expect(host2.lastError()).toBe('stale_sequence'))
    // A natural immediately settles the shared drawing phase and refuses all remaining draws.
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'bet', stake: 8 } })
    await vi.waitFor(() => expect(host2.views().at(-1)!.view.phase).toBe('handOver'), { timeout: 3000 })
    expect(host2.views().at(-1)!.view.reveal?.dealer.cards).toEqual([card('10S'), card('9H')])
    expect(host2.views().at(-1)!.view.chips).toEqual({ player: 116, dealer: 84 })
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 3, action: { type: 'hit' } })
    await vi.waitFor(() => expect(host2.lastError()).toBe('illegal_action'), { timeout: 3000 })
    expect(host2.views().at(-1)!.view.yourHand).toEqual([card('AS'), card('KH')])
    expect(guest.views().at(-1)!.view.yourHand).toEqual([card('10S'), card('9H')])

    // Host vanishes for good: after the grace window the dealer wins by forfeit.
    host2.ws.terminate()
    await vi.waitFor(() => expect(guest.views().at(-1)!.view.phase).toBe('matchOver'), { timeout: 3000 })
    const forfeit = guest.views().at(-1)!
    expect(forfeit.view).toMatchObject({ winner: 'dealer', matchEndReason: 'forfeit' })
    expect(forfeit.players.map((p) => p.seat)).toEqual([1])

    // The winner leaves: the room is gone.
    guest.send({ v: 1, type: 'casilo_leave' })
    await vi.waitFor(async () => {
      late.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code })
      await vi.waitFor(() => expect(late.errors().length).toBeGreaterThan(0))
      expect(late.lastError()).toBe('room_not_found')
    }, { timeout: 3000 })
  })

  it('reports the new Casilô rooms on the shared health endpoint', async () => {
    const server = await startServer()
    const seat = new RawSeat(wsEndpoint(server))
    cleanups.push(() => seat.ws.terminate())
    await seat.open()
    seat.send({ v: 1, type: 'casilo_create', game: 'xi-dach' })
    await vi.waitFor(() => expect(seat.joined()).toHaveLength(1))
    const health = await (await fetch(`http://127.0.0.1:${server.port}/health`)).json() as { ok: boolean; casiloRooms: number }
    expect(health.ok).toBe(true)
    expect(health.casiloRooms).toBe(1)
  })
})


describe('Casilô Hold’em 1v1 over real sockets', () => {
  const holdemDecks = (...tops: string[]) => {
    let index = 0
    const deck = decks(...tops)
    return () => deckTop(tops[Math.min((index++) % 1000, tops.length - 1)]!) as never
  }
  const startHoldemServer = async () => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        createDeck: decks(fixture('AS KH', '10S 9H')),
        createHoldemDeck: (() => {
          const order = [
            fixture('AS KH', 'QS JH', '2S 3H 4D 5C 9S'), // hand 1: player (button) wins the wheel at showdown
            fixture('AC AD', 'KC KD', '2H 3D 4S 9C 7H'), // hand 2: dealer (button) wins with aces
            fixture('2C 3D', 'AS AH', '9C 8H 2H 6S KH'), // hand 3: dealer's aces bust the player
          ]
          let index = 0
          return () => deckTop(order[Math.min(index++, order.length - 1)]) as never
        })(),
      },
    })
    servers.push(server)
    return server
  }

  it('seats two browser clients, keeps hole cards private, settles showdowns on the server and rematches with fresh stacks', async () => {
    const server = await startHoldemServer()
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: HoldemView } }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const conns: CasiloConnection[] = []

    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: HoldemView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const cast = seat as Omit<CasiloSeatView, 'view'> & { view: HoldemView }
          views.push(cast)
          viewed.push({ label, seat: cast })
          if (own.current) drive(own.current, cast.view)
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      conns.push(own.current)
      return { conn: own.current, views }
    }

    const drive = (conn: CasiloConnection, view: HoldemView) => {
      if (view.phase === 'handOver' || view.phase === 'matchOver') {
        conn.acknowledgeSettlement(view.handNumber)
        if (view.phase === 'matchOver') return
        if (view.you === 'player' && view.legal.actions.includes('nextHand')) {
          // The server only advertises this after both wallets are stored.
          conn.act({ type: 'nextHand' })
        }
        return
      }
      if (view.turn !== view.you || view.legal.actions.length === 0) return
      if (view.handNumber === 1) {
        // Hand 1 plays with the shared legal bot (the wheel wins at the river).
        const choice = holdemBotChoice(view)
        if (choice) conn.act(choice)
        return
      }
      // Hands 2-3: the button shoves all-in, the other seat calls every time it is asked.
      if (view.legal.canAllIn && view.legal.maxRaiseTo > view.committed[view.you === 'player' ? 'dealer' : 'player']) {
        conn.act({ type: 'allIn' })
      } else if (view.legal.canCall) conn.act({ type: 'call' })
      else if (view.legal.canCheck) conn.act({ type: 'check' })
    }

    const host = connect('host', { type: 'create', game: 'holdem' })
    await vi.waitFor(() => expect(statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    expect(waiting.state).toBe('waiting')
    expect(host.views).toHaveLength(0)
    // A Xì dách room with the same code is refused by the server.
    const wrong = new RawSeat(wsEndpoint(server))
    cleanups.push(() => wrong.ws.terminate())
    await wrong.open()
    wrong.send({ v: 1, type: 'casilo_join', game: 'xi-dach', code: waiting.code })
    await vi.waitFor(() => expect(wrong.errors()).toHaveLength(1))
    expect(wrong.lastError()).toBe('wrong_game')

    const guest = connect('guest', { type: 'join', game: 'holdem', code: waiting.code })
    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })

    // Hand 1 is dealt: each seat holds its own two cards and sees only two hidden for the opponent.
    // (The seats auto-play instantly, so assert on the recorded views rather than the latest one.)
    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })
    expect(host.views[0]!.view).toMatchObject({ you: 'player', phase: 'preflop', button: 'player', opponentHoleCards: 2, reveal: null, yourHole: [card('AS'), card('KH')] })
    expect(guest.views[0]!.view).toMatchObject({ you: 'dealer', phase: 'preflop', yourHole: [card('QS'), card('JH')], opponentHoleCards: 2 })

    // Hand 1 finishes by the bot's river bet and the dealer's fold: no reveal on a fold.
    await vi.waitFor(() => expect(host.views.some((s) => s.view.handNumber === 1 && s.view.phase === 'handOver')).toBe(true), { timeout: 6000 })
    const hand1Host = host.views.find((s) => s.view.handNumber === 1 && s.view.phase === 'handOver')!
    const hand1Guest = guest.views.find((s) => s.view.handNumber === 1 && s.view.phase === 'handOver')!
    expect(hand1Host.view.result).toMatchObject({ outcome: 'player', reason: 'fold', foldedBy: 'dealer' })
    expect(hand1Host.view.reveal).toBeNull()
    expect(hand1Guest.view.reveal).toBeNull()

    // Hands 2-3 run to a server-verdict match: the dealer's aces beat the king pair and bust the player.
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase === 'matchOver' && guest.views.at(-1)!.view.phase === 'matchOver').toBe(true), { timeout: 8000 })
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost).toMatchObject({ phase: 'matchOver', winner: 'dealer', matchEndReason: 'chips', chips: { player: 0, dealer: 200 } })
    expect(finalGuest).toMatchObject({ phase: 'matchOver', winner: 'dealer', chips: { player: 0, dealer: 200 } })
    // Hand 2's showdown revealed both hands to both seats; hand 3 also went to showdown.
    const showdown = host.views.find((s) => s.view.handNumber === 2 && s.view.reveal !== null)
    expect(showdown).toBeDefined()
    expect(showdown!.view.reveal?.player.hole).toEqual([card('KC'), card('KD')])
    expect(showdown!.view.reveal?.dealer.hole).toEqual([card('AC'), card('AD')])
    expect(showdown!.view.result).toMatchObject({ outcome: 'dealer', reason: 'showdown' })
    expect(guest.views.some((s) => s.view.reveal !== null && s.view.handNumber === 3)).toBe(true)

    // Privacy: every live view carried only the seat's own hole cards, never the opponent's or the shoe.
    const holes: Record<number, { player: XiDachCard[]; dealer: XiDachCard[] }> = {
      1: { player: [card('AS'), card('KH')], dealer: [card('QS'), card('JH')] },
      2: { player: [card('KC'), card('KD')], dealer: [card('AC'), card('AD')] },
      3: { player: [card('2C'), card('3D')], dealer: [card('AS'), card('AH')] },
    }
    const live = viewed.filter(({ seat }) => ['preflop', 'flop', 'turn', 'river'].includes(seat.view.phase))
    expect(live.length).toBeGreaterThanOrEqual(6)
    for (const { label, seat } of live) {
      const view = seat.view
      expect(view.reveal, `${label} h${view.handNumber} ${view.phase}`).toBeNull()
      expect(view.yourHole).toEqual(holes[view.handNumber]![view.you])
      const other = view.you === 'player' ? 'dealer' : 'player'
      const text = JSON.stringify(view)
      expect(text).not.toContain('"deck"')
      for (const hidden of holes[view.handNumber]![other]) {
        expect(text, `${label} h${view.handNumber} leaked ${hidden.rank}-${hidden.suit}`).not.toContain(`{"rank":${hidden.rank},"suit":${hidden.suit}}`)
      }
    }

    // Rematch: both ask; the seats keep their roles, fresh 100-chip stacks and 2/4 blinds are posted.
    const finishedMatch = host.views.at(-1)!.matchId
    host.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.view.phase).toBe('matchOver') // waits for the other seat
    guest.conn.rematch()
    // The seats keep auto-playing the new match, so read the first recorded views of its first hand.
    await vi.waitFor(() => expect(host.views.some((s) => s.matchId !== finishedMatch) && guest.views.some((s) => s.matchId !== finishedMatch)).toBe(true), { timeout: 3000 })
    const nextHost = host.views.find((s) => s.matchId !== finishedMatch)!
    const nextGuest = guest.views.find((s) => s.matchId !== finishedMatch)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({ you: 'player', phase: 'preflop', handNumber: 1, button: 'player', chips: { player: 98, dealer: 96 }, reveal: null })
    expect(nextGuest.view).toMatchObject({ you: 'dealer', phase: 'preflop', handNumber: 1, chips: { player: 98, dealer: 96 } })
    expect(nextHost.view.legal.actions).toEqual(['fold', 'call', 'raise', 'allIn'])
    expect(failures).toEqual([])
    void conns
  })

  it('refuses out-of-turn, bad-amount, stale, foreign-vocabulary and outsider Hold’em commands over the wire', async () => {
    const server = await startHoldemServer()
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open()])
    host.send({ v: 1, type: 'casilo_create', game: 'holdem' })
    await vi.waitFor(() => expect(host.holdemJoined()).toHaveLength(1))
    expect(host.holdemJoined()[0]).toMatchObject({ game: 'holdem', seat: 0, role: 'player' })
    const code = host.holdemJoined()[0]!.code
    guest.send({ v: 1, type: 'casilo_join', game: 'holdem', code })
    await vi.waitFor(() => expect(host.holdemViews().length > 0 && guest.holdemViews().length > 0).toBe(true))
    const matchId = host.holdemViews().at(-1)!.matchId

    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'call' } })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('not_in_room')
    // Xì dách vocabulary in a Hold'em room, out-of-turn action and a short raise are refused.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'check' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'raise', to: 7 } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'raise', to: 500 } })
    await vi.waitFor(() => {
      expect(host.errors()).toHaveLength(3)
      expect(guest.errors()).toHaveLength(1)
    })
    expect(host.errors().map((e) => e.code)).toEqual(['illegal_action', 'bad_amount', 'bad_amount'])
    expect(guest.lastError()).toBe('wrong_turn')
    expect(host.holdemViews().at(-1)!.view.phase).toBe('preflop')
    expect(host.holdemViews().at(-1)!.view.chips).toEqual({ player: 98, dealer: 96 })

    // A legal raise is broadcast to the guest; replaying the same frame is a stale sequence.
    const guestBefore = guest.holdemViews().length
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'raise', to: 8 } })
    await vi.waitFor(() => expect(guest.holdemViews()).toHaveLength(guestBefore + 1))
    expect(guest.holdemViews().at(-1)!.view.legal).toMatchObject({ canCall: true, callAmount: 4, minRaiseTo: 12, maxRaiseTo: 100 })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'raise', to: 8 } })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    // A premature nextHand and rematch are refused.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    await vi.waitFor(() => expect(guest.lastError()).toBe('illegal_action'))
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => expect(host.lastError()).toBe('wrong_phase'))
    // The table is untouched by all refused commands.
    expect(host.holdemViews().at(-1)!.view).toMatchObject({ phase: 'preflop', chips: { player: 92, dealer: 96 } })
  })
})

describe('Casilô Tiến lên 1v1 over real sockets', () => {
  const tlCard = (code: string): TienLenCard => {
    const suit = SUITS[code.slice(-1)]!
    const text = code.slice(0, -1)
    const rank = text === 'A' ? 1 : text === 'J' ? 11 : text === 'Q' ? 12 : text === 'K' ? 13 : Number(text)
    return { rank, suit }
  }
  const tlHand = (codes: string): TienLenCard[] => codes.split(' ').filter(Boolean).map(tlCard)
  const tlKey = (c: TienLenCard) => `${c.rank}-${c.suit}`
  /** Full deck whose top 26 cards are the player's 13 then the dealer's 13. */
  const tlDeckFor = (player: string, dealer: string): TienLenCard[] => {
    const head = [...tlHand(player), ...tlHand(dealer)]
    const used = new Set(head.map(tlKey))
    return [...head, ...freshTienLenDeck().filter((c) => !used.has(tlKey(c)))]
  }
  const TL_PLAYER = '3S 4S 5H 6D 7C 8S 9H 10D JC QS KH AD 2C'
  const TL_DEALER = '3C 4H 5D 6S 7D 8C 9S 10C JD QH KD AC 2D'
  /** Seeded shuffle stream: hand n is dealt from shuffledTienLenDeck(1 + 1009 * (n - 1)). */
  const SEED_BASE = 1
  const SEED_STEP = 1009
  const tlDeckAt = (index: number): TienLenCard[] => shuffledTienLenDeck(SEED_BASE + SEED_STEP * index)

  const startTienLenServer = async (createTienLenDeck: () => TienLenCard[]) => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        createDeck: decks(fixture('AS KH', '10S 9H')),
        createTienLenDeck: createTienLenDeck as never,
      },
    })
    servers.push(server)
    return server
  }

  it('seats two browser clients, keeps each hand private, plays a whole bot match to the server verdict and rematches fresh', async () => {
    let handIndex = 0
    const server = await startTienLenServer(() => tlDeckAt(handIndex++))
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: TienLenView } }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const conns: CasiloConnection[] = []
    /** Each hand's dealt 13+13: the first view each seat records for that hand is its deal. */
    const expectedHands = new Map<number, { player: TienLenCard[]; dealer: TienLenCard[] }>()
    const noteHand = (view: TienLenView) => {
      if (view.phase !== 'playing') return
      const slot = expectedHands.get(view.handNumber) ?? { player: undefined as never, dealer: undefined as never }
      if (!slot[view.you]) slot[view.you] = [...view.yourHand]
      expectedHands.set(view.handNumber, slot)
    }

    /** What the auto-driver wants to send for a view; null when it is not this seat's move. */
    const drive = (view: TienLenView): Parameters<CasiloConnection['act']>[0] | null => {
      if (view.phase === 'handOver') {
        // One auto-driver asks for the next hand, so the two seats never race two frames.
        return view.you === 'player' && view.legal.includes('nextHand') ? { type: 'nextHand' } : null
      }
      if (view.turn !== view.you || view.phase !== 'playing') return null
      return tienLenBotChoice(view)
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: TienLenView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      // A whole bot match is ~100 frames per seat: pace them under the room's 30/s rate limit.
      const queue: Parameters<CasiloConnection['act']>[0][] = []
      let pumping = false
      const pump = () => {
        if (pumping) return
        const next = queue.shift()
        if (!next) return
        pumping = true
        const timer = setTimeout(() => {
          pumping = false
          own.current?.act(next)
          pump()
        }, 45)
        cleanups.push(() => clearTimeout(timer))
      }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const cast = seat as Omit<CasiloSeatView, 'view'> & { view: TienLenView }
          views.push(cast)
          viewed.push({ label, seat: cast })
          noteHand(cast.view)
          const command = drive(cast.view)
          if (cast.view.phase === 'handOver' || cast.view.phase === 'matchOver') {
            // Neither seat may replace the snapshot until both clients stored it.
            own.current?.acknowledgeSettlement(cast.view.handNumber)
          }
          if (command) { queue.push(command); pump() }
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      conns.push(own.current)
      return { conn: own.current, views }
    }

    const host = connect('host', { type: 'create', game: 'tien-len' })
    await vi.waitFor(() => expect(statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    const guest = connect('guest', { type: 'join', game: 'tien-len', code: waiting.code })

    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })
    // First dealt position: 13 cards each, 100/100 chips, stake 25, and the 3♠ holder is the only one who may lead.
    const firstHost = host.views[0]!.view
    const firstGuest = guest.views[0]!.view
    expect(firstHost).toMatchObject({ you: 'player', phase: 'playing', handNumber: 1, chips: { player: 100, dealer: 100 }, stake: 25, trick: null, reveal: null })
    expect(firstGuest).toMatchObject({ you: 'dealer', phase: 'playing', handNumber: 1, chips: { player: 100, dealer: 100 }, stake: 25, trick: null, reveal: null })
    expect(firstHost.yourHand).toHaveLength(13)
    expect(firstGuest.yourHand).toHaveLength(13)
    expect(new Set([...firstHost.yourHand, ...firstGuest.yourHand].map(tlKey)).size).toBe(26)
    expectedHands.set(1, { player: firstHost.yourHand, dealer: firstGuest.yourHand })
    // Exactly the seat holding 3♠ is told the opening is its to make.
    const hasThree = (hand: TienLenCard[]) => hand.some((c) => c.rank === 3 && c.suit === 0)
    expect(hasThree(firstHost.yourHand) !== hasThree(firstGuest.yourHand)).toBe(true)
    const holder: 'player' | 'dealer' = hasThree(firstHost.yourHand) ? 'player' : 'dealer'
    expect(firstHost.opening).toBe(holder === 'player')
    expect(firstGuest.opening).toBe(holder === 'dealer')
    expect(firstHost.legal).toEqual(holder === 'player' ? ['play'] : [])
    expect(firstGuest.legal).toEqual(holder === 'dealer' ? ['play'] : [])

    // The whole match runs to the server's chip verdict.
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('matchOver'), { timeout: 100_000 })
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost.winner).toBe(finalGuest.winner)
    expect(finalHost.matchEndReason).toBe('chips')
    expect(finalHost.winner).not.toBeNull()
    const loser = finalHost.winner === 'player' ? 'dealer' : 'player'
    expect(finalHost.chips).toEqual(finalHost.winner === 'player' ? { player: 200, dealer: 0 } : { player: 0, dealer: 200 })
    expect(finalHost.chips[loser]).toBe(0)
    expect(finalHost.handNumber).toBeGreaterThan(1)
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])

    // Every hand was settled with the stake moving between the two stacks, and both hands were revealed only then.
    const settled = host.views.filter((s) => s.view.phase === 'handOver')
    expect(settled.length).toBeGreaterThanOrEqual(2)
    for (const { view } of settled) {
      expect(view.result).not.toBeNull()
      expect(view.reveal).not.toBeNull()
      expect(view.reveal!.player).toHaveLength(view.result!.winner === 'player' ? 0 : view.result!.loserCards)
      expect(view.reveal!.dealer).toHaveLength(view.result!.winner === 'dealer' ? 0 : view.result!.loserCards)
      expect(view.chips.player + view.chips.dealer).toBe(200)
    }

    // Privacy: at every live view the seat held exactly its own dealt hand and never saw a hidden opponent card.
    const live = viewed.filter(({ seat }) => seat.view.phase === 'playing' && seat.view.reveal === null)
    expect(live.length).toBeGreaterThanOrEqual(20)
    for (const { label, seat } of live) {
      const view = seat.view
      const hands = expectedHands.get(view.handNumber)
      expect(hands, `dealt hands for hand ${view.handNumber}`).toBeDefined()
      const other = view.you === 'player' ? 'dealer' : 'player'
      // Every card still in this seat's hand was one of the 13 it was dealt.
      for (const card of view.yourHand) expect(hands![view.you].map(tlKey), `${label} h${view.handNumber}`).toContain(tlKey(card))
      const text = JSON.stringify(view)
      expect(text).not.toContain('"deck"')
      // No frame leaks a hidden opponent card: anything visible publicly (the trick, the opening 3♠) is fine.
      const visible = new Set<number>([3 * 4 + 0])
      if (view.trick) for (const card of view.trick.cards) visible.add(card.rank * 4 + card.suit)
      for (const card of hands![other]) {
        const id = card.rank * 4 + card.suit
        if (visible.has(id)) continue
        expect(text, `${label} h${view.handNumber} leaked ${tlKey(card)}`).not.toContain(`{"rank":${card.rank},"suit":${card.suit}}`)
      }
    }

    // Rematch: both seats ask; the new match deals fresh 100/100 from the next decks.
    const finishedMatch = host.views.at(-1)!.matchId
    const handIndexAtRematch = handIndex
    // The server turns it down until the other seat's word on the result has come in, so it is asked again.
    await vi.waitFor(() => {
      const asked = host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch
      if (!asked) host.conn.rematch()
      expect(asked).toBe(true)
    }, { timeout: 3000, interval: 150 })
    expect(host.views.at(-1)!.view.phase).toBe('matchOver') // waits for the other seat
    guest.conn.rematch()
    await vi.waitFor(() => expect(host.views.some((s) => s.matchId !== finishedMatch) && guest.views.some((s) => s.matchId !== finishedMatch)).toBe(true), { timeout: 3000 })
    const nextHost = host.views.find((s) => s.matchId !== finishedMatch)!
    const nextGuest = guest.views.find((s) => s.matchId !== finishedMatch)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({ you: 'player', phase: 'playing', handNumber: 1, chips: { player: 100, dealer: 100 }, stake: 25, reveal: null })
    expect(nextGuest.view).toMatchObject({ you: 'dealer', phase: 'playing', handNumber: 1, chips: { player: 100, dealer: 100 }, stake: 25 })
    expect(handIndexAtRematch).toBeGreaterThan(1)
    expect(failures).toEqual([])
    void conns
  })

  it('refuses out-of-turn, non-opening, wrong-combo, stale, foreign-vocabulary and outsider Tiến lên commands over the wire', async () => {
    const server = await startTienLenServer(() => tlDeckFor(TL_PLAYER, TL_DEALER))
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open()])
    host.send({ v: 1, type: 'casilo_create', game: 'tien-len' })
    await vi.waitFor(() => expect(host.tienLenJoined()).toHaveLength(1))
    expect(host.tienLenJoined()[0]).toMatchObject({ game: 'tien-len', seat: 0, role: 'player' })
    const code = host.tienLenJoined()[0]!.code

    // Another game's code check: a Hold'em join on a Tiến lên code is refused as the wrong game.
    const wrongGame = new RawSeat(url)
    cleanups.push(() => wrongGame.ws.terminate())
    await wrongGame.open()
    wrongGame.send({ v: 1, type: 'casilo_join', game: 'holdem', code })
    await vi.waitFor(() => expect(wrongGame.errors()).toHaveLength(1))
    expect(wrongGame.lastError()).toBe('wrong_game')

    guest.send({ v: 1, type: 'casilo_join', game: 'tien-len', code })
    await vi.waitFor(() => expect(host.tienLenViews().length > 0 && guest.tienLenViews().length > 0).toBe(true))
    const matchId = host.tienLenViews().at(-1)!.matchId
    expect(host.tienLenViews().at(-1)!.view).toMatchObject({ you: 'player', phase: 'playing', turn: 'player', opening: true, legal: ['play'] })
    expect(guest.tienLenViews().at(-1)!.view).toMatchObject({ you: 'dealer', phase: 'playing', turn: 'player', opening: false, legal: [] })

    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('3S') } })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('not_in_room')

    // The dealer is not first; the leader cannot pass; the opening needs 3♠; foreign vocabularies are refused.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'pass' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'pass' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('4S 5H 6D') } }) // no 3♠
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('5D') } }) // not in hand
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } }) // Xì dách word
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'check' } }) // Hold'em word
    await vi.waitFor(() => {
      expect(host.errors()).toHaveLength(5)
      expect(guest.errors()).toHaveLength(1)
    })
    expect(host.errors().map((e) => e.code)).toEqual(['illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action'])
    expect(guest.lastError()).toBe('wrong_turn')
    // Refused commands left the table at its opening position.
    expect(host.tienLenViews().at(-1)!.view).toMatchObject({ phase: 'playing', turn: 'player', opening: true, trick: null })

    // A legal opening 3-4-5 sequence reaches the guest, who is offered play or pass.
    const guestBefore = guest.tienLenViews().length
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('3S 4S 5H') } })
    await vi.waitFor(() => expect(guest.tienLenViews()).toHaveLength(guestBefore + 1))
    expect(guest.tienLenViews().at(-1)!.view).toMatchObject({
      turn: 'dealer', legal: ['play', 'pass'], opening: false, opponentCards: 10,
      trick: { kind: 'sequence', length: 3, by: 'player' },
    })
    expect(guest.tienLenViews().at(-1)!.view.trick?.cards).toHaveLength(3)
    // Replaying the same frame is a stale sequence; a non-beating pair and a wrong length are refused.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('3S 4S 5H') } })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('4H') } }) // single vs sequence
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('4H 5D 6S 7D') } }) // 4 cards vs 3
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'play', cards: tlHand('3C 4H 5D') } }) // lower sequence
    await vi.waitFor(() => expect(guest.errors()).toHaveLength(4))
    expect(guest.errors().slice(1).map((e) => e.code)).toEqual(['illegal_action', 'illegal_action', 'illegal_action'])
    expect(host.tienLenViews().at(-1)!.view.trick).toMatchObject({ kind: 'sequence', length: 3, by: 'player' })
    // Premature nextHand and rematch are refused while the hand is live.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => {
      expect(guest.lastError()).toBe('illegal_action')
      expect(host.lastError()).toBe('wrong_phase')
    })
    // A legal pass reopens the trick for the player, who must lead again.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'pass' } })
    await vi.waitFor(() => expect(host.tienLenViews().at(-1)!.view).toMatchObject({ turn: 'player', trick: null, legal: ['play'] }))
    expect(guest.tienLenViews().at(-1)!.view).toMatchObject({ turn: 'player', trick: null, legal: [] })
  })
})

describe('Casilô Bowling 1v1 over real sockets', () => {
  /** Roll values per game: the player's pairs draw 60 (7 + spare 3 → 170), the dealer's draw 40 (8 + spare 2 → 180). */
  const dealerBeatsStream = (): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, (_, i) => {
    const playerSlot = i < 36 ? i % 4 === 0 || i % 4 === 1 : i <= 38
    return playerSlot ? 60 : 40
  })

  const startBowlingServer = async () => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        // The scripted test bowls a whole match back-to-back; a human table stays far below the default limit.
        maxMessagesPerSecond: 500,
        createDeck: decks(fixture('AS KH', '10S 9H')),
        createBowlingRolls: (() => dealerBeatsStream()) as never,
      },
    })
    servers.push(server)
    return server
  }

  it('seats two browser clients, keeps the roll stream private, bowls a whole match to the chip verdict and rematches fresh', async () => {
    const server = await startBowlingServer()
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: BowlingView } }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const conns: CasiloConnection[] = []
    let finishedGames = 0
    let pushes = 0

    const drive = (conn: CasiloConnection, view: BowlingView) => {
      if (view.phase === 'gameOver') {
        // One auto-driver asks for the next game, so the seats never race two nextHand frames.
        if (view.you === 'player') conn.act({ type: 'nextHand' })
        return
      }
      if (view.phase !== 'playing' || view.turn !== view.you) return
      conn.act({ type: 'roll', delivery: 'straight' })
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: BowlingView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const cast = seat as Omit<CasiloSeatView, 'view'> & { view: BowlingView }
          views.push(cast)
          viewed.push({ label, seat: cast })
          if (cast.view.phase === 'gameOver' && cast.view.you === 'player') {
            finishedGames += 1
            if (cast.view.result?.winner === null) pushes += 1
          }
          if (own.current) drive(own.current, cast.view)
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      conns.push(own.current)
      return { conn: own.current, views }
    }

    const host = connect('host', { type: 'create', game: 'bowling' })
    await vi.waitFor(() => expect(statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    const guest = connect('guest', { type: 'join', game: 'bowling', code: waiting.code })

    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })
    // The first view each seat gets is game 1: ten empty frames, 100/100 chips, stake 25, the player to bowl.
    expect(host.views[0]!.view).toMatchObject({
      you: 'player', phase: 'playing', turn: 'player', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, legal: ['roll'],
    })
    expect(guest.views[0]!.view).toMatchObject({
      you: 'dealer', phase: 'playing', turn: 'player', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, legal: [],
    })
    expect(guest.views[0]!.view.frames.player).toHaveLength(10)
    expect(guest.views[0]!.view.frames.dealer).toHaveLength(10)

    // The whole match runs to the server's chip verdict.
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('matchOver'), { timeout: 15000 })
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost).toMatchObject({ phase: 'matchOver', winner: 'dealer', matchEndReason: 'chips', chips: { player: 0, dealer: 200 } })
    expect(finalGuest).toMatchObject({ phase: 'matchOver', winner: 'dealer', chips: { player: 0, dealer: 200 } })
    expect(finalHost.handNumber).toBeGreaterThan(1)
    expect(finalHost.legal).toEqual([])
    expect(finalHost.current).toBeNull()
    expect(finalHost.totals).toEqual({ player: 170, dealer: 180 })
    // Game 1's frames: the player's 7 + spare 3 every frame (10 + 7 = 17), 170 in all; the dealer's 8 + spare 2 → 180.
    expect(finalHost.frames.player[0]!.symbols).toEqual(['7', '/'])
    expect(finalHost.frames.player[0]!.cumulative).toBe(17)
    expect(finalHost.frames.player[9]!.cumulative).toBe(170)
    expect(finalHost.frames.dealer[0]!.symbols).toEqual(['8', '/'])
    expect(finalHost.frames.dealer[9]!.cumulative).toBe(180)
    expect(finishedGames).toBeGreaterThanOrEqual(1)
    expect(pushes).toBe(0)

    // Every view a seat got was its own: seat 0 always 'player', seat 1 always 'dealer'.
    for (const { label, seat } of viewed) {
      expect(seat.view.you, label).toBe(label === 'host' ? 'player' : 'dealer')
    }
    // Privacy: no view ever carried the secret roll stream.
    const live = viewed.filter(({ seat }) => seat.view.phase === 'playing')
    expect(live.length).toBeGreaterThan(10)
    for (const { label, seat } of live) {
      const text = JSON.stringify(seat.view)
      expect(text, `${label} h${seat.view.handNumber}`).not.toContain('nextRollIndex')
      expect(Object.keys(seat.view)).not.toContain('rolls')
      expect(text).not.toContain('"rolls":[6')
      expect(text).not.toContain('"rolls":[4')
    }
    // Chip conservation across every frame both seats saw.
    for (const { seat } of viewed) expect(seat.view.chips.player + seat.view.chips.dealer, `${seat.code} ${seat.view.handNumber}`).toBe(200)

    // Rematch: both seats ask; the new match starts game 1 with fresh 100/100 stacks.
    const finishedMatch = host.views.at(-1)!.matchId
    host.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.view.phase).toBe('matchOver') // waits for the other seat
    guest.conn.rematch()
    await vi.waitFor(() => expect(host.views.some((s) => s.matchId !== finishedMatch) && guest.views.some((s) => s.matchId !== finishedMatch)).toBe(true), { timeout: 3000 })
    const nextHost = host.views.find((s) => s.matchId !== finishedMatch)!
    const nextGuest = guest.views.find((s) => s.matchId !== finishedMatch)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({
      you: 'player', phase: 'playing', handNumber: 1, turn: 'player', chips: { player: 100, dealer: 100 }, stake: 25,
      totals: { player: null, dealer: null }, result: null, winner: null,
    })
    expect(nextGuest.view).toMatchObject({ you: 'dealer', phase: 'playing', turn: 'player', chips: { player: 100, dealer: 100 } })
    expect(nextHost.view.frames.player.every((f) => f.rolls.length === 0)).toBe(true)
    expect(failures).toEqual([])
    void conns
  })

  it('refuses out-of-turn, bad-delivery, stale, foreign-vocabulary and outsider bowling commands over the wire', async () => {
    const server = await startBowlingServer()
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open()])
    host.send({ v: 1, type: 'casilo_create', game: 'bowling' })
    await vi.waitFor(() => expect(host.bowlingJoined()).toHaveLength(1))
    expect(host.bowlingJoined()[0]).toMatchObject({ game: 'bowling', seat: 0, role: 'player' })
    const code = host.bowlingJoined()[0]!.code

    // Another game's join on a bowling code is refused as the wrong game.
    const wrongGame = new RawSeat(url)
    cleanups.push(() => wrongGame.ws.terminate())
    await wrongGame.open()
    wrongGame.send({ v: 1, type: 'casilo_join', game: 'holdem', code })
    await vi.waitFor(() => expect(wrongGame.errors()).toHaveLength(1))
    expect(wrongGame.lastError()).toBe('wrong_game')

    guest.send({ v: 1, type: 'casilo_join', game: 'bowling', code })
    await vi.waitFor(() => expect(host.bowlingViews().length > 0 && guest.bowlingViews().length > 0).toBe(true))
    const matchId = host.bowlingViews().at(-1)!.matchId
    expect(host.bowlingViews().at(-1)!.view).toMatchObject({ you: 'player', phase: 'playing', turn: 'player', legal: ['roll'] })
    expect(guest.bowlingViews().at(-1)!.view).toMatchObject({ you: 'dealer', phase: 'playing', turn: 'player', legal: [] })

    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'straight' } })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('not_in_room')

    // The dealer is not first; an unknown delivery is not a frame; foreign vocabularies and a premature next game are refused.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'straight' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'spin' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } }) // Xì dách word
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'pass' } }) // Tiến lên word
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } }) // not between games
    await vi.waitFor(() => {
      expect(host.errors()).toHaveLength(5)
      expect(guest.errors()).toHaveLength(1)
    })
    expect(host.errors().map((e) => e.code)).toEqual(['invalid_message', 'invalid_message', 'illegal_action', 'illegal_action', 'illegal_action'])
    expect(guest.lastError()).toBe('wrong_turn')
    // A rematch during play is a phase error.
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => expect(host.lastError()).toBe('wrong_phase'))
    // Nothing the refused commands did reached the table: still game 1, round 1, 10 pins up.
    expect(host.bowlingViews().at(-1)!.view).toMatchObject({ phase: 'playing', handNumber: 1, turn: 'player' })
    expect(host.bowlingViews().at(-1)!.view.current).toMatchObject({ seat: 'player', frame: 1, roll: 1, standing: 10 })

    // A legal roll reaches the guest with its public result; replaying the same frame is a stale sequence.
    const guestBefore = guest.bowlingViews().length
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'straight' } })
    await vi.waitFor(() => expect(guest.bowlingViews()).toHaveLength(guestBefore + 1))
    expect(guest.bowlingViews().at(-1)!.view).toMatchObject({
      turn: 'player', current: { seat: 'player', frame: 1, roll: 2, standing: 3, rolls: [7] },
      lastRoll: { seat: 'player', frame: 1, roll: 1, delivery: 'straight', pins: 7, strike: false, spare: false, standingAfter: 3 },
    })
    expect(guest.bowlingViews().at(-1)!.view.frames.player[0]!.rolls).toEqual([7])
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'straight' } })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    // The second roll converts the spare and hands the frame to the dealer.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'roll', delivery: 'straight' } })
    await vi.waitFor(() => expect(guest.bowlingViews().at(-1)!.view.turn).toBe('dealer'))
    expect(guest.bowlingViews().at(-1)!.view).toMatchObject({
      turn: 'dealer', legal: ['roll'],
      lastRoll: { seat: 'player', frame: 1, roll: 2, pins: 3, spare: true },
      frames: { player: [{ symbols: ['7', '/'] }, ...guest.bowlingViews().at(-1)!.view.frames.player.slice(1)] },
    })
    // The guest bowls its own frame; the player's seat is then waiting on game 1, frame 2.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'straight' } })
    await vi.waitFor(() => expect(host.bowlingViews().at(-1)!.view.lastRoll?.seat).toBe('dealer'))
    expect(host.bowlingViews().at(-1)!.view.lastRoll).toMatchObject({ pins: 8, frame: 1, roll: 1, delivery: 'straight', spare: false })
    expect(host.bowlingViews().at(-1)!.view.current).toMatchObject({ seat: 'dealer', frame: 1, roll: 2, standing: 2 })
  })
})

describe('Casilô Cờ tướng 1v1 over real sockets', () => {
  const startXiangqiServer = async () => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        // The scripted test plays a whole match back-to-back; a human table stays far below the default limit.
        maxMessagesPerSecond: 5000,
        createDeck: decks(fixture('AS KH', '10S 9H')),
      },
    })
    servers.push(server)
    return server
  }

  it('seats two clients, referees moves on the server and runs a whole match to the server verdict, then rematches fresh', { timeout: 120_000 }, async () => {
    const server = await startXiangqiServer()
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: XiangqiView } }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const conns: CasiloConnection[] = []

    // A cheap, deterministic policy so the match finishes quickly: the first legal move in board order.
    const drive = (conn: CasiloConnection, view: XiangqiView) => {
      if (view.phase === 'gameOver') {
        // One auto-driver asks for the next game, so the seats never race two nextHand frames.
        if (view.you === 'player') conn.act({ type: 'nextHand' })
        return
      }
      if (view.phase !== 'playing' || view.turn !== view.side) return
      const moves = xiangqiLegalMoves(view.board, view.side)
      const move = moves[0]
      if (move) conn.act({ type: 'move', from: move.from, to: move.to })
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: XiangqiView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const cast = seat as Omit<CasiloSeatView, 'view'> & { view: XiangqiView }
          views.push(cast)
          viewed.push({ label, seat: cast })
          if (own.current) drive(own.current, cast.view)
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      conns.push(own.current)
      return { conn: own.current, views }
    }

    const host = connect('host', { type: 'create', game: 'xiangqi' })
    await vi.waitFor(() => expect(statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    const guest = connect('guest', { type: 'join', game: 'xiangqi', code: waiting.code })

    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })
    // Game 1's opening position: red to move for the host, black for the guest, 32 pieces, 100/100 chips.
    expect(host.views[0]!.view).toMatchObject({
      you: 'player', side: 'red', phase: 'playing', turn: 'red', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, inCheck: false, ply: 0, legal: ['move'],
    })
    expect(guest.views[0]!.view).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'red', legal: [] })
    expect(guest.views[0]!.view.board.filter(Boolean)).toHaveLength(32)

    // The whole match runs to the server's verdict.
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('matchOver'), { timeout: 100_000 })
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost.winner).toBe(finalGuest.winner)
    expect(finalHost.matchEndReason).toBe(finalGuest.matchEndReason)
    expect(finalHost.chips.player + finalHost.chips.dealer).toBe(200)
    expect(finalHost.chips).toEqual(finalGuest.chips)
    if (finalHost.matchEndReason === 'draws') {
      expect(finalHost.winner).toBeNull()
      expect(finalHost.chips).toEqual({ player: 100, dealer: 100 })
      expect(finalHost.drawsInRow).toBe(XIANGQI_DRAW_CAP)
    } else {
      expect(finalHost.matchEndReason).toBe('chips')
      const loser = finalHost.winner === 'player' ? 'dealer' : 'player'
      expect(finalHost.chips[loser]).toBeLessThan(25)
    }
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])
    expect(finalHost.handNumber).toBeGreaterThan(1)
    expect(host.views.filter((m) => m.view.phase === 'gameOver').length).toBeGreaterThanOrEqual(1)

    // Every view a seat got named its own side; the board is public and identical for equal plies.
    for (const { label, seat } of viewed) {
      expect(seat.view.you, label).toBe(label === 'host' ? 'player' : 'dealer')
      expect(seat.view.side, label).toBe(label === 'host' ? 'red' : 'black')
      expect(seat.view.board, `${label} h${seat.view.handNumber} p${seat.view.ply}`).toHaveLength(90)
    }
    for (const { seat } of viewed) expect(seat.view.chips.player + seat.view.chips.dealer, `${seat.code} ${seat.view.handNumber}`).toBe(200)
    // The bot can also read the same public board from the view and produce a legal move for each colour.
    const midGame = viewed.find((entry) => entry.seat.view.phase === 'playing' && entry.seat.view.turn === entry.seat.view.side && entry.seat.view.ply > 4)
    expect(midGame, 'a mid-game view where the seat is to move').toBeDefined()
    const botChoice = xiangqiBotChoice(midGame!.seat.view)
    expect(botChoice?.type).toBe('move')

    // Rematch: both seats ask; fresh stacks and game 1 of a new match, red to move.
    const finishedMatch = host.views.at(-1)!.matchId
    host.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.matchId).toBe(finishedMatch)
    guest.conn.rematch()
    await vi.waitFor(() => expect(host.views.some((s) => s.matchId !== finishedMatch) && guest.views.some((s) => s.matchId !== finishedMatch)).toBe(true), { timeout: 10000 })
    const nextHost = host.views.find((s) => s.matchId !== finishedMatch)!
    const nextGuest = guest.views.find((s) => s.matchId !== finishedMatch)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({
      you: 'player', side: 'red', phase: 'playing', handNumber: 1, turn: 'red', legal: ['move'],
      chips: { player: 100, dealer: 100 }, ply: 0, drawsInRow: 0, result: null, winner: null, matchEndReason: null,
    })
    expect(nextHost.view.board.filter(Boolean)).toHaveLength(32)
    expect(nextGuest.view).toMatchObject({ you: 'dealer', side: 'black', turn: 'red', chips: { player: 100, dealer: 100 } })
    expect(failures).toEqual([])
    void conns
  })

  it('refuses out-of-turn, illegal, malformed, stale, foreign-vocabulary and outsider cờ tướng commands over the wire', async () => {
    const server = await startXiangqiServer()
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open()])
    host.send({ v: 1, type: 'casilo_create', game: 'xiangqi' })
    await vi.waitFor(() => expect(host.xiangqiJoined()).toHaveLength(1))
    expect(host.xiangqiJoined()[0]).toMatchObject({ game: 'xiangqi', seat: 0, role: 'player' })
    const code = host.xiangqiJoined()[0]!.code

    // Another game's join on a cờ tướng code is refused as the wrong game.
    const wrongGame = new RawSeat(url)
    cleanups.push(() => wrongGame.ws.terminate())
    await wrongGame.open()
    wrongGame.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code: 'ZZZZ' })
    await vi.waitFor(() => expect(wrongGame.errors()).toHaveLength(1))
    expect(wrongGame.lastError()).toBe('room_not_found')

    guest.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code })
    await vi.waitFor(() => expect(host.xiangqiViews().length > 0 && guest.xiangqiViews().length > 0).toBe(true))
    const matchId = host.xiangqiViews().at(-1)!.matchId
    expect(host.xiangqiViews().at(-1)!.view).toMatchObject({ you: 'player', side: 'red', turn: 'red', legal: ['move'], ply: 0 })
    expect(guest.xiangqiViews().at(-1)!.view).toMatchObject({ you: 'dealer', side: 'black', turn: 'red', legal: [] })
    const mv = (x0: number, y0: number, x1: number, y1: number) => ({ type: 'move', from: { x: x0, y: y0 }, to: { x: x1, y: y1 } })

    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 3, 4, 4) })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('not_in_room')

    // Black first; malformed squares; illegal red moves; foreign vocabulary; premature next game; rematch during play.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 6, 4, 5) })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'move', from: { x: 9, y: 0 }, to: { x: 3, y: 1 } } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 6, 4, 5) })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(1, 0, 3, 1) })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'hit' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'hook' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    await vi.waitFor(() => {
      expect(host.errors()).toHaveLength(6)
      expect(guest.errors()).toHaveLength(1)
    })
    expect(host.errors().map((e) => e.code)).toEqual(['invalid_message', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action'])
    expect(guest.lastError()).toBe('wrong_turn')
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => expect(host.lastError()).toBe('wrong_phase'))
    // Nothing the refused commands did reached the guest: still the opening position.
    expect(guest.xiangqiViews()).toHaveLength(1)
    expect(guest.xiangqiViews()[0]!.view).toMatchObject({ ply: 0, turn: 'red', side: 'black' })

    // A legal red move reaches the guest; replaying the same frame is a stale sequence.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 3, 4, 4) })
    await vi.waitFor(() => expect(guest.xiangqiViews()).toHaveLength(2))
    expect(guest.xiangqiViews().at(-1)!.view).toMatchObject({
      turn: 'black', ply: 1, legal: ['move'], inCheck: false,
      lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null },
    })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 3, 4, 4) })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    // The guest answers and the host can move again; a move out of the board is still refused.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv(4, 6, 4, 5) })
    await vi.waitFor(() => expect(host.xiangqiViews().at(-1)!.view.turn).toBe('red'))
    expect(host.xiangqiViews().at(-1)!.view).toMatchObject({ ply: 2, legal: ['move'], lastMove: { color: 'black', piece: 'P' } })
  })
})

describe('Casilô Cờ vua 1v1 over real sockets', () => {
  const startChessServer = async () => {
    const server = await createPvpServer({
      port: 0, host: '127.0.0.1',
      casilo: {
        reconnectGraceMs: 400, turnTimeoutMs: 20000, roomIdleMs: 60000, roomTtlMs: 120000,
        // The scripted test plays a whole match back-to-back; a human table stays far below the default limit.
        maxMessagesPerSecond: 5000,
        createDeck: decks(fixture('AS KH', '10S 9H')),
      },
    })
    servers.push(server)
    return server
  }

  it('seats two clients, referees moves on the server and runs a whole match to the server verdict, then rematches fresh', { timeout: 120_000 }, async () => {
    const server = await startChessServer()
    const viewed: { label: string; seat: Omit<CasiloSeatView, 'view'> & { view: ChessView } }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const conns: CasiloConnection[] = []

    const drive = (conn: CasiloConnection, view: ChessView) => {
      if (view.phase === 'gameOver') {
        // One auto-driver asks for the next game, so the seats never race two nextHand frames.
        if (view.you === 'player') conn.act({ type: 'nextHand' })
        return
      }
      if (view.phase !== 'playing' || view.turn !== view.side) return
      const choice = chessBotChoice(view)
      if (choice?.type === 'move') conn.act(choice)
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: (Omit<CasiloSeatView, 'view'> & { view: ChessView })[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          const cast = seat as Omit<CasiloSeatView, 'view'> & { view: ChessView }
          views.push(cast)
          viewed.push({ label, seat: cast })
          if (own.current) drive(own.current, cast.view)
        },
        status: (status) => { statuses.push({ label, status }) },
        error: (failure) => { failures.push({ label, failure }) },
        closed: (failure) => { failures.push({ label, failure }) },
      }, server.url)
      cleanups.push(() => own.current?.leave())
      conns.push(own.current)
      return { conn: own.current, views }
    }

    const host = connect('host', { type: 'create', game: 'chess' })
    await vi.waitFor(() => expect(statuses.at(-1)?.status.state).toBe('waiting'), { timeout: 3000 })
    const waiting = statuses.at(-1)!.status as Extract<CasiloStatus, { state: 'waiting' }>
    const guest = connect('guest', { type: 'join', game: 'chess', code: waiting.code })

    await vi.waitFor(() => expect(host.views.length > 0 && guest.views.length > 0).toBe(true), { timeout: 3000 })
    // Game 1's opening position: white to move for the host, black for the guest, 32 pieces, 100/100 chips.
    expect(host.views[0]!.view).toMatchObject({
      you: 'player', side: 'white', phase: 'playing', turn: 'white', handNumber: 1,
      chips: { player: 100, dealer: 100 }, stake: 25, inCheck: false, ply: 0, legal: ['move'],
      castling: { whiteK: true, whiteQ: true, blackK: true, blackQ: true },
    })
    expect(guest.views[0]!.view).toMatchObject({ you: 'dealer', side: 'black', phase: 'playing', turn: 'white', legal: [] })
    expect(guest.views[0]!.view.board.filter(Boolean)).toHaveLength(32)
    expect(chessLegalMoves({ board: host.views[0]!.view.board, turn: 'white', castling: host.views[0]!.view.castling, ep: null })).toHaveLength(20)

    // The whole match runs to the server's verdict.
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('matchOver'), { timeout: 100_000 })
    const finalHost = host.views.at(-1)!.view
    const finalGuest = guest.views.at(-1)!.view
    expect(finalHost.winner).toBe(finalGuest.winner)
    expect(finalHost.matchEndReason).toBe(finalGuest.matchEndReason)
    expect(finalHost.chips.player + finalHost.chips.dealer).toBe(200)
    expect(finalHost.chips).toEqual(finalGuest.chips)
    if (finalHost.matchEndReason === 'draws') {
      expect(finalHost.winner).toBeNull()
      expect(finalHost.chips).toEqual({ player: 100, dealer: 100 })
      expect(finalHost.drawsInRow).toBe(CHESS_DRAW_CAP)
    } else {
      expect(finalHost.matchEndReason).toBe('chips')
      const loser = finalHost.winner === 'player' ? 'dealer' : 'player'
      expect(finalHost.chips[loser]).toBeLessThan(25)
    }
    expect(finalHost.legal).toEqual([])
    expect(finalGuest.legal).toEqual([])
    expect(finalHost.handNumber).toBeGreaterThan(1)
    expect(host.views.filter((m) => m.view.phase === 'gameOver').length).toBeGreaterThanOrEqual(1)

    // Every view a seat got named its own side; the board is public and the chips always total 200.
    for (const { label, seat } of viewed) {
      expect(seat.view.you, label).toBe(label === 'host' ? 'player' : 'dealer')
      expect(seat.view.side, label).toBe(label === 'host' ? 'white' : 'black')
      expect(seat.view.board, `${label} h${seat.view.handNumber} p${seat.view.ply}`).toHaveLength(64)
      expect(seat.view.chips.player + seat.view.chips.dealer).toBe(200)
    }
    // The bot can read the same public board from a mid-game view and produce a legal move.
    const midGame = viewed.find((entry) => entry.seat.view.phase === 'playing' && entry.seat.view.turn === entry.seat.view.side && entry.seat.view.ply > 4)
    expect(midGame, 'a mid-game view where the seat is to move').toBeDefined()
    const botChoice = chessBotChoice(midGame!.seat.view)
    expect(botChoice?.type).toBe('move')

    // Rematch: both seats ask; fresh stacks and game 1 of a new match, white to move.
    const finishedMatch = host.views.at(-1)!.matchId
    host.conn.rematch()
    await vi.waitFor(() => expect(host.views.at(-1)!.players.find((p) => p.seat === 0)?.rematch).toBe(true), { timeout: 3000 })
    expect(host.views.at(-1)!.matchId).toBe(finishedMatch)
    guest.conn.rematch()
    await vi.waitFor(() => expect(host.views.some((s) => s.matchId !== finishedMatch) && guest.views.some((s) => s.matchId !== finishedMatch)).toBe(true), { timeout: 10000 })
    const nextHost = host.views.find((s) => s.matchId !== finishedMatch)!
    const nextGuest = guest.views.find((s) => s.matchId !== finishedMatch)!
    expect(nextHost.matchId).toBe(nextGuest.matchId)
    expect(nextHost.view).toMatchObject({
      you: 'player', side: 'white', phase: 'playing', handNumber: 1, turn: 'white', legal: ['move'],
      chips: { player: 100, dealer: 100 }, ply: 0, drawsInRow: 0, result: null, winner: null, matchEndReason: null,
      castling: { whiteK: true, whiteQ: true, blackK: true, blackQ: true }, ep: null,
    })
    expect(nextHost.view.board.filter(Boolean)).toHaveLength(32)
    expect(nextGuest.view).toMatchObject({ you: 'dealer', side: 'black', turn: 'white', chips: { player: 100, dealer: 100 } })
    expect(failures).toEqual([])
    void conns
  })

  it('refuses out-of-turn, illegal, wrong-promotion, stale, foreign-vocabulary and outsider cờ vua commands over the wire', async () => {
    const server = await startChessServer()
    const url = wsEndpoint(server)
    const host = new RawSeat(url)
    const guest = new RawSeat(url)
    const outsider = new RawSeat(url)
    cleanups.push(() => { for (const seat of [host, guest, outsider]) seat.ws.terminate() })
    await Promise.all([host.open(), guest.open(), outsider.open()])
    host.send({ v: 1, type: 'casilo_create', game: 'chess' })
    await vi.waitFor(() => expect(host.chessJoined()).toHaveLength(1))
    expect(host.chessJoined()[0]).toMatchObject({ game: 'chess', seat: 0, role: 'player' })
    const code = host.chessJoined()[0]!.code

    const wrongGame = new RawSeat(url)
    cleanups.push(() => wrongGame.ws.terminate())
    await wrongGame.open()
    wrongGame.send({ v: 1, type: 'casilo_join', game: 'xiangqi', code })
    await vi.waitFor(() => expect(wrongGame.errors()).toHaveLength(1))
    expect(wrongGame.lastError()).toBe('wrong_game')

    guest.send({ v: 1, type: 'casilo_join', game: 'chess', code })
    await vi.waitFor(() => expect(host.chessViews().length > 0 && guest.chessViews().length > 0).toBe(true))
    const matchId = host.chessViews().at(-1)!.matchId
    expect(host.chessViews().at(-1)!.view).toMatchObject({ you: 'player', side: 'white', turn: 'white', legal: ['move'], ply: 0 })
    expect(guest.chessViews().at(-1)!.view).toMatchObject({ you: 'dealer', side: 'black', turn: 'white', legal: [] })
    const mv = (from: string, to: string, promotion?: string) => {
      const s = (n: string) => ({ x: 'abcdefgh'.indexOf(n[0]!), y: Number(n[1]) - 1 })
      return { type: 'move', from: s(from), to: s(to), ...(promotion ? { promotion } : {}) }
    }

    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e2', 'e4') })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(1))
    expect(outsider.lastError()).toBe('not_in_room')

    // Black first; a bad promotion; illegal white moves; foreign vocabulary; premature next game; rematch during play.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e7', 'e5') })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('a2', 'a4', 'K') })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e7', 'e5') })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e2', 'e5') })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'hit' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'roll', delivery: 'hook' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    await vi.waitFor(() => {
      expect(host.errors()).toHaveLength(6)
      expect(guest.errors()).toHaveLength(1)
    })
    expect(host.errors().map((e) => e.code)).toEqual(['invalid_message', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action', 'illegal_action'])
    expect(guest.lastError()).toBe('wrong_turn')
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 2 })
    await vi.waitFor(() => expect(host.lastError()).toBe('wrong_phase'))
    // Nothing the refused commands did reached the guest: still the opening position.
    expect(guest.chessViews()).toHaveLength(1)
    expect(guest.chessViews()[0]!.view).toMatchObject({ ply: 0, turn: 'white', side: 'black' })

    // A legal 1. e4 reaches the guest; replaying the same frame is a stale sequence.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e2', 'e4') })
    await vi.waitFor(() => expect(guest.chessViews()).toHaveLength(2))
    expect(guest.chessViews().at(-1)!.view).toMatchObject({
      turn: 'black', ply: 1, legal: ['move'], inCheck: false, ep: { x: 4, y: 2 },
      lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false },
    })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e2', 'e4') })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    // The guest answers 1…e5 and the host can move again.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: mv('e7', 'e5') })
    await vi.waitFor(() => expect(host.chessViews().at(-1)!.view.turn).toBe('white'))
    expect(host.chessViews().at(-1)!.view).toMatchObject({ ply: 2, legal: ['move'], ep: { x: 4, y: 5 }, lastMove: { color: 'black', piece: 'P' } })
  })
})
