// Centralized tuning parameters and pure free-driving physics for Wheelchair Race.
// No Babylon or DOM imports so Vitest, client, and server share the exact same model.
import { turnDelta } from '../track/grandPrix.ts'

/** Torso is a child of the rolled chassis, so its extra lean uses the same sign. */
export function racerTorsoLean(baseLean: number, turnLean: number): number {
  return baseLean - turnLean
}

/** Angular velocity of the rendered world heading, including track curvature. */
export function racerWorldYawRate(previousYaw: number, yaw: number, dt: number): number {
  return dt > 0 ? turnDelta(previousYaw, yaw) / dt : 0
}

export const RACE_CONTACT_TUNING = {
  railFrictionPerSec: 0.15,
  railEscapeAccel: 6, // m/s² inward only while steering away under power
  railEscapeYawRate: 1.0, // rad/s when steering under power at a standstill by a rail
  magnetAlongM: 3.2,
  magnetAcrossM: 2.0,
  magnetPullMax: 0.38,
  pickupPulseSec: 0.28,
  pickupPulseScale: 0.07,
} as const

/** An item cannot be attracted across either lip of an open flight gap. */
export function pickupSameSurface(racerS: number, itemS: number, gapStart: number, gapEnd: number, gapEnabled: boolean, length = 0): boolean {
  if (!gapEnabled) return true
  const racerInGap = racerS >= gapStart && racerS < gapEnd
  const itemInGap = itemS >= gapStart && itemS < gapEnd
  if (racerInGap !== itemInGap) return false
  if (racerInGap) return true
  let delta = itemS - racerS
  if (length > 0) delta -= Math.round(delta / length) * length
  const lo = Math.min(racerS, racerS + delta), hi = Math.max(racerS, racerS + delta)
  if (lo < gapEnd && hi > gapStart) return false
  if (length > 0 && ((lo < gapEnd - length && hi > gapStart - length) ||
      (lo < gapEnd + length && hi > gapStart + length))) return false
  return true
}

/** Visual displacement only: authoritative pickup tests still use the original item position. */
export function pickupMagnetStrength(along: number, across: number, sameSurface: boolean): number {
  if (!sameSurface) return 0
  const distance = Math.hypot(along / RACE_CONTACT_TUNING.magnetAlongM, across / RACE_CONTACT_TUNING.magnetAcrossM)
  return distance < 1 ? RACE_CONTACT_TUNING.magnetPullMax * (1 - distance) : 0
}

/** Tests the same displaced position used by the magnet visual, without moving the spawn. */
export function magnetPickupInRange(racerS: number, itemS: number, across: number, length: number,
  gapStart: number, gapEnd: number, gapEnabled: boolean, alongLimit: number, acrossLimit: number): boolean {
  const along = itemS - racerS - Math.round((itemS - racerS) / length) * length
  if (!pickupSameSurface(racerS, itemS, gapStart, gapEnd, gapEnabled, length)) return false
  const remaining = 1 - pickupMagnetStrength(along, across, true)
  return Math.abs(along) * remaining < alongLimit && Math.abs(across) * remaining < acrossLimit
}

export const RACE_JUMP_TUNING = {
  minSpeed: 5, // m/s
  smallFlightSec: 0.9,
  smallHeight: 0.65, // m
  inputWindowSec: 0.24,
  spinSec: 0.65,
  boostMs: 1500, // Reuses drift tier 1 speed multiplier and thrust.
} as const

export const RACE_DRIVE_TUNING = {
  /** Initial low-speed forward acceleration (m/s^2). Higher = snappier launch off the line. */
  accelLow: 14.5,
  /** Residual forward acceleration near top speed (m/s^2). Higher = reaches max speed faster at high end. */
  accelMin: 1.8,
  /** Exponent controlling how quickly acceleration tapers from accelLow to accelMin. Higher = punchier start, softer top end. */
  accelCurve: 1.65,
  /** Reverse acceleration while holding S/Down from stop (m/s^2). Higher = brisker backing up. */
  reverseAccel: 6.5,
  /** Reverse max speed as a fraction of forward top speed. Higher = faster reverse gear. */
  reverseSpeedRatio: 0.42,
  /** Braking deceleration when pressing S/Down while moving forward (m/s^2). Higher = shorter stopping distance. */
  brakeDecel: 18.0,
  /** Rolling deceleration when coasting with no gas/brake (m/s^2). Higher = stops sooner after lifting off W/Up. */
  coastDecel: 2.2,
  /** Speed-proportional drag while coasting (1/s). Higher = sheds high speed faster when releasing gas. */
  coastDrag: 0.22,
  /** Speed deadzone below which coasting snaps to full stop (m/s). Higher = cleaner stop, less creep. */
  stopSpeedEpsilon: 0.04,
  /** Airborne lateral damping before the flight multiplier (1/s). Higher = sharper tracking; lower = looser slide. */
  lateralGrip: 15,
  /** Speed below which steering yaw is disabled so the chair cannot spin in place (m/s). */
  steerMinSpeed: 0.15,
  /** Speed at which low-speed steering reaches full authority (m/s). Lower = twitchier off the line. */
  steerRampSpeed: 3.0,
  /** Peak steering yaw rate at medium speed (rad/s). Higher = sharper mid-speed cornering. */
  steerRateMax: 1.85,
  /** High-speed steering yaw rate (rad/s). Higher = livelier at top speed; lower = more planted. */
  steerRateHigh: 1.35,
  /** Speed at which steering finishes tapering down to steerRateHigh (m/s). */
  steerHighSpeed: 10.5,
  /** Smoothing rate for yaw angular velocity toward target steer rate (1/s). Higher = more immediate turn-in. */
  yawResponse: 19,
  yawBrake: 40,
  releaseAlign: 5.5,
  assistAngle: 0.70,
  maxTurnRadius: 5.6,
  peakYawRate: 2.15,
  highSpeedFollow: 0.75,
  driftReleaseAlign: 1.4,
  /** Gentle self-aligning rate toward track tangent while airborne or kite-towed (1/s). */
  alignRate: 5.5,
  /** Gentle track-tangent auto-alignment factor applied on road corners to prevent unwanted wall nose-in. */
  roadCurveFollow: 0.48,
} as const

export type RaceDriveTuning = { readonly [K in keyof typeof RACE_DRIVE_TUNING]: number }
export type DrivePreset = 1 | 2 | 3

// Per-race selection, read at the start of each local physics tick.
export const DRIVE_PRESETS = {
  1: {
    ...RACE_DRIVE_TUNING, steerRateMax: 2.35, steerRateHigh: 2.05, maxTurnRadius: 4.1,
    peakYawRate: 2.7, yawResponse: 25, yawBrake: 50, releaseAlign: 8,
    roadCurveFollow: 0.68, highSpeedFollow: 0.82, speedScale: 1, slipScale: 0, driftTurnScale: 1,
  },
  2: { ...RACE_DRIVE_TUNING, speedScale: 1, slipScale: 1, driftTurnScale: 1 },
  3: {
    ...RACE_DRIVE_TUNING, speedScale: 1.22, accelLow: 17, accelMin: 2.6,
    steerRateMax: 1.7, steerRateHigh: 1.23, maxTurnRadius: 7.3, peakYawRate: 2,
    roadCurveFollow: 0.32, highSpeedFollow: 0.62, releaseAlign: 4.5, slipScale: 1.15, driftTurnScale: 1.4,
  },
} as const

export type FreeDriveState = {
  /** Progress distance along the track centerline (m). */
  total: number
  /** Lateral offset from track centerline (m; + is left in right-handed coords). */
  lat: number
  /** Signed forward speed along the car's nose (m/s; negative = reversing). */
  speed: number
  /** Car heading angle relative to the track tangent (rad; + turns left). */
  heading: number
  /** Current angular yaw velocity (rad/s). */
  yawRate: number
  /** Velocity component along the track tangent (m/s). */
  velS: number
  /** Velocity component along +lat (m/s). */
  velLat: number
}

export type FreeDriveInput = {
  /** Steering input in [-1, 1] (+1 = left, -1 = right, matching driftLat / onlineRaceLat). */
  steer: number
  /** Forward throttle in [0, 1]. */
  throttle: number
  /** Brake / reverse in [0, 1]. */
  brake: number
  /** Target forward max speed from computeTopSpeed (m/s). */
  maxSpeed: number
  /** Frame step (s). */
  dt: number
  /** Change in track tangent yaw over this step (rad). */
  trackTurn: number
  /** Lateral road half-width (m). */
  halfWidth: number
  /** Multiplier applied to forward distance delta (e.g. seabed shortcut 1.24). */
  distanceScale?: number
  /** True while airborne over the kite gap or towed by a kite. */
  airborne?: boolean
  /** True when stuck on the rail (classic edge mode). */
  stuck?: boolean
  /** True when actively sliding in a manual drift (after entry hop lands). */
  driftActive?: boolean
  /** Locked drift direction (+1 = left, -1 = right) while sliding. */
  driftSign?: number
  /** True while a mini-turbo boost is active; applies real forward thrust even if throttle is released. */
  turboBoost?: boolean
  /** Optional custom tuning override. */
  preset?: DrivePreset
  tuning?: RaceDriveTuning
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

/**
 * Steering yaw-rate magnitude (rad/s) for a given forward speed magnitude.
 * Zero below steerMinSpeed, responsive at medium speed, planted at high speed.
 */
export function steerRateForSpeed(absSpeed: number, tuning: RaceDriveTuning = RACE_DRIVE_TUNING): number {
  if (absSpeed <= tuning.steerMinSpeed) return 0
  const ramp = clamp((absSpeed - tuning.steerMinSpeed) / Math.max(0.01, tuning.steerRampSpeed - tuning.steerMinSpeed), 0, 1)
  const highT = clamp((absSpeed - tuning.steerRampSpeed) / Math.max(0.01, tuning.steerHighSpeed - tuning.steerRampSpeed), 0, 1)
  // Smoothstep for planted transition into high speed.
  const smoothHigh = highT * highT * (3 - 2 * highT)
  const maxRate = tuning.steerRateMax + (tuning.steerRateHigh - tuning.steerRateMax) * smoothHigh
  return ramp * maxRate
}

/** Rebase both vectors once after advancing along the road. Only assist forward travel near the tangent. */
export function applyRoadTurn(state: FreeDriveState, turn: number, t: RaceDriveTuning = RACE_DRIVE_TUNING) {
  if (!turn) return
  const weight = state.speed > 0 ? clamp((t.assistAngle - Math.abs(state.heading)) / 0.25, 0, 1) : 0
  const fast = clamp((state.speed - 14) / 10, 0, 1)
  const assist = t.roadCurveFollow + fast * (t.highSpeedFollow - t.roadCurveFollow)
  const delta = -turn * (1 - weight * assist)
  const c = Math.cos(delta), s = Math.sin(delta)
  const oldS = state.velS
  state.heading = turnDelta(0, state.heading + delta)
  state.velS = oldS * c - state.velLat * s
  state.velLat = oldS * s + state.velLat * c
}

/**
 * Pure, zero-allocation free-driving step on the road surface.
 * Only drift and flight retain lateral slip on an unobstructed road.
 * Updates `state` in place and returns nothing.
 */
export function stepFreeDrive(state: FreeDriveState, input: FreeDriveInput): void {
  const preset = DRIVE_PRESETS[input.preset ?? 2]
  const t = input.tuning ?? preset
  const dt = Math.max(0, Math.min(0.05, input.dt))
  if (dt <= 0) return

  const steer = Number.isFinite(input.steer) ? clamp(input.steer, -1, 1) : 0
  const throttle = Number.isFinite(input.throttle) ? clamp(input.throttle, 0, 1) : 0
  const brake = Number.isFinite(input.brake) ? clamp(input.brake, 0, 1) : 0
  const maxSpeed = Math.max(0, Number.isFinite(input.maxSpeed) ? input.maxSpeed * preset.speedScale : 0)
  const distScale = input.distanceScale ?? 1

  if (input.stuck) {
    state.speed = 0
    state.velS = 0
    state.velLat = 0
    state.yawRate = 0
    // Still allow small heading lean so player sees inward escape direction.
    state.heading += (-state.heading) * Math.min(1, dt * 6)
    return
  }

  if (input.airborne) {
    // Keep airborne/kite-tow segments safe and forward-oriented.
    state.heading += (-state.heading) * Math.min(1, dt * t.alignRate)
    state.yawRate = 0
    const cosH = Math.cos(state.heading)
    const sinH = Math.sin(state.heading)
    let vFwd = state.velS * cosH + state.velLat * sinH
    let vSide = -state.velS * sinH + state.velLat * cosH
    vFwd += (maxSpeed - vFwd) * Math.min(1, dt * 3.4)
    vSide *= Math.exp(-t.lateralGrip * 1.5 * dt)
    state.velS = vFwd * cosH - vSide * sinH
    state.velLat = vFwd * sinH + vSide * cosH
    state.speed = vFwd
    state.lat *= Math.max(0, 1 - dt * 4)
  } else {
    // Step 1: update yaw steering using previous forward speed (reverse flips sign).
    const prevSpeed = state.speed
    const wallAssist = Math.abs(state.lat) >= input.halfWidth - 0.03 && (throttle > 0 || brake > 0)
    const rateMag = Math.max(Math.min(t.peakYawRate, Math.abs(prevSpeed) / t.maxTurnRadius), steerRateForSpeed(Math.abs(prevSpeed), t), wallAssist ? RACE_CONTACT_TUNING.railEscapeYawRate : 0)
    const dirSign = prevSpeed < -0.05 || (Math.abs(prevSpeed) <= t.steerMinSpeed && brake > 0 && throttle === 0) ? -1 : 1
    const drifting = Boolean(input.driftActive) && (input.driftSign ?? 0) !== 0 && prevSpeed > 0.2
    let targetYawRate: number
    if (drifting) {
      const driftSign = input.driftSign ?? 0
      const angle = state.heading * driftSign
      const biasFade = angle > RACE_DRIFT_TUNING.driftBiasFadeStartRad
        ? Math.max(0, 1 - (angle - RACE_DRIFT_TUNING.driftBiasFadeStartRad) / RACE_DRIFT_TUNING.driftBiasFadeSpanRad)
        : 1
      const sameDir = steer * driftSign > 0
      const steerFade = sameDir && angle > RACE_DRIFT_TUNING.driftSteerFadeStartRad
        ? Math.max(0, 1 - (angle - RACE_DRIFT_TUNING.driftSteerFadeStartRad) / RACE_DRIFT_TUNING.driftSteerFadeSpanRad)
        : 1
      targetYawRate = steer * rateMag * RACE_DRIFT_TUNING.driftYawMult * preset.driftTurnScale * steerFade + driftSign * RACE_DRIFT_TUNING.driftYawBaseBias * biasFade
    } else {
      targetYawRate = steer * rateMag * dirSign
    }
    // Integrate the exponential response over the tick, including the 50 ms server step.
    const releasing = steer === 0 && !drifting
    const response = releasing || state.yawRate * targetYawRate < 0 ? t.yawBrake : t.yawResponse
    const change = (targetYawRate - state.yawRate) * -Math.expm1(-dt * response)
    state.yawRate += change
    if (Math.abs(state.yawRate) < 0.001 && !targetYawRate) state.yawRate = 0
    applyRoadTurn(state, input.trackTurn, t)
    const oldHeading = state.heading
    state.heading = turnDelta(0, oldHeading + targetYawRate * dt - change / response)
    if (prevSpeed > t.steerMinSpeed && !steer && !wallAssist) {
      const weight = clamp((t.assistAngle - Math.abs(oldHeading)) / 0.25, 0, 1)
      state.heading *= Math.exp(-(drifting ? t.driftReleaseAlign : t.releaseAlign * Math.max(1, prevSpeed / 11)) * weight * dt)
    }

    // Rolling tires redirect forward momentum. Only a drift keeps the old travel direction.
    const cosH = Math.cos(state.heading)
    const sinH = Math.sin(state.heading)
    const sliding = drifting && preset.slipScale > 0
    const forwardAxis = sliding ? state.heading : oldHeading
    let vFwd = state.velS * Math.cos(forwardAxis) + state.velLat * Math.sin(forwardAxis)
    let vSide = sliding ? -state.velS * sinH + state.velLat * cosH : 0

    // Step 3: longitudinal throttle / turbo thrust / brake / reverse / coast model.
    if (brake > 0) {
      if (vFwd > t.stopSpeedEpsilon) {
        // Braking from forward motion.
        vFwd = Math.max(0, vFwd - t.brakeDecel * brake * dt)
      } else {
        // Reversing from stop (or already moving backward).
        const maxRev = maxSpeed > 0 ? maxSpeed * t.reverseSpeedRatio : 3.8
        vFwd = Math.max(-maxRev, vFwd - t.reverseAccel * brake * dt)
      }
    } else if (input.turboBoost && vFwd >= -t.stopSpeedEpsilon) {
      // Mini-turbo applies real forward thrust even when throttle is released.
      if (vFwd < maxSpeed) {
        const thrust = Math.max(RACE_DRIFT_TUNING.turboThrustAccel, t.accelMin)
        vFwd = Math.min(maxSpeed, vFwd + thrust * dt)
      }
    } else if (throttle > 0) {
      if (vFwd < -t.stopSpeedEpsilon) {
        // Pressing gas while reversing brakes to zero first.
        vFwd = Math.min(0, vFwd + t.brakeDecel * throttle * dt)
      } else if (vFwd < maxSpeed) {
        const ratio = maxSpeed > 0 ? clamp(vFwd / maxSpeed, 0, 1) : 1
        const accel = t.accelMin + (t.accelLow - t.accelMin) * Math.pow(1 - ratio, t.accelCurve)
        vFwd = Math.min(maxSpeed, vFwd + accel * throttle * dt)
      } else {
        // Above nominal max (e.g. boost just ended or downhill): bleed smoothly back.
        const decel = t.coastDecel + t.coastDrag * (vFwd - maxSpeed)
        vFwd = Math.max(maxSpeed, vFwd - decel * dt)
      }
    } else {
      // Coasting to a stop.
      const absV = Math.abs(vFwd)
      if (absV <= t.stopSpeedEpsilon) {
        vFwd = 0
      } else {
        const decel = t.coastDecel + t.coastDrag * absV
        const nextAbs = Math.max(0, absV - decel * dt)
        vFwd = nextAbs <= t.stopSpeedEpsilon ? 0 : Math.sign(vFwd) * nextAbs
      }
    }

    // Step 4: lateral tire grip damps side-slip (lower grip while drifting preserves old inertia).
    if (sliding) vSide *= Math.exp(-RACE_DRIFT_TUNING.driftLateralGrip * dt / preset.slipScale)
    if (Math.abs(vSide) < 0.005) vSide = 0

    // Step 5: recombine car-local velocity back into track-local (velS, velLat).
    state.velS = vFwd * cosH - vSide * sinH
    state.velLat = vFwd * sinH + vSide * cosH
    state.speed = vFwd
  }

  // Give an inward steering command traction at the barrier, even from rest.
  const railSide = state.lat < 0 ? -1 : 1
  const motionSign = state.speed < -0.05 || (Math.abs(state.speed) <= t.steerMinSpeed && brake > 0 && throttle === 0) ? -1 : 1
  if (!input.airborne && Math.abs(state.lat) >= input.halfWidth - 0.18 && (throttle > 0 || brake > 0) &&
    railSide * Math.cos(state.heading) * steer * motionSign < -0.01) {
    state.velLat -= railSide * Math.abs(steer) * RACE_CONTACT_TUNING.railEscapeAccel * dt
  }
  // Integrate position along track centerline and lateral offset (free reverse allowed).
  state.total += state.velS * distScale * dt

  let nextLat = state.lat + state.velLat * dt
  let scraping = false
  if (nextLat > input.halfWidth) {
    nextLat = input.halfWidth
    if (state.velLat > 0) { state.velLat = 0; scraping = true }
  } else if (nextLat < -input.halfWidth) {
    nextLat = -input.halfWidth
    if (state.velLat < 0) { state.velLat = 0; scraping = true }
  }
  if (scraping) {
    state.velS *= Math.exp(-RACE_CONTACT_TUNING.railFrictionPerSec * dt)
    // Keep the nose free when input turns velocity inward; otherwise ease
    // outward-facing wheels along the rail so a glancing hit cannot wedge them.
    const side = nextLat > 0 ? 1 : -1
    const driveSign = state.speed < -0.05 ? -1 : 1
    const steeringInward = side * Math.cos(state.heading) * steer * driveSign < -0.01
    if (!steeringInward && state.speed > 0.25 && side * Math.sin(state.heading) > 0.12) {
      const target = Math.cos(state.heading) >= 0 ? side * 0.12 : side * (Math.PI - 0.12)
      const delta = turnDelta(state.heading, target)
      state.heading = turnDelta(0, state.heading + Math.sign(delta) * Math.min(Math.abs(delta), dt * 2.5))
    }
  }
  state.lat = nextLat
}

/**
 * Centralized arcade chase-camera parameters for Wheelchair Race (step 2/6).
 * Pure numbers with units documented so client camera and HUD speed lines stay in sync.
 */
export const RACE_CAMERA_TUNING = {
  /** Base yaw-follow damping rate (1/s) for FPS-independent chase heading. Higher = tighter lock behind nose. */
  yawFollowRate: 13.0,
  yawRoadBlend: 0.32,
  /** Higher yaw-follow rate (1/s) when turning rapidly or reversing so 360° spins stay readable. */
  yawFollowRateFast: 19.0,
  /** Heading delta vs track chord (rad) where subtle track look-ahead begins fading out. */
  yawLookAheadFadeStart: 0.7,
  /** Heading delta (rad) past which track look-ahead is 0 so U-turns/360° follow the car directly. */
  yawLookAheadFadeEnd: 1.55,
  /** Forward speed (m/s) where speed-based chase lag begins pulling the camera back. */
  lagSpeedStart: 0.8,
  /** Forward speed (m/s) where speed-based chase lag reaches max pull-back. */
  lagSpeedFull: 11.5,
  /** Max pull-back distance (m) at full cruise speed (non-boost). */
  lagBackMax: 0.65,
  /** Extra pull-back distance (m) while boost is active (shared by step 3 drift boost). */
  lagBoostBack: 0.55,
  /** Pull-back distance per m/s^2 of positive forward acceleration (m / (m/s^2)). */
  lagAccelGain: 0.045,
  /** Cap on acceleration-driven lag pull-back (m). */
  lagAccelMax: 0.45,
  /** Time constant (s) for camera lagging behind on acceleration / boost. Lower = snappier kick. */
  lagOutTau: 0.14,
  /** Time constant (s) for camera catching back up when accel/speed eases. Lower = faster catch-up. */
  lagReturnTau: 0.36,
  /** Speed (m/s) below which FOV stays at the standard race FOV. */
  fovSpeedStart: 1.5,
  /** Speed (m/s) where speed-proportional FOV widening reaches fovSpeedMax. */
  fovSpeedFull: 12.5,
  /** Max FOV widening from normal speed (rad). */
  fovSpeedMax: 0.055,
  /** Extra FOV widening while boost is active (rad). */
  fovBoostMax: 0.075,
  /** Hard cap on total FOV widening added above base race FOV (rad). */
  fovExtraCap: 0.12,
  /** Slope pitch (rad) where FOV widening starts fading out. */
  slopePitchFadeStart: 0.08,
  /** Slope pitch (rad) where FOV widening reaches 0 to prevent fish-eye on steep crests/drops. */
  slopePitchFadeEnd: 0.2,
  /** Time constant (s) for FOV opening smoothly during acceleration/boost. */
  fovOpenTau: 0.15,
  /** Time constant (s) for FOV closing smoothly when slowing down or ending boost. */
  fovCloseTau: 0.30,
  /** Camera roll gain from steering yaw rate (rad / (rad/s)) at full speed. */
  turnRollGain: 0.032,
  /** Max additional camera roll from turning (rad, ~3.4°). */
  turnRollMax: 0.04,
  /** FPS-independent damping rate (1/s) for camera roll smoothing. */
  rollRate: 8.0,
  /** Duration of micro-shake pulse on turbo start or tailwind pad hit (s). */
  shakeDurationSec: 0.20,
  /** Max camera lateral/vertical offset during turbo-start micro-shake (m). */
  shakePosBoost: 0.06,
  /** Max camera lateral/vertical offset during tailwind-pad micro-shake (m). */
  shakePosPad: 0.095,
  /** Max camera roll jitter during micro-shake (rad). */
  shakeRollAmp: 0.012,
  /** Dominant frequency of micro-shake oscillation (Hz). */
  shakeFreqHz: 26,
  /** Speed (m/s) where corner speed lines begin fading in (non-boost). */
  speedLineStart: 7.5,
  /** Speed (m/s) where non-boost corner speed lines reach cruise max. */
  speedLineFull: 11.5,
  /** Max opacity strength (0..1) for non-boost high-speed corner lines. */
  speedLineCruiseMax: 0.55,
  /** Minimum corner speed-line strength (0..1) while boost is active. */
  speedLineBoostMin: 0.72,
} as const

export type RaceCameraTuning = typeof RACE_CAMERA_TUNING

/** FPS-independent exponential damping using rate (1/s). */
export function dampExp(current: number, target: number, dt: number, rate: number): number {
  const safeDt = Math.max(0, dt)
  if (safeDt <= 0 || rate <= 0) return current
  const alpha = 1 - Math.exp(-safeDt * rate)
  const next = current + (target - current) * alpha
  return Math.abs(target - next) < 1e-4 ? target : next
}

/** FPS-independent exponential damping using time constant tau (s). */
export function dampTau(current: number, target: number, dt: number, tau: number): number {
  const safeDt = Math.max(0, dt)
  if (safeDt <= 0) return current
  if (tau <= 0) return target
  const alpha = 1 - Math.exp(-safeDt / tau)
  const next = current + (target - current) * alpha
  return Math.abs(target - next) < 1e-4 ? target : next
}

/** Weight [0, 1] for track-chord look-ahead; fades to 0 during sharp turns / 180° / 360° spins. */
export function trackLookAheadWeight(absDeltaRad: number, tuning: RaceCameraTuning = RACE_CAMERA_TUNING): number {
  if (absDeltaRad <= tuning.yawLookAheadFadeStart) return 1
  if (absDeltaRad >= tuning.yawLookAheadFadeEnd) return 0
  const t = (absDeltaRad - tuning.yawLookAheadFadeStart) / Math.max(0.01, tuning.yawLookAheadFadeEnd - tuning.yawLookAheadFadeStart)
  return 1 - t * t * (3 - 2 * t)
}

/** Target FOV widening (rad) proportional to speed and boost, softened on steep slopes. */
export function computeArcadeFovExtra(
  absSpeed: number,
  boosting: boolean,
  pitchRad: number,
  rear: boolean,
  reduced: boolean,
  tuning: RaceCameraTuning = RACE_CAMERA_TUNING,
): number {
  if (reduced || rear) return 0
  const absPitch = Math.abs(pitchRad)
  let slopeWeight = 1
  if (absPitch > tuning.slopePitchFadeStart) {
    if (absPitch >= tuning.slopePitchFadeEnd) slopeWeight = 0
    else {
      const p = (absPitch - tuning.slopePitchFadeStart) / Math.max(0.01, tuning.slopePitchFadeEnd - tuning.slopePitchFadeStart)
      slopeWeight = 1 - p * p * (3 - 2 * p)
    }
  }
  const speedT = clamp((absSpeed - tuning.fovSpeedStart) / Math.max(0.01, tuning.fovSpeedFull - tuning.fovSpeedStart), 0, 1)
  const smoothSpeed = speedT * speedT * (3 - 2 * speedT)
  const raw = smoothSpeed * tuning.fovSpeedMax + (boosting ? tuning.fovBoostMax : 0)
  return clamp(raw * slopeWeight, 0, tuning.fovExtraCap)
}

/** Target chase-camera lag distance (m) behind the car from speed, acceleration, and boost. */
export function computeArcadeCameraLag(
  speed: number,
  accel: number,
  boosting: boolean,
  rear: boolean,
  reduced: boolean,
  tuning: RaceCameraTuning = RACE_CAMERA_TUNING,
): number {
  if (reduced || rear) return 0
  const absSpeed = Math.abs(speed)
  const speedT = clamp((absSpeed - tuning.lagSpeedStart) / Math.max(0.01, tuning.lagSpeedFull - tuning.lagSpeedStart), 0, 1)
  const accelLag = accel > 0 ? clamp(accel * tuning.lagAccelGain, 0, tuning.lagAccelMax) : 0
  return speedT * tuning.lagBackMax + accelLag + (boosting ? tuning.lagBoostBack : 0)
}

/** Target subtle camera roll (rad) combining drift carve lean and speed-scaled steering yaw rate. */
export function computeArcadeTurnRoll(
  yawRate: number,
  absSpeed: number,
  carveLean: number,
  rear: boolean,
  reduced: boolean,
  tuning: RaceCameraTuning = RACE_CAMERA_TUNING,
): number {
  if (reduced || rear) return 0
  const speedT = clamp(absSpeed / 6.0, 0, 1)
  const turnRoll = clamp(yawRate * speedT * tuning.turnRollGain, -tuning.turnRollMax, tuning.turnRollMax)
  return carveLean + turnRoll
}

/** Zero-allocation micro-shake sampler writing offsets into `out`. */
export function sampleMicroShakeInto(
  out: { x: number; y: number; roll: number },
  remainingSec: number,
  posAmp: number,
  reduced: boolean,
  tuning: RaceCameraTuning = RACE_CAMERA_TUNING,
): void {
  if (reduced || remainingSec <= 0 || posAmp <= 0) {
    out.x = 0
    out.y = 0
    out.roll = 0
    return
  }
  const dur = Math.max(0.01, tuning.shakeDurationSec)
  const u = clamp(remainingSec / dur, 0, 1)
  const env = u * u
  const phase = (dur - remainingSec) * tuning.shakeFreqHz * Math.PI * 2
  out.x = Math.sin(phase) * posAmp * env
  out.y = Math.cos(phase * 1.37) * posAmp * 0.72 * env
  out.roll = Math.sin(phase * 0.83) * tuning.shakeRollAmp * env
}

/** Corner speed-line opacity intensity in [0, 1]; 0 when reduced motion or slow. */
export function computeSpeedLineIntensity(
  absSpeed: number,
  boosting: boolean,
  reduced: boolean,
  tuning: RaceCameraTuning = RACE_CAMERA_TUNING,
): number {
  if (reduced) return 0
  const speedT = clamp((absSpeed - tuning.speedLineStart) / Math.max(0.01, tuning.speedLineFull - tuning.speedLineStart), 0, 1)
  const cruise = speedT * tuning.speedLineCruiseMax
  if (!boosting) return cruise
  return Math.max(cruise, tuning.speedLineBoostMin + speedT * (1 - tuning.speedLineBoostMin))
}

/**
 * Centralized manual drift & mini-turbo tuning for Wheelchair Race (step 3/6).
 * Pure numbers shared by local client, online server simulation, and tests.
 */
export const RACE_DRIFT_TUNING = {
  /** Minimum forward speed (m/s) required to start a manual drift. Lower = easier at slow pace. */
  minSpeed: 5.0,
  /** Speed fraction below minSpeed at which an active slide cancels cleanly without turbo. */
  cancelSpeedRatio: 0.7,
  /** Minimum |steer| input required to initiate a manual drift on fresh press. */
  steerThreshold: 0.35,
  /** Duration of the single entry hop (s) before lateral slide & charging begin. */
  hopDurationSec: 0.14,
  /** Peak vertical lift of the entry hop (m). Higher = bouncier hop cue. */
  hopHeightM: 0.24,
  /** Charge time after landing (s) for Tier 1 (blue sparks, +25% turbo). */
  tier1Sec: 0.4,
  /** Charge time after landing (s) for Tier 2 (orange sparks, +45% turbo). */
  tier2Sec: 1.2,
  /** Mini-turbo duration on release for Tier 1 and Tier 2 (ms). */
  boostDurationMs: 1500,
  /** Speed multiplier during Tier 1 mini-turbo (+25%). */
  tier1SpeedMult: 1.25,
  /** Speed multiplier during Tier 2 mini-turbo (+45%). */
  tier2SpeedMult: 1.45,
  /** Forward thrust acceleration applied during mini-turbo even when throttle is released (m/s^2). */
  turboThrustAccel: 15.0,
  /** Lateral tire grip while actively sliding (1/s). Lower = preserves more old heading inertia. */
  driftLateralGrip: 4.5,
  /** Steering yaw multiplier while actively sliding. Higher = sharper corner nose-in. */
  driftYawMult: 1.05,
  /** Gentle locked-direction yaw bias while sliding so the chair holds its arc (rad/s). */
  driftYawBaseBias: 0.14,
  /** Slip angle (rad) where inward bias begins tapering so neutral-steer slides stay inside the road. */
  driftBiasFadeStartRad: 0.13,
  /** Angular span (rad) over which inward bias fades to zero. */
  driftBiasFadeSpanRad: 0.18,
  /** Slip angle (rad) where same-direction steering tapers so holding steer never spins out. */
  driftSteerFadeStartRad: 0.42,
  /** Angular span (rad) over which same-direction steering fades to zero. */
  driftSteerFadeSpanRad: 0.35,
} as const

export type RaceDriftTuning = typeof RACE_DRIFT_TUNING

export type ManualDriftPhase = 'none' | 'hop' | 'slide'

export type ManualDriftState = {
  phase: ManualDriftPhase
  /** True only during active slide (after entry hop lands). */
  active: boolean
  /** Locked slide direction (+1 = left, -1 = right). */
  sign: number
  /** Elapsed time inside the entry hop (s). */
  hopTimer: number
  /** Current vertical hop lift (m). */
  hopLift: number
  /** Elapsed charge time since sliding began (s). */
  chargeTime: number
  /** Current charge tier: 0 = smoke, 1 = blue, 2 = orange. */
  level: 0 | 1 | 2
  /** Previous frame button state to prevent spamming while held. */
  heldPrev: boolean
}

export function createManualDriftState(): ManualDriftState {
  return {
    phase: 'none',
    active: false,
    sign: 0,
    hopTimer: 0,
    hopLift: 0,
    chargeTime: 0,
    level: 0,
    heldPrev: false,
  }
}

export function resetManualDriftState(state: ManualDriftState): void {
  state.phase = 'none'
  state.active = false
  state.sign = 0
  state.hopTimer = 0
  state.hopLift = 0
  state.chargeTime = 0
  state.level = 0
  state.heldPrev = false
}

export function driftTurboMultiplier(level: number, tuning: RaceDriftTuning = RACE_DRIFT_TUNING): number {
  if (level >= 2) return tuning.tier2SpeedMult
  if (level === 1) return tuning.tier1SpeedMult
  return 1
}

export type ManualDriftInput = {
  driftHeld: boolean
  steer: number
  speed: number
  dt: number
  onEdge: boolean
  hitRock: boolean
  airborne?: boolean
  steadyHands?: boolean
  tuning?: RaceDriftTuning
}

export type ManualDriftResult = {
  startedHop: boolean
  landedSlide: boolean
  boostMs: number
  releasedLevel: 0 | 1 | 2
  canceled: boolean
}

/**
 * Pure manual drift state machine (hop once -> slide & charge -> release mini-turbo).
 * Charging starts strictly after the entry hop lands; holding cannot re-trigger spam.
 */
export function stepManualDrift(state: ManualDriftState, input: ManualDriftInput): ManualDriftResult {
  const t = input.tuning ?? RACE_DRIFT_TUNING
  const dt = Math.max(0, Math.min(0.05, input.dt))
  const held = Boolean(input.driftHeld)
  const freshPress = held && !state.heldPrev
  state.heldPrev = held

  const invalid = Boolean(input.steadyHands) || input.onEdge || input.hitRock || Boolean(input.airborne)

  // Cancel cleanly without turbo on rock hit, rumble rail, airborne, steadyHands, or stall.
  if (invalid || (state.phase !== 'none' && input.speed < t.minSpeed * t.cancelSpeedRatio)) {
    const canceled = state.phase !== 'none'
    state.phase = 'none'
    state.active = false
    state.sign = 0
    state.hopTimer = 0
    state.hopLift = 0
    state.chargeTime = 0
    state.level = 0
    return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled }
  }

  if (!held) {
    if (state.phase === 'slide') {
      const released = state.level
      const boostMs = released > 0 ? t.boostDurationMs : 0
      state.phase = 'none'
      state.active = false
      state.sign = 0
      state.hopTimer = 0
      state.hopLift = 0
      state.chargeTime = 0
      state.level = 0
      return { startedHop: false, landedSlide: false, boostMs, releasedLevel: released, canceled: false }
    }
    if (state.phase === 'hop') {
      state.phase = 'none'
      state.active = false
      state.sign = 0
      state.hopTimer = 0
      state.hopLift = 0
      state.chargeTime = 0
      state.level = 0
      return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: true }
    }
    return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: false }
  }

  if (state.phase === 'none') {
    if (freshPress && input.speed >= t.minSpeed && Math.abs(input.steer) >= t.steerThreshold) {
      state.phase = 'hop'
      state.active = false
      state.sign = input.steer > 0 ? 1 : -1
      state.hopTimer = 0
      state.hopLift = 0
      state.chargeTime = 0
      state.level = 0
      return { startedHop: true, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: false }
    }
    return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: false }
  }

  if (state.phase === 'hop') {
    state.hopTimer += dt
    if (state.hopTimer >= t.hopDurationSec) {
      state.phase = 'slide'
      state.active = true
      state.hopTimer = t.hopDurationSec
      state.hopLift = 0
      state.chargeTime = 0
      state.level = 0
      return { startedHop: false, landedSlide: true, boostMs: 0, releasedLevel: 0, canceled: false }
    }
    const u = clamp(state.hopTimer / Math.max(0.01, t.hopDurationSec), 0, 1)
    state.hopLift = 4 * t.hopHeightM * u * (1 - u)
    return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: false }
  }

  // phase === 'slide': charge strictly after hop landing.
  state.chargeTime += dt
  state.level = state.chargeTime >= t.tier2Sec ? 2 : state.chargeTime >= t.tier1Sec ? 1 : 0
  state.hopLift = 0
  return { startedHop: false, landedSlide: false, boostMs: 0, releasedLevel: 0, canceled: false }
}

/**
 * Centralized visual-only animation tuning for Wheelchair Race racers & chairs (step 4/6).
 * Never affects collision, steering physics, or scoring; zeroed cleanly when reducedMotion is true.
 */
export const RACE_ANIM_TUNING = {
  /** Speed (m/s) where speed-scaled turn lean reaches full amplitude. Higher = gentler lean at slow speed. */
  leanSpeedFull: 6.0,
  /** Chassis roll gain from yaw rate (rad per rad/s). Higher = deeper frame lean on turns. */
  chassisTurnLeanGain: 0.095,
  /** Maximum chassis roll angle from normal turning (rad). */
  chassisTurnLeanMax: 0.11,
  /** Extra chassis roll angle while actively drifting (rad). Higher = stronger drift lean. */
  chassisDriftLeanRad: 0.12,
  /** Maximum combined chassis roll angle (rad) so turn + drift never stack excessively. */
  chassisLeanCap: 0.19,
  /** Rider torso lean gain from yaw rate during normal (non-drift) turns (rad per rad/s). */
  riderTurnLeanGain: 0.14,
  /** Maximum rider torso lean angle from normal turning (rad). */
  riderTurnLeanMax: 0.16,
  /** Time constant (s) for smoothing chassis and rider turn lean. Lower = snappier response. */
  leanTauSec: 0.09,
  /** Maximum visual front-wheel steering yaw angle (rad, ~22 deg). Higher = sharper caster turn. */
  frontWheelMaxSteerRad: 0.38,
  /** Yaw-rate normalization scale (rad/s) for mapping opponent/bot yawRate to front wheel steer. */
  frontWheelYawRateRef: 1.0,
  /** Time constant (s) for front wheel steering angle smoothing. Lower = snappier steering visual. */
  frontWheelTauSec: 0.06,
  /** Duration of elastic squash-bounce after landing from a manual drift hop (s). */
  landingHopBounceSec: 0.24,
  /** Peak vertical compression fraction for hop landing bounce. Higher = bouncier. */
  landingHopBounceAmp: 0.08,
  /** Duration of elastic squash-bounce after landing from a ramp/gap flight (s). */
  landingRampBounceSec: 0.32,
  /** Peak vertical compression fraction for ramp/gap landing bounce. */
  landingRampBounceAmp: 0.12,
  /** Oscillation cycles inside a landing bounce envelope. */
  landingBounceCycles: 1.5,
  /** Duration of squash/stretch recoil pulse when boost starts (s). */
  boostPunchSec: 0.26,
  /** Peak vertical stretch fraction at boost start (volume-preserving X/Z compresses slightly). */
  boostPunchStretchY: 0.085,
  /** Subtle backward pitch kick (rad) at boost start. */
  boostPunchPitchRad: 0.055,
  /** Hard clamp range for combined visual scale Y multiplier around 1.0. */
  scaleMinY: 0.86,
  scaleMaxY: 1.12,
} as const

export type RaceAnimTuning = typeof RACE_ANIM_TUNING

export type RacerAnimState = {
  chassisRoll: number
  riderTurnLean: number
  frontSteer: number
  prevHopActive: boolean
  prevAirborne: boolean
  prevBoost: boolean
  bounceTimer: number
  bounceDuration: number
  bounceAmp: number
  boostPunchTimer: number
  scaleXZ: number
  scaleY: number
  pitchKick: number
  pickupTimer: number
  pickupVisible: boolean
  prevPickupSeq: number
}

export type RacerAnimInput = {
  speed: number
  yawRate: number
  steerHint?: number
  driftActive: boolean
  driftSign: number
  hopActive: boolean
  airborne: boolean
  boosting: boolean
  racing: boolean
  dt: number
  reducedMotion: boolean
  pickupSeq?: number
  tuning?: RaceAnimTuning
}

export function createRacerAnimState(): RacerAnimState {
  return {
    chassisRoll: 0,
    riderTurnLean: 0,
    frontSteer: 0,
    prevHopActive: false,
    prevAirborne: false,
    prevBoost: false,
    bounceTimer: 0,
    bounceDuration: 0,
    bounceAmp: 0,
    boostPunchTimer: 0,
    scaleXZ: 1,
    scaleY: 1,
    pitchKick: 0,
    pickupTimer: 0, pickupVisible: false, prevPickupSeq: 0,
  }
}

export function resetRacerAnimState(state: RacerAnimState): void {
  state.chassisRoll = 0
  state.riderTurnLean = 0
  state.frontSteer = 0
  state.prevHopActive = false
  state.prevAirborne = false
  state.prevBoost = false
  state.bounceTimer = 0
  state.bounceDuration = 0
  state.bounceAmp = 0
  state.boostPunchTimer = 0
  state.scaleXZ = 1
  state.scaleY = 1
  state.pitchKick = 0
  state.pickupTimer = 0
  state.pickupVisible = false
  state.prevPickupSeq = 0
}

/** Pure visual-only racer & chair animation stepper (zero allocations). */
export function stepRacerAnim(state: RacerAnimState, input: RacerAnimInput): void {
  const t = input.tuning ?? RACE_ANIM_TUNING
  const dt = Math.max(0, Math.min(0.05, input.dt))

  const landedRamp = state.prevAirborne && !input.airborne
  const landedHop = state.prevHopActive && !input.hopActive
  const boostStarted = !state.prevBoost && input.boosting && input.racing
  state.prevAirborne = input.airborne
  state.prevHopActive = input.hopActive
  state.prevBoost = input.boosting
  const pickupSeq = input.pickupSeq ?? 0
  const pickupStarted = pickupSeq > state.prevPickupSeq
  state.prevPickupSeq = pickupSeq

  if (input.reducedMotion || !input.racing) {
    state.chassisRoll = 0
    state.riderTurnLean = 0
    state.frontSteer = 0
    state.bounceTimer = 0
    state.bounceDuration = 0
    state.bounceAmp = 0
    state.boostPunchTimer = 0
    state.scaleXZ = 1
    state.scaleY = 1
    state.pitchKick = 0
    state.pickupTimer = 0
    state.pickupVisible = false
    return
  }

  if (pickupStarted) state.pickupTimer = RACE_CONTACT_TUNING.pickupPulseSec

  // Single bounce trigger on landing edge (never repeats while grounded).
  if (landedRamp) {
    state.bounceDuration = t.landingRampBounceSec
    state.bounceTimer = t.landingRampBounceSec
    state.bounceAmp = t.landingRampBounceAmp
  } else if (landedHop) {
    state.bounceDuration = t.landingHopBounceSec
    state.bounceTimer = t.landingHopBounceSec
    state.bounceAmp = t.landingHopBounceAmp
  }

  // Single boost-start punch trigger (never stacks across boost frames).
  if (boostStarted) {
    state.boostPunchTimer = t.boostPunchSec
  }

  let bounceOffset = 0
  if (state.bounceTimer > 0 && state.bounceDuration > 0) {
    state.bounceTimer = Math.max(0, state.bounceTimer - dt)
    const u = state.bounceTimer / state.bounceDuration
    const progress = 1 - u
    bounceOffset = -Math.sin(progress * Math.PI * 2 * t.landingBounceCycles) * u * u * state.bounceAmp
    if (state.bounceTimer === 0) {
      state.bounceDuration = 0
      state.bounceAmp = 0
    }
  }

  let boostStretchY = 0
  let pitchKick = 0
  if (state.boostPunchTimer > 0) {
    state.boostPunchTimer = Math.max(0, state.boostPunchTimer - dt)
    const p = 1 - state.boostPunchTimer / t.boostPunchSec
    const env = Math.sin(p * Math.PI) * (1 - p * 0.35)
    boostStretchY = env * t.boostPunchStretchY
    pitchKick = env * t.boostPunchPitchRad
  }

  let pickupScale = 0
  if (state.pickupTimer > 0) {
    state.pickupTimer = Math.max(0, state.pickupTimer - dt)
    pickupScale = RACE_CONTACT_TUNING.pickupPulseScale * Math.sin(Math.PI * (1 - state.pickupTimer / RACE_CONTACT_TUNING.pickupPulseSec))
  }
  state.pickupVisible = pickupScale > Math.abs(bounceOffset + boostStretchY)
  state.scaleY = clamp(1 + (state.pickupVisible ? pickupScale : bounceOffset + boostStretchY), t.scaleMinY, t.scaleMaxY)
  state.scaleXZ = state.pickupVisible ? state.scaleY : clamp(1 - (state.scaleY - 1) * 0.45, 0.94, 1.07)
  state.pitchKick = pitchKick

  const speedT = clamp(Math.abs(input.speed) / t.leanSpeedFull, 0, 1)
  const driftRoll = input.driftActive && input.driftSign !== 0 ? input.driftSign * t.chassisDriftLeanRad : 0
  const targetChassisRoll = clamp(
    clamp(input.yawRate * t.chassisTurnLeanGain * speedT, -t.chassisTurnLeanMax, t.chassisTurnLeanMax) + driftRoll,
    -t.chassisLeanCap,
    t.chassisLeanCap,
  )
  const targetRiderLean = input.driftActive && input.driftSign !== 0
    ? 0
    : clamp(input.yawRate * t.riderTurnLeanGain * speedT, -t.riderTurnLeanMax, t.riderTurnLeanMax)
  state.chassisRoll = dampTau(state.chassisRoll, targetChassisRoll, dt, t.leanTauSec)
  state.riderTurnLean = dampTau(state.riderTurnLean, targetRiderLean, dt, t.leanTauSec)

  const steerNorm = input.steerHint !== undefined
    ? clamp(input.steerHint, -1, 1)
    : clamp(input.yawRate / t.frontWheelYawRateRef, -1, 1)
  state.frontSteer = dampTau(state.frontSteer, steerNorm * t.frontWheelMaxSteerRad, dt, t.frontWheelTauSec)
}
