// The ball of steel, in every frame: the rider led round it, those who cut across, the star, and the ten that are picked. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { crossing, way, type Globe } from '../../gameplay/globe'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** The middle of the ball, how large it is, and the round the wheels run on. */
export const centreY = 3.55, ballR = 2.85, rideR = 2.74, small = 0.6
export type GlobeScene = {
  stage: Stage
  who: Performer
  /** Turns with the place on the round; what rides sits on `bike`, which turns about its own middle. */ pivot: TransformNode
  bike: TransformNode
  /** The star on the way and the ring round it. */ star: Light
  halo: Light
  /** Where the finger has asked the bike to go. */ goal: Light
  others: TransformNode[]
  danger: Light[]
  /** The ten in the middle of the ball, and the one on its way there. */ slots: Light[]
  flying: Light
  had: number
  flown: number
  track: Light
  trail: Light
  bags: Mesh[]
  time: number
  angle: number
  facing: number
  fellAt: number
  was: string
}
const riding: Pose = { arm: [0.28, -0.22, 0.95], foot: [0.13, 0.42, 0.3], head: [0, 0.05] }
const waving: Pose = { arm: [0.35, 0.95, 0.2], other: [0.28, -0.22, 0.95], foot: [0.13, 0.42, 0.3], head: [0, -0.05] }
const dizzy: Pose = { arm: [0.9, 0.5, 0.2], foot: [0.22, 0.45, 0.35], head: [0.2, 0.1] }
/** Where each of the ten sits, two rows of five, and how long one is on its way there. */
export const slotX = (i: number) => (i % 5 - 2) * 0.62, slotY = (i: number) => centreY + 0.45 - Math.floor(i / 5) * 0.68
const flight = 0.45
const along = new Vector3(), up = new Vector3(), side = new Vector3(), at = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawGlobe(s: GlobeScene, show: Show<Globe>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', wave = act.waves[0]
  s.time += seconds
  if (show.phase !== s.was) { s.was = show.phase; s.fellAt = s.angle }
  if (playing) s.angle = act.angle
  else if (won) s.angle += act.pace * 0.6 * seconds
  else {
    // It slides down to the bottom of the ball by the short way.
    const low = Math.atan2(Math.sin(-Math.PI / 2 - s.fellAt), Math.cos(-Math.PI / 2 - s.fellAt)), k = clamp((show.at - 0.3) / 1.1)
    s.angle = s.fellAt + low * k * k * (3 - 2 * k)
  }
  const { angle } = s
  s.pivot.position.set(Math.cos(angle) * rideR, centreY + Math.sin(angle) * rideR, 0)
  s.pivot.rotation.z = angle + Math.PI / 2
  // It looks the way it rides, and keeps on looking that way when it stands.
  const forth = won || act.speed > 0.15 ? 0 : act.speed < -0.15 ? Math.PI : s.facing > Math.PI / 2 ? Math.PI : 0, bumped = act.clock - act.bumpedAt
  s.facing += (forth - s.facing) * (1 - Math.exp(-seconds * 13))
  s.bike.rotation.y = s.facing
  s.bike.rotation.z = fallen ? Math.sin(show.at * 9) * 0.25 * Math.exp(-show.at * 1.5) : playing && bumped < 0.6 ? Math.sin(bumped * 30) * 0.4 * (0.6 - bumped) : 0
  who.pose(fallen ? dizzy : won ? waving : riding, seconds, 12)
  // Their face leans towards the seats, whichever way they ride.
  who.turn(0, -Math.PI / 2 - 0.55 * Math.cos(s.facing))
  who.root.position.set(-0.2, 0.74 - who.hip * small, 0)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')

  // --- the star: the thing to ride to, swelling as the bike comes near ---
  const near = playing ? clamp(1 - Math.abs(way(act.angle, act.star)) / 0.8) : 0, big = show.part === 'breath' ? 1.35 : 1, x = Math.cos(act.star) * rideR, y = centreY + Math.sin(act.star) * rideR
  s.star.mesh.position.set(x, y, 0.45)
  s.star.mesh.scaling.setAll(big * (1 + near * 0.4 + 0.08 * Math.sin(s.time * 6)))
  s.star.mesh.rotation.z = Math.sin(s.time * 2) * 0.2
  s.star.glow(playing ? 1 : 0)
  s.halo.mesh.position.set(x, y, 0.4)
  s.halo.mesh.scaling.setAll(big * (1 + near * 0.3))
  s.halo.glow(playing ? 0.4 + near * 0.6 : 0)
  if (act.wish !== null) s.goal.mesh.position.set(Math.cos(act.wish) * rideR, centreY + Math.sin(act.wish) * rideR, 0.35)
  s.goal.glow(playing && act.wish !== null ? 0.8 : 0)

  // --- those who cross: they run over the ball from behind to the front, straight through the red place ---
  for (let i = 0; i < s.others.length; i++) {
    const on = playing && !!wave && i < wave.spots.length, over = on ? (act.clock - wave.at - crossing / 2) * 3.7 : 9, other = s.others[i]
    other.setEnabled(on && Math.abs(over) < 1.5)
    const danger = s.danger[i]
    danger.glow(on ? 0.22 + 0.78 * clamp((act.clock - wave.from) / (wave.at - wave.from)) ** 2 : 0)
    if (!on) continue
    const spot = wave.spots[i], cos = Math.cos(spot), sin = Math.sin(spot)
    danger.mesh.rotation.z = spot
    up.set(-cos * Math.cos(over), -sin * Math.cos(over), -Math.sin(over))
    along.set(-cos * Math.sin(over), -sin * Math.sin(over), Math.cos(over))
    Vector3.CrossToRef(along, up, side)
    Quaternion.RotationQuaternionFromAxisToRef(along, up, side, other.rotationQuaternion!)
    other.position.set(-up.x * rideR, centreY - up.y * rideR, -up.z * rideR)
  }

  // --- level 3: it rides on the same round, after the player, in a red light of its own ---
  if (act.mode === 3) {
    const other = s.others[0], cos = Math.cos(act.chaser), sin = Math.sin(act.chaser), dir = act.chasing < 0 ? -1 : 1
    other.setEnabled(playing || (fallen && show.at < 1.6))
    up.set(-cos, -sin, 0)
    along.set(-sin * dir, cos * dir, 0)
    Vector3.CrossToRef(along, up, side)
    Quaternion.RotationQuaternionFromAxisToRef(along, up, side, other.rotationQuaternion!)
    other.position.set(cos * rideR, centreY + sin * rideR, 0)
    s.danger[0].mesh.rotation.z = act.chaser
    s.danger[0].glow(playing ? 0.55 + 0.25 * Math.sin(s.time * 8) : 0)
  }

  // --- the ten in the middle: each flies there from where it was picked ---
  if (show.bulbs > s.had) s.flown = 0
  s.had = show.bulbs
  s.flown += seconds
  const flying = s.flown < flight && show.bulbs > 0, last = show.bulbs - 1
  for (let i = 0; i < s.slots.length; i++) {
    const lit = i < show.bulbs && !(flying && i === last), slot = s.slots[i]
    slot.mesh.scaling.setAll(won ? 1.1 + 0.18 * Math.abs(Math.sin(show.at * 6 - i * 0.5)) : lit ? 1 : 0.85)
    slot.glow(lit ? 1 : 0.34)
  }
  if (flying) {
    const k = s.flown / flight, fx = Math.cos(act.gotAngle) * rideR, fy = centreY + Math.sin(act.gotAngle) * rideR
    s.flying.mesh.position.set(fx + (slotX(last) - fx) * k, fy + (slotY(last) - fy) * k, 0.5)
    s.flying.mesh.rotation.z = k * 5
  }
  s.flying.glow(flying ? 1 : 0)

  // --- light ---
  s.track.glow(playing ? 0.2 : 0.12)
  s.trail.mesh.rotation.z = angle
  s.trail.mesh.scaling.y = won ? 1 : Math.max(-1, Math.min(1, act.speed / act.pace)) || 0.01
  s.trail.glow(fallen ? 0 : 0.9)
  // Whoever was caught sits between three bags of air.
  const puff = fallen ? clamp(show.at / 0.22) * clamp((2.3 - show.at) / 0.3) : 0
  for (let i = 0; i < s.bags.length; i++) {
    const bag = s.bags[i]
    bag.setEnabled(puff > 0.02)
    bag.scaling.setAll(puff * (1.35 + 0.08 * Math.sin(show.at * 11 + i)))
    bag.position.set((i - 1) * 0.62, i === 1 ? 1.25 : 0.55, 0.35)
  }
  at.set(Math.cos(angle) * (rideR - 0.7), centreY + Math.sin(angle) * (rideR - 0.7), 0)
  stage.sparks[0].place(at.x, at.y, 0.4, 0.9, won ? 0.35 : 0)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(at.x * 0.8, at.y)
  who.root.computeWorldMatrix(true)
  who.settle()
}
