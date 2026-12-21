// Pure deterministic motion for the Ninja Lead delivery-scooter character.
// No Babylon or DOM imports: tests and future scenes can drive it anywhere.
export type NinjaLeadMode = 'creep' | 'burst' | 'swerve' | 'pause'

export type NinjaLeadMotion = {
  elapsed: number
  modeTime: number
  mode: NinjaLeadMode
  cycle: number
  direction: 1 | -1
  x: number
  z: number
  yaw: number
  speed: number
  moving: boolean
  lean: number
  steer: number
  wheelSpin: number
  signalPulse: number
  signalLeft: boolean
}

// A clear strip on the west side of the outdoor plaza, beside the central spine.
export const ninjaLeadAnchor = { x: -7, z: 29.6 }
export const ninjaLeadLane = { x: -7, z0: 29.6, z1: 33.38, halfWidth: 0.35 }
export const ninjaLeadAnchorYaw = 1.37

const creepSeconds = 2.6
const burstSeconds = 1
const swerveSeconds = 1.2
const pauseSeconds = 1
const cycleSeconds = creepSeconds + burstSeconds + swerveSeconds + pauseSeconds
const creepSpeed = 0.22
const burstSpeed = 2.35
const swerveSpeed = 0.72
const wheelRadius = 0.23

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

export function createNinjaLeadMotion(): NinjaLeadMotion {
  return {
    elapsed: 0,
    modeTime: 0,
    mode: 'creep',
    cycle: 0,
    direction: 1,
    x: ninjaLeadLane.x,
    z: ninjaLeadLane.z0,
    yaw: 0,
    speed: 0,
    moving: false,
    lean: 0,
    steer: 0,
    wheelSpin: 0,
    signalPulse: 0,
    signalLeft: false,
  }
}

function modeDuration(mode: NinjaLeadMode) {
  return mode === 'creep' ? creepSeconds : mode === 'burst' ? burstSeconds : mode === 'swerve' ? swerveSeconds : pauseSeconds
}

function modeSpeed(mode: NinjaLeadMode) {
  return mode === 'creep' ? creepSpeed : mode === 'burst' ? burstSpeed : mode === 'swerve' ? swerveSpeed : 0
}

function advanceMode(state: NinjaLeadMotion) {
  if (state.mode === 'creep') state.mode = 'burst'
  else if (state.mode === 'burst') state.mode = 'swerve'
  else if (state.mode === 'swerve') {
    state.mode = 'pause'
    // Ping-pong here only; the pause straightens the bars before the creep.
    state.direction = state.direction === 1 ? -1 : 1
    state.cycle++
  } else state.mode = 'creep'
  state.modeTime = 0
}

// Mutates the supplied state in place. Safe to call once per rendered frame.
export function stepNinjaLeadMotion(state: NinjaLeadMotion, dt: number, reducedMotion = false) {
  if (!(dt > 0)) dt = 0
  if (reducedMotion) {
    state.elapsed = 0
    state.modeTime = 0
    state.mode = 'pause'
    state.x = ninjaLeadAnchor.x
    state.z = ninjaLeadAnchor.z
    state.yaw = ninjaLeadAnchorYaw
    state.speed = 0
    state.moving = false
    state.lean = 0
    state.steer = 0
    state.signalPulse = 0
    state.signalLeft = false
    return
  }

  state.elapsed += dt
  let remaining = dt
  while (remaining > 1e-9) {
    const duration = modeDuration(state.mode)
    const left = Math.max(0, duration - state.modeTime)
    const step = Math.min(remaining, left)
    const speed = modeSpeed(state.mode)
    state.z = Math.max(ninjaLeadLane.z0, Math.min(ninjaLeadLane.z1,
      state.z + state.direction * speed * step))
    state.wheelSpin += (speed * step) / wheelRadius
    state.modeTime += step
    remaining -= step
    if (state.modeTime >= duration - 1e-9) advanceMode(state)
    else break
  }

  const speed = modeSpeed(state.mode)
  const progress = Math.min(1, state.modeTime / modeDuration(state.mode))
  state.speed = speed
  state.moving = speed > 0.001

  const swerve = state.mode === 'swerve' ? Math.sin(progress * Math.PI * 2) : 0
  state.x = ninjaLeadLane.x + swerve * ninjaLeadLane.halfWidth
  state.yaw = wrapAngle((state.direction === 1 ? 0 : Math.PI) + (state.mode === 'swerve' ? swerve * 0.38 : 0))
  state.lean = (state.mode === 'burst' ? -0.075 : state.mode === 'swerve' ? -swerve * 0.12 : 0) * state.direction
  state.steer = state.mode === 'swerve' ? swerve * 0.5 : 0

  // The rider's tell: a fake left signal on every other swerve.
  state.signalLeft = state.mode === 'swerve' && state.cycle % 2 === 0
  state.signalPulse = state.signalLeft ? 0.55 + 0.45 * Math.sin(state.modeTime * 28) : 0
}
