import { describe, expect, it } from 'vitest'
import { initialCourtMenu, isValidRoomCode, nearSinglesGate, normalizeRoomCode, parseRoomParam, pvpMessageText } from './courtMenu'
import { copyFor } from './i18n'
import { singlesGate, startInside, startOutside } from './walkmap'

describe('courtMenu', () => {
  it('normalizes and validates room codes', () => {
    expect(normalizeRoomCode(' ab-12!@# ')).toBe('AB-12')
    expect(normalizeRoomCode('abcdefghijk')).toBe('ABCDEFGH')
    expect(isValidRoomCode('AB')).toBe(false)
    expect(isValidRoomCode('ABCD')).toBe(true)
    expect(isValidRoomCode('ROOM_123')).toBe(true)
  })

  it('parses deep link ?room=XXXX into initial 1vs1 menu state', () => {
    expect(parseRoomParam('')).toBeUndefined()
    expect(parseRoomParam('?room=ab')).toBeUndefined()
    expect(parseRoomParam('?room=ab12')).toBe('AB12')

    const closed = initialCourtMenu('')
    expect(closed.step).toBe('closed')
    expect(closed.roomCode).toBe('')

    const deepLinked = initialCourtMenu('?room=match9')
    expect(deepLinked.step).toBe('pvp')
    expect(deepLinked.roomCode).toBe('MATCH9')
    expect(pvpMessageText(deepLinked.pvpMessage)).toContain('MATCH9')
    expect(pvpMessageText(deepLinked.pvpMessage)).toContain('Join Room')
    expect(pvpMessageText(deepLinked.pvpMessage, copyFor.vi)).toContain('Vào phòng')
  })

  it('detects when the player approaches the singles gate', () => {
    expect(nearSinglesGate(singlesGate)).toBe(true)
    expect(nearSinglesGate({ x: singlesGate.x + 0.5, z: singlesGate.z + 0.5 })).toBe(true)
    expect(nearSinglesGate(startInside)).toBe(false)
    expect(nearSinglesGate(startOutside)).toBe(false)
  })
})
