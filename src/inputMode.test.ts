import { describe, expect, it } from 'vitest'
import { canLockLobby, lookDelta, lookTakesClick, resolveInputMode, shouldRequestLook } from './inputMode'

describe('Desktop and touch input mode', () => {
  it('treats a hovering fine pointer as desktop and everything else as touch', () => {
    expect(resolveInputMode(true, true)).toBe('desktop')
    expect(resolveInputMode(true, false)).toBe('touch')
    expect(resolveInputMode(false, true)).toBe('touch')
    expect(resolveInputMode(false, false)).toBe('touch')
  })

  it('locks the lobby pointer on desktop only, and never while a menu is open', () => {
    expect(canLockLobby('desktop', false)).toBe(true)
    expect(canLockLobby('desktop', true)).toBe(false)
    expect(canLockLobby('touch', false)).toBe(false)
    expect(canLockLobby('touch', true)).toBe(false)
  })

  it('passes locked-pointer deltas through unchanged, leaving scale and clamping to rotateLobby', () => {
    expect(lookDelta(0, 0)).toEqual({ dx: 0, dy: 0 })

    // Sign matches a mouse drag to the right / up, so the camera turns the same way.
    const right = lookDelta(12, 0)
    expect(right).toEqual({ dx: 12, dy: 0 })
    expect(right.dx).toBeGreaterThan(0)
    expect(lookDelta(0, -9)).toEqual({ dx: 0, dy: -9 })

    // Large deltas pass through unchanged: lobby.rotate keeps the clamping.
    expect(lookDelta(400, -260)).toEqual({ dx: 400, dy: -260 })
  })

  it('ignores movement a browser fails to report', () => {
    expect(lookDelta(Number.NaN, 4)).toEqual({ dx: 0, dy: 4 })
    expect(lookDelta(4, Number.NaN)).toEqual({ dx: 4, dy: 0 })
    expect(lookDelta(Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY)).toEqual({ dx: 0, dy: 0 })
  })
})

describe('Lobby pointer-lock click handling', () => {
  it('asks for the lock only on desktop, when supported, unlocked and past the retry window', () => {
    expect(shouldRequestLook('desktop', false, false, true, 0, 1000)).toBe(true)

    // Unsupported / no requestPointerLock: nothing to ask for, the click walks.
    expect(shouldRequestLook('desktop', false, false, false, 0, 1000)).toBe(false)
    // Retry window after Esc or a refusal: the click drags and walks again.
    expect(shouldRequestLook('desktop', false, false, true, 2000, 1000)).toBe(false)
    expect(shouldRequestLook('desktop', false, false, true, 2000, 2000)).toBe(true)
    // Already locked, a menu is open, or a touch screen: nothing to ask for.
    expect(shouldRequestLook('desktop', false, true, true, 0, 1000)).toBe(false)
    expect(shouldRequestLook('desktop', true, false, true, 0, 1000)).toBe(false)
    expect(shouldRequestLook('touch', false, false, true, 0, 1000)).toBe(false)
  })

  it('lets the click walk whenever no lock was requested or the request failed', () => {
    // Unsupported browser, or the retry window: no request was issued.
    expect(lookTakesClick(false, false, false)).toBe(false)
    // Granted, or still legitimately pending at pointerup.
    expect(lookTakesClick(true, false, false)).toBe(true)
    expect(lookTakesClick(false, true, false)).toBe(true)
    // Refused: this same click walks, so desktop click-to-walk keeps working.
    expect(lookTakesClick(false, true, true)).toBe(false)
    expect(lookTakesClick(true, true, true)).toBe(true)
  })
})
