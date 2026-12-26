// End-to-end Casilô Xì dách over real WebSocket transports: two client
// connections on /ws/casilo, the Node room server, and the shared reducer.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import { createPvpServer, type PvpServerHandle } from '../../server/roomManager.ts'
import {
  freshXiDachDeck, xiDachBotChoice, type XiDachCard, type XiDachView,
} from '../casiloXiDach'
import {
  parseCasiloServerMessage, type CasiloServerMessage,
} from './casiloProtocol'
import { connectCasilo, type CasiloConnection, type CasiloFailure, type CasiloSeatView, type CasiloStatus } from './casiloClient'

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
  views() { return this.messages.filter((m): m is ViewMessage => m.type === 'casilo_view') }
  joined() { return this.messages.filter((m): m is JoinedMessage => m.type === 'casilo_joined') }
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

async function startServer(): Promise<PvpServerHandle> {
  const server = await createPvpServer({
    port: 0, host: '127.0.0.1',
    casilo: {
      reconnectGraceMs: 400, turnTimeoutMs: 8000, roomIdleMs: 5000, roomTtlMs: 60000,
      createDeck: decks(fixture('AS KH', '10S 9H')),
    },
  })
  servers.push(server)
  return server
}

const wsEndpoint = (server: PvpServerHandle) => `${server.url}/ws/casilo`

describe('Casilô online 1v1 over real sockets', () => {
  it('seats two separate transports, keeps each hand redacted, plays to a server-verdict match and rematches with swapped roles', async () => {
    const server = await startServer()
    let auto = true
    const viewed: { label: string; seat: CasiloSeatView }[] = []
    const statuses: { label: string; status: CasiloStatus }[] = []
    const failures: { label: string; failure: CasiloFailure }[] = []
    let hostConn: CasiloConnection | undefined
    let guestConn: CasiloConnection | undefined

    const play = (conn: CasiloConnection, view: XiDachView) => {
      if (!auto || view.phase === 'matchOver') return
      if (view.turn !== view.you || view.legal.length === 0) return
      if (view.legal.includes('bet')) { conn.act({ type: 'bet', stake: view.allowedStakes.at(-1)! }); return }
      if (view.legal.includes('nextHand')) { conn.act({ type: 'nextHand' }); return }
      const choice = xiDachBotChoice(view)
      if (choice) conn.act(choice)
    }
    const connect = (label: string, request: Parameters<typeof connectCasilo>[0]) => {
      const views: CasiloSeatView[] = []
      const own = { current: undefined as CasiloConnection | undefined }
      own.current = connectCasilo(request, {
        view: (seat) => {
          views.push(seat)
          viewed.push({ label, seat })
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
    await vi.waitFor(() => expect(host.views.at(-1)?.view.phase === 'matchOver').toBe(true), { timeout: 6000 })

    // Every view each seat received was redacted to that seat while the hand was live.
    const hostCards = [card('AS'), card('KH')]
    const dealerCards = [card('10S'), card('9H')]
    const live = viewed.filter(({ seat }) => seat.view.phase === 'betting' || seat.view.phase === 'playerTurn' || seat.view.phase === 'dealerTurn')
    expect(live.length).toBeGreaterThan(10)
    for (const { label, seat } of live) {
      expect(seat.view.reveal, `${label} ${seat.view.phase}`).toBeNull()
      expect(seat.view.result, `${label} ${seat.view.phase}`).toBeNull()
      const text = JSON.stringify(seat.view)
      expect(text).not.toContain('"deck"')
      if (seat.view.you === 'player') {
        for (const c of dealerCards) expect(text, `${label} saw the dealer's ${c.rank}-${c.suit}`).not.toContain(hidden(c))
      } else {
        for (const c of hostCards) expect(text, `${label} saw the player's ${c.rank}-${c.suit}`).not.toContain(hidden(c))
      }
    }
    expect(live.filter(({ label }) => label === 'host').every(({ seat }) => seat.view.you === 'player')).toBe(true)
    expect(live.filter(({ label }) => label === 'guest').every(({ seat }) => seat.view.you === 'dealer')).toBe(true)

    // Server-authoritative verdict: xì dách wins every hand; the dealer goes broke.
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
    expect(guest.conn.act({ type: 'bet', stake: 10 })).toBe(true)
    await vi.waitFor(() => expect(host.views.at(-1)!.view.phase).toBe('playerTurn'), { timeout: 3000 })
    expect(guest.views.at(-1)!.view.yourHand).toEqual(hostCards)
    expect(host.views.at(-1)!.view.yourHand).toEqual(dealerCards)
    expect(host.views.at(-1)!.view.opponentCards).toBe(2)
    expect(host.views.at(-1)!.view.reveal).toBeNull()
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
    outsider.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 10 } })
    await vi.waitFor(() => expect(outsider.errors()).toHaveLength(2))
    expect(outsider.lastError()).toBe('not_in_room')

    const hostViewsBefore = host.views().length
    const guestViewsBefore = guest.views().length
    // Dealer acts out of turn; player bets an illegal amount; forged match id.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 7 } })
    host.send({ v: 1, type: 'casilo_action', matchId: 'forged-match', seq: 1, action: { type: 'bet', stake: 10 } })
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
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 10 } })
    await vi.waitFor(() => expect(host.views()).toHaveLength(hostViewsBefore + 1))
    expect(host.views().at(-1)!.view).toMatchObject({ phase: 'playerTurn', stake: 10 })
    // Replaying the exact same frame is refused as a stale sequence.
    host.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 10 } })
    await vi.waitFor(() => expect(host.lastError()).toBe('stale_sequence'))
    // The dealer still cannot act while the player holds the turn.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    await vi.waitFor(() => expect(guest.errors().length).toBe(2))
    expect(guest.lastError()).toBe('wrong_turn')

    host.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'stand' } })
    await vi.waitFor(() => expect(guest.views().at(-1)!.view.phase).toBe('dealerTurn'))
    const guestViews = guest.views().length
    // Dealer 14 is below the threshold (15): standing is refused, no view is sent.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'stand' } })
    await vi.waitFor(() => expect(guest.errors().at(-1)?.code).toBe('illegal_action'))
    expect(guest.views()).toHaveLength(guestViews)
    // Premature rematch is a phase error.
    host.send({ v: 1, type: 'casilo_rematch', matchId, seq: 3 })
    await vi.waitFor(() => expect(host.lastError()).toBe('wrong_phase'))

    // The dealer's required hit draws 9S: 14 + 9 = 23 bust → the player wins the hand.
    guest.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'hit' } })
    await vi.waitFor(() => expect(host.views().at(-1)!.view.phase).toBe('handOver'))
    expect(host.views().at(-1)!.view.result).toEqual({ outcome: 'player', reason: 'dealerBust', stake: 10 })
    expect(host.views().at(-1)!.view.reveal?.dealer.cards).toEqual([card('9H'), card('5C'), card('9S')])
    expect(host.views().at(-1)!.view.chips).toEqual({ player: 110, dealer: 90 })

    // Host drops mid-game: the dealer sees the seat offline and the turn timer pauses.
    host.ws.terminate()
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
    expect(rejoined.view?.chips).toEqual({ player: 110, dealer: 90 })
    expect(rejoined.view).not.toBeNull() // joined already carried the live view
    await vi.waitFor(() => expect(guest.views().at(-1)!.players.find((p) => p.seat === 0)?.connected).toBe(true), { timeout: 3000 })
    // The reattached connection counts its commands from 1 again.
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'nextHand' } })
    await vi.waitFor(() => expect(host2.views().at(-1)!.view.phase).toBe('betting'), { timeout: 3000 })
    // Duplicated sequence on the new connection is still refused.
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 1, action: { type: 'bet', stake: 10 } })
    await vi.waitFor(() => expect(host2.lastError()).toBe('stale_sequence'))
    host2.send({ v: 1, type: 'casilo_action', matchId, seq: 2, action: { type: 'bet', stake: 10 } })
    await vi.waitFor(() => expect(host2.views().at(-1)!.view.phase).toBe('playerTurn'), { timeout: 3000 })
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
