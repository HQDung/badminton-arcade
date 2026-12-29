// The artist on the silks, in every frame: two bands of silk, the way of light and what burns behind. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Show } from '../../gameplay/show'
import { onWay, swayAt, wayPoints, type Silks } from '../../gameplay/silks'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres from the middle of the picture to where the rules count 1, and how high that middle is. */
export const half = 2.4, middle = 3.9
/** Knots along a band of silk: to the hand, on to the hip, and the rest trails. Four corners lie across it. */
export const knots = 34, corners = 4
const toHand = 10, toHip = 13, link = 0.13, roof = 12
export type Band = { mesh: Mesh; at: Float32Array; knots: Float32Array; side: 1 | -1 }
/** A way of light: the same points with a strength of their own in every frame. */
export type Way = { light: Light; at: Float32Array; strength: Float32Array }
export type SilksScene = {
  stage: Stage
  who: Performer
  bands: Band[]
  cocoon: Mesh
  /** What is still to come, and what is behind them. */ ahead: Way
  trail: Way
  goal: Light
  fire: Light
  time: number
  figure: number
  part: string
  /** Where they are, in metres, and how quickly they move. */ x: number
  y: number
  vx: number
  roll: number
  yaw: number
  wrapped: number
  was: 'play' | 'fall' | 'won'
}

const hold = [0.22, 0.95, 0.12] as const
const poses: readonly Pose[] = [
  { arm: hold, other: [0.95, 0.12, 0.2], foot: [0.12, 0.05, -0.32], foot2: [0.1, 0.02, 0.1], head: [0.1, 0.1] },
  { arm: hold, other: [0.8, -0.35, 0.3], foot: [0.34, 0.16, 0], foot2: [0.34, 0.16, 0], head: [0, 0] },
  { arm: hold, other: [0.7, 0.75, 0.1], foot: [0.06, 0, 0.02], foot2: [0.1, 0.3, 0.26], head: [-0.15, 0.15] },
]
const still: Pose = { arm: hold, other: [0.6, -0.6, 0.3], foot: [0.07, 0, 0.02], foot2: [0.12, 0.16, -0.12], head: [0, 0.05] }
const wound: Pose = { arm: [0.02, -1, 0.05], foot: [0.045, 0.02, 0], head: [0, -0.1] }
const proud: Pose = { arm: hold, other: [0.85, 0.6, 0.1], foot: [0.34, 0.2, 0.05], foot2: [0.34, 0.2, -0.05], head: [0, -0.1] }
const hand = new Vector3(), hip = new Vector3(), spot: [number, number] = [0, 0], next: [number, number] = [0, 0]
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

/** Lays the corners of a band across its line of knots: it turns a little as it falls, so that it is wide here and narrow there. */
function layBand({ at, knots: line, side, mesh }: Band, time: number) {
  for (let i = 0; i < knots; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(knots - 1, i + 1) * 3, dx = line[b] - line[a], dy = line[b + 1] - line[a + 1], long = Math.hypot(dx, dy) || 1
    const loose = i > toHip ? 1 : i < toHand ? 0.35 : 0, turn = Math.cos(i * 0.42 + side * 1.1 + time * 1.7 * loose)
    const wide = (i < toHand ? 0.17 : i <= toHip ? 0.1 : 0.21) * (0.62 + 0.38 * turn) * (i === knots - 1 ? 0.75 : 1), nx = -dy / long * wide, ny = dx / long * wide
    for (let k = 0; k < corners; k++) {
      const t = k / (corners - 1) * 2 - 1, o = (i * corners + k) * 3
      at[o] = line[i * 3] + nx * t; at[o + 1] = line[i * 3 + 1] + ny * t; at[o + 2] = line[i * 3 + 2] + 0.05 * Math.cos(t * 2.6 + i * 0.7) * side
    }
  }
  mesh.updateVerticesData('position', at)
}

/** Every knot after the hip keeps its distance to the one before, and sinks. */
function fall(band: Band, seconds: number, time: number) {
  const { knots: line, side } = band
  for (let i = 0; i <= toHand; i++) {
    const t = i / toHand, o = i * 3
    line[o] = side * 0.22 * (1 - t) + hand.x * t + side * 0.1 * Math.sin(t * Math.PI) + Math.sin(time * 1.1 + t * 4) * 0.03 * (1 - t)
    line[o + 1] = roof + (hand.y - roof) * t; line[o + 2] = -0.3 + (hand.z + 0.3) * t
  }
  for (let i = toHand + 1; i <= toHip; i++) {
    const t = (i - toHand) / (toHip - toHand), o = i * 3
    line[o] = hand.x + (hip.x - hand.x) * t + side * 0.24 * Math.sin(t * Math.PI); line[o + 1] = hand.y + (hip.y - hand.y) * t; line[o + 2] = hand.z + (hip.z + 0.17 - hand.z) * t
  }
  for (let i = toHip + 1; i < knots; i++) {
    const o = i * 3, p = o - 3, loose = (i - toHip) / (knots - toHip)
    line[o] += Math.sin(time * 2.3 + i * 0.5 + side) * 0.22 * seconds * loose + side * 0.16 * seconds
    line[o + 1] -= 2.5 * seconds
    const dx = line[o] - line[p], dy = line[o + 1] - line[p + 1], long = Math.hypot(dx, dy) || 1
    line[o] = line[p] + dx / long * link; line[o + 1] = line[p + 1] + dy / long * link
    line[o + 2] = -0.12 - 0.1 * side
    // The end lies on the sand.
    if (line[o + 1] < 0.08) line[o + 1] = 0.08
  }
}

/** One look at a way: how bright it is from `from` on to `to`, with light that runs along it. */
function brighten({ strength, light }: Way, act: Silks, from: number, to: number, base: number, run: number, time: number) {
  for (let i = 0; i < wayPoints; i++) {
    const far = i / (wayPoints - 1) * act.long, on = clamp((far - from) / 0.05 + 1) * clamp((to - far) / 0.05 + 1), wave = (far * 1.4 - time * 1.5) % 1, crest = Math.max(0, 1 - Math.abs((wave + 1) % 1 - 0.5) * 3.4)
    const s = on * (base + run * crest)
    strength[(i * 4 + 1) * 4 + 3] = s; strength[(i * 4 + 2) * 4 + 3] = s
  }
  light.mesh.updateVerticesData('color', strength)
}

export function drawSilks(s: SilksScene, show: Show<Silks>, seconds: number) {
  const { act } = show, { who, stage } = s, fallen = show.phase === 'fall', won = show.phase === 'won'
  s.time += seconds
  s.was = show.phase
  if (act.figure !== s.figure || show.part !== s.part || act.mode === 3) { s.figure = act.figure; s.part = show.part; layWay(s.ahead, act); layWay(s.trail, act) }

  // --- where they are ---
  onWay(act, fallen && show.at > 1.45 ? 0 : act.gone, spot)
  const wantX = spot[0] * half, wantY = middle + spot[1] * half - (fallen ? 0.25 * ease(show.at / 0.5) * (1 - ease((show.at - 1.45) / 0.6)) : 0), soft = 1 - Math.exp(-seconds * (fallen ? 5 : 16)), before = s.x
  s.x += (wantX - s.x) * soft
  s.y += (wantY - s.y) * soft
  const speed = seconds > 0 ? (s.x - before) / seconds : 0
  s.vx += (Math.max(-3, Math.min(3, speed)) - s.vx) * (1 - Math.exp(-seconds * 8))
  s.wrapped = fallen ? ease(show.at / 0.4) * (1 - ease((show.at - 1.6) / 0.4)) : 0
  const moving = act.held && !fallen && !won
  who.pose(fallen ? show.at < 1.7 ? wound : still : won ? proud : moving ? poses[act.figure % poses.length] : still, seconds, fallen ? 14 : 8)
  s.roll += ((fallen ? Math.sin(show.at * 4) * 0.12 * s.wrapped : -s.vx * 0.2 + Math.sin(s.time * 1.4) * 0.04) - s.roll) * (1 - Math.exp(-seconds * 9))
  // Wound up they turn with the silk, and out of it again; the last one is one long turn of joy.
  s.yaw = Math.PI + (fallen ? Math.PI * 4 * (ease(show.at / 0.9) - ease((show.at - 1.5) / 0.7)) : won ? Math.PI * 2 * ease(show.at / 1.6) : -s.vx * 0.12)
  who.turn(s.roll, s.yaw)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  // The light goes through their waist.
  hip.set(0, who.hip, 0).rotateByQuaternionToRef(who.root.rotationQuaternion!, hip)
  who.root.position.set(s.x - hip.x, s.y - hip.y, -hip.z)
  hip.addInPlace(who.root.position)
  if (s.wrapped > 0.5) hand.set(who.root.position.x, who.root.position.y + who.overHead(0.12), 0.05)
  else who.hand(1, hand)
  for (let i = 0; i < s.bands.length; i++) { fall(s.bands[i], seconds, s.time); layBand(s.bands[i], s.time) }
  s.cocoon.setEnabled(s.wrapped > 0.02)
  s.cocoon.position.copyFrom(who.root.position)
  s.cocoon.rotation.y = s.yaw
  s.cocoon.rotation.z = s.roll
  s.cocoon.scaling.set(1.35 - 0.35 * s.wrapped, 0.4 + 0.6 * s.wrapped, 1.35 - 0.35 * s.wrapped)

  // --- the light ---
  const there = !fallen && !won, on = there ? clamp(act.since / 0.25) : fallen ? Math.max(0, 1 - show.at / 0.3) : 0
  brighten(s.ahead, act, act.gone, Math.min(act.long, act.gone + act.sight), 0.42, 0.58, s.time)
  brighten(s.trail, act, act.out, act.gone, 0.8, 0, s.time)
  s.ahead.light.glow(on); s.trail.light.glow(on * 0.85)
  onWay(act, act.long, next)
  s.goal.mesh.position.set(next[0] * half, middle + next[1] * half, 0.12)
  s.goal.mesh.scaling.setAll(1 + 0.16 * Math.sin(s.time * 6))
  s.goal.mesh.rotation.z = s.time * 0.8
  // In the dark the star is seen only from near by.
  s.goal.glow(on * 0.95 * clamp((act.gone + act.sight - act.long) / 0.12 + 1))
  // What goes out behind them, the hotter the nearer it is.
  onWay(act, act.out, next)
  const close = clamp(1 - (act.gone - act.out) / 0.5)
  s.fire.mesh.position.set(next[0] * half, middle + next[1] * half, 0.14)
  s.fire.mesh.scaling.setAll(0.8 + 0.5 * close + 0.12 * Math.sin(s.time * 19))
  s.fire.glow(there && act.out > 0.01 ? 0.65 + 0.35 * close : 0)
  stage.sparks[0].place(s.x, s.y, 0.3, 0.8 + (won ? show.at * 1.4 : 0), won ? Math.max(0, 0.8 - show.at) : there && !act.held ? 0.22 + 0.12 * Math.sin(s.time * 5) : 0)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(s.x, s.y)
  who.root.computeWorldMatrix(true)
  who.settle()
}

/** Lays a way of light along the rules' own points: soft at both edges. */
function layWay({ at, light }: Way, act: Silks) {
  const { way } = act
  for (let i = 0; i < wayPoints; i++) {
    const a = Math.max(0, i - 1) * 2, b = Math.min(wayPoints - 1, i + 1) * 2, dx = way[b] - way[a], dy = way[b + 1] - way[a + 1], long = Math.hypot(dx, dy) || 1
    const aside = swayAt(act, way[i * 2 + 1])
    for (let k = 0; k < 4; k++) {
      const wide = (k === 0 ? 0.17 : k === 1 ? 0.06 : k === 2 ? -0.06 : -0.17), o = (i * 4 + k) * 3
      at[o] = (way[i * 2] + aside) * half - dy / long * wide; at[o + 1] = middle + way[i * 2 + 1] * half + dx / long * wide; at[o + 2] = 0
    }
  }
  light.mesh.updateVerticesData('position', at)
}
