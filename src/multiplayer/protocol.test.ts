import { describe, expect, it } from 'vitest'
import {
  isValidRoomCode4,
  normalizeRoomCode4,
  parseClientMessage,
  parseServerMessage,
} from './protocol.ts'

describe('multiplayer protocol validation', () => {
  it('validates 4-character room codes excluding 0/O/1/I', () => {
    expect(isValidRoomCode4('AB23')).toBe(true)
    expect(isValidRoomCode4('WXYZ')).toBe(true)
    expect(isValidRoomCode4('AB0C')).toBe(false)
    expect(isValidRoomCode4('ABOC')).toBe(false)
    expect(isValidRoomCode4('AB1C')).toBe(false)
    expect(isValidRoomCode4('ABIC')).toBe(false)
    expect(isValidRoomCode4('ABC')).toBe(false)
    expect(normalizeRoomCode4(' ab-23! ')).toBe('AB23')
  })

  it('parses valid client messages and rejects malformed payloads', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'create_room' }))).toEqual({
      ok: true,
      value: { type: 'create_room', reconnectToken: undefined },
    })
    expect(parseClientMessage({ type: 'join_room', roomCode: ' ab23 ' })).toEqual({
      ok: true,
      value: { type: 'join_room', roomCode: 'AB23', reconnectToken: undefined },
    })
    expect(parseClientMessage({ type: 'swing', shotId: 1, side: 'left', clientAt: 1000 })).toEqual({
      ok: true,
      value: { type: 'swing', shotId: 1, side: 'left', clientAt: 1000 },
    })
    expect(parseClientMessage({ type: 'join_room', roomCode: '0O1I' }).ok).toBe(false)
    expect(parseClientMessage({ type: 'swing', shotId: -1, side: 'left', clientAt: 1000 }).ok).toBe(false)
    expect(parseClientMessage({ type: 'swing', shotId: 1, side: 'center', clientAt: 1000 }).ok).toBe(false)
    expect(parseClientMessage({ type: 'create_room', venue: 'ocean' }).ok).toBe(false)
    expect(parseClientMessage({ type: 'create_room', venue: 'ship' }).ok).toBe(true)
    expect(parseClientMessage('{not-json').ok).toBe(false)
    expect(parseClientMessage('x'.repeat(5000)).ok).toBe(false)
  })

  it('parses valid server messages and rejects invalid ones', () => {
    const shot = {
      shotId: 1,
      targetPlayer: 'host' as const,
      side: 'right' as const,
      launchedAt: 1000,
      contactAt: 2000,
      deadlineAt: 2270,
    }
    expect(
      parseServerMessage({
        type: 'match_start',
        roomCode: 'AB23',
        seed: 42,
        serverStartAt: 1000,
        firstTurn: 'host',
        firstShot: shot,
      }),
    ).toMatchObject({ ok: true })

    const result = { type: 'shot_result', shotId: 1, hitter: 'guest', side: 'left', quality: 'good', streak: 1 }
    const nextShot = { ...shot, shotId: 2, from: { x: -2.1, y: 1.4, z: 4.45 }, perfectWindowMs: 78 }
    expect(parseServerMessage({ ...result, nextShot })).toMatchObject({ ok: true, value: { nextShot } })
    expect(parseServerMessage({ ...result, nextShot: { ...nextShot, from: { x: 0, y: Infinity, z: 0 } } }).ok).toBe(false)
    expect(parseServerMessage({ ...result, nextShot: { ...nextShot, perfectWindowMs: -1 } }).ok).toBe(false)

    expect(
      parseServerMessage({
        type: 'match_end',
        winner: 'guest',
        reason: 'miss',
        streak: 3,
      }),
    ).toMatchObject({ ok: true })

    expect(parseServerMessage({ type: 'match_end', winner: 'referee', reason: 'miss', streak: 0 }).ok).toBe(false)
    expect(parseServerMessage({ type: 'unknown' }).ok).toBe(false)
  })
})
