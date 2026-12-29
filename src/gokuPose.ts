// Deterministic Goku review poses. All outputs are written into a caller-owned
// Float64Array so the frame loop can call this every tick without allocating.
// +Z is forward, +Y is up. Rotations are right-handed around local X.
export const GOKU_BASE_IDLE = 0
export const GOKU_GOLD_IDLE = 1
export const GOKU_TRANSFORM = 2
export const GOKU_KAMEHAMEHA = 3

export const GOKU_CROUCH_END = 1.2
export const GOKU_PEAK = 1.6
export const GOKU_TOTAL = 2.2
export const GOKU_IDLE_LOOP = 2.4

// Kamehameha clip: draw, charge, thrust, hold, recover.
export const GOKU_KAME_DRAW_END = 0.45
export const GOKU_KAME_CHARGE_END = 1.25
export const GOKU_KAME_FIRE_END = 1.55
export const GOKU_KAME_HOLD_END = 2.15
export const GOKU_KAME_TOTAL = 2.6

// Shared Kamehameha spatial constants (pure math, safe for lobby and hot path).
export const GOKU_KAME_BEAM_SCALE_Z = 0.56
export const GOKU_KAME_BEAM_OFFSET_Z = 0.42
export const GOKU_KAME_HAND_REACH = 0.45
export const GOKU_KAME_MAX_METERS = 10
export const GOKU_KAME_START_OFFSET = GOKU_KAME_HAND_REACH + GOKU_KAME_BEAM_OFFSET_Z

export const P_PELVIS_Y = 0
export const P_PELVIS_Z = 1
export const P_TORSO_X = 2
export const P_HEAD_X = 3
export const P_ARM_LX = 4
export const P_ARM_LZ = 5
export const P_FOREARM_L = 6
export const P_ARM_RX = 7
export const P_ARM_RZ = 8
export const P_FOREARM_R = 9
export const P_THIGH_L = 10
export const P_SHIN_L = 11
export const P_BOOT_L = 12
export const P_THIGH_R = 13
export const P_SHIN_R = 14
export const P_BOOT_R = 15
export const P_AURA = 16
export const P_GOLD = 17
export const P_PHASE = 18
export const P_TORSO_Y = 19
export const P_ARM_LY = 20
export const P_ARM_RY = 21
export const P_ORB = 22
export const P_BEAM = 23
export const P_BEAM_LEN = 24
export const P_HAND_LX = 25
export const P_HAND_LY = 26
export const P_HAND_LZ = 27
export const P_HAND_RX = 28
export const P_HAND_RY = 29
export const P_HAND_RZ = 30
export const POSE_COUNT = 31

// Leg rest measurements from the R1 GLB joints (hip, knee, ankle).
const HIP_REST_Y = 0.862
const ANKLE_REST_Y = 0.18
const THIGH_Y = -0.327
const THIGH_Z = 0.045
const SHIN_Y = -0.355
const SHIN_Z = -0.045
const THIGH_LEN = Math.sqrt(THIGH_Y * THIGH_Y + THIGH_Z * THIGH_Z)
const SHIN_LEN = Math.sqrt(SHIN_Y * SHIN_Y + SHIN_Z * SHIN_Z)
const THIGH_REST = Math.atan2(THIGH_Z, -THIGH_Y)
const SHIN_REST = Math.atan2(SHIN_Z, -SHIN_Y)

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value
}

function smooth(value: number): number {
  const t = clamp01(value)
  return t * t * (3 - 2 * t)
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function solveLeg(pelvisY: number, pelvisZ: number, out: Float64Array) {
  const hipY = HIP_REST_Y + pelvisY
  const hipZ = pelvisZ
  const dY = ANKLE_REST_Y - hipY
  const dZ = -hipZ
  let length = Math.sqrt(dY * dY + dZ * dZ)
  const minimum = Math.abs(THIGH_LEN - SHIN_LEN) + 0.0001
  const maximum = THIGH_LEN + SHIN_LEN - 0.0001
  if (length < minimum) length = minimum
  if (length > maximum) length = maximum
  const target = Math.atan2(dZ, -dY)
  const cosHip = (THIGH_LEN * THIGH_LEN + length * length - SHIN_LEN * SHIN_LEN) / (2 * THIGH_LEN * length)
  const hipAngle = Math.acos(clampSigned(cosHip))
  const phi1 = target + hipAngle
  const cosKnee = (THIGH_LEN * THIGH_LEN + SHIN_LEN * SHIN_LEN - length * length) / (2 * THIGH_LEN * SHIN_LEN)
  const knee = Math.acos(clampSigned(cosKnee))
  const phi2 = phi1 + knee - Math.PI
  const thigh = THIGH_REST - phi1
  const shinWorld = SHIN_REST - phi2
  const shin = shinWorld - thigh
  const boot = -shinWorld
  out[P_THIGH_L] = thigh
  out[P_SHIN_L] = shin
  out[P_BOOT_L] = boot
  out[P_THIGH_R] = thigh
  out[P_SHIN_R] = shin
  out[P_BOOT_R] = boot
}

function clampSigned(value: number): number {
  return value <= -1 ? -1 : value >= 1 ? 1 : value
}

function writePose(
  out: Float64Array, pelvisY: number, pelvisZ: number, torso: number, head: number,
  armLX: number, armLZ: number, foreL: number, armRX: number, armRZ: number, foreR: number,
  aura: number, gold: number, phase: number,
  torsoY = 0, armLY = 0, armRY = 0, orb = 0, beam = 0,
  handLX = 0, handLY = 0, handLZ = 0, handRX = 0, handRY = 0, handRZ = 0, beamLen = 0,
) {
  out[P_PELVIS_Y] = pelvisY
  out[P_PELVIS_Z] = pelvisZ
  out[P_TORSO_X] = torso
  out[P_HEAD_X] = head
  out[P_ARM_LX] = armLX
  out[P_ARM_LZ] = armLZ
  out[P_FOREARM_L] = foreL
  out[P_ARM_RX] = armRX
  out[P_ARM_RZ] = armRZ
  out[P_FOREARM_R] = foreR
  solveLeg(pelvisY, pelvisZ, out)
  out[P_AURA] = aura
  out[P_GOLD] = gold
  out[P_PHASE] = phase
  out[P_TORSO_Y] = torsoY
  out[P_ARM_LY] = armLY
  out[P_ARM_RY] = armRY
  out[P_ORB] = orb
  out[P_BEAM] = beam
  out[P_BEAM_LEN] = beamLen
  out[P_HAND_LX] = handLX
  out[P_HAND_LY] = handLY
  out[P_HAND_LZ] = handLZ
  out[P_HAND_RX] = handRX
  out[P_HAND_RY] = handRY
  out[P_HAND_RZ] = handRZ
}

function writeIdle(out: Float64Array, gold: boolean, time: number, reduced: boolean) {
  const phase = time % GOKU_IDLE_LOOP
  const angle = phase / GOKU_IDLE_LOOP * Math.PI * 2
  const bob = reduced ? 0 : 0.5 - 0.5 * Math.cos(angle)
  const sway = reduced ? 0 : Math.sin(angle)
  if (gold) {
    writePose(
      out,
      -0.028 - 0.008 * bob, 0,
      0.025 + 0.010 * sway, -0.02 - 0.006 * sway,
      0.10 + 0.03 * sway, -0.08 - 0.015 * sway, -0.72 - 0.04 * sway,
      0.10 - 0.03 * sway, 0.08 + 0.015 * sway, -0.72 + 0.04 * sway,
      0, 1, 4,
      0, 0, 0, 0, 0,
      0.407, 0.976, 0.205, -0.407, 0.976, 0.205, 0,
    )
  } else {
    writePose(
      out,
      -0.04 - 0.010 * bob, -0.01,
      0.065 + 0.012 * sway, -0.04 - 0.008 * sway,
      0.12 + 0.04 * sway, -0.14 - 0.015 * sway, -0.55 - 0.05 * sway,
      0.12 - 0.04 * sway, 0.14 + 0.015 * sway, -0.55 + 0.05 * sway,
      0, 0, 0,
      0, 0, 0, 0, 0,
      0.382, 0.912, 0.167, -0.382, 0.912, 0.167, 0,
    )
  }
}

const kameHold = new Float64Array(POSE_COUNT)
const kameIdle = new Float64Array(POSE_COUNT)
const KAME_CHARGE_HANDS = [-0.08, 0.91, 0.25, -0.18, 1.03, 0.25] as const
const KAME_FIRE_HANDS = [0.025, 1.07, 0.36, -0.025, 1.18, 0.36] as const

function writeKamePose(
  out: Float64Array, pelvisY: number, pelvisZ: number, torsoX: number, torsoY: number, headX: number,
  armLX: number, armLY: number, armLZ: number, foreL: number,
  armRX: number, armRY: number, armRZ: number, foreR: number,
  gold: number, phase: number, orb: number, beam: number,
  handLX: number, handLY: number, handLZ: number, handRX: number, handRY: number, handRZ: number,
  beamLen: number,
) {
  writePose(out, pelvisY, pelvisZ, torsoX, headX, armLX, armLZ, foreL, armRX, armRZ, foreR,
    0, gold, phase, torsoY, armLY, armRY, orb, beam,
    handLX, handLY, handLZ, handRX, handRY, handRZ, beamLen)
}

// The Kamehameha keeps the selected Base or Super Saiyan form; every limb turns
// around its existing joint and both boots stay planted through solveLeg. The
// right hand sits above the left hand while cupped at the hip and when fired.
function writeKamehameha(out: Float64Array, at: number, reduced: boolean, gold: number) {
  if (at >= GOKU_KAME_TOTAL) {
    writeIdle(out, gold === 1, at - GOKU_KAME_TOTAL, reduced)
    return
  }
  if (at < GOKU_KAME_DRAW_END) {
    writeIdle(kameIdle, gold === 1, 0, reduced)
    const t = smooth(at / GOKU_KAME_DRAW_END)
    writeKamePose(
      out,
      mix(kameIdle[P_PELVIS_Y], -0.16, t), mix(kameIdle[P_PELVIS_Z], -0.02, t),
      mix(kameIdle[P_TORSO_X], 0.20, t), mix(0, -0.42, t), mix(kameIdle[P_HEAD_X], -0.08, t),
      mix(kameIdle[P_ARM_LX], 0.44, t), mix(0, -0.42, t), mix(kameIdle[P_ARM_LZ], -0.70, t), mix(kameIdle[P_FOREARM_L], -1.18, t),
      mix(kameIdle[P_ARM_RX], 0.38, t), mix(0, 0.22, t), mix(kameIdle[P_ARM_RZ], 0.10, t), mix(kameIdle[P_FOREARM_R], -1.32, t),
      gold, 5, 0, 0,
      mix(kameIdle[P_HAND_LX], KAME_CHARGE_HANDS[0], t), mix(kameIdle[P_HAND_LY], KAME_CHARGE_HANDS[1], t), mix(kameIdle[P_HAND_LZ], KAME_CHARGE_HANDS[2], t),
      mix(kameIdle[P_HAND_RX], KAME_CHARGE_HANDS[3], t), mix(kameIdle[P_HAND_RY], KAME_CHARGE_HANDS[4], t), mix(kameIdle[P_HAND_RZ], KAME_CHARGE_HANDS[5], t),
      0,
    )
    return
  }
  if (at < GOKU_KAME_CHARGE_END) {
    const settle = smooth(clamp01((at - GOKU_KAME_DRAW_END) / 0.25))
    const charge = clamp01((at - GOKU_KAME_DRAW_END) / (GOKU_KAME_CHARGE_END - GOKU_KAME_DRAW_END))
    const tremble = reduced ? 0 : Math.sin(at * 36) * (0.010 + 0.006 * charge)
    const orbBase = mix(0.05, 1, smooth(charge))
    const pulse = reduced ? 0 : Math.sin((at - GOKU_KAME_DRAW_END) * 26) * 0.05 * orbBase
    const shake = reduced ? 0 : Math.sin(at * 36) * 0.003
    writeKamePose(
      out,
      mix(-0.16, -0.19, settle), mix(-0.02, -0.025, settle),
      mix(0.20, 0.24, settle) + tremble, mix(-0.42, -0.46, settle), mix(-0.08, -0.10, settle),
      mix(0.44, 0.46, settle) + tremble, mix(-0.42, -0.44, settle), mix(-0.70, -0.72, settle), mix(-1.18, -1.20, settle),
      mix(0.38, 0.40, settle) + tremble, mix(0.22, 0.24, settle), mix(0.10, 0.12, settle), mix(-1.32, -1.34, settle),
      gold, 6, clamp01(orbBase + pulse), 0,
      KAME_CHARGE_HANDS[0] + shake, KAME_CHARGE_HANDS[1] - shake * 0.4, KAME_CHARGE_HANDS[2],
      KAME_CHARGE_HANDS[3] - shake, KAME_CHARGE_HANDS[4] + shake * 0.6, KAME_CHARGE_HANDS[5],
      0,
    )
    return
  }
  if (at < GOKU_KAME_FIRE_END) {
    const t = smooth(clamp01((at - GOKU_KAME_CHARGE_END) / (GOKU_KAME_FIRE_END - GOKU_KAME_CHARGE_END)))
    writeKamePose(
      out,
      mix(-0.19, -0.08, t), mix(-0.025, 0.01, t),
      mix(0.24, 0.02, t), mix(-0.46, -0.05, t), mix(-0.10, 0.02, t),
      mix(0.46, -1.32, t), mix(-0.44, -0.16, t), mix(-0.72, -0.10, t), mix(-1.20, -0.10, t),
      mix(0.40, -1.32, t), mix(0.24, 0.16, t), mix(0.12, 0.10, t), mix(-1.34, -0.10, t),
      gold, 7, mix(1, 0.95, t), t,
      mix(KAME_CHARGE_HANDS[0], KAME_FIRE_HANDS[0], t), mix(KAME_CHARGE_HANDS[1], KAME_FIRE_HANDS[1], t), mix(KAME_CHARGE_HANDS[2], KAME_FIRE_HANDS[2], t),
      mix(KAME_CHARGE_HANDS[3], KAME_FIRE_HANDS[3], t), mix(KAME_CHARGE_HANDS[4], KAME_FIRE_HANDS[4], t), mix(KAME_CHARGE_HANDS[5], KAME_FIRE_HANDS[5], t),
      t,
    )
    return
  }
  if (at < GOKU_KAME_HOLD_END) {
    const tremble = reduced ? 0 : Math.sin(at * 38) * 0.012
    const pulse = reduced ? 0 : Math.sin(at * 24) * 0.04
    const shake = reduced ? 0 : Math.sin(at * 38) * 0.004
    writeKamePose(
      out,
      -0.09, -0.02 + tremble * 0.4,
      -0.01 + tremble, -0.04, 0.02,
      -1.30 + tremble, -0.16, -0.10, -0.10,
      -1.30 + tremble, 0.16, 0.10, -0.10,
      gold, 8, 0.95 + pulse, 1,
      KAME_FIRE_HANDS[0] + shake, KAME_FIRE_HANDS[1] + shake * 0.4, KAME_FIRE_HANDS[2],
      KAME_FIRE_HANDS[3] - shake, KAME_FIRE_HANDS[4] - shake * 0.3, KAME_FIRE_HANDS[5],
      1,
    )
    return
  }
  // Recover to the matching Base or Super Saiyan idle while the beam fades.
  const t = smooth(clamp01((at - GOKU_KAME_HOLD_END) / (GOKU_KAME_TOTAL - GOKU_KAME_HOLD_END)))
  const tremble = reduced ? 0 : Math.sin(at * 38) * 0.012
  writeKamePose(
    kameHold,
    -0.09, -0.02 + tremble * 0.4,
    -0.01 + tremble, -0.04, 0.02,
    -1.30 + tremble, -0.16, -0.10, -0.10,
    -1.30 + tremble, 0.16, 0.10, -0.10,
    gold, 9, 0.95, 1,
    KAME_FIRE_HANDS[0], KAME_FIRE_HANDS[1], KAME_FIRE_HANDS[2],
    KAME_FIRE_HANDS[3], KAME_FIRE_HANDS[4], KAME_FIRE_HANDS[5],
    1,
  )
  writeIdle(kameIdle, gold === 1, 0, reduced)
  for (let i = 0; i < POSE_COUNT; i++) out[i] = mix(kameHold[i], kameIdle[i], t)
  out[P_PHASE] = 9
  out[P_GOLD] = gold
  out[P_ORB] = mix(0.95, 0, t)
  out[P_BEAM] = 1 - t
  out[P_BEAM_LEN] = 1
  solveLeg(out[P_PELVIS_Y], out[P_PELVIS_Z], out)
}

export function gokuPoseInto(mode: number, time: number, reduced: boolean, out: Float64Array, gold = 0) {
  const at = time > 0 ? time : 0
  if (mode === GOKU_BASE_IDLE) {
    writeIdle(out, false, at, reduced)
    return
  }
  if (mode === GOKU_GOLD_IDLE) {
    writeIdle(out, true, at, reduced)
    return
  }
  if (mode === GOKU_KAMEHAMEHA) {
    writeKamehameha(out, at, reduced, gold === 1 ? 1 : 0)
    return
  }
  if (mode !== GOKU_TRANSFORM) {
    writeIdle(out, false, at, reduced)
    return
  }
  if (at < GOKU_CROUCH_END) {
    // Base idle neutral -> charged crouch, fists drawn back to the hips.
    const t = smooth(at / GOKU_CROUCH_END)
    writePose(
      out,
      mix(-0.04, -0.16, t), mix(-0.01, -0.018, t),
      mix(0.065, 0.22, t), mix(-0.04, -0.14, t),
      mix(0.12, 0.55, t), mix(-0.14, -0.30, t), mix(-0.55, -1.15, t),
      mix(0.12, 0.55, t), mix(0.14, 0.30, t), mix(-0.55, -1.15, t),
      0, 0, 1,
    )
    return
  }
  if (at < GOKU_PEAK) {
    // Crouch -> tall rising pose while the gold aura charges; form is still base.
    const rise = clamp01((at - GOKU_CROUCH_END) / (GOKU_PEAK - GOKU_CROUCH_END))
    const t = smooth(rise)
    const aura = 1 - (1 - rise) * (1 - rise)
    writePose(
      out,
      mix(-0.16, -0.012, t), mix(-0.018, 0, t),
      mix(0.22, -0.03, t), mix(-0.14, 0.02, t),
      mix(0.55, 0.18, t), mix(-0.30, 0.16, t), mix(-1.15, -0.86, t),
      mix(0.55, 0.18, t), mix(0.30, -0.16, t), mix(-1.15, -0.86, t),
      aura, 0, 2,
    )
    return
  }
  if (at < GOKU_TOTAL) {
    // Peak has switched hair and eyes; gold aura fades during the settle.
    const t = smooth((at - GOKU_PEAK) / (GOKU_TOTAL - GOKU_PEAK))
    writePose(
      out,
      mix(-0.012, -0.028, t), 0,
      mix(-0.03, 0.025, t), mix(0.02, -0.02, t),
      mix(0.18, 0.10, t), mix(0.16, -0.08, t), mix(-0.86, -0.72, t),
      mix(0.18, 0.10, t), mix(-0.16, 0.08, t), mix(-0.86, -0.72, t),
      1 - t, 1, 3,
    )
    return
  }
  writeIdle(out, true, at - GOKU_TOTAL, reduced)
}

export function gokuGoldAt(mode: number, time: number): number {
  if (mode === GOKU_GOLD_IDLE) return 1
  if (mode === GOKU_TRANSFORM && time >= GOKU_PEAK) return 1
  return 0
}
