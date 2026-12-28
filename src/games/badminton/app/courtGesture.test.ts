import { describe, expect, it } from 'vitest'
import { canDragCourtX, courtGestureAxis, courtReleaseSwings, courtSwipeAxes, courtSwipeDirection, resolveCourtGesture } from './courtGesture'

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

  it('swings on a short flick instead of swallowing a swipe that ended under the lane-step minimum', () => {
    // Observed bug: short swipes still resolve to 'cancel' (contract pinned above), so the
    // call site had nothing to do and the release vanished. It must swing like a tap does.
    expect(resolveCourtGesture(12, 2)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(15, 2)).toEqual({ kind: 'cancel' })
    expect(resolveCourtGesture(20, 0)).toEqual({ kind: 'cancel' })
    expect(courtReleaseSwings(12, 2)).toBe(true)
    expect(courtReleaseSwings(15, 2)).toBe(true)
    expect(courtReleaseSwings(20, 0)).toBe(true)
    // The only rule a released gesture had before was "tap swings, everything else returns"
    // (App.tsx endCourtGesture: `if (outcome.kind === 'cancel' || active.draggedX) return`).
    const swungBefore = (dx: number, dy: number) => resolveCourtGesture(dx, dy).kind === 'tap'
    expect(swungBefore(12, 2)).toBe(false)
    expect(swungBefore(15, 2)).toBe(false)
    expect(swungBefore(20, 0)).toBe(false)
    expect(courtReleaseSwings(2, 18)).toBe(true)
    // (20, 22) is already a lane step under the pinned contract; the fix must not change it.
    expect(courtReleaseSwings(20, 22)).toBe(false)
    // Taps keep swinging.
    expect(courtReleaseSwings(0, 0)).toBe(true)
    expect(courtReleaseSwings(6, 7)).toBe(true)
    // Lane steps still step and never swing.
    expect(courtReleaseSwings(30, -8)).toBe(false)
    expect(courtReleaseSwings(-28, 6)).toBe(false)
    expect(courtReleaseSwings(26, -18)).toBe(false)
    // Full-length vertical or ambiguous swipes still cancel safely: no whiff.
    expect(courtReleaseSwings(0, -45)).toBe(false)
    expect(courtReleaseSwings(-10, -45)).toBe(false)
    expect(courtReleaseSwings(8, 32)).toBe(false)
    expect(courtReleaseSwings(10, -34)).toBe(false)
    // A drag that already moved the receiver does not also swing.
    expect(courtReleaseSwings(3, -2, 16, true)).toBe(false)
    expect(courtReleaseSwings(6, 7, undefined, true)).toBe(false)
  })
})
