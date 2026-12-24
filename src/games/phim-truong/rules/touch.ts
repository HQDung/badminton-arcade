// One finger on the whole screen: hold, let go, and, where poses count, swipe.
// Only the first finger is listened to. No DOM or Babylon.
export type Pose = 'up' | 'down' | 'left' | 'right'
export const swipePx = 24
export const swipeMs = 200

export type Touch = {
  readonly held: boolean
  down(id: number, x: number, y: number, at: number): void
  move(id: number, x: number, y: number, at: number): Pose | null
  up(id: number): void
  // A call, another tab or a new round takes the finger away: press again to go on.
  release(): void
  tick(at: number): void
}

export function makeTouch(swipes: boolean): Touch {
  let finger: number | null = null
  let held = false
  let swiped = false
  let startX = 0
  let startY = 0
  let startAt = 0
  let anchorAt = 0
  function release() {
    finger = null
    held = false
  }
  return {
    get held() { return held },
    down(id, x, y, at) {
      if (finger !== null) return
      finger = id
      swiped = false
      startX = x
      startY = y
      startAt = anchorAt = at
      held = !swipes
    },
    move(id, x, y, at) {
      if (!swipes || id !== finger || swiped) return null
      // Measured over the last moments only: a flick counts even out of a hold,
      // while a finger that slowly drifts goes on holding.
      if (at - anchorAt > swipeMs) {
        startX = x
        startY = y
        anchorAt = at
        return null
      }
      const dx = x - startX
      const dy = y - startY
      if (Math.hypot(dx, dy) <= swipePx) return null
      swiped = true
      held = false
      if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left'
      return dy > 0 ? 'down' : 'up'
    },
    up(id) { if (id === finger) release() },
    release,
    tick(at) { if (finger !== null && !swiped && at - startAt >= swipeMs) held = true },
  }
}
