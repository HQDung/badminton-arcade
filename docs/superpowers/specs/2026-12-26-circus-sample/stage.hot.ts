// What moves in every frame: the crowd's bodies and arms, and the paper in the air. Nothing is made here.
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'

export type Crowd = {
  n: number
  /** Five numbers for each: x, y, z, the way they look, and a number of their own from 0 to 1. */ at: Float32Array
  body: Float32Array
  left: Float32Array
  right: Float32Array
}
/** Everyone claps this often, and the hands meet a quarter of the way in. */
export const clapsPerSecond = 2
/** How far the crowd is in each mood, 0 to 1, and the seconds since the start and since the last burst. */
export type Mind = { time: number; clap: number; hush: number; burst: number; gasp: number; sinceBurst: number }
export type Paper = { n: number; at: Float32Array; speed: Float32Array; turn: Float32Array; matrices: Float32Array; left: number }

const size = 0.62
const scale = new Vector3(size, size, size)
const one = new Vector3(1, 1, 1)
const place = new Vector3()
const turn = new Quaternion()
const whole = new Matrix()
const limb = new Matrix()
const made = new Matrix()

function writeArm(out: Float32Array, i: number, side: number, pitch: number, roll: number) {
  Quaternion.RotationYawPitchRollToRef(0, pitch, roll, turn)
  place.set(side * 0.2, 0.42, 0)
  Matrix.ComposeToRef(one, turn, place, limb)
  limb.multiplyToRef(whole, made)
  made.copyToArray(out, i * 16)
}

export function writeCrowd({ n, at, body, left, right }: Crowd, mind: Mind) {
  for (let i = 0; i < n; i++) {
    const k = i * 5, own = at[k + 4], still = 1 - mind.hush
    // Each stands up a little later than the next one, and bounces on.
    const up = mind.burst * Math.min(1, Math.max(0, (mind.sinceBurst - own * 0.4) * 5))
    const bounce = up * Math.abs(Math.sin(mind.time * (6.2 + own * 1.6) + own * 9)) * 0.09
    const sway = Math.sin(mind.time * (0.9 + own * 0.5) + own * 20) * 0.03 * still
    const beat = Math.sin(mind.time * Math.PI * 2 * clapsPerSecond)
    const lean = mind.hush * 0.14 * (1 - up) - mind.gasp * 0.2 + mind.clap * beat * 0.02
    Quaternion.RotationYawPitchRollToRef(at[k + 3] + sway, lean, sway * 0.8 + up * Math.sin(mind.time * 5 + own * 12) * 0.05, turn)
    place.set(at[k], at[k + 1] + up * 0.25 + bounce, at[k + 2])
    Matrix.ComposeToRef(scale, turn, place, whole)
    whole.copyToArray(body, i * 16)
    const clap = mind.clap * (1 - up), wave = Math.sin(mind.time * (7 + own * 2) + own * 15) * 0.22
    // Down in the lap, forward to clap, up in the air to cheer, or before the mouth in a gasp.
    const pitch = -clap * 0.75 - up * (2.75 + wave * 0.5) - mind.gasp * (1 - up) * 1.15
    const roll = clap * (0.26 + beat * 0.2) + mind.gasp * (1 - up) * 0.34 - up * (0.28 + wave)
    writeArm(left, i, -1, pitch, roll)
    writeArm(right, i, 1, pitch, -roll)
  }
}

export function writePaper(paper: Paper, seconds: number) {
  const { n, at, speed, turn: spin, matrices } = paper
  paper.left = Math.max(0, paper.left - seconds)
  const shown = Math.min(1, paper.left / 0.5)
  for (let i = 0; i < n; i++) {
    const k = i * 3
    const drag = Math.exp(-seconds * 1.5)
    speed[k] *= drag
    speed[k + 1] = Math.max(-1.25, speed[k + 1] - seconds * 7)
    speed[k + 2] *= drag
    const drift = Math.sin(paper.left * 3 + i) * 0.35
    at[k] += (speed[k] + drift) * seconds
    at[k + 1] += speed[k + 1] * seconds
    at[k + 2] += speed[k + 2] * seconds
    const lying = at[k + 1] < 0.06
    if (lying) at[k + 1] = 0.06
    else { spin[k] += seconds * (4 + i % 5); spin[k + 1] += seconds * (2 + i % 3) }
    Quaternion.RotationYawPitchRollToRef(spin[k + 1], lying ? 0 : spin[k], 0, turn)
    place.set(at[k], at[k + 1], at[k + 2])
    one.setAll(shown)
    Matrix.ComposeToRef(one, turn, place, made)
    made.copyToArray(matrices, i * 16)
  }
  one.setAll(1)
}
