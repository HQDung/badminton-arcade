import { describe, expect, it } from 'vitest'
import { canDragCourtX, courtGestureAxis, courtSwipeAxes, courtSwipeDirection, resolveCourtGesture } from './courtGesture'

describe('courtGesture', () => {
  it('separates clean taps from slight finger slips and roll-back drags', () => {
    expect(courtGestureAxis(6, 7)).toBeUndefined()
    expect(resolveCourtGesture(0, 0)).toEqual({ kind: 'tap' })
    expect(resolveCourtGesture(6, 7)).toEqual({ kind: 'tap' })
    expect(resolveCourtGesture(8, 7)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(9, 13)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(3, -2, 16)).toEqual({ kind: 'cancel' })
    expect(courtSwipeDirection(13)).toBeUndefined()
  })

  it('resolves horizontal lane swipes while cancelling vertical swipes without misfiring a tap', () => {
    expect(resolveCourtGesture(30, -8)).toEqual({ kind: 'swipe', x: 1, z: 0 })
    expect(resolveCourtGesture(-28, 6)).toEqual({ kind: 'swipe', x: -1, z: 0 })
    expect(resolveCourtGesture(26, -18)).toEqual({ kind: 'swipe', x: 1, z: 0 })
    expect(resolveCourtGesture(-26, 18)).toEqual({ kind: 'swipe', x: -1, z: 0 })
    // Pure or steep vertical swipes cancel safely (auto-depth handles Z; never triggers whiff).
    expect(courtSwipeAxes(0, -45)).toBeUndefined()
    expect(resolveCourtGesture(-10, -45)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(8, 32)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(10, -34)).toEqual({ kind: 'cancel' })
    expect(courtSwipeDirection(-45)).toBe(-1)
    expect(courtSwipeDirection(90)).toBe(1)
  })

  it('engages horizontal drag only after passing tap slop with horizontal intent', () => {
    expect(canDragCourtX(5, 4)).toBe(false)
    expect(canDragCourtX(14, 4)).toBe(true)
    expect(canDragCourtX(16, -16)).toBe(true)
    expect(canDragCourtX(4, -28)).toBe(false)
  })
})
