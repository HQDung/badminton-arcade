// The juggling clown as one sees them, in every frame. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Juggling, Thing } from '../../gameplay/juggling'
import type { Level, Part, Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Stage } from '../stage'

export type JugglingScene = {
  stage: Stage
  who: Performer
  hat: Mesh
  things: Mesh[]
  floor: number
  time: number
  place: Float32Array
  speed: Float32Array
  was: 'play' | 'fall' | 'won'
  /** From the soles to the top of the hat. */ headTop: number
  part: Part
  way: Level
  /** Where everything was when a new part began, and how far it has come since: nothing jumps through the air. */ old: Float32Array
  blend: number
  hatUp: number
  hatSpeed: number
  bounced: boolean
  spin: number
}
const armLeft = [0, 0, 0] as [number, number, number], armRight = [0, 0, 0] as [number, number, number], look = [0, 0] as [number, number]
const juggling: Pose = { arm: armLeft, other: armRight, foot: [0.11, 0, 0], head: look }
const hit: Pose = { arm: [0.5, 0.75, 0.35], foot: [0.12, 0, 0], head: [0, -0.3] }
const shrug: Pose = { arm: [0.95, -0.1, 0.45], foot: [0.1, 0, 0], head: [0.25, 0.05] }
const cheer: Pose = { arm: [0.92, 0.55, 0.3], foot: [0.12, 0, 0], head: [0, 0.12] }
/** Where a thing meets the hand, and where it leaves it, further in. */
const outer = 0.56, inner = 0.34, handHeight = 1.32
/** The wings the things of level 2 go into and come out of, and where those of level 3 meet the floor. */
const wing = 4.4, wingHeight = 0.28, bounceAt = 0.5, bounceZ = 1.05, ground = 0.13
const hand = new Vector3()

function reach(act: Juggling, side: -1 | 1, out: [number, number, number]) {
  const { at, caught } = act.hands[side], since = act.clock - at
  const toss = since < 0.42 ? Math.sin(since / 0.42 * Math.PI) : 0
  out[0] = 0.62
  out[1] = -0.18 + toss * (caught ? 0.62 : 0.3)
  out[2] = 0.72
}

/** The path through the air, and on past the hand if nobody takes it. */
function fly(s: JugglingScene, b: Thing, clock: number, breath: boolean, k: number) {
  const long = b.down - b.up, t = Math.max(0, clock - b.up) / long, high = breath ? 2.4 + 1.3 * long : 1.28 * long
  const way = s.way, there = b.hand * outer, out = b.from === 0 ? 0 : b.from * inner
  if (way === 2) {
    // Away to one side, and flat in from the side it is to be caught on.
    const back = t >= 0.4 || b.from === 0, u = b.from === 0 ? t : back ? (t - 0.4) / 0.6 : t / 0.4, span = b.from === 0 ? 1 : back ? 0.6 : 0.4
    const x0 = back ? b.hand * wing : out, x1 = back ? there : b.from * wing
    s.place[k] = x0 + (x1 - x0) * u
    s.place[k + 1] = s.floor + handHeight + 4 * wingHeight * u * (1 - u) + (back ? 0 : u * 0.2)
    s.place[k + 2] = 0.52
    s.speed[k] = (x1 - x0) / (long * span); s.speed[k + 1] = 0; s.speed[k + 2] = 0
    return
  }
  if (way === 3) {
    // Down to the sand before the tub, and up from it to one hand or the other.
    const up = t >= bounceAt, u = up ? (t - bounceAt) / (1 - bounceAt) : t / bounceAt, top = s.floor + handHeight
    const start = b.from === 0 ? -b.hand * wing : out
    s.place[k] = up ? there * u : start * (1 - u)
    // Slows down on its way up and gathers speed on its way down, as things do.
    s.place[k + 1] = up ? ground + (top - ground) * (1 - (1 - u) * (1 - u)) : top - (top - ground) * u * u
    s.place[k + 2] = 0.52 + (bounceZ - 0.52) * (up ? 1 - u : u)
    s.speed[k] = 0; s.speed[k + 1] = -1; s.speed[k + 2] = 0
    if (up && u > 1) s.place[k + 1] = top - (u - 1) * (u - 1) * (top - ground)
    return
  }
  const from = b.from === 0 ? b.hand * 4.4 : b.from * inner, start = b.from === 0 ? 0.6 : 0
  s.place[k] = from + (b.hand * outer - from) * t
  s.place[k + 1] = s.floor + handHeight + start * (1 - t) + 4 * high * t * (1 - t)
  s.place[k + 2] = 0.52
  s.speed[k] = (b.hand * outer - from) / long
  s.speed[k + 1] = 4 * high * (1 - 2 * t) / long - start / long
  s.speed[k + 2] = 0
}

function tumble(s: JugglingScene, k: number, seconds: number, lost: boolean) {
  const { place, speed } = s
  speed[k + 1] -= 9.5 * seconds
  place[k] += speed[k] * seconds
  place[k + 1] += speed[k + 1] * seconds
  place[k + 2] += speed[k + 2] * seconds
  if (lost && !s.bounced && place[k + 1] < s.floor + s.headTop + 0.12) {
    s.bounced = true
    place[k + 1] = s.floor + s.headTop + 0.12
    speed[k] = 1.3; speed[k + 1] = 3.1; speed[k + 2] = 0.7
    s.hatSpeed = 4.6
  }
  if (place[k + 1] > ground || speed[k + 1] > 0) return
  place[k + 1] = ground
  speed[k + 1] *= -0.45
  speed[k] *= 0.8
}

export function drawJuggling(s: JugglingScene, show: Show<Juggling>, seconds: number) {
  const { act } = show, { who, stage, place } = s, breath = show.part === 'breath'
  s.time += seconds
  s.spin += seconds
  s.way = act.way
  if (show.phase === 'play' && (show.part !== s.part || s.was !== 'play')) { s.part = show.part; s.old.set(place); s.blend = 0 }
  s.blend = Math.min(1, s.blend + seconds / 0.5)
  const come = s.blend * s.blend * (3 - 2 * s.blend)
  if (show.phase !== s.was) {
    s.was = show.phase
    s.bounced = false
    if (show.phase === 'fall') for (let i = 0; i < act.balls.length; i++) if (act.balls[i].state === 'lost') {
      // The one that was missed comes down on the hat.
      const k = act.balls[i].look * 3
      place[k] = 0; place[k + 1] = s.floor + s.headTop + 1.5; place[k + 2] = 0.05
      s.speed[k] = 0; s.speed[k + 1] = -2; s.speed[k + 2] = 0
    }
  }
  let next: Thing | null = null
  for (let i = 0; i < act.balls.length; i++) { const b = act.balls[i]; if (b.state === 'air' && (!next || b.down < next.down)) next = b }

  // --- the clown ---
  const step = Math.sin(s.time * 3.4)
  if (show.phase === 'play') {
    reach(act, -1, armLeft)
    reach(act, 1, armRight)
    look[0] = next ? -next.hand * 0.22 : 0
    look[1] = 0.26
    who.pose(juggling, seconds, 22)
    who.mood(breath ? 'fire' : 'normal')
    who.root.position.set(0, s.floor + Math.abs(step) * 0.025, 0)
    who.turn(step * 0.025, Math.PI)
  } else if (show.phase === 'fall') {
    who.pose(show.at < 1.35 ? hit : shrug, seconds, 12)
    who.mood('miss')
    const knock = Math.exp(-show.at * 5) * Math.sin(show.at * 16)
    who.root.position.set(0, s.floor, 0)
    who.turn(knock * 0.12, Math.PI)
  } else {
    who.pose(cheer, seconds, 10)
    who.mood('fire')
    who.root.position.set(0, s.floor + Math.abs(Math.sin(s.time * 6.2)) * 0.14, 0)
    who.turn(Math.sin(s.time * 3.1) * 0.05, Math.PI)
  }

  // --- the hat pops up and comes back down ---
  s.hatSpeed -= 11 * seconds
  s.hatUp = Math.max(0, s.hatUp + s.hatSpeed * seconds)
  if (s.hatUp === 0) s.hatSpeed = 0
  s.hat.position.y = s.hatUp
  s.hat.rotation.y = s.hatUp > 0 ? s.hatUp * 3.4 : 0

  // --- what is in the air ---
  for (let i = 0; i < s.things.length; i++) s.things[i].setEnabled(false)
  let left = 0, right = 0
  for (let i = 0; i < act.balls.length; i++) {
    const b = act.balls[i], mesh = s.things[b.look], k = b.look * 3
    let size = b.look < 3 ? 1.15 : 1.1
    if (b.state === 'held') {
      const above = b.hand < 0 ? left++ : right++
      who.hand(b.hand < 0 ? 1 : 0, hand)
      place[k] = hand.x; place[k + 1] = hand.y + 0.15 + above * 0.25; place[k + 2] = hand.z
      mesh.rotation.set(0, s.time * 0.8, 0)
    } else {
      if (show.phase === 'fall') tumble(s, k, seconds, b.state === 'lost')
      else {
        fly(s, b, act.clock, breath, k)
        if (come < 1) for (let j = k; j < k + 3; j++) place[j] = s.old[j] + (place[j] - s.old[j]) * come
      }
      mesh.rotation.set(s.spin * (2.6 + i * 0.4), i, s.spin * 1.7)
      // Out of the dark above, and into the light.
      if (act.way === 2 && show.phase === 'play') size *= Math.min(1, Math.max(0.001, (wing - Math.abs(place[k])) * 1.4))
      else if (act.way === 1 && breath && show.phase === 'play') size *= Math.min(1, Math.max(0.001, (6.6 - place[k + 1]) * 0.8))
    }
    mesh.position.set(place[k], place[k + 1], place[k + 2])
    mesh.scaling.setAll(size)
    mesh.setEnabled(true)
  }

  // --- the hand that is needed shines ---
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, near = next && next.hand === side && show.phase === 'play' ? 1 - Math.min(1, Math.abs(next.down - act.clock) / 0.42) : 0
    stage.sparks[i].place(side * outer, s.floor + handHeight, 0.62, 0.42 + near * 0.16, near * 0.75)
    stage.marks[i].place(0, 0, 0, 1, 0)
  }
  if (show.phase === 'won') stage.follow(0, 2.6)
  else stage.follow(breath && next ? next.hand * 0.5 : 0, s.floor + 1.5)
  who.root.computeWorldMatrix(true)
  who.settle()
}
