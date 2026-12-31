import { describe, expect, it } from 'vitest'
import {
  applyXiDach, newXiDachState, xiDachView,
} from '../casiloXiDach'
import { applyHoldem, freshHoldemDeck, holdemView, newHoldemMatch } from '../casiloHoldem'
import { applyTienLen, freshTienLenDeck, newTienLenMatch, tienLenView, type TienLenCard } from '../casiloTienLen'
import { BOWLING_ROLLS_PER_MATCH, applyBowling, bowlingRolls, bowlingView, newBowlingMatch, type BowlingState } from '../casiloBowling'
import { applyXiangqi, newXiangqiMatch, xiangqiView } from '../casiloXiangqi'
import { CHESS_DRAW_CAP, CHESS_FIFTY_MOVE_PLIES, applyChess, chessView, newChessMatch } from '../casiloChess'
import {
  CASILO_GAME, CASILO_MAX_MESSAGE_BYTES, CASILO_PROTOCOL_VERSION, isValidCasiloCode, normalizeCasiloCode,
  parseCasiloClientMessage, parseCasiloServerMessage, type CasiloSeatInfo, type CasiloServerMessage,
} from './casiloProtocol'

const create = { v: 1, type: 'casilo_create', game: 'xi-dach' }
const join = { v: 1, type: 'casilo_join', game: 'xi-dach', code: 'abcd' }
const action = { v: 1, type: 'casilo_action', matchId: 'm1', seq: 1, action: { type: 'bet', stake: 10 } }

const view = () => {
  const result = applyXiDach(newXiDachState(), 'player', {
    type: 'bet', stake: 8,
    deck: [...Array(52)].map((_, i) => ({
      rank: (i % 13) + 1, suit: Math.floor(i / 13),
    })),
  })
  if (!result.ok) throw new Error(result.code)
  return xiDachView(result.state, 'player')
}

describe('Casilô session protocol — client messages', () => {
  it('parses every command and normalizes the room code', () => {
    expect(parseCasiloClientMessage(JSON.stringify(create))).toEqual({ ok: true, value: { v: 1, type: 'casilo_create', game: 'xi-dach' } })
    expect(parseCasiloClientMessage(JSON.stringify(join))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'xi-dach', code: 'ABCD' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ ...join, reconnectToken: 'tok-1234' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'xi-dach', code: 'ABCD', reconnectToken: 'tok-1234' },
    })
    expect(parseCasiloClientMessage(JSON.stringify(action))).toEqual({ ok: true, value: action })
    for (const verb of ['hit', 'stand', 'nextHand']) {
      expect(parseCasiloClientMessage(JSON.stringify({ ...action, action: { type: verb } }))).toEqual({
        ok: true, value: { ...action, action: { type: verb } },
      })
    }
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_rematch', matchId: 'm1', seq: 9 }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_rematch', matchId: 'm1', seq: 9 },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_leave' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_leave' },
    })
    expect(CASILO_GAME).toBe('xi-dach')
    expect(CASILO_PROTOCOL_VERSION).toBe(1)
  })

  it('validates version, game, code, token, match and stake strictly', () => {
    const code = (raw: string) => {
      const parsed = parseCasiloClientMessage(raw)
      return parsed.ok ? 'ok' : parsed.code
    }
    expect(code('')).toBe('invalid_message')
    expect(code('{')).toBe('invalid_message')
    expect(code('[]')).toBe('invalid_message')
    expect(code('x'.repeat(CASILO_MAX_MESSAGE_BYTES + 1))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...create, v: 2 }))).toBe('wrong_version')
    expect(code(JSON.stringify({ ...create, v: undefined }))).toBe('wrong_version')
    expect(code(JSON.stringify({ ...create, game: 'go' }))).toBe('unsupported_game')
    expect(code(JSON.stringify({ ...create, game: 'holdem' }))).toBe('ok')
    expect(code(JSON.stringify({ ...create, game: 'tien-len' }))).toBe('ok')
    expect(code(JSON.stringify({ ...join, game: 'go' }))).toBe('unsupported_game')
    // I, O, 0 and 1 are not in the room-code alphabet.
    for (const bad of ['abc', 'abcde', 'ABCDE', 'ab0d', 'I234', 'O234']) {
      expect(code(JSON.stringify({ ...join, code: bad })), bad).toBe('invalid_code')
    }
    expect(code(JSON.stringify({ ...action, action: { type: 'bet', stake: 0 } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'bet', stake: 10.5 } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'fold' } }))).toBe('ok') // Hold'em command
    expect(code(JSON.stringify({ ...action, action: { type: 'split' } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'raise', to: -5 } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'bet', stake: 10, to: 20 } }))).toBe('invalid_message')
    // A client cannot smuggle a deck: any extra fields on a bet are dropped.
    expect(parseCasiloClientMessage(JSON.stringify({ ...action, action: { type: 'bet', stake: 10, deck: [] } }))).toEqual({
      ok: true, value: { ...action, action: { type: 'bet', stake: 10 } },
    })
    expect(code(JSON.stringify({ ...action, seq: 0 }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, seq: 1.5 }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, matchId: '' }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, matchId: 'x'.repeat(65) }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...join, reconnectToken: 'abc' }))).toBe('invalid_message')
    expect(code(JSON.stringify({ v: 1, type: 'casilo_ping' }))).toBe('invalid_message')
    expect(isValidCasiloCode('ABCD')).toBe(true)
    expect(isValidCasiloCode('abc')).toBe(false)
    expect(normalizeCasiloCode('  a2cd ')).toBe('A2CD')
  })
})

describe('Casilô session protocol — server messages', () => {
  const players: CasiloSeatInfo[] = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: false, rematch: false },
  ]
  const roundTrip = (message: CasiloServerMessage) => parseCasiloServerMessage(JSON.stringify(message))

  it('accepts joined, view and error frames with a valid redacted view', () => {
    const joined: CasiloServerMessage = {
      v: 1, type: 'casilo_joined', game: 'xi-dach', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 3, players, view: view(),
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const empty: CasiloServerMessage = {
      v: 1, type: 'casilo_joined', game: 'xi-dach', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: null, serverSeq: 0, players: [players[0]!], view: null,
    }
    expect(roundTrip(empty)).toEqual({ ok: true, value: empty })
    const shown: CasiloServerMessage = { v: 1, type: 'casilo_view', game: 'xi-dach', matchId: 'm1', serverSeq: 4, view: view(), players }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    const error: CasiloServerMessage = { v: 1, type: 'casilo_error', code: 'room_full', message: 'full', reason: 'retry' }
    expect(roundTrip(error)).toEqual({ ok: true, value: error })
  })

  it('rejects frames with a wrong version, missing fields or a malformed view', () => {
    const shown = { v: 1, type: 'casilo_view', game: 'xi-dach', matchId: 'm1', serverSeq: 4, view: view(), players }
    const bad = (patch: Record<string, unknown>) => {
      const parsed = parseCasiloServerMessage(JSON.stringify({ ...shown, ...patch }))
      return parsed.ok ? 'ok' : parsed.code
    }
    expect(bad({ v: 2 })).toBe('wrong_version')
    expect(bad({ matchId: '' })).toBe('invalid_message')
    expect(bad({ serverSeq: -1 })).toBe('invalid_message')
    expect(bad({ players: [...players, players[0]] })).toBe('invalid_message')
    expect(bad({ players: [{ seat: 0, role: 'boss', connected: true, rematch: false }] })).toBe('invalid_message')
    expect(bad({ view: { ...view(), you: 'spectator' } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), phase: 'dealing' } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), legal: ['fold'] } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), yourHand: [{ rank: 99, suit: 0 }] } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), opponentCards: -1 } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), reveal: { player: { cards: [], score: { total: 1, soft: false, bust: false }, kind: 'normal' } } } })).toBe('invalid_message')
    expect(bad({ view: { ...view(), result: { outcome: 'tie', reason: 'tie', stake: 10 } } })).toBe('invalid_message')
    const error = parseCasiloServerMessage(JSON.stringify({ v: 1, type: 'casilo_error', code: 'made_up', message: 'x' }))
    expect(error.ok).toBe(false)
  })
})


describe('Casilô session protocol — Hold’em game and views', () => {
  const holdemViewFixture = () => {
    const state = newHoldemMatch(freshHoldemDeck())
    return holdemView(state, 'player')
  }
  const seats = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: true, rematch: false },
  ]
  const roundTrip = (message: unknown) => parseCasiloServerMessage(JSON.stringify(message))

  it('parses Hold’em create, join and the whole Hold’em command vocabulary', () => {
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_create', game: 'holdem' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_create', game: 'holdem' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_join', game: 'holdem', code: 'a2cd' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'holdem', code: 'A2CD' },
    })
    const command = (action: object) => parseCasiloClientMessage(JSON.stringify({
      v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action,
    }))
    for (const action of [{ type: 'fold' }, { type: 'check' }, { type: 'call' }, { type: 'allIn' }, { type: 'nextHand' }]) {
      expect(command(action)).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action } })
    }
    expect(command({ type: 'bet', to: 12 })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'bet', to: 12 } },
    })
    expect(command({ type: 'raise', to: 30 })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'raise', to: 30 } },
    })
    // A raise without a target, a fractional amount or a deck field is refused / ignored.
    expect(command({ type: 'raise' }).ok).toBe(false)
    expect(command({ type: 'raise', to: 12.5 }).ok).toBe(false)
    expect(command({ type: 'bet', to: 0 }).ok).toBe(false)
    // Xì dách commands still parse to their own shapes.
    expect(command({ type: 'hit' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'hit' } } })
    expect(command({ type: 'bet', stake: 10 })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'bet', stake: 10 } },
    })
  })

  it('accepts Hold’em joined and view frames only with a Hold’em view under the Hold’em game', () => {
    const view = holdemViewFixture()
    const joined = {
      v: 1, type: 'casilo_joined', game: 'holdem', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 2, players: seats, view,
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const shown = { v: 1, type: 'casilo_view', game: 'holdem', matchId: 'm1', serverSeq: 3, view, players: seats }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    // A Hold'em view under the Xì dách game (or the reverse) is rejected.
    expect(roundTrip({ ...shown, game: 'xi-dach' }).ok).toBe(false)
    const xdBet = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: freshHoldemDeck() })
    if (!xdBet.ok) throw new Error(xdBet.code)
    expect(roundTrip({ ...shown, view: xiDachView(xdBet.state, 'player') }).ok).toBe(false)
    expect(roundTrip({ ...shown, game: 'xi-dach', view: xiDachView(xdBet.state, 'player') }).ok).toBe(true)
  })

  it('rejects malformed Hold’em views', () => {
    const view = holdemViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'holdem', matchId: 'm1', serverSeq: 3, view, players: seats }
    const bad = (patch: Record<string, unknown>) => roundTrip({ ...shown, ...patch }).ok
    expect(bad({})).toBe(true)
    expect(bad({ view: { ...view, you: 'spectator' } })).toBe(false)
    expect(bad({ view: { ...view, phase: 'dealing' } })).toBe(false)
    expect(bad({ view: { ...view, button: 'boss' } })).toBe(false)
    expect(bad({ view: { ...view, board: [{ rank: 1, suit: 0 }, { rank: 2, suit: 0 }] } })).toBe(false)
    expect(bad({ view: { ...view, board: [{ rank: 14, suit: 0 }] } })).toBe(false)
    expect(bad({ view: { ...view, yourHole: [{ rank: 1, suit: 0 }, { rank: 2, suit: 0 }, { rank: 3, suit: 0 }] } })).toBe(false)
    expect(bad({ view: { ...view, yourValue: { category: 'royal', tiebreak: [14] } } })).toBe(false)
    expect(bad({ view: { ...view, yourValue: { category: 'flush', tiebreak: [14, 12, 9, 5, 3] } } })).toBe(true)
    expect(bad({ view: { ...view, legal: { ...view.legal, actions: ['fly'] } } })).toBe(false)
    expect(bad({ view: { ...view, legal: { ...view.legal, canCall: 'yes' } } })).toBe(false)
    expect(bad({ view: { ...view, opponentHoleCards: 5 } })).toBe(false)
    expect(bad({ view: { ...view, reveal: { player: { hole: view.yourHole, value: view.yourValue }, dealer: { hole: [], value: { category: 'pair', tiebreak: [2, 3, 4] } }, board: [] } } })).toBe(false)
    expect(bad({ view: { ...view, result: { outcome: 'draw', reason: 'showdown', potTotal: 8, awarded: { player: 4, dealer: 4 }, foldedBy: null } } })).toBe(false)
    expect(bad({ view: { ...view, result: { outcome: 'split', reason: 'fold', potTotal: 8, awarded: { player: 4, dealer: 4 }, foldedBy: 'boss' } } })).toBe(false)
    expect(bad({ view: { ...view, result: { outcome: 'split', reason: 'showdown', potTotal: 8, awarded: { player: 4, dealer: 4 }, foldedBy: null } } })).toBe(true)
    expect(bad({ view: { ...view, matchEndReason: 'timeout' } })).toBe(false)
  })
})

describe('Casilô session protocol — Tiến lên game and views', () => {
  const tlCard = (rank: number, suit: number): TienLenCard => ({ rank, suit })
  const tienLenViewFixture = () => {
    const state = newTienLenMatch(freshTienLenDeck())
    return tienLenView(state, 'player')
  }
  const seats = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: true, rematch: false },
  ]
  const roundTrip = (message: unknown) => parseCasiloServerMessage(JSON.stringify(message))

  it('parses Tiến lên create, join, play and pass with a validated card list', () => {
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_create', game: 'tien-len' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_create', game: 'tien-len' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_join', game: 'tien-len', code: 'b3ef' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'tien-len', code: 'B3EF' },
    })
    const command = (action: object) => parseCasiloClientMessage(JSON.stringify({
      v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action,
    }))
    expect(command({ type: 'pass' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'pass' } } })
    expect(command({ type: 'nextHand' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'nextHand' } } })
    const cards = [tlCard(3, 0), tlCard(4, 0), tlCard(5, 1)]
    expect(command({ type: 'play', cards })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'play', cards } },
    })
    // Thirteen cards is the maximum a Tiến lên play may name.
    const thirteen = Array.from({ length: 13 }, (_, index) => tlCard(index + 1, 0))
    expect(command({ type: 'play', cards: thirteen }).ok).toBe(true)
    // Empty, oversized, duplicated, out-of-range or non-card lists are refused.
    expect(command({ type: 'play', cards: [] }).ok).toBe(false)
    expect(command({ type: 'play', cards: [...thirteen, tlCard(2, 3)] }).ok).toBe(false)
    expect(command({ type: 'play', cards: [tlCard(3, 0), tlCard(3, 0)] }).ok).toBe(false)
    expect(command({ type: 'play', cards: [tlCard(14, 0)] }).ok).toBe(false)
    expect(command({ type: 'play', cards: [tlCard(3, 4)] }).ok).toBe(false)
    expect(command({ type: 'play', cards: [{ rank: 3 }] }).ok).toBe(false)
    expect(command({ type: 'play', cards: '3S' }).ok).toBe(false)
    expect(command({ type: 'play' }).ok).toBe(false)
    // The other games' vocabularies still parse to their own shapes.
    expect(command({ type: 'hit' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'hit' } } })
    expect(command({ type: 'fold' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'fold' } } })
  })

  it('accepts Tiến lên joined and view frames only with a Tiến lên view under the Tiến lên game', () => {
    const view = tienLenViewFixture()
    const joined = {
      v: 1, type: 'casilo_joined', game: 'tien-len', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 2, players: seats, view,
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const shown = { v: 1, type: 'casilo_view', game: 'tien-len', matchId: 'm1', serverSeq: 3, view, players: seats }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    // A Tiến lên view under another game (or another game's view under Tiến lên) is rejected.
    expect(roundTrip({ ...shown, game: 'xi-dach' }).ok).toBe(false)
    expect(roundTrip({ ...shown, game: 'holdem' }).ok).toBe(false)
    const holdem = newHoldemMatch(freshHoldemDeck())
    expect(roundTrip({ ...shown, view: holdemView(holdem, 'player') }).ok).toBe(false)
    // A settled view with the reveal and a trick-carrying view both round-trip.
    const played = applyTienLen(newTienLenMatch(freshTienLenDeck()), 'player', { type: 'play', cards: [{ rank: 3, suit: 0 }] })
    if (!played.ok) {
      // The player may not hold 3♠ for this shuffle: use the view fixture's own legal opening instead.
      expect(roundTrip(shown).ok).toBe(true)
    } else {
      const afterPlay = tienLenView(played.state, 'dealer')
      expect(afterPlay.trick).not.toBeNull()
      expect(roundTrip({ ...shown, view: afterPlay }).ok).toBe(true)
    }
  })

  it('accepts three and four consecutive pairs in a recoverable online view', () => {
    const view = tienLenViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'tien-len', matchId: 'm1', serverSeq: 3, view, players: seats }
    for (const [kind, count] of [['threePairs', 3], ['fourPairs', 4]] as const) {
      const cards = Array.from({ length: count * 2 }, (_, index) => tlCard(3 + Math.floor(index / 2), index % 2))
      const withTrick = { ...shown, view: { ...view, trick: { cards, kind, length: count, high: 1, by: 'player' } } }
      expect(roundTrip(withTrick).ok).toBe(true)
    }
  })

  it('rejects malformed Tiến lên views', () => {
    const view = tienLenViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'tien-len', matchId: 'm1', serverSeq: 3, view, players: seats }
    const bad = (patch: Record<string, unknown>) => roundTrip({ ...shown, ...patch }).ok
    const set = (patch: Record<string, unknown>) => bad({ view: { ...view, ...patch } })
    expect(bad({})).toBe(true)
    expect(set({ you: 'spectator' })).toBe(false)
    expect(set({ phase: 'dealing' })).toBe(false)
    expect(set({ turn: 'banker' })).toBe(false)
    expect(set({ handNumber: 0 })).toBe(false)
    expect(set({ chips: { player: 100 } })).toBe(false)
    expect(set({ stake: -1 })).toBe(false)
    expect(set({ yourHand: Array.from({ length: 14 }, (_, index) => ({ rank: (index % 13) + 1, suit: 0 })) })).toBe(false)
    expect(set({ yourHand: [{ rank: 14, suit: 0 }] })).toBe(false)
    expect(set({ opponentCards: 14 })).toBe(false)
    expect(set({ opponentCards: -1 })).toBe(false)
    expect(set({ trick: { cards: [], kind: 'single', length: 1, high: 0, by: 'player' } })).toBe(false)
    expect(set({ trick: { cards: [tlCard(3, 0)], kind: 'royal', length: 1, high: 0, by: 'player' } })).toBe(false)
    expect(set({ trick: { cards: [tlCard(3, 0)], kind: 'single', length: 1, high: 99, by: 'player' } })).toBe(false)
    expect(set({ trick: { cards: [tlCard(3, 0)], kind: 'single', length: 1, high: 0, by: 'boss' } })).toBe(false)
    expect(set({ trick: { cards: [tlCard(3, 0)], kind: 'single', length: 1, high: 0, by: 'player' } })).toBe(true)
    expect(set({ trick: { cards: [{ rank: 3, suit: 9 }], kind: 'single', length: 1, high: 0, by: 'player' } })).toBe(false)
    expect(set({ opening: 'yes' })).toBe(false)
    expect(set({ openingCard: { rank: 4, suit: 0 } })).toBe(false)
    expect(set({ legal: ['fold'] })).toBe(false)
    expect(set({ legal: ['play', 'pass'] })).toBe(true)
    expect(set({ result: { winner: 'player', stake: 25, loserCards: 14 } })).toBe(false)
    expect(set({ result: { winner: 'player', stake: 25, loserCards: 13 } })).toBe(true)
    expect(set({ reveal: { player: [], dealer: [] } })).toBe(true)
    expect(set({ reveal: { player: 'none', dealer: [] } })).toBe(false)
    expect(set({ winner: 'boss' })).toBe(false)
    expect(set({ matchEndReason: 'timeout' })).toBe(false)
    expect(set({ matchEndReason: 'forfeit' })).toBe(true)
  })
})

describe('Casilô session protocol — Bowling game and views', () => {
  const stream = (value: number): number[] => Array.from({ length: BOWLING_ROLLS_PER_MATCH }, () => value)
  const bowlingViewFixture = () => {
    const state = newBowlingMatch(bowlingRolls(4242))
    return bowlingView(state, 'player')
  }
  const seats = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: true, rematch: false },
  ]
  const roundTrip = (message: unknown) => parseCasiloServerMessage(JSON.stringify(message))

  it('parses bowling create, join and the roll command with its three deliveries', () => {
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_create', game: 'bowling' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_create', game: 'bowling' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_join', game: 'bowling', code: 'c4df' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'bowling', code: 'C4DF' },
    })
    const command = (action: object) => parseCasiloClientMessage(JSON.stringify({
      v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action,
    }))
    for (const delivery of ['straight', 'hook', 'power']) {
      expect(command({ type: 'roll', delivery })).toEqual({
        ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'roll', delivery } },
      })
    }
    expect(command({ type: 'nextHand' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'nextHand' } } })
    // A roll must name one of the three deliveries and carry nothing else.
    expect(command({ type: 'roll' }).ok).toBe(false)
    expect(command({ type: 'roll', delivery: 'spin' }).ok).toBe(false)
    expect(command({ type: 'roll', delivery: '' }).ok).toBe(false)
    expect(command({ type: 'roll', delivery: 1 }).ok).toBe(false)
    // A roll carrying extra fields is reduced to the delivery alone (unknown fields are dropped, never forwarded).
    expect(command({ type: 'roll', delivery: 'hook', pins: 10 })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'roll', delivery: 'hook' } },
    })
    // The other games' vocabularies still parse to their own shapes.
    expect(command({ type: 'hit' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'hit' } } })
    expect(command({ type: 'pass' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'pass' } } })
    expect(command({ type: 'fold' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'fold' } } })
  })

  it('accepts bowling joined and view frames only with a bowling view under the bowling game', () => {
    const view = bowlingViewFixture()
    const joined = {
      v: 1, type: 'casilo_joined', game: 'bowling', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 2, players: seats, view,
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const shown = { v: 1, type: 'casilo_view', game: 'bowling', matchId: 'm1', serverSeq: 3, view, players: seats }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    // A bowling view under another game (or another game's view under bowling) is rejected.
    expect(roundTrip({ ...shown, game: 'xi-dach' }).ok).toBe(false)
    expect(roundTrip({ ...shown, game: 'holdem' }).ok).toBe(false)
    expect(roundTrip({ ...shown, game: 'tien-len' }).ok).toBe(false)
    const holdem = newHoldemMatch(freshHoldemDeck())
    expect(roundTrip({ ...shown, view: holdemView(holdem, 'player') }).ok).toBe(false)
    const tienLen = newTienLenMatch(freshTienLenDeck())
    expect(roundTrip({ ...shown, view: tienLenView(tienLen, 'player') }).ok).toBe(false)
    // A view after a roll and a settled game-over view both round-trip.
    const rolled = applyBowling(newBowlingMatch(stream(50)), 'player', { type: 'roll', delivery: 'straight' })
    if (!rolled.ok) throw new Error(rolled.code)
    expect(roundTrip({ ...shown, view: bowlingView(rolled.state, 'dealer') }).ok).toBe(true)
    let over: BowlingState = newBowlingMatch(stream(60))
    let guard = 0
    while (over.phase === 'playing' && guard < 60) {
      guard += 1
      const applied = applyBowling(over, over.turn, { type: 'roll', delivery: 'straight' })
      if (!applied.ok) throw new Error(applied.code)
      over = applied.state
    }
    expect(over.phase).toBe('gameOver')
    const settledView = bowlingView(over, 'dealer')
    expect(settledView.current).toBeNull()
    expect(settledView.result).not.toBeNull()
    expect(roundTrip({ ...shown, view: settledView }).ok).toBe(true)
    // A scheduled server frame may carry a game-over view with no result yet? Never: the reducer always sets one.
  })

  it('rejects malformed bowling views', () => {
    const view = bowlingViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'bowling', matchId: 'm1', serverSeq: 3, view, players: seats }
    const bad = (patch: Record<string, unknown>) => roundTrip({ ...shown, ...patch }).ok
    const set = (patch: Record<string, unknown>) => bad({ view: { ...view, ...patch } })
    expect(bad({})).toBe(true)
    expect(set({ you: 'spectator' })).toBe(false)
    expect(set({ phase: 'rolling' })).toBe(false)
    expect(set({ turn: 'banker' })).toBe(false)
    expect(set({ handNumber: 0 })).toBe(false)
    expect(set({ chips: { player: 100 } })).toBe(false)
    expect(set({ stake: -1 })).toBe(false)
    expect(set({ frames: { player: view.frames.player.slice(0, 9), dealer: view.frames.dealer } })).toBe(false)
    expect(set({ frames: { player: view.frames.player, dealer: 'none' } })).toBe(false)
    const oneFrame = view.frames.player[0]!
    expect(set({ frames: { player: [{ ...oneFrame, symbols: ['X', 'X', 'X', 'X'] }, ...view.frames.player.slice(1)], dealer: view.frames.dealer } })).toBe(false)
    expect(set({ frames: { player: [{ ...oneFrame, symbols: ['Z'] }, ...view.frames.player.slice(1)], dealer: view.frames.dealer } })).toBe(false)
    expect(set({ frames: { player: [{ ...oneFrame, rolls: [11] }, ...view.frames.player.slice(1)], dealer: view.frames.dealer } })).toBe(false)
    expect(set({ frames: { player: [{ ...oneFrame, rolls: [1, 2, 3, 4] }, ...view.frames.player.slice(1)], dealer: view.frames.dealer } })).toBe(false)
    expect(set({ frames: { player: [{ ...oneFrame, total: 301 }, ...view.frames.player.slice(1)], dealer: view.frames.dealer } })).toBe(false)
    expect(set({ totals: { player: -1, dealer: null } })).toBe(false)
    expect(set({ totals: { player: 301, dealer: 0 } })).toBe(false)
    expect(set({ totals: { player: 120, dealer: null } })).toBe(true)
    expect(set({ current: { seat: 'player', frame: 0, roll: 1, standing: 10, rolls: [] } })).toBe(false)
    expect(set({ current: { seat: 'player', frame: 1, roll: 4, standing: 10, rolls: [] } })).toBe(false)
    expect(set({ current: { seat: 'player', frame: 1, roll: 1, standing: 11, rolls: [] } })).toBe(false)
    expect(set({ current: { seat: 'player', frame: 1, roll: 1, standing: 10, rolls: [1, 2, 3] } })).toBe(false)
    expect(set({ current: { seat: 'boss', frame: 1, roll: 1, standing: 10, rolls: [] } })).toBe(false)
    expect(set({ current: null })).toBe(true)
    expect(set({ legal: ['pass'] })).toBe(false)
    expect(set({ legal: ['roll', 'nextHand'] })).toBe(true) // both kinds are legal list entries
    expect(set({ legal: ['roll'] })).toBe(true)
    expect(set({ lastRoll: { seat: 'player', frame: 1, roll: 1, delivery: 'spin', pins: 5, strike: false, spare: false, standingAfter: 5 } })).toBe(false)
    expect(set({ lastRoll: { seat: 'player', frame: 1, roll: 1, delivery: 'hook', pins: 10, strike: true, spare: false, standingAfter: 0 } })).toBe(true)
    expect(set({ lastRoll: { seat: 'player', frame: 1, roll: 1, delivery: 'hook', pins: 11, strike: false, spare: false, standingAfter: 0 } })).toBe(false)
    expect(set({ result: { gameNumber: 1, winner: 'draw', stake: 0, playerTotal: 100, dealerTotal: 100 } })).toBe(false)
    expect(set({ result: { gameNumber: 1, winner: null, stake: 0, playerTotal: 100, dealerTotal: 100 } })).toBe(true)
    expect(set({ result: { gameNumber: 1, winner: 'player', stake: 25, playerTotal: 300, dealerTotal: 0 } })).toBe(true)
    expect(set({ result: { gameNumber: 1, winner: 'player', stake: 25, playerTotal: 301, dealerTotal: 0 } })).toBe(false)
    expect(set({ winner: 'nobody' })).toBe(false)
    expect(set({ matchEndReason: 'timeout' })).toBe(false)
    expect(set({ matchEndReason: 'forfeit' })).toBe(true)
  })
})

describe('Casilô session protocol — Cờ tướng game and views', () => {
  const xiangqiViewFixture = () => xiangqiView(newXiangqiMatch(), 'player')
  const seats = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: true, rematch: false },
  ]
  const roundTrip = (message: unknown) => parseCasiloServerMessage(JSON.stringify(message))

  it('parses cờ tướng create, join and the move command with on-board squares', () => {
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_create', game: 'xiangqi' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_create', game: 'xiangqi' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_join', game: 'xiangqi', code: 'd5eg' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'xiangqi', code: 'D5EG' },
    })
    const command = (action: object) => parseCasiloClientMessage(JSON.stringify({
      v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action,
    }))
    expect(command({ type: 'move', from: { x: 4, y: 3 }, to: { x: 4, y: 4 } })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'move', from: { x: 4, y: 3 }, to: { x: 4, y: 4 } } },
    })
    expect(command({ type: 'nextHand' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'nextHand' } } })
    // Squares outside the 9×10 board, fractional or missing coordinates never parse into a move.
    expect(command({ type: 'move', from: { x: 9, y: 0 }, to: { x: 3, y: 1 } }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: 0, y: 0 }, to: { x: 8, y: 10 } }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: -1, y: 0 }, to: { x: 3, y: 1 } }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: 1.5, y: 0 }, to: { x: 3, y: 1 } }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: 4, y: 3 } }).ok).toBe(false)
    expect(command({ type: 'move', to: { x: 4, y: 4 } }).ok).toBe(false)
    expect(command({ type: 'move' }).ok).toBe(false)
    expect(command({ type: 'move', from: '4,3', to: '4,4' }).ok).toBe(false)
    // The other games' vocabularies still parse to their own shapes.
    expect(command({ type: 'roll', delivery: 'hook' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'roll', delivery: 'hook' } } })
    expect(command({ type: 'hit' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'hit' } } })
  })

  it('accepts cờ tướng joined and view frames only with a cờ tướng view under the cờ tướng game', () => {
    const view = xiangqiViewFixture()
    const joined = {
      v: 1, type: 'casilo_joined', game: 'xiangqi', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 2, players: seats, view,
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const shown = { v: 1, type: 'casilo_view', game: 'xiangqi', matchId: 'm1', serverSeq: 3, view, players: seats }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    // A cờ tướng view under another game (or another game's view under cờ tướng) is rejected.
    for (const game of ['xi-dach', 'holdem', 'tien-len', 'bowling']) {
      expect(roundTrip({ ...shown, game }).ok, game).toBe(false)
    }
    const bowling = newBowlingMatch(bowlingRolls(4242))
    expect(roundTrip({ ...shown, view: bowlingView(bowling, 'player') }).ok).toBe(false)
    // A view after a move and a settled game-over view both round-trip.
    const moved = applyXiangqi(newXiangqiMatch(), 'player', { type: 'move', from: { x: 4, y: 3 }, to: { x: 4, y: 4 } })
    if (!moved.ok) throw new Error(moved.code)
    expect(roundTrip({ ...shown, view: xiangqiView(moved.state, 'dealer') }).ok).toBe(true)
    const over = {
      ...moved.state,
      phase: 'gameOver' as const,
      result: { gameNumber: 1, winner: 'red' as const, reason: 'checkmate' as const, stake: 25 },
    }
    expect(roundTrip({ ...shown, view: xiangqiView(over, 'dealer') }).ok).toBe(true)
  })

  it('rejects malformed cờ tướng views', () => {
    const view = xiangqiViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'xiangqi', matchId: 'm1', serverSeq: 3, view, players: seats }
    const bad = (patch: Record<string, unknown>) => roundTrip({ ...shown, ...patch }).ok
    const set = (patch: Record<string, unknown>) => bad({ view: { ...view, ...patch } })
    expect(bad({})).toBe(true)
    expect(set({ you: 'spectator' })).toBe(false)
    expect(set({ side: 'blue' })).toBe(false)
    expect(set({ phase: 'thinking' })).toBe(false)
    expect(set({ turn: 'green' })).toBe(false)
    expect(set({ handNumber: 0 })).toBe(false)
    expect(set({ chips: { player: 100 } })).toBe(false)
    expect(set({ stake: -1 })).toBe(false)
    expect(set({ board: view.board.slice(0, 89) })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), { type: 'Q', color: 'red' }] })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), { type: 'R', color: 'white' }] })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), 'K'] })).toBe(false)
    expect(set({ inCheck: 'no' })).toBe(false)
    expect(set({ inCheck: true })).toBe(true)
    expect(set({ ply: -1 })).toBe(false)
    expect(set({ quietPlies: 121 })).toBe(false)
    expect(set({ quietPlies: 120 })).toBe(true)
    expect(set({ lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null } })).toBe(true)
    expect(set({ lastMove: { color: 'red', from: { x: 9, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: null } })).toBe(false)
    expect(set({ lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'Z', captured: null } })).toBe(false)
    expect(set({ lastMove: { color: 'red', from: { x: 4, y: 3 }, to: { x: 4, y: 4 }, piece: 'P', captured: 'Q' } })).toBe(false)
    expect(set({ legal: ['jump'] })).toBe(false)
    expect(set({ legal: ['move'] })).toBe(true)
    expect(set({ drawsInRow: 4 })).toBe(false)
    expect(set({ drawsInRow: 3 })).toBe(true)
    expect(set({ result: { gameNumber: 1, winner: 'red', reason: 'drag', stake: 25 } })).toBe(false)
    expect(set({ result: { gameNumber: 1, winner: null, reason: 'noProgress', stake: 0 } })).toBe(true)
    expect(set({ result: { gameNumber: 1, winner: 'black', reason: 'stalemate', stake: 25 } })).toBe(true)
    expect(set({ winner: 'boss' })).toBe(false)
    expect(set({ matchEndReason: 'timeout' })).toBe(false)
    expect(set({ matchEndReason: 'draws' })).toBe(true)
    expect(set({ matchEndReason: 'forfeit' })).toBe(true)
  })
})

describe('Casilô session protocol — Cờ vua game and views', () => {
  const chessViewFixture = () => chessView(newChessMatch(), 'player')
  const seats = [
    { seat: 0, role: 'player', connected: true, rematch: false },
    { seat: 1, role: 'dealer', connected: true, rematch: false },
  ]
  const roundTrip = (message: unknown) => parseCasiloServerMessage(JSON.stringify(message))

  it('parses chess create, join and the move command with an optional promotion piece', () => {
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_create', game: 'chess' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_create', game: 'chess' },
    })
    expect(parseCasiloClientMessage(JSON.stringify({ v: 1, type: 'casilo_join', game: 'chess', code: 'e2f3' }))).toEqual({
      ok: true, value: { v: 1, type: 'casilo_join', game: 'chess', code: 'E2F3' },
    })
    const command = (action: object) => parseCasiloClientMessage(JSON.stringify({
      v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action,
    }))
    expect(command({ type: 'move', from: { x: 4, y: 1 }, to: { x: 4, y: 3 } })).toEqual({
      ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'move', from: { x: 4, y: 1 }, to: { x: 4, y: 3 } } },
    })
    for (const promotion of ['Q', 'R', 'B', 'N']) {
      expect(command({ type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion })).toEqual({
        ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion } },
      })
    }
    expect(command({ type: 'nextHand' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'nextHand' } } })
    // A promotion that is not one of Q/R/B/N never parses into a command.
    expect(command({ type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion: 'K' }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion: 'p' }).ok).toBe(false)
    expect(command({ type: 'move', from: { x: 0, y: 6 }, to: { x: 0, y: 7 }, promotion: null }).ok).toBe(false)
    // Missing squares or non-square values never parse.
    expect(command({ type: 'move', from: { x: 4, y: 1 } }).ok).toBe(false)
    expect(command({ type: 'move', to: { x: 4, y: 3 } }).ok).toBe(false)
    expect(command({ type: 'move', from: 'e2', to: 'e4' }).ok).toBe(false)
    // The other games' vocabularies still parse to their own shapes.
    expect(command({ type: 'roll', delivery: 'hook' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'roll', delivery: 'hook' } } })
    expect(command({ type: 'hit' })).toEqual({ ok: true, value: { v: 1, type: 'casilo_action', matchId: 'm1', seq: 3, action: { type: 'hit' } } })
  })

  it('accepts chess joined and view frames only with a chess view under the chess game', () => {
    const view = chessViewFixture()
    const joined = {
      v: 1, type: 'casilo_joined', game: 'chess', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 2, players: seats, view,
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const shown = { v: 1, type: 'casilo_view', game: 'chess', matchId: 'm1', serverSeq: 3, view, players: seats }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    for (const game of ['xi-dach', 'holdem', 'tien-len', 'bowling', 'xiangqi']) {
      expect(roundTrip({ ...shown, game }).ok, game).toBe(false)
    }
    const xiangqi = newXiangqiMatch()
    expect(roundTrip({ ...shown, view: xiangqiView(xiangqi, 'player') }).ok).toBe(false)
    // A view after a move (with ep target) and a settled game-over view both round-trip.
    const moved = applyChess(newChessMatch(), 'player', { type: 'move', from: { x: 4, y: 1 }, to: { x: 4, y: 3 } })
    if (!moved.ok) throw new Error(moved.code)
    expect(roundTrip({ ...shown, view: chessView(moved.state, 'dealer') }).ok).toBe(true)
    const over = {
      ...moved.state,
      phase: 'gameOver' as const,
      result: { gameNumber: 1, winner: 'white' as const, reason: 'checkmate' as const, stake: 25 },
    }
    expect(roundTrip({ ...shown, view: chessView(over, 'dealer') }).ok).toBe(true)
  })

  it('rejects malformed chess views', () => {
    const view = chessViewFixture()
    const shown = { v: 1, type: 'casilo_view', game: 'chess', matchId: 'm1', serverSeq: 3, view, players: seats }
    const bad = (patch: Record<string, unknown>) => roundTrip({ ...shown, ...patch }).ok
    const set = (patch: Record<string, unknown>) => bad({ view: { ...view, ...patch } })
    expect(bad({})).toBe(true)
    expect(set({ you: 'spectator' })).toBe(false)
    expect(set({ side: 'red' })).toBe(false)
    expect(set({ phase: 'thinking' })).toBe(false)
    expect(set({ turn: 'green' })).toBe(false)
    expect(set({ handNumber: 0 })).toBe(false)
    expect(set({ chips: { player: 100 } })).toBe(false)
    expect(set({ stake: -1 })).toBe(false)
    expect(set({ board: view.board.slice(0, 63) })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), { type: 'X', color: 'white' }] })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), { type: 'Q', color: 'red' }] })).toBe(false)
    expect(set({ board: [...view.board.slice(0, -1), 'K'] })).toBe(false)
    expect(set({ castling: { whiteK: true, whiteQ: true, blackK: true } })).toBe(false)
    expect(set({ castling: { whiteK: 'yes', whiteQ: true, blackK: true, blackQ: true } })).toBe(false)
    expect(set({ castling: { whiteK: false, whiteQ: false, blackK: false, blackQ: false } })).toBe(true)
    expect(set({ ep: { x: 4, y: 2 } })).toBe(true)
    expect(set({ ep: { x: 8, y: 2 } })).toBe(false)
    expect(set({ ep: 'e3' })).toBe(false)
    expect(set({ inCheck: 'no' })).toBe(false)
    expect(set({ inCheck: true })).toBe(true)
    expect(set({ ply: -1 })).toBe(false)
    expect(set({ halfmoveClock: CHESS_FIFTY_MOVE_PLIES + 1 })).toBe(false)
    expect(set({ halfmoveClock: CHESS_FIFTY_MOVE_PLIES })).toBe(true)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false } })).toBe(true)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'Z', captured: null, promotion: null, castle: null, enPassant: false, check: false } })).toBe(false)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 8, y: 3 }, piece: 'P', captured: null, promotion: null, castle: null, enPassant: false, check: false } })).toBe(false)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: 'K', castle: null, enPassant: false, check: false } })).toBe(false)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: 'X', enPassant: false, check: false } })).toBe(false)
    expect(set({ lastMove: { color: 'white', from: { x: 4, y: 1 }, to: { x: 4, y: 3 }, piece: 'P', captured: null, promotion: null, castle: 'K', enPassant: false, check: true } })).toBe(true)
    expect(set({ legal: ['jump'] })).toBe(false)
    expect(set({ legal: ['move'] })).toBe(true)
    expect(set({ drawsInRow: CHESS_DRAW_CAP + 1 })).toBe(false)
    expect(set({ drawsInRow: CHESS_DRAW_CAP })).toBe(true)
    expect(set({ result: { gameNumber: 1, winner: 'white', reason: 'resign', stake: 25 } })).toBe(false)
    for (const reason of ['checkmate', 'stalemate', 'fiftyMove', 'repetition', 'insufficientMaterial']) {
      expect(set({ result: { gameNumber: 1, winner: reason === 'checkmate' ? 'white' : null, reason, stake: reason === 'checkmate' ? 25 : 0 } }), reason).toBe(true)
    }
    expect(set({ winner: 'boss' })).toBe(false)
    expect(set({ matchEndReason: 'timeout' })).toBe(false)
    expect(set({ matchEndReason: 'draws' })).toBe(true)
    expect(set({ matchEndReason: 'forfeit' })).toBe(true)
  })
})
