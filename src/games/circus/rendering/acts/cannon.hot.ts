// The human cannonball, in every frame: the barrel that swings, the arc of light, the flight and the net. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { fireNow, toNet, toRing, type Cannon } from '../../gameplay/cannon'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { barrelLong, cannonAxis } from '../propSizes'
import type { Light, Stage } from '../stage'

/** Where the cannon stands, where the ring hangs, and where the net is. */
export const cannonX = -2.2, ringX = 0.85, netX = 2.35, netY = 0.75, ringR = 0.74, arcPieces = 30
export const ringY = (aim: number) => 1.75 + aim * 3
export type CannonScene = {
  stage: Stage
  who: Performer
  barrel: TransformNode
  ring: Mesh
  rim: Light
  gold: Light
  /** Level 2: where the shot crosses the way of the ring. */ mark: Light
  arc: Light
  arcAt: Float32Array
  puff: Light
  net: Mesh
  pillows: Mesh[]
  time: number
  ready: number
  angle: number
  ringAt: number
  flash: number
  kick: number
  was: number
  at: { x: number; y: number }
}
const inside: Pose = { arm: [0.12, -1, 0.05], foot: [0.06, 0, 0], head: [0, -0.35] }
const flying: Pose = { arm: [0.16, 0.98, 0.06], foot: [0.06, 0, 0], head: [0, -0.5] }
const tumbling: Pose = { arm: [0.85, 0.5, 0.3], foot: [0.2, 0.15, 0.2], head: [0.2, 0.1] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const angleOf = (aim: number) => 0.42 + aim * 0.68

/** The way through the air: past the ring's height at `toRing`, down into the net at `toNet`. */
function fly(s: CannonScene, aim: number, seconds: number) {
  const a = angleOf(aim), x0 = cannonX + Math.cos(a) * barrelLong, y0 = cannonAxis + Math.sin(a) * barrelLong, k = seconds / toNet, m = toRing / toNet
  // A parabola through the mouth, the ring and the net; across it goes just so that the ring is passed in time.
  const bendY = (ringY(aim) - y0 - (netY - y0) * m) / (m * (1 - m)), bendX = (ringX - x0 - (netX - x0) * m) / (m * (1 - m))
  s.at.x = x0 + (netX - x0) * k + bendX * k * (1 - k)
  s.at.y = y0 + (netY - y0) * k + bendY * k * (1 - k)
}

export function drawCannon(s: CannonScene, show: Show<Cannon>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', away = playing && act.flown >= 0
  s.time += seconds
  if (away && s.was < 0) { s.kick = 1; s.flash = 1 }
  s.was = act.flown
  s.kick *= Math.exp(-seconds * 7)
  s.flash *= Math.exp(-seconds * 4.5)
  const aim = away || fallen ? act.shot : act.aim
  s.angle += (angleOf(aim) - s.angle) * (1 - Math.exp(-seconds * (act.way === 2 ? 12 : 40)))
  s.barrel.rotation.z = s.angle
  s.barrel.position.set(cannonX - Math.cos(s.angle) * s.kick * 0.28, cannonAxis - Math.sin(s.angle) * s.kick * 0.12, 0)
  s.barrel.scaling.set(1 + s.kick * 0.1, 1 - s.kick * 0.06, 1 - s.kick * 0.06)

  // --- whoever flies ---
  if (away || fallen) {
    const since = away ? act.flown : toRing + show.at, k = clamp(since / toNet)
    fly(s, act.shot, k * toNet)
    const x = s.at.x, y = s.at.y
    fly(s, act.shot, Math.min(toNet, k * toNet + 0.03))
    const way = Math.atan2(s.at.y - y, s.at.x - x || 0.001), landed = fallen && since > toNet
    // Head first along the way; whoever missed turns over and sits up among the pillows.
    who.pose(fallen ? tumbling : flying, seconds, 14)
    if (landed) { who.turn(Math.sin(show.at * 8) * 0.1 * Math.exp(-(show.at - 0.5)), Math.PI); who.root.position.set(netX - 0.25, 0.2 + Math.abs(Math.sin((show.at - 0.53) * 6)) * 0.4 * Math.exp(-(show.at - 0.53) * 3), 0.7) }
    else {
      const roll = way - Math.PI / 2 - (fallen ? show.at * 7 : 0)
      who.turn(roll, Math.PI)
      who.root.position.set(x + Math.sin(roll) * who.hip, y - Math.cos(roll) * who.hip, 0.1)
    }
  } else if (won) {
    who.pose(cheer, seconds, 12)
    who.turn(0, Math.PI)
    who.root.position.set(netX - 0.4, netY + Math.abs(Math.sin(show.at * 4.5)) * 0.9, 0.1)
  } else {
    // Only the head looks out of the barrel.
    const out = barrelLong - 1.32 + 0.03 * Math.sin(s.time * 6)
    who.pose(inside, seconds, 30)
    who.turn(s.angle - Math.PI / 2, Math.PI)
    who.root.position.set(s.barrel.position.x + Math.cos(s.angle) * out, s.barrel.position.y + Math.sin(s.angle) * out, 0)
  }
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')

  // --- the ring and the arc: gold while the way leads through it ---
  const now = playing && fireNow(act)
  s.ready += ((now ? 1 : 0) - s.ready) * (1 - Math.exp(-seconds * 28))
  s.ringAt += (ringY(act.target) - s.ringAt) * (1 - Math.exp(-seconds * (act.way === 2 ? 40 : 10)))
  s.ring.setEnabled(!won)
  s.ring.position.set(ringX, s.ringAt, 0)
  s.rim.mesh.position.copyFrom(s.ring.position)
  s.gold.mesh.position.copyFrom(s.ring.position)
  // The ring is not there yet when it is time to fire: the gold shows where the two will meet.
  if (act.way === 2 && !away) s.gold.mesh.position.y = ringY(act.aim)
  s.mark.mesh.position.set(ringX, ringY(act.aim), 0)
  s.mark.glow(act.way === 2 && playing ? 0.55 * (1 - s.ready) : 0)
  const through = away && act.flown > toRing && act.flown < toRing + 0.35 ? 1 : 0
  s.rim.glow(won ? 0 : act.way === 2 ? 0.8 : 0.6 * (1 - s.ready))
  s.gold.glow(playing ? Math.max(s.ready, through) : 0)
  s.gold.mesh.scaling.setAll(1 + 0.12 * Math.max(s.ready, through))
  if (playing && !away) {
    for (let i = 0; i <= arcPieces; i++) {
      // It flows from the mouth to the ring in short dashes.
      const t = 0.05 + i / arcPieces * (toRing - 0.05)
      fly(s, act.aim, t)
      const x = s.at.x, y = s.at.y
      fly(s, act.aim, t + 0.02)
      const dx = s.at.x - x, dy = s.at.y - y, long = Math.hypot(dx, dy) || 1, wide = 0.075
      for (let k = 0; k < 3; k++) { const at = (i * 3 + k) * 3; s.arcAt[at] = x - dy / long * wide * (k - 1); s.arcAt[at + 1] = y + dx / long * wide * (k - 1); s.arcAt[at + 2] = 0.35 }
    }
    s.arc.mesh.updateVerticesData('position', s.arcAt)
  }
  s.arc.glow(playing && !away ? 0.6 + 0.4 * s.ready : 0)
  s.puff.mesh.position.set(cannonX + Math.cos(s.angle) * (barrelLong + 0.3), cannonAxis + Math.sin(s.angle) * (barrelLong + 0.3), 0.6)
  s.puff.mesh.scaling.setAll(1 + (1 - s.flash) * 1.4)
  s.puff.glow(s.flash > 0.03 ? s.flash : 0)

  // --- the net gives, and pillows pile up for whoever flew past the ring ---
  const land = away && act.flown > toNet - 0.12 ? 1 : won ? Math.max(0, 1 - Math.abs(Math.sin(show.at * 4.5)) * 4) : 0
  s.net.position.set(netX, netY - 0.1 - land * 0.12, 0.1)
  s.net.setEnabled(!fallen)
  const soft = fallen ? clamp(show.at / 0.3) * clamp((2.3 - show.at) / 0.3) : 0
  for (let i = 0; i < s.pillows.length; i++) { const pillow = s.pillows[i]; pillow.setEnabled(soft > 0.02); pillow.position.set(netX - 0.25 + (i - 1) * 0.62, 0.02 + (i === 1 ? 0.12 : 0), 0.55 + (i === 1 ? -0.3 : 0.1)); pillow.scaling.setAll(soft) }
  stage.sparks[0].place(ringX, s.ringAt, 0.4, 1.8, through * 0.4)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(away || fallen || won ? who.root.position.x : cannonX + 0.6, 1.5)
  who.root.computeWorldMatrix(true)
  who.settle()
}
