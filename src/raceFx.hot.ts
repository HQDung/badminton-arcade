// Per-frame Grand Prix particle pool: boost trails, corner/impact dust and the
// finish confetti. Fixed typed arrays and module-scope scratch only — nothing
// in a function allocates (enforced by hot.test.ts).
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'

export const raceFxCapacity = 48
export const raceFxRaceSlots = 24
export const raceFxConfettiSlots = 24

// Where the chair currently is, written by city.ts each race frame.
export const raceFxOrigin = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, pitch: 0 }

// Thin-instance buffers read by city.ts after every step.
export const raceFxMatrices = new Float32Array(raceFxCapacity * 16)
export const raceFxColors = new Float32Array(raceFxCapacity * 4)

const life = new Float32Array(raceFxCapacity)
const maxLife = new Float32Array(raceFxCapacity)
const px = new Float32Array(raceFxCapacity)
const py = new Float32Array(raceFxCapacity)
const pz = new Float32Array(raceFxCapacity)
const vx = new Float32Array(raceFxCapacity)
const vy = new Float32Array(raceFxCapacity)
const vz = new Float32Array(raceFxCapacity)
const gravity = new Float32Array(raceFxCapacity)
const size = new Float32Array(raceFxCapacity)
const cr = new Float32Array(raceFxCapacity)
const cg = new Float32Array(raceFxCapacity)
const cb = new Float32Array(raceFxCapacity)

const hiddenPos = new Vector3(0, -80, 0)
const hiddenMatrix = Matrix.Compose(Vector3.Zero(), Quaternion.Identity(), hiddenPos)
const scratchPos = Vector3.Zero()
const scratchScale = Vector3.One()
const scratchMatrix = Matrix.Identity()
const zeroQuat = Quaternion.Identity()
const trailYaw = new Float32Array(raceFxCapacity)
const trailPitch = new Float32Array(raceFxCapacity)
const trailRotation = Quaternion.Identity()

// Finish confetti palette: lime, coral, cream, gold, sky.
const paletteR = [0.83, 1.0, 0.96, 1.0, 0.37]
const paletteG = [0.96, 0.44, 0.94, 0.83, 0.56]
const paletteB = [0.35, 0.56, 0.89, 0.3, 0.77]

const fx = {
  boostClock: 0,
  rockWas: false,
  edgeClock: 0,
  boostWas: false,
  seed: 0x9e3779b9,
}
let raceCursor = 0
let confettiCursor = 0

function rnd() {
  fx.seed = (Math.imul(fx.seed, 1664525) + 1013904223) >>> 0
  return fx.seed / 4294967296
}

function park(i: number) {
  hiddenMatrix.copyToArray(raceFxMatrices, i * 16)
  raceFxColors[i * 4] = 0
  raceFxColors[i * 4 + 1] = 0
  raceFxColors[i * 4 + 2] = 0
  raceFxColors[i * 4 + 3] = 0
}

function write(i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number,
  g: number, s: number, l: number, r: number, gg: number, b: number) {
  trailYaw[i] = NaN
  px[i] = x
  py[i] = y
  pz[i] = z
  vx[i] = dx
  vy[i] = dy
  vz[i] = dz
  gravity[i] = g
  size[i] = s
  life[i] = l
  maxLife[i] = l
  cr[i] = r
  cg[i] = gg
  cb[i] = b
}

function spawnRace(x: number, y: number, z: number, dx: number, dy: number, dz: number,
  g: number, s: number, l: number, r: number, gg: number, b: number) {
  const i = raceCursor
  raceCursor = raceCursor + 1 >= raceFxRaceSlots ? 0 : raceCursor + 1
  write(i, x, y, z, dx, dy, dz, g, s, l, r, gg, b)
}

function spawnConfetti(x: number, y: number, z: number, dx: number, dy: number, dz: number,
  g: number, s: number, l: number, color: number) {
  const i = raceFxRaceSlots + confettiCursor
  confettiCursor = confettiCursor + 1 >= raceFxConfettiSlots ? 0 : confettiCursor + 1
  write(i, x, y, z, dx, dy, dz, g, s, l, paletteR[color], paletteG[color], paletteB[color])
}

// One burst of dust around the chair: boost puffs, kerb scrapes and rock hits.
function dustBurst(count: number, sand: boolean, fxw: number, fzw: number, rx: number, rz: number) {
  const o = raceFxOrigin
  for (let k = 0; k < count; k++) {
    const side = (k % 2 === 0 ? -1 : 1) * (0.35 + rnd() * 0.4)
    const x = o.x - fxw * 0.1 + rx * side
    const z = o.z - fzw * 0.1 + rz * side
    const sandTone = sand || k % 2 === 0
    const dx = -fxw * (0.4 + rnd() * 1.6) + rx * side * (1.6 + rnd() * 1.6)
    const dz = -fzw * (0.4 + rnd() * 1.6) + rz * side * (1.6 + rnd() * 1.6)
    const dy = 1.0 + rnd() * (sand ? 2.2 : 1.4)
    if (sandTone) spawnRace(x, o.y + 0.28 + rnd() * 0.5, z, dx, dy, dz, 4.6, 0.13 + rnd() * 0.08, 0.34 + rnd() * 0.22, 0.94, 0.89, 0.74)
    else spawnRace(x, o.y + 0.3 + rnd() * 0.5, z, dx, dy, dz, 4.2, 0.11 + rnd() * 0.06, 0.28 + rnd() * 0.18, 1.0, 0.72, 0.32)
  }
}

// Finish-line confetti: 24 coloured squares thrown up from the gantry line.
export function emitFinishConfetti(x: number, y: number, z: number, yaw: number) {
  const fxw = Math.sin(yaw)
  const fzw = Math.cos(yaw)
  const rx = Math.cos(yaw)
  const rz = -Math.sin(yaw)
  for (let k = 0; k < raceFxConfettiSlots; k++) {
    const lateral = (rnd() - 0.5) * 4.6
    const along = 0.6 + rnd() * 2.6
    const color = k % 5
    spawnConfetti(
      x + rx * lateral + fxw * along,
      y + rnd() * 0.5,
      z + rz * lateral + fzw * along,
      rx * lateral * 1.2 + fxw * (0.3 + rnd() * 1.1),
      2.2 + rnd() * 2.0,
      rz * lateral * 1.2 + fzw * (0.3 + rnd() * 1.1),
      3.4,
      0.14 + rnd() * 0.08,
      1.8 + rnd() * 0.8,
      color,
    )
  }
}

export function emitPickup(x: number, y: number, z: number) {
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3
    spawnRace(x, y, z, Math.cos(a) * 1.7, 1 + rnd(), Math.sin(a) * 1.7,
      3, 0.08, 0.24, 1, 0.82, 0.2)
  }
}

// Advance the whole pool, emit new bits for the chair state and refill the
// thin-instance buffers. Returns how many particles are alive.
export function stepRaceFx(dtIn: number, _now: number, boost: boolean, edge: boolean, rock: boolean, speed: number, underwater = false) {
  const dt = Math.max(0, Math.min(0.05, dtIn))
  const o = raceFxOrigin
  const fxw = Math.sin(o.yaw)
  const fzw = Math.cos(o.yaw)
  const rx = Math.cos(o.yaw)
  const rz = -Math.sin(o.yaw)

  // Place both trails in the same yaw/pitch/roll frame as the wheels.
  const driving = boost && speed > 4.5 && !underwater
  if (driving) {
    fx.boostClock -= dt
    if (!fx.boostWas || fx.boostClock <= 0) {
      fx.boostClock = 0.04
      const cr = Math.cos(o.roll)
      const sr = Math.sin(o.roll)
      const cp = Math.cos(o.pitch)
      const sp = Math.sin(o.pitch)
      for (let side = -1; side <= 1; side += 2) {
        const across = side * 0.48 * cr - 0.36 * sr
        const lift = side * 0.48 * sr + 0.36 * cr
        const forward = -0.32 * cp - lift * sp
        const slot = raceCursor
        spawnRace(o.x + rx * across + fxw * forward, o.y + lift * cp - 0.32 * sp,
          o.z + rz * across + fzw * forward, 0, 0, 0, 0, 0.065, 0.18, 0.81, 1, 0.34)
        trailYaw[slot] = o.yaw
        trailPitch[slot] = o.pitch
      }
    }
  }
  fx.boostWas = driving
  if (rock && !fx.rockWas && !underwater) dustBurst(7, false, fxw, fzw, rx, rz)
  fx.rockWas = rock

  // Kerb scrape: 7 sand puffs every 0.12 s while riding the edge line.
  if (!underwater && edge && speed > 2) {
    fx.edgeClock -= dt
    if (fx.edgeClock <= 0) {
      fx.edgeClock += 0.12
      dustBurst(7, true, fxw, fzw, rx, rz)
    }
  } else {
    fx.edgeClock = 0
  }

  let alive = 0
  for (let i = 0; i < raceFxCapacity; i++) {
    if (life[i] <= 0) {
      park(i)
      continue
    }
    life[i] -= dt
    if (life[i] <= 0) {
      life[i] = 0
      park(i)
      continue
    }
    alive++
    vy[i] -= gravity[i] * dt
    px[i] += vx[i] * dt
    py[i] += vy[i] * dt
    pz[i] += vz[i] * dt
    const t = life[i] / maxLife[i]
    const s = size[i] * (0.35 + 0.65 * t)
    const trail = Number.isFinite(trailYaw[i])
    if (trail) Quaternion.RotationYawPitchRollToRef(trailYaw[i], -trailPitch[i], 0, trailRotation)
    scratchScale.set(s, s, trail ? s * 10 : s)
    scratchPos.set(px[i], py[i], pz[i])
    Matrix.ComposeToRef(scratchScale, trail ? trailRotation : zeroQuat, scratchPos, scratchMatrix)
    scratchMatrix.copyToArray(raceFxMatrices, i * 16)
    raceFxColors[i * 4] = cr[i]
    raceFxColors[i * 4 + 1] = cg[i]
    raceFxColors[i * 4 + 2] = cb[i]
    raceFxColors[i * 4 + 3] = 1
  }
  return alive
}

// Drop every particle (start of a race, reduced motion, or leaving the lobby).
export function clearRaceFx() {
  for (let i = 0; i < raceFxCapacity; i++) {
    life[i] = 0
    park(i)
  }
  raceCursor = 0
  confettiCursor = 0
  fx.boostClock = 0
  fx.rockWas = false
  fx.edgeClock = 0
  fx.boostWas = false
}
