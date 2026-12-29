// The seesaw, in every frame: the board, the one who flies, the partner and the arrow of light. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { pointing, tooLate, ways, type Seesaw } from '../../gameplay/seesaw'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import { size, type Pose } from '../performer.hot'
import { armchairSeat, boardHalf, boardHeight } from '../propSizes'
import type { Light, Stage } from '../stage'

/** Metres from the middle of the picture to where a swipe counts 1, and how high that middle is. */
export const half = 2.6, middle = 3.8
/** The axle, so that the player's end lies in the middle of the ring; and the armchair on its other side. */
export const axleX = boardHalf, chairX = -1.75
export type SeesawScene = {
  stage: Stage
  who: Performer
  partner: Performer
  board: TransformNode
  chair: TransformNode
  arrow: Light
  /** Level 3: the arrow that means the other way. */ arrowBlue: Light
  arrowGlow: Light
  burst: Light
  time: number
  /** How the board lies, more than 0 with the partner's end up. */ lean: number
  /** The middle of the body, where the arrow stays with it. */ x: number
  y: number
  fromX: number
  fromY: number
  was: string
  /** The last way done, when, and how far they are turned for good. */ trick: number
  trickAt: number
  done: number
  launchedAt: number
  arrowSize: number
  shown: number
}

const ready: Pose = { arm: [0.4, -0.5, 0.75], foot: [0.1, 0.1, 0.03], head: [0, 0.05] }
const flying: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.07, 0, 0], head: [0, -0.05] }
const wide: Pose = { arm: [0.8, 0.8, 0], foot: [0.3, 0.05, 0], head: [0, 0] }
const tucked: Pose = { arm: [0.2, -0.6, 0.75], foot: [0.09, 0.3, 0.26], head: [0, 0.3] }
const slim: Pose = { arm: [0.12, -0.35, 0.5], foot: [0.045, 0, 0], head: [0, 0] }
const landing: Pose = { arm: [0.95, 0.3, 0.25], foot: [0.12, 0.08, 0.02], head: [0, 0] }
const startled: Pose = { arm: [0.8, 0.75, 0.2], foot: [0.18, 0.2, 0.3], head: [0, -0.15] }
const seated: Pose = { arm: [0.55, -0.55, 0.65], foot: [0.13, 0.4, 0.44], head: [0, 0] }
const proud: Pose = { arm: [0.55, 0.95, 0.1], foot: [0.1, 0, 0], head: [0, -0.1] }
const jumping: Pose = { arm: [0.5, 0.85, 0.2], foot: [0.09, 0.16, 0.05], head: [0, 0.1] }
const bowing: Pose = { arm: [0.35, -0.7, 0.6], other: [0.9, 0.1, -0.3], foot: [0.1, 0, 0], head: [0, -0.2] }

const steep = 0.29, tau = Math.PI * 2, centre = 0.8 * size, trickTime = 0.62, highest = 3.35
const mid = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }
/** How high an end of the board is: -1 the player's, 1 the partner's. */
const endY = (lean: number, side: number) => boardHeight + 0.05 + Math.sin(lean) * boardHalf * side
/** Up at once, long at the top, and down at once: 0 to 1 and back. */
const arc = (t: number) => 1 - Math.abs(clamp(t) * 2 - 1) ** 2.5

/** Puts the middle of the body at a place, turned as it is. */
function byMiddle(who: Performer, x: number, y: number, z: number) {
  mid.set(0, centre, 0).rotateByQuaternionToRef(who.root.rotationQuaternion!, mid)
  who.root.position.set(x - mid.x, y - mid.y, z - mid.z)
}

export function drawSeesaw(s: SeesawScene, show: Show<Seesaw>, seconds: number) {
  const { act } = show, { stage, who, partner } = s, fallen = show.phase === 'fall', won = show.phase === 'won', flight = !fallen && !won && act.phase === 'flight', now = show.phase === 'play' ? act.phase : show.phase
  s.time += seconds
  if (now !== s.was) {
    s.was = now
    s.fromX = s.x; s.fromY = s.y
    if (now === 'flight') s.launchedAt = s.time
    s.done = 0
    s.trick = -1
  }
  if (flight && act.done !== s.done) { s.trick = act.done > 0 ? act.calls[act.done - 1] : -1; s.trickAt = s.time; s.done = act.done }

  // --- the board: whoever is in the air has their end up ---
  const wanted = flight || fallen ? -steep : steep
  s.lean += (wanted - s.lean) * (1 - Math.exp(-seconds * 26))
  s.board.rotation.z = s.lean

  // --- the one who flies ---
  let roll = 0, yaw = Math.PI, bend = 0
  who.mood(fallen && show.at < 1.7 ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  if (flight) {
    const t = act.at / act.time, k = (s.time - s.trickAt) / trickTime
    let pose = t > 0.86 ? landing : flying, up = 0
    if (s.trick >= 0 && k < 1) {
      const turned = ease(k)
      if (s.trick === 0 || s.trick === 2) { pose = wide; roll = (s.trick === 0 ? -1 : 1) * tau * turned }
      else if (s.trick === 1) { pose = tucked; bend = tau * turned; up = 0.35 * Math.sin(clamp(k) * Math.PI) }
      else { pose = slim; yaw += tau * 2 * turned; up = -0.3 * Math.sin(clamp(k) * Math.PI) }
    }
    who.pose(pose, seconds, 15)
    who.turn(roll, yaw, bend)
    // The longer the flight, the higher it goes.
    s.x = 0
    s.y = endY(s.lean, -1) + centre + arc(t) * Math.min(highest, act.time * 1.3) + up
    byMiddle(who, s.x, s.y, 0)
  } else if (fallen) {
    // Down into the armchair, which slides; a breath; and back to the board in one jump.
    const seatX = chairX, seatY = armchairSeat + 0.02 + 0.42 * size, drop = clamp(show.at / 0.55), back = ease((show.at - 1.75) / 0.5)
    who.pose(drop < 0.8 ? startled : back > 0 ? back < 0.85 ? jumping : ready : seated, seconds, 14)
    who.turn(0, Math.PI, drop < 1 ? -0.55 * drop : -0.18 * (1 - back))
    if (back <= 0) {
      const sink = drop >= 1 ? 0.13 * Math.exp(-(show.at - 0.55) * 5) * Math.cos((show.at - 0.55) * 16) : 0
      s.x = s.fromX + (seatX - s.fromX) * drop
      s.y = s.fromY + (seatY - s.fromY) * drop * drop - sink
      byMiddle(who, s.x, s.y, 0.12)
    } else {
      s.x = seatX * (1 - back)
      s.y = seatY + (endY(s.lean, -1) + centre - seatY) * back + Math.sin(back * Math.PI) * 1.1
      byMiddle(who, s.x, s.y, 0.12 * (1 - back))
    }
  } else {
    const wait = won ? 1 : clamp(act.at / act.time), sink = 0.09 * Math.exp(-(won ? show.at : act.at) * 9), bow = won ? ease((show.at - 1.5) / 0.35) * (1 - ease((show.at - 2.5) / 0.35)) : 0
    who.pose(won ? bow > 0.1 ? bowing : proud : wait > 0.75 ? ready : wait < 0.25 ? landing : ready, seconds, 12)
    who.turn(0, Math.PI, -0.4 * bow)
    s.x = 0
    s.y = endY(s.lean, -1) + centre - sink + (won && show.at > 2.9 ? Math.abs(Math.sin((show.at - 2.9) * 5)) * 0.16 : 0)
    byMiddle(who, s.x, s.y, 0)
  }

  // --- the partner, who is up while the player is down ---
  const partnerUp = now === 'partner' ? arc(act.at / act.time) * Math.min(2.7, 0.75 + act.time * 0.95) : 0, cheer = won || (flight && s.trick >= 0) ? Math.abs(Math.sin(s.time * 7)) * 0.05 : 0
  partner.pose(now === 'partner' ? act.at / act.time > 0.8 ? landing : jumping : won ? proud : ready, seconds, 11)
  partner.turn(0, Math.PI + 0.25, 0)
  partner.mood(fallen && show.at < 1.2 ? 'miss' : 'normal')
  partner.root.position.set(axleX + boardHalf, endY(s.lean, 1) + partnerUp + (won ? 0 : cheer), 0)

  // --- the armchair is there before anyone falls, and slides with whoever does ---
  const slid = fallen ? 0.24 * ease((show.at - 0.5) / 0.35) * (1 - ease((show.at - 1.9) / 0.4)) : 0, squash = fallen ? 0.1 * Math.exp(-Math.max(0, show.at - 0.5) * 5) * (show.at > 0.5 ? 1 : 0) : 0
  s.chair.position.set(chairX, 0, -0.1 - slid)
  s.chair.scaling.set(1.12 + squash * 0.5, 1.12 * (1 - squash), 1.12)

  // --- the arrow: beside them, the way that is asked for, and the brightest thing there is ---
  const way = show.phase === 'play' ? pointing(act) : -1, seen = way >= 0, blue = act.way === 3 && act.blue[act.done] === true
  if (seen) s.shown = way
  s.arrowSize += ((seen ? 1 : 0) - s.arrowSize) * (1 - Math.exp(-seconds * (seen ? 18 : 30)))
  const dir = ways[s.shown], beat = 0.5 + 0.5 * Math.sin(s.time * 9), locked = act.clock < act.stuck, shake = locked ? Math.sin(s.time * 60) * 0.06 : 0, off = (dir[0] ? 1.35 : 1.75) + 0.16 * beat
  for (let i = 0; i < 2; i++) {
    const { mesh } = i ? s.arrowGlow : s.arrow
    mesh.position.set(s.x + dir[0] * off + shake, s.y + dir[1] * off, 0.5 + i * 0.02)
    mesh.rotation.z = s.shown * Math.PI / 2
    mesh.scaling.setAll((0.7 + 0.3 * s.arrowSize) * (i ? 1.25 : 1))
  }
  s.arrowBlue.mesh.position.copyFrom(s.arrow.mesh.position)
  s.arrowBlue.mesh.rotation.z = s.arrow.mesh.rotation.z
  s.arrowBlue.mesh.scaling.copyFrom(s.arrow.mesh.scaling)
  s.arrowBlue.glow(blue ? s.arrowSize * (locked ? 0.35 : 1) : 0)
  s.arrow.glow(blue ? 0 : s.arrowSize * (locked ? 0.35 : 1))
  s.arrowGlow.glow(blue ? 0 : s.arrowSize * (locked ? 0.1 : 0.3 + 0.3 * beat))

  // --- light thrown up by each launch, and a flash for each trick ---
  const gone = s.time - s.launchedAt, up = flight ? clamp(1 - gone / 0.7) : 0
  s.burst.mesh.position.set(0, 0.1, -0.3)
  s.burst.mesh.scaling.set(0.7 + gone * 0.7, 0.5 + Math.min(1.4, gone * 3), 1)
  s.burst.glow(up * 0.8)
  const flash = s.trick >= 0 ? clamp(1 - (s.time - s.trickAt) / 0.45) : 0
  stage.sparks[0].place(s.x, s.y, 0.45, 0.7 + 1.5 * (1 - flash), flash * 0.75)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  stage.marks[0].place(0, 0.09, 0, 1.3, flight ? 0.35 * clamp((act.at - act.time + tooLate + 0.3) / 0.3) : 0)
  stage.marks[1].place(0, 0, 0, 1, 0)
  stage.follow(s.x, s.y)
  who.root.computeWorldMatrix(true); partner.root.computeWorldMatrix(true)
  who.settle(); partner.settle()
}
