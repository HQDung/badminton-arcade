export type GestureStep = -1 | 0 | 1
export type CourtSwipe = { x: GestureStep; z: 0 }
export type CourtGestureOutcome =
  | { kind: 'tap' }
  | { kind: 'cancel' }
  | { kind: 'swipe'; x: GestureStep; z: 0 }

export const courtTapSlop = 10
export const courtSwipeMinDistance = 24
const horizontalComponentMin = 18
const horizontalRatioMin = 0.85

export function courtGestureAxis(dx: number, dy: number) {
  if (Math.hypot(dx, dy) < courtTapSlop) return
  return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'z'
}

export function courtSwipeDirection(distance: number): -1 | 1 | undefined {
  if (Math.abs(distance) < courtSwipeMinDistance) return
  return distance < 0 ? -1 : 1
}

export function courtSwipeAxes(dx: number, dy: number): CourtSwipe | undefined {
  if (Math.hypot(dx, dy) < courtSwipeMinDistance) return
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  if (absX < horizontalComponentMin || absX < absY * horizontalRatioMin) return
  return { x: dx < 0 ? -1 : 1, z: 0 }
}

export function canDragCourtX(dx: number, dy: number, maxTravel = Math.hypot(dx, dy)) {
  return maxTravel >= courtTapSlop && Math.abs(dx) >= courtTapSlop && Math.abs(dx) >= Math.abs(dy) * 0.75
}

export function resolveCourtGesture(dx: number, dy: number, maxTravel = Math.hypot(dx, dy)): CourtGestureOutcome {
  const peak = Math.max(maxTravel, Math.hypot(dx, dy))
  if (peak < courtTapSlop) return { kind: 'tap' }
  const swipe = courtSwipeAxes(dx, dy)
  return swipe ? { kind: 'swipe', ...swipe } : { kind: 'cancel' }
}

/**
 * Decides what a released court gesture does. `resolveCourtGesture` keeps its contract
 * (taps, lane swipes, everything else cancels); this only answers whether the release
 * swings, so a cancel is no longer silently nothing.
 *
 * A swipe that never reached `courtSwipeMinDistance` is a short flick, and on a phone a
 * quick flick is the swing input: it swings, like a tap does. A swipe that did reach the
 * lane-step minimum but is vertical or axis-ambiguous still cancels safely (auto-depth
 * handles Z; never a whiff), and a drag that already moved the receiver never also swings.
 */
export function courtReleaseSwings(dx: number, dy: number, maxTravel = Math.hypot(dx, dy), draggedX = false) {
  const outcome = resolveCourtGesture(dx, dy, maxTravel)
  if (outcome.kind === 'swipe') return false
  if (draggedX) return false
  if (outcome.kind === 'tap') return true
  return Math.max(maxTravel, Math.hypot(dx, dy)) < courtSwipeMinDistance
}
