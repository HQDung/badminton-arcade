// The ball of steel, in every frame: the rider on the round, those who cross, and the red light where they will. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { crossing, type Globe } from '../../gameplay/globe'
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
  others: TransformNode[]
  danger: Light[]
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
const along = new Vector3(), up = new Vector3(), side = new Vector3(), at = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawGlobe(s: GlobeScene, show: Show<Globe>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', wave = act.waves[0]
  s.time += seconds
  if (show.phase !== s.was) { s.was = show.phase; s.fellAt = s.angle }
  if (playing) s.angle = act.angle
  else if (won) s.angle += act.dir * act.pace * 0.8 * seconds
  else {
    // It slides down to the bottom of the ball by the short way.
    const low = Math.atan2(Math.sin(-Math.PI / 2 - s.fellAt), Math.cos(-Math.PI / 2 - s.fellAt)), k = clamp((show.at - 0.3) / 1.1)
    s.angle = s.fellAt + low * k * k * (3 - 2 * k)
  }
  const { angle } = s
  s.pivot.position.set(Math.cos(angle) * rideR, centreY + Math.sin(angle) * rideR, 0)
  s.pivot.rotation.z = angle + Math.PI / 2
  s.facing += ((act.dir > 0 ? 0 : Math.PI) - s.facing) * (1 - Math.exp(-seconds * 13))
  s.bike.rotation.y = s.facing
  s.bike.rotation.z = fallen ? Math.sin(show.at * 9) * 0.25 * Math.exp(-show.at * 1.5) : -0.12 * clamp(Math.abs(act.dir * act.pace - act.speed) / 3)
  who.pose(fallen ? dizzy : won ? waving : riding, seconds, 12)
  // Their face leans towards the seats, whichever way they ride.
  who.turn(0, -Math.PI / 2 - 0.55 * Math.cos(s.facing))
  who.root.position.set(-0.2, 0.74 - who.hip * small, 0)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')

  // --- those who cross: they run over the ball from behind to the front, straight through the red place ---
  for (let i = 0; i < s.others.length; i++) {
    const on = playing && !!wave && i < wave.spots.length, turn = on ? (act.clock - wave.at - crossing / 2) * 3.7 : 9, other = s.others[i]
    other.setEnabled(on && Math.abs(turn) < 1.5)
    const danger = s.danger[i]
    danger.glow(on ? 0.22 + 0.78 * clamp((act.clock - wave.from) / (wave.at - wave.from)) ** 2 : 0)
    if (!on) continue
    const spot = wave.spots[i], cos = Math.cos(spot), sin = Math.sin(spot)
    danger.mesh.rotation.z = spot
    up.set(-cos * Math.cos(turn), -sin * Math.cos(turn), -Math.sin(turn))
    along.set(-cos * Math.sin(turn), -sin * Math.sin(turn), Math.cos(turn))
    Vector3.CrossToRef(along, up, side)
    Quaternion.RotationQuaternionFromAxisToRef(along, up, side, other.rotationQuaternion!)
    other.position.set(-up.x * rideR, centreY - up.y * rideR, -up.z * rideR)
  }

  // --- light ---
  s.track.glow(playing ? 0.2 : 0.12)
  s.trail.mesh.rotation.z = angle
  s.trail.mesh.scaling.y = won ? act.dir : Math.max(-1, Math.min(1, act.speed / act.pace)) || 0.01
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
