import { describe, expect, it } from 'vitest'
import { initialCourtMenu, nearSinglesGate, parseRoomParam, pvpMessageText } from './courtMenu'
import { copyFor } from '../../../i18n'
import { parseClientMessage } from '../../../multiplayer/protocol'
import { singlesGate, startInside, startOutside } from '../../../walkmap'

describe('courtMenu', () => {
  it('parses deep link ?room=XXXX into initial 1vs1 menu state', () => {
    expect(parseRoomParam('')).toBeUndefined()
    expect(parseRoomParam('?room=ab')).toBeUndefined()
    expect(parseRoomParam('?room=ab23')).toBe('AB23')
    expect(parseRoomParam('?room=III')).toBeUndefined()
    expect(parseRoomParam('?room=ABCDE')).toBe('ABCD')

    const closed = initialCourtMenu('')
    expect(closed.step).toBe('closed')
    expect(closed.roomCode).toBe('')

    const deepLinked = initialCourtMenu('?room=ab23')
    expect(deepLinked.step).toBe('pvp')
    expect(deepLinked.roomCode).toBe('AB23')
    expect(pvpMessageText(deepLinked.pvpMessage)).toContain('AB23')
    expect(pvpMessageText(deepLinked.pvpMessage)).toContain('Join Room')
    expect(pvpMessageText(deepLinked.pvpMessage, copyFor.vi)).toContain('Vào phòng')

    // The code shown in the menu is the code the join message carries.
    const longLink = initialCourtMenu('?room=ABCDE')
    expect(longLink.roomCode).toBe('ABCD')
    const join = parseClientMessage(JSON.stringify({ type: 'join_room', roomCode: longLink.roomCode }))
    expect(join).toEqual({ ok: true, value: { type: 'join_room', roomCode: 'ABCD', reconnectToken: undefined } })

    // A broken invite link opens the 1v1 menu visibly invalid.
    const broken = initialCourtMenu('?room=III')
    expect(broken.step).toBe('pvp')
    expect(broken.roomCode).toBe('III')
    expect(broken.pvpMessage).toEqual({ kind: 'invalidCode' })
    expect(pvpMessageText(broken.pvpMessage)).toContain('4-character room code')
    expect(pvpMessageText(broken.pvpMessage, copyFor.vi)).toContain('4 ký tự')
    expect(initialCourtMenu('?room=IIII')).toMatchObject({
      step: 'pvp', roomCode: 'IIII', pvpMessage: { kind: 'invalidCode' },
    })
    expect(initialCourtMenu('?room=ab').step).toBe('pvp')
    expect(initialCourtMenu('?room=').step).toBe('closed')
  })

  it('detects when the player approaches the singles gate', () => {
    expect(nearSinglesGate(singlesGate)).toBe(true)
    expect(nearSinglesGate({ x: singlesGate.x + 0.5, z: singlesGate.z + 0.5 })).toBe(true)
    expect(nearSinglesGate(startInside)).toBe(false)
    expect(nearSinglesGate(startOutside)).toBe(false)
  })
})
