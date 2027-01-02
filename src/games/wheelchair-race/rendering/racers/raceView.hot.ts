import { grandPrixPath, pointAt, turnDelta } from '../../track/grandPrix'
import { RACE_CAMERA_TUNING, trackLookAheadWeight } from '../../gameplay/raceTuning'

const ahead = { x: 0, y: 0, z: 0, yaw: 0 }
const farAhead = { x: 0, y: 0, z: 0, yaw: 0 }
const here = { x: 0, y: 0, z: 0, yaw: 0 }
export const raceView = { yaw: 0, lift: 0 }

/**
 * Computes podium camera distance & look target so all 3 racers (-1.48..+1.48m + chair width)
 * and raised 1st-place hands fit inside the HUD-free frame with >=8% horizontal margin per side
 * and >=16px vertical clearance top and bottom across portrait and landscape viewports.
 */
export const podiumCamera = { distance: 6.2, targetY: 1.92, camY: 2.55 }
export function computePodiumCameraDistance(
  aspect: number,
  fovRad: number,
  viewportH = 390,
) {
  const safeAspect = Math.max(0.35, aspect)
  const safeH = Math.max(120, viewportH)
  const halfBoxW = 2.08 // +/-1.48m spots + ~0.6m chair/arm half-width
  const halfBoxH = 1.95 // base to raised 1st-place hands + HUD pill headroom
  const horizUsable = 0.84 // 8% padding each side
  const vertPadRatio = Math.min(0.28, Math.max(0.10, 44 / safeH))
  const vertUsable = Math.max(0.44, 1 - vertPadRatio * 2)
  const tanHalfV = Math.tan(Math.max(0.2, fovRad * 0.5))
  const tanHalfH = tanHalfV * safeAspect
  const distV = halfBoxH / (tanHalfV * vertUsable)
  const distH = halfBoxW / (tanHalfH * horizUsable)
  podiumCamera.distance = Math.max(6.2, distV, distH)
  podiumCamera.targetY = 1.92
  podiumCamera.camY = 2.55
  return podiumCamera
}

// Blend toward the chord rather than the instantaneous steering angle.
// Bound the correction so a hairpin never swings the camera across the deck.
// Sample slightly further ahead to peek over crests before steering is needed.
export function aimRaceView(s: number, yaw: number, reduced: boolean) {
  pointAt(s, grandPrixPath, here)
  pointAt(s + 8, grandPrixPath, ahead)
  pointAt(s + 14, grandPrixPath, farAhead)
  const heading = Math.atan2(ahead.x - here.x, ahead.z - here.z)
  const delta = turnDelta(yaw, heading)
  const weight = trackLookAheadWeight(Math.abs(delta))
  raceView.yaw = yaw + Math.max(-0.32, Math.min(0.32, delta)) * (reduced ? 0.85 : RACE_CAMERA_TUNING.yawRoadBlend) * weight
  const nearRise = ahead.y - here.y
  const farRise = (farAhead.y - here.y) * 0.6
  const blendRise = farRise < nearRise ? nearRise * 0.5 + farRise * 0.5 : nearRise * 0.75 + farRise * 0.25
  raceView.lift = Math.max(-1.35, Math.min(0.95, blendRise * 0.52))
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
  const arc = Math.sin(phase + 0.25 * Math.sin(phase)) * amount * 0.78
  const recovery = Math.max(0, -Math.cos(phase)) * amount
  const lean = 0.30 + amount * ((boost ? 0.17 : 0.06) + 0.05 * Math.sin(phase))
  const forward = 0.245 * Math.sin(arc) + 0.01 - 0.32 * Math.sin(lean)
  const down = 0.49 + 0.32 * Math.cos(lean) - (0.347 + 0.240 * Math.cos(arc) + 0.15 * recovery)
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
  readyGrid = false,
  pushOffOpen = false,
  readyClock = 0,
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

  // Grid Terminal ready stance: hands poised solidly on upper push-rims before GO.
  if (readyGrid && speed < 0.2 && finishPlace <= 0) {
    const coil = reduced ? 0 : pushOffOpen ? 1 : 0.22 * Math.sin(readyClock * 2.5) ** 2
    racerRigPose.leanX = 0.30 + coil * 0.04
    racerRigPose.leftShoulder = 0.22 + coil * 0.08
    racerRigPose.rightShoulder = 0.22 + coil * 0.08
    racerRigPose.leftElbow = -0.78 - coil * 0.06
    racerRigPose.rightElbow = -0.78 - coil * 0.06
    return
  }

  if (reduced) return
  if (boost && speed > 4.5) racerRigPose.squashY = 1.035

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
    racerRigPose.leanX = 0.44
    racerRigPose.pitchOffset = 0.087
    racerRigPose.leftShoulder = 0.45
    racerRigPose.rightShoulder = 0.45
  } else if (boost && speed > 4.5) {
    racerRigPose.pitchOffset = 0.055
  }

  if (carveActive && carveSign !== 0) {
    // Lean ~16 deg into the turn; inside arm tracks the rim, outside arm pushes.
    racerRigPose.leanZ = carveSign * 0.28
    if (carveSign > 0) {
      racerRigPose.rightShoulder = 0.26
      racerRigPose.rightElbow = -0.48
      racerRigPose.leftShoulder = Math.min(racerRigPose.leftShoulder, -0.18)
    } else {
      racerRigPose.leftShoulder = 0.26
      racerRigPose.leftElbow = -0.48
      racerRigPose.rightShoulder = Math.min(racerRigPose.rightShoulder, -0.18)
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
