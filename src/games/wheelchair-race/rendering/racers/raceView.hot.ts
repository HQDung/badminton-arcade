import { grandPrixPath, pointAt, turnDelta } from '../../track/grandPrix'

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

// Extended kart-race rig pose (zero allocations).
export const racerRigPose = {
  leanX: 0,
  leanZ: 0,
  yawOffset: 0,
  pitchOffset: 0,
  squashY: 1,
  leftShoulder: 0,
  leftElbow: 0,
  rightShoulder: 0,
  rightElbow: 0,
}

export function sampleRacerRig(
  distance: number,
  speed: number,
  boost: boolean,
  reduced: boolean,
  carveSign: number,
  carveActive: boolean,
  wobbleLeftSec: number,
  rumbleClock: number,
  trickLeftSec: number,
  pushOffLeftSec: number,
  finishPlace: number,
) {
  samplePush(distance, speed, boost, reduced)
  racerRigPose.leanX = pushPose.lean
  racerRigPose.leanZ = 0
  racerRigPose.yawOffset = 0
  racerRigPose.pitchOffset = 0
  racerRigPose.squashY = 1
  const baseShoulder = pushPose.shoulder - pushPose.lean
  racerRigPose.leftShoulder = baseShoulder
  racerRigPose.leftElbow = pushPose.elbow
  racerRigPose.rightShoulder = baseShoulder
  racerRigPose.rightElbow = pushPose.elbow

  if (reduced) return

  if (finishPlace > 0) {
    if (finishPlace === 1) {
      racerRigPose.leanX = -0.12
      racerRigPose.leftShoulder = -2.6
      racerRigPose.leftElbow = -0.2
      racerRigPose.rightShoulder = -2.6
      racerRigPose.rightElbow = -0.2
    } else if (finishPlace <= 3) {
      const clap = Math.sin(rumbleClock * 12) * 0.25
      racerRigPose.leftShoulder = -0.9 + clap
      racerRigPose.leftElbow = -1.1
      racerRigPose.rightShoulder = -0.9 - clap
      racerRigPose.rightElbow = -1.1
    }
    return
  }

  if (pushOffLeftSec > 0) {
    racerRigPose.leanX = 0.24
    racerRigPose.pitchOffset = 0.087
    racerRigPose.leftShoulder = 0.45
    racerRigPose.rightShoulder = 0.45
  } else if (boost && speed > 4.5) {
    racerRigPose.pitchOffset = 0.055
  }

  if (carveActive && carveSign !== 0) {
    // Lean 15 deg into the turn; inside arm drags on the rim, outside arm pushes.
    racerRigPose.leanZ = carveSign * 0.26
    if (carveSign > 0) {
      racerRigPose.rightShoulder = 0.25
      racerRigPose.rightElbow = -0.45
    } else {
      racerRigPose.leftShoulder = 0.25
      racerRigPose.leftElbow = -0.45
    }
  }

  if (trickLeftSec > 0) {
    if (trickLeftSec > 0.1) {
      racerRigPose.pitchOffset = 0.15
      racerRigPose.leftShoulder = -2.45
      racerRigPose.leftElbow = -0.22
      racerRigPose.rightShoulder = -2.45
      racerRigPose.rightElbow = -0.22
    } else {
      // Landing squash for the last 0.1 s.
      racerRigPose.squashY = 0.9
    }
  }

  if (wobbleLeftSec > 0) {
    // 30 deg yaw shake (~0.52 rad).
    racerRigPose.yawOffset = Math.sin(wobbleLeftSec * 22) * 0.52
    racerRigPose.leanZ += Math.sin(wobbleLeftSec * 16) * 0.18
  }

  if (rumbleClock > 0 && speed > 1.5) {
    // 12 Hz kerb vibration.
    racerRigPose.leanZ += Math.sin(rumbleClock * 12 * Math.PI * 2) * 0.045
  }
}
