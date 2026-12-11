import { describe, expect, it } from 'vitest'
import { canLockLobby, lookDelta, resolveInputMode } from './inputMode'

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

  it('hands locked-pointer movement to rotateLobby exactly like a drag of the same size', () => {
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
