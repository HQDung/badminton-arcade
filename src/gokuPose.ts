// Deterministic Goku review poses. All outputs are written into a caller-owned
// Float64Array so the frame loop can call this every tick without allocating.
// +Z is forward, +Y is up. Rotations are right-handed around local X.
export const GOKU_BASE_IDLE = 0
export const GOKU_GOLD_IDLE = 1
export const GOKU_TRANSFORM = 2

export const GOKU_CROUCH_END = 1.2
export const GOKU_PEAK = 1.6
export const GOKU_TOTAL = 2.2
export const GOKU_IDLE_LOOP = 2.4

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
export const POSE_COUNT = 19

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
    )
  } else {
    writePose(
      out,
      -0.04 - 0.010 * bob, -0.01,
      0.065 + 0.012 * sway, -0.04 - 0.008 * sway,
      0.12 + 0.04 * sway, -0.14 - 0.015 * sway, -0.55 - 0.05 * sway,
      0.12 - 0.04 * sway, 0.14 + 0.015 * sway, -0.55 + 0.05 * sway,
      0, 0, 0,
    )
  }
}

export function gokuPoseInto(mode: number, time: number, reduced: boolean, out: Float64Array) {
  const at = time > 0 ? time : 0
  if (mode === GOKU_BASE_IDLE) {
    writeIdle(out, false, at, reduced)
    return
  }
  if (mode === GOKU_GOLD_IDLE) {
    writeIdle(out, true, at, reduced)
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
