// The walker on the rope, in every frame. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { alongRope, type Rope } from '../../gameplay/rope'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import { size, turnBody, type Pose } from '../performer.hot'
import { poleHalf } from '../propSizes'
import type { Light, Stage } from '../stage'
import { flap, fold, type Winged } from './doves.hot'

/** The rope comes from the back of the ring towards us, a little aslant, so that one sees them lean and sees the rope as well. */
export const ropeY = 2.75, ropeEnd = 2.55, ropeYaw = 0.5, netY = 0.95, streaks = 7
export type RopeScene = {
  stage: Stage
  who: Performer
  pole: Mesh
  balloon: Mesh
  net: Mesh
  /** From the back end to the feet, and from the front end. */ halves: Mesh[]
  /** The light on one leg: warm while the pole is in it, blue while it is not. */ zone: Light[]
  /** Level 3: they come down on the pole and stay. */ birds: Omit<Winged, 'glow'>[]
  breaths: Light[]
  time: number
  x: number
  y: number
  z: number
  stride: number
  before: number
  was: 'play' | 'fall' | 'won'
  /** Which way they fell. */ side: number
  fell: number
  bounce: number
  bounceSpeed: number
  poleY: number
  poleSpeed: number
  /** Since the balloon bumped the pole, and where it is. */ floatAt: number
  floatSide: number
  floatX: number
  floatY: number
  floatZ: number
}
const footA = [0.015, 0, 0] as [number, number, number], footB = [0.015, 0, 0] as [number, number, number]
const holding: Pose = { arm: [0.6, -0.42, 0.62], foot: footA, foot2: footB, head: [0, 0.06] }
const oneLeg: Pose = { arm: [0.72, -0.2, 0.55], foot: [0.01, 0, 0], foot2: [0.02, 0.3, 0.3], head: [0, 0] }
const proud: Pose = { arm: [0.42, 0.95, 0.42], foot: [0.01, 0, 0], foot2: [0.1, 0.26, -0.3], head: [0, -0.1] }
const hanging: Pose = { arm: [0.72, 0.8, -0.3], other: [0.75, 0.1, 0.3], foot: [0.1, 0, 0.08], foot2: [0.14, 0.06, -0.14], head: [0, -0.25] }
const dropped: Pose = { arm: [0.8, 0.45, 0.3], foot: [0.14, 0.22, 0.4], foot2: [0.16, 0.26, 0.34], head: [0, 0.1] }
const shrug: Pose = { arm: [0.95, 0.05, 0.4], foot: [0.1, 0, 0], head: [0.2, 0] }
const hand = new Vector3(), other = new Vector3(), grip = new Vector3()
const ahead = Math.cos(ropeYaw), aside = Math.sin(ropeYaw)
const steep = 0.5
/** Metres the rope swings aside in its middle, and where the birds sit along the pole. */
const swings = 1, perch = 0.3
const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }

/** Draws one half of the rope out from its end to where the feet press it down. */
function draw(rope: Mesh, from: number, to: number, down: number, side: number) {
  const long = Math.hypot(to - from, down, side)
  rope.position.set(0, ropeY, from)
  rope.rotation.set(Math.asin(down / long), Math.atan2(side, to - from), 0)
  rope.scaling.z = long
}

export function drawRope(s: RopeScene, show: Show<Rope>, seconds: number) {
  const { act } = show, { who, stage } = s, fallen = show.phase === 'fall', won = show.phase === 'won', still = show.part === 'breath' || won
  s.time += seconds
  if (show.phase !== s.was) {
    s.was = show.phase
    if (fallen) { s.side = Math.sign(act.lost ?? 1); s.fell = 0; s.bounce = s.bounceSpeed = 0; s.poleY = who.hands.y + s.y; s.poleSpeed = 1.2 }
  }
  const at = alongRope(act.walked) * (ropeEnd - 0.55), sunk = 0.07 + 0.15 * (1 - (at / ropeEnd) ** 2)
  const step = s.before < 0 ? 0 : act.walked - s.before
  s.before = act.walked
  // One foot before the other on one line: a step for every third of a metre.
  s.stride += Math.abs(step) < 0.02 ? step * 5 * (ropeEnd - 0.55) * (act.walked < 0.4 || act.walked >= 0.8 ? 1 : -1) / 0.34 : 0
  const swing = Math.sin(s.stride * Math.PI), lift = Math.cos(s.stride * Math.PI)
  footA[2] = swing * 0.13; footB[2] = -swing * 0.13
  footA[1] = Math.max(0, lift) * 0.07; footB[1] = Math.max(0, -lift) * 0.07

  const shiver = Math.sin(s.time * 5.2) * 0.012 * (1 - Math.abs(act.tilt)), lean = act.tilt * steep * 0.62
  const sway = act.sway * swings * (1 - (at / ropeEnd) ** 4), px = at * aside + sway * ahead, pz = at * ahead - sway * aside, footY = ropeY - sunk + 0.015
  let hold = sunk
  if (fallen) {
    s.fell += seconds
    const t = s.fell
    if (t < 1.15) {
      // Down past the rope, and one hand has it.
      const k = ease(t / 0.4)
      who.pose(hanging, seconds, 13)
      who.turn(Math.sin(Math.max(0, t - 0.3) * 5) * 0.2 * Math.exp(-t) * s.side - s.side * 0.5 * (1 - k) + 0.3 * k, Math.PI + ropeYaw * 0.5)
      who.hand(1, hand)
      s.x += (px - (hand.x - who.root.position.x) - s.x) * k
      s.y += (ropeY - sunk - 0.05 - (hand.y - who.root.position.y) - s.y) * k
      s.z += (pz + 0.12 - (hand.z - who.root.position.z) - s.z) * k
      hold = sunk + 0.1 * k
    } else {
      // Into the net, which gives and throws them up once more.
      const low = netY - 0.34
      s.bounceSpeed -= 11 * seconds
      s.y += s.bounceSpeed * seconds
      if (s.y < low && s.bounceSpeed < 0) { s.bounce = -s.bounceSpeed; s.bounceSpeed *= s.bounceSpeed < -1.6 ? -0.42 : 0; s.y = low }
      s.z += (pz - s.z) * (1 - Math.exp(-seconds * 4))
      who.pose(t < 2.05 ? dropped : shrug, seconds, 12)
      who.turn(0, Math.PI + ropeYaw * 0.5, t < 2.05 ? -0.35 : 0)
      hold = 0.05
    }
    who.mood('miss')
  } else {
    const soft = 1 - Math.exp(-seconds * 11)
    s.x += (px + Math.sin(lean) * 0.06 - s.x) * soft
    s.y += (footY - s.y) * soft
    s.z += (pz - s.z) * soft
    who.pose(won ? proud : still ? oneLeg : holding, seconds, 12)
    who.turn(-lean - shiver, Math.PI + ropeYaw)
    who.mood(won || still ? 'fire' : Math.abs(act.tilt) > 0.6 ? 'miss' : 'normal')
  }
  who.root.position.set(s.x, s.y, s.z)
  draw(s.halves[0], -ropeEnd, at, hold, sway)
  draw(s.halves[1], ropeEnd, at, hold, sway)
  s.bounce *= Math.exp(-seconds * 5)
  s.net.scaling.y = 1 + s.bounce * 0.42 * Math.cos(s.time * 14)

  // --- the pole ---
  if (fallen) {
    s.poleSpeed -= 9.5 * seconds
    s.poleY += s.poleSpeed * seconds
    if (s.poleY < netY - 0.12) { s.poleY = netY - 0.12; s.poleSpeed *= -0.35 }
    s.pole.position.y = s.poleY
    s.pole.position.z += (pz + 0.55 - s.pole.position.z) * (1 - Math.exp(-seconds * 3))
    turnBody(s.pole.rotationQuaternion!, -s.side * 0.5 * Math.exp(-s.fell * 2.5), ropeYaw + Math.min(0.5, s.fell * 0.6), 0)
  } else {
    who.hand(0, hand); who.hand(1, other)
    grip.copyFrom(hand).addInPlace(other).scaleInPlace(0.5)
    s.pole.position.copyFrom(grip)
    turnBody(s.pole.rotationQuaternion!, -act.tilt * steep - (still ? 0 : act.pole * 0.07), ropeYaw, 0)
  }

  // --- what pushes ---
  let blowing = 0, way = 1, when = 0, coming = false
  for (let i = 0; i < act.gusts.length; i++) {
    const gust = act.gusts[i], until = gust.at - act.clock
    if (gust.kind === 'wind') { blowing = Math.min(1, Math.max(0, 1 - until / 0.9)) * Math.min(1, Math.max(0, (gust.until + 0.3 - act.clock) / 0.5)); way = gust.side; when = 0.9 - until }
    else if (gust.kind === 'balloon') {
      // It rises under the end of the pole that it is going to lift.
      coming = true
      const t = ease(1 - until / 1.25), side = -gust.side
      s.floatSide = side
      s.floatAt = Math.max(0, -until)
      const endX = s.pole.position.x + side * ahead * (poleHalf - 0.2), endY = s.pole.position.y - side * Math.sin(act.tilt * steep) * poleHalf - 0.28, endZ = s.pole.position.z - side * aside * (poleHalf - 0.2)
      s.floatX = endX + side * 1.5 * (1 - t); s.floatY = endY - 1.7 * (1 - t); s.floatZ = endZ
    }
  }
  if (!coming && s.floatAt < 3) { s.floatAt += seconds; s.floatY += seconds * (0.8 + s.floatAt); s.floatX += seconds * s.floatSide * 0.5 }
  s.balloon.setEnabled(coming || s.floatAt < 3)
  s.balloon.position.set(s.floatX, s.floatY, s.floatZ)
  s.balloon.rotation.set(0, s.time * 0.6, Math.sin(s.time * 2.3) * 0.12)
  // --- the birds: each on its own end, the first one furthest out ---
  let leftOnes = 0, rightOnes = 0
  for (let i = 0; i < s.birds.length; i++) {
    const bird = s.birds[i], gust = i < act.gusts.length && act.gusts[i].kind === 'bird' ? act.gusts[i] : null
    bird.root.setEnabled(!!gust && !won)
    if (!gust || won) continue
    const row = gust.side < 0 ? leftOnes++ : rightOnes++, out = gust.side * (poleHalf - 0.22 - row * perch), tip = act.tilt * steep
    const here = ease(1 - (gust.at - act.clock) / 1.25), gone = fallen ? ease(show.at * 1.4) : ease((act.clock - gust.until + 0.35) / 0.7), sits = here >= 1 && gone <= 0, away = 1 - here + gone
    bird.root.position.set(s.pole.position.x + out * ahead + gust.side * away * 1.3, s.pole.position.y - Math.sin(tip) * out + 0.13 + away * 2.4, s.pole.position.z - out * aside + 0.05)
    bird.root.rotation.set(-0.1, -gust.side * 0.5 + (sits ? Math.sin(s.time * 2 + i) * 0.35 : 0), 0)
    if (sits) fold(bird)
    else flap(bird, s.time * 16 + i, 0.7)
  }
  for (let i = 0; i < s.breaths.length; i++) {
    const { mesh } = s.breaths[i], run = (when * 0.75 + i * 0.29) % 1
    mesh.position.set(s.x + way * (run * 5 - 2.5), ropeY + 0.1 + ((i * 0.618) % 1) * 2.1 + Math.sin(run * 6 + i) * 0.06, s.z + 0.5)
    mesh.scaling.set(way * (0.45 + (i % 3) * 0.14), 1, 1)
    s.breaths[i].glow(fallen ? 0 : blowing * Math.sin(run * Math.PI))
  }

  // --- the light on one leg ---
  const lit = show.part === 'breath' && show.phase === 'play' ? Math.min(1, act.clock / 1.2) : 0, inside = Math.abs(act.tilt) <= act.zone
  for (let i = 0; i < 2; i++) {
    s.zone[i].mesh.position.set(s.pole.position.x, s.pole.position.y, s.pole.position.z - 0.12)
    s.zone[i].mesh.rotation.y = ropeYaw
    s.zone[i].mesh.scaling.y = Math.tan(act.zone * steep) * 1.95
    s.zone[i].glow(lit * (inside === (i === 0) ? 0.62 : 0))
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  stage.follow(s.x, s.y + 0.8 * size)
  who.root.computeWorldMatrix(true)
  who.settle()
}
