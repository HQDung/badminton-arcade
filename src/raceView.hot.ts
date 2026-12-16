import { grandPrixPath, pointAt, turnDelta } from './grandPrix'

const ahead = { x: 0, y: 0, z: 0, yaw: 0 }
const here = { x: 0, y: 0, z: 0, yaw: 0 }
export const raceView = { yaw: 0, lift: 0 }

// Blend toward the chord rather than the instantaneous steering angle.
// Bound the correction so a hairpin never swings the camera across the deck.
export function aimRaceView(s: number, yaw: number, reduced: boolean) {
  pointAt(s, grandPrixPath, here)
  pointAt(s + 8, grandPrixPath, ahead)
  const heading = Math.atan2(ahead.x - here.x, ahead.z - here.z)
  const delta = turnDelta(yaw, heading)
  raceView.yaw = yaw + Math.max(-0.32, Math.min(0.32, delta)) * (reduced ? 0.85 : 0.65)
  raceView.lift = Math.max(-1.35, Math.min(0.65, (ahead.y - here.y) * 0.45))
}

export function bubbleInterval(speed: number, quality: number) {
  if (speed < 0.5 || quality >= 2) return Infinity
  return (quality === 0 ? 0.09 : 0.18) * Math.max(1, 7 / speed)
}

// Positive track offsets are screen-left. A central rock allows either exit.
export function rockGuide(s: number, rocks: readonly { s: number; lat: number }[]) {
  for (let i = 0; i < rocks.length; i++) {
    const remaining = rocks[i].s - s
    if (remaining >= -1.05 && remaining <= 16) {
      return rocks[i].lat > 0 ? '→' : rocks[i].lat < 0 ? '←' : '←  →'
    }
  }
  return ''
}

// Rigid two-link arm in the wheel plane. Push along the upper rim,
// then lift the hand on the return stroke. Both links are 0.23 m.
export const pushPose = { shoulder: 0, elbow: 0, lean: 0 }
export function samplePush(distance: number, speed: number, boost: boolean, reduced: boolean) {
  const amount = reduced ? 0 : Math.min(1, speed / 5)
  const phase = distance * Math.PI * 0.65
  const arc = Math.sin(phase) * amount * 0.78
  const recovery = Math.max(0, -Math.cos(phase)) * amount
  const lean = amount * ((boost ? 0.19 : 0.08) + 0.05 * Math.sin(phase))
  const forward = 0.29 * Math.sin(arc) - 0.05 - 0.32 * Math.sin(lean)
  const down = 0.58 + 0.32 * Math.cos(lean) - (0.33 + 0.29 * Math.cos(arc) + 0.08 * recovery)
  const bend = Math.acos(Math.min(1, Math.hypot(forward, down) / 0.46))
  pushPose.lean = lean
  pushPose.shoulder = Math.atan2(-forward, down) + bend
  pushPose.elbow = -2 * bend
}
