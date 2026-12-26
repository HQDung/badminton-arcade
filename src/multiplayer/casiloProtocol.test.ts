import { describe, expect, it } from 'vitest'
import {
  applyXiDach, newXiDachState, xiDachView,
} from '../casiloXiDach'
import { applyHoldem, freshHoldemDeck, holdemView, newHoldemMatch } from '../casiloHoldem'
import {
  CASILO_GAME, CASILO_MAX_MESSAGE_BYTES, CASILO_PROTOCOL_VERSION, isValidCasiloCode, normalizeCasiloCode,
  parseCasiloClientMessage, parseCasiloServerMessage, type CasiloSeatInfo, type CasiloServerMessage,
} from './casiloProtocol'

const create = { v: 1, type: 'casilo_create', game: 'xi-dach' }
const join = { v: 1, type: 'casilo_join', game: 'xi-dach', code: 'abcd' }
const action = { v: 1, type: 'casilo_action', matchId: 'm1', seq: 1, action: { type: 'bet', stake: 10 } }

const view = () => {
  const result = applyXiDach(newXiDachState(), 'player', {
    type: 'bet', stake: 10,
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
    expect(code(JSON.stringify({ ...create, game: 'tien-len' }))).toBe('unsupported_game')
    expect(code(JSON.stringify({ ...create, game: 'holdem' }))).toBe('ok')
    expect(code(JSON.stringify({ ...join, game: 'chess' }))).toBe('unsupported_game')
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
    const xdBet = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 10, deck: freshHoldemDeck() })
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
