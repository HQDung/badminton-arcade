import { describe, expect, it } from 'vitest'
import {
  applyXiDach, newXiDachState, xiDachView,
} from '../casiloXiDach'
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
    expect(code(JSON.stringify({ ...create, game: 'holdem' }))).toBe('unsupported_game')
    expect(code(JSON.stringify({ ...join, game: 'chess' }))).toBe('unsupported_game')
    // I, O, 0 and 1 are not in the room-code alphabet.
    for (const bad of ['abc', 'abcde', 'ABCDE', 'ab0d', 'I234', 'O234']) {
      expect(code(JSON.stringify({ ...join, code: bad })), bad).toBe('invalid_code')
    }
    expect(code(JSON.stringify({ ...action, action: { type: 'bet', stake: 0 } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'bet', stake: 10.5 } }))).toBe('invalid_message')
    expect(code(JSON.stringify({ ...action, action: { type: 'fold' } }))).toBe('invalid_message')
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
      v: 1, type: 'casilo_joined', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: 'm1', serverSeq: 3, players, view: view(),
    }
    expect(roundTrip(joined)).toEqual({ ok: true, value: joined })
    const empty: CasiloServerMessage = {
      v: 1, type: 'casilo_joined', code: 'ABCD', seat: 0, role: 'player', reconnectToken: 'tok-1234',
      matchId: null, serverSeq: 0, players: [players[0]!], view: null,
    }
    expect(roundTrip(empty)).toEqual({ ok: true, value: empty })
    const shown: CasiloServerMessage = { v: 1, type: 'casilo_view', matchId: 'm1', serverSeq: 4, view: view(), players }
    expect(roundTrip(shown)).toEqual({ ok: true, value: shown })
    const error: CasiloServerMessage = { v: 1, type: 'casilo_error', code: 'room_full', message: 'full', reason: 'retry' }
    expect(roundTrip(error)).toEqual({ ok: true, value: error })
  })

  it('rejects frames with a wrong version, missing fields or a malformed view', () => {
    const shown = { v: 1, type: 'casilo_view', matchId: 'm1', serverSeq: 4, view: view(), players }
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
