// What moves in the hall in every frame: the crowd, the lamps, the bulbs, the paper, the velvet and the eye. Nothing is made here.
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { actHeight, distanceFor } from './frame'

export type Mood = 'watch' | 'clap' | 'hush' | 'burst'
export type StageState = {
  /** Metres the act needs from side to side. */ width: number
  time: number
  calm: boolean
  mood: Mood
  view: 'ring' | 'wings'
  mind: Mind
  crowds: { crowd: Crowd; meshes: Mesh[] }[]
  beams: { pivot: TransformNode; material: StandardMaterial; pool: StandardMaterial; disc: Mesh; x: number }[]
  bulbs: { glass: StandardMaterial; halo: StandardMaterial; mesh: Mesh; lit: number; want: number }[]
  stars: { mesh: Mesh; paint: StandardMaterial; age: number }[]
  paper: Paper
  scraps: Mesh
  /** The light of the house, red, green and blue, and the colour the act gives it. */ house: Float32Array
  tint: Float32Array
  level: number
  gaspLeft: number
  back: number
  backWanted: number
  spot: TransformNode
  spotCone: Mesh
  spotLight: StandardMaterial
  spotPool: StandardMaterial
  spotDisc: Mesh
  wanted: Vector3
  aimed: Vector3
  /** The velvet before the eye: when it began to move, what changes behind it and who is told. */
  veil: TransformNode
  drapes: { mesh: Mesh; s: number }[]
  passage: number
  passed: (() => void) | null
  behind: (() => void) | null
  /** Where the eye stands in the room behind the ring, and where it goes. */ aside: number
  asideWanted: number
  /** How many metres lower than usual the act is seen. */ lower: number
  camera: FreeCamera
  target: Vector3
  aspect: number
}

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

const near = (value: number, to: number, seconds: number, speed: number) => value + (to - value) * (1 - Math.exp(-seconds * speed))
const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }
const levelOf = (mood: Mood) => mood === 'watch' ? 0.04 : mood === 'clap' ? 0.055 : mood === 'hush' ? 0.018 : 0.2
/** The hall lies in the dark and only the lamps draw in it: whoever acts must be the brightest thing to see. */
const night = [0.92, 0.8, 1.35]
const way = new Vector3()

export function stepStage(s: StageState, seconds: number) {
  const { mind, mood } = s
  s.time += seconds
  mind.time = s.time
  mind.clap = near(mind.clap, mood === 'clap' ? 1 : 0, seconds, 7)
  mind.hush = near(mind.hush, mood === 'hush' ? 1 : 0, seconds, 7)
  mind.burst = near(mind.burst, mood === 'burst' ? 1 : 0, seconds, 9)
  mind.sinceBurst += seconds
  s.gaspLeft = Math.max(0, s.gaspLeft - seconds)
  mind.gasp = near(mind.gasp, s.gaspLeft > 0 ? 1 : 0, seconds, 12)
  s.aside = near(s.aside, s.asideWanted, seconds, 4.5)
  s.back = near(s.back, s.backWanted, seconds, 3.2)
  s.level = near(s.level, levelOf(mood), seconds, mood === 'burst' ? 12 : 5)
  if (s.view === 'ring') stepRing(s, seconds)
  // The lamps round the mirrors make the room behind the ring warm and even.
  else { s.house[0] = 1; s.house[1] = 0.94; s.house[2] = 0.86 }
  if (s.passed) stepVeil(s, seconds)
  frameCamera(s)
}

function stepRing(s: StageState, seconds: number) {
  const { mind, mood, calm, time, spot, spotCone, spotDisc, aimed } = s
  const show = 1 - mind.hush, hue = time * 0.5, tint = calm ? 0.06 : 0.16 * show
  s.house[0] = s.level * (1 + tint * Math.sin(hue))
  s.house[1] = s.level * (1 - tint * 0.6 + tint * 0.5 * Math.sin(hue + 2.1))
  s.house[2] = s.level * (1 + tint * Math.sin(hue + 4.2))
  // The dark is a cool plum, so that the warm light on whoever acts stands out from it.
  for (let i = 0; i < 3; i++) s.house[i] *= s.tint[i] * night[i]
  for (let i = 0; i < s.crowds.length; i++) {
    const { crowd, meshes } = s.crowds[i]
    writeCrowd(crowd, mind)
    for (let k = 0; k < meshes.length; k++) meshes[k].thinInstanceBufferUpdated('matrix')
  }
  const sweep = calm ? 0 : mood === 'burst' ? 1.7 : 0.75, strength = (0.34 + 0.3 * mind.clap + 0.62 * mind.burst) * show
  for (let i = 0; i < s.beams.length; i++) {
    const { pivot, material, pool, disc, x } = s.beams[i]
    const side = Math.sin(time * sweep + i * 1.9) * 0.34 - x * 0.05, deep = Math.sin(time * sweep * 0.7 + i) * 0.16 + 0.1
    pivot.rotation.set(-deep, 0, side)
    material.alpha = strength * 0.36
    pool.alpha = strength * 0.5
    disc.position.x = pivot.position.x + Math.sin(side) * pivot.position.y
    disc.position.z = pivot.position.z + Math.sin(deep) * pivot.position.y
  }
  Vector3.LerpToRef(aimed, s.wanted, 1 - Math.exp(-seconds * 9), aimed)
  aimed.subtractToRef(spot.position, way)
  const long = way.length()
  spot.rotation.set(-Math.asin(way.z / long), 0, Math.atan2(way.x, -way.y))
  spotCone.scaling.set(1.45, long * 1.28, 1.45)
  s.spotLight.alpha = 0.34 + 0.24 * mind.hush
  s.spotPool.alpha = 0.6 + 0.15 * mind.hush
  spotDisc.position.x = aimed.x * 1.2
  for (let i = 0; i < s.bulbs.length; i++) {
    const bulb = s.bulbs[i]
    bulb.lit = near(bulb.lit, bulb.want, seconds, 8)
    const glow = bulb.lit * (1 - 0.45 * mind.hush)
    bulb.glass.emissiveColor.set(glow, 0.88 * glow, 0.58 * glow)
    bulb.halo.alpha = 0.85 * glow
    bulb.mesh.scaling.setAll(1 + 0.35 * Math.sin(Math.PI * Math.min(1, bulb.lit)))
  }
  for (let i = 0; i < s.stars.length; i++) {
    const star = s.stars[i]
    star.age += seconds
    if (star.age <= 0 || star.age > 1.2) continue
    const k = Math.min(1, star.age / 0.5)
    star.mesh.setEnabled(true)
    star.mesh.scaling.setAll(k < 1 ? k * (1 + 0.6 * Math.sin(k * Math.PI)) : 1)
    star.mesh.rotation.y = calm ? 0 : (1 - k) * 2.4
  }
  const flying = s.paper.left > 0
  s.scraps.setEnabled(flying)
  if (!flying) return
  writePaper(s.paper, seconds)
  s.scraps.thinInstanceBufferUpdated('matrix')
}

function stepVeil(s: StageState, seconds: number) {
  s.passage += seconds
  if (s.behind && s.passage > 1.25) {
    const change = s.behind
    s.behind = null
    change()
  }
  const shut = s.behind ? ease((s.passage - 0.75) / 0.45) : 1 - ease((s.passage - 1.35) / 0.9)
  s.veil.setEnabled(true)
  for (let i = 0; i < s.drapes.length; i++) s.drapes[i].mesh.position.x = s.drapes[i].s * (1 - shut) * 4.6
  if (s.passage <= 2.3) return
  const done = s.passed
  s.passed = null
  s.veil.setEnabled(false)
  done?.()
}

function frameCamera(s: StageState) {
  const { camera, target, back } = s, fov = camera.fov
  if (s.view === 'wings') {
    const far = distanceFor(s.aspect, fov, 4.1, 5.8)
    camera.position.set(s.aside, 2.5, far)
    target.set(s.aside, 1.95, 0)
  } else {
    const far = distanceFor(s.aspect, fov, s.width) * (1 + back)
    // An upright phone sees much more above and below than the act needs; what is left over goes to the lights.
    const over = Math.max(0, 2 * far * Math.tan(fov / 2) - actHeight) * 0.1
    // A wide screen has nothing to spare below, so an act on the sand is seen lower still.
    const lower = s.lower > 0 && s.aspect > 1 ? Math.max(0.65, s.lower) : s.lower
    camera.position.set(0, 3.9 + over * 0.5 - lower, far)
    target.set(0, 4.05 + over * (1 + back * 7.5) - lower, 0)
  }
  camera.setTarget(target)
}
