// Pure deterministic motion for the Vietnamese Village Dog ("Chó Vàng").
// The reference poses come from the artist's studio preview: idle/wag, trot,
// sit, bark, sniff, plus a friendly head turn when the player comes close.
export type VillageDogMode = 'idle' | 'trot' | 'sit' | 'bark' | 'sniff'

export type VillageDogMotion = {
  elapsed: number
  modeTime: number
  mode: VillageDogMode
  x: number
  z: number
  yaw: number
  bodyLift: number
  bodyPitch: number
  bodyRoll: number
  headPitch: number
  headYaw: number
  headRoll: number
  jaw: number
  earL: number
  earR: number
  tailPitch: number
  tailYaw: number
  tailRoll: number
  legFL: number
  legFR: number
  legBL: number
  legBR: number
  shinFL: number
  shinFR: number
  shinBL: number
  shinBR: number
  pawFL: number
  pawFR: number
  pawBL: number
  pawBR: number
  friendly: number
  moving: boolean
}

export const villageDogAnchor = { x: 8.9, z: 30.4 }
export const villageDogAnchorYaw = -Math.PI / 2
export const villageDogFriendlyRadius = 2.8

export const villageDogModeSeconds = {
  idle: 3.2,
  trot: 3,
  sit: 2.4,
  bark: 1.4,
  sniff: 3.2,
} as const
const cycleSeconds = villageDogModeSeconds.idle + villageDogModeSeconds.trot
  + villageDogModeSeconds.sit + villageDogModeSeconds.bark + villageDogModeSeconds.sniff

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

export function createVillageDogMotion(): VillageDogMotion {
  return {
    elapsed: 0,
    modeTime: 0,
    mode: 'idle',
    x: villageDogAnchor.x,
    z: villageDogAnchor.z,
    yaw: villageDogAnchorYaw,
    bodyLift: 0,
    bodyPitch: 0,
    bodyRoll: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    jaw: 0,
    earL: 0,
    earR: 0,
    tailPitch: 0,
    tailYaw: 0,
    tailRoll: 0,
    legFL: 0,
    legFR: 0,
    legBL: 0,
    legBR: 0,
    shinFL: 0,
    shinFR: 0,
    shinBL: 0,
    shinBR: 0,
    pawFL: 0,
    pawFR: 0,
    pawBL: 0,
    pawBR: 0,
    friendly: 0,
    moving: false,
  }
}

// Mutates the supplied state in place. Player coordinates are optional; when
// supplied, a nearby player makes the dog turn its head and wag faster.
export function stepVillageDogMotion(state: VillageDogMotion, dt: number, playerX?: number, playerZ?: number,
  reducedMotion = false) {
  if (!(dt > 0)) dt = 0
  const hasPlayer = playerX !== undefined && playerZ !== undefined
  const distance = hasPlayer ? Math.hypot(playerX! - state.x, playerZ! - state.z) : Infinity
  const friendlyTarget = !reducedMotion && distance <= villageDogFriendlyRadius ? 1 : 0
  state.friendly += (friendlyTarget - state.friendly) * Math.min(1, dt * 4.5)

  if (reducedMotion) {
    state.elapsed = 0
    state.mode = 'idle'
    state.modeTime = 0
    state.x = villageDogAnchor.x
    state.z = villageDogAnchor.z
    state.yaw = villageDogAnchorYaw
    state.moving = false
    state.bodyLift = 0
    state.bodyPitch = 0
    state.bodyRoll = 0
    state.headPitch = 0
    state.headYaw = 0
    state.headRoll = 0
    state.jaw = 0
    state.earL = 0
    state.earR = 0
    state.tailPitch = 0
    state.tailYaw = 0
    state.tailRoll = 0
    state.legFL = state.legFR = state.legBL = state.legBR = 0
    state.shinFL = state.shinFR = state.shinBL = state.shinBR = 0
    state.pawFL = state.pawFR = state.pawBL = state.pawBR = 0
    state.friendly = 0
    return
  }

  state.elapsed += dt
  let local = state.elapsed % cycleSeconds
  if (local < villageDogModeSeconds.idle) {
    state.mode = 'idle'
    state.modeTime = local
  } else {
    local -= villageDogModeSeconds.idle
    if (local < villageDogModeSeconds.trot) {
      state.mode = 'trot'
      state.modeTime = local
    } else {
      local -= villageDogModeSeconds.trot
      if (local < villageDogModeSeconds.sit) {
        state.mode = 'sit'
        state.modeTime = local
      } else {
        local -= villageDogModeSeconds.sit
        if (local < villageDogModeSeconds.bark) {
          state.mode = 'bark'
          state.modeTime = local
        } else {
          state.mode = 'sniff'
          state.modeTime = local - villageDogModeSeconds.bark
        }
      }
    }
  }
  const progress = state.modeTime / villageDogModeSeconds[state.mode]
  const t = state.elapsed
  const wagSpeed = 5.8 + state.friendly * 5
  state.moving = false
  state.bodyLift = 0
  state.bodyPitch = 0
  state.bodyRoll = 0
  state.headPitch = 0
  state.headYaw = 0
  state.headRoll = 0
  state.jaw = 0
  state.earL = 0
  state.earR = 0
  state.tailPitch = 0
  state.tailYaw = 0
  state.tailRoll = 0.34 * Math.sin(t * wagSpeed) + state.friendly * 0.12 * Math.sin(t * 13)
  state.legFL = state.legFR = state.legBL = state.legBR = 0
  state.shinFL = state.shinFR = state.shinBL = state.shinBR = 0
  state.pawFL = state.pawFR = state.pawBL = state.pawBR = 0
  state.x = villageDogAnchor.x
  state.z = villageDogAnchor.z
  state.yaw = villageDogAnchorYaw

  if (state.mode === 'idle') {
    state.bodyLift = 0.008 * Math.sin(t * 2.8)
    state.headYaw = 0.22 * Math.sin(t * 1.15)
    state.headPitch = -0.04 + 0.04 * Math.sin(t * 2.3)
    state.jaw = 0.06 + 0.06 * Math.max(0, Math.sin(t * 5.2))
    state.earL = 0.06 * Math.sin(t * 3.1)
    state.earR = 0.06 * Math.sin(t * 3.1 + 1.4)
  } else if (state.mode === 'trot') {
    const stride = t * 8.5
    const s1 = Math.sin(stride)
    const s2 = Math.sin(stride + Math.PI)
    state.moving = true
    state.x = villageDogAnchor.x - 0.55 * Math.sin(Math.PI * progress)
    state.yaw = villageDogAnchorYaw
    state.bodyLift = 0.014 * Math.abs(s1)
    state.bodyPitch = 0.018 * Math.cos(stride * 2)
    state.bodyRoll = 0.012 * s1
    state.legFL = 0.56 * s1
    state.legBR = 0.52 * s1
    state.legFR = 0.56 * s2
    state.legBL = 0.52 * s2
    state.headPitch = -0.08 + 0.04 * Math.cos(stride * 2)
    state.headYaw = 0.06 * s1
    state.jaw = 0.16 + 0.05 * Math.abs(s1)
    state.earL = -0.1 + 0.12 * Math.abs(s1)
    state.earR = -0.1 + 0.12 * Math.abs(s2)
    state.tailPitch = -0.14 + 0.08 * Math.sin(stride * 2)
    state.tailYaw = 0.2 * Math.sin(t * 9.5)
    const lift = Math.max(0, -Math.cos(stride))
    state.shinFL = 0.7 * lift
    state.shinFR = 0.7 * Math.max(0, -Math.cos(stride + Math.PI))
    state.shinBL = -0.58 * Math.max(0, -Math.cos(stride + Math.PI))
    state.shinBR = -0.58 * lift
    state.pawFL = -state.shinFL + 0.45 * lift
    state.pawFR = -state.shinFR + 0.45 * Math.max(0, -Math.cos(stride + Math.PI))
    state.pawBL = -state.shinBL + 0.45 * Math.max(0, -Math.cos(stride + Math.PI))
    state.pawBR = -state.shinBR + 0.45 * lift
  } else if (state.mode === 'sit') {
    state.bodyLift = -0.15
    state.bodyPitch = -0.72
    state.legFL = state.legFR = 0.76
    state.legBL = state.legBR = -0.76
    state.headPitch = 0.66 + 0.04 * Math.sin(t * 2.4)
    state.headRoll = 0.22 * Math.sin(t * 1.3)
    state.headYaw = 0.14 * Math.sin(t * 0.9)
    state.jaw = 0.12 + 0.05 * Math.max(0, Math.sin(t * 6))
    state.earL = 0.12
    state.earR = 0.08 + 0.08 * Math.sin(t * 2.6)
    state.tailPitch = -0.52
    state.tailYaw = 0.32 * Math.sin(t * wagSpeed)
    state.tailRoll = 0.5 * Math.sin(t * wagSpeed)
  } else if (state.mode === 'bark') {
    const cycle = state.elapsed % 1.4
    const b1 = Math.max(0, Math.sin(Math.min(1, Math.max(0, (cycle - 0.15) / 0.28)) * Math.PI))
    const b2 = Math.max(0, Math.sin(Math.min(1, Math.max(0, (cycle - 0.55) / 0.28)) * Math.PI))
    const burst = Math.max(b1, b2)
    state.bodyLift = 0.055 * burst
    state.bodyPitch = -0.16 * burst + 0.08
    state.legFL = state.legFR = -0.28 * burst + 0.12
    state.legBL = state.legBR = 0.18 * burst - 0.1
    state.headPitch = -0.26 * burst - 0.05
    state.jaw = 0.08 + 0.42 * burst
    state.earL = state.earR = 0.22 + 0.14 * burst
    state.tailPitch = -0.15 - 0.1 * burst
    state.tailYaw = 0.24 * Math.sin(t * 11)
  } else {
    const sweep = Math.sin(t * 2.6)
    const pulse = Math.sin(t * 14)
    state.bodyLift = -0.066
    state.bodyPitch = 0.27
    state.legFL = state.legFR = -0.16
    state.legBL = state.legBR = -0.12
    state.headPitch = 1.36 + 0.03 * pulse
    state.headYaw = 0.4 * sweep
    state.headRoll = 0.08 * sweep
    state.jaw = 0.02
    state.earL = state.earR = 0.16
    state.tailRoll = 0.26 * Math.sin(t * 3.8)
  }

  if (state.friendly > 0.001 && hasPlayer) {
    const toward = clamp(wrapAngle(Math.atan2(playerX! - state.x, playerZ! - state.z) - state.yaw), -0.65, 0.65)
    state.headYaw += (toward - state.headYaw) * state.friendly * 0.65
    state.jaw = Math.max(state.jaw, state.friendly * 0.12)
    state.tailPitch += state.friendly * 0.08
  }
}
