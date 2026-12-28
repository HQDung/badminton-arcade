// The hats on their table, the flower, the scarf without an end and the star dust, in every frame. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { coverTime, hatX, moved, type Hats } from '../../gameplay/hats'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { scarfLength } from '../propSizes'
import type { Light, Stage } from '../stage'

/** Metres from the middle to where the rules count 1. */
export const half = 2.05, podium = 0.6, tableY = 1.62, tableZ = 0.42, tableDeep = 0.42, squares = 16, dust = 18
const hatSize = 1.12, roseSize = 1.05, stand = -0.5, step = 0.5
export type HatsScene = {
  stage: Stage
  who: Performer
  hats: Mesh[]
  rose: Mesh
  scarf: Mesh[]
  stars: Light[]
  time: number
  /** Where every hat is drawn. */ x: Float32Array
  y: Float32Array
  z: Float32Array
  many: number
  was: 'play' | 'fall' | 'won'
  sprinkled: number
  next: number
  starAt: Float32Array
  starAge: Float32Array
}
const armA = [0.3, -0.3, 0.8] as [number, number, number], armB = [0.3, -0.3, 0.8] as [number, number, number], look = [0, 0.2] as [number, number]
const guiding: Pose = { arm: armA, other: armB, foot: [0.1, 0, 0], head: look }
const inviting: Pose = { arm: [0.85, -0.05, 0.45], foot: [0.1, 0, 0], head: [0, 0.12] }
const pulling: Pose = { arm: [0.35, 0.9, 0.4], other: [0.5, 0.2, 0.7], foot: [0.1, 0, 0], head: [0.2, -0.2] }
const cheer: Pose = { arm: [0.72, 0.75, 0.2], foot: [0.12, 0, 0], head: [0, -0.1] }
const hand = new Vector3(), from = new Vector3(), to = new Vector3(), way = new Vector3(), down = new Vector3(0, -1, 0)
const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }

/** A point on the scarf this far from its first end: up out of the hat, over the hand, and down before the table in a pile that swings. */
function along(d: number, x: number, time: number, out: Vector3) {
  const y0 = tableY + 0.12, up = Math.hypot(hand.x - x, hand.y - y0, hand.z - tableZ)
  if (d < up) { const t = d / up; out.set(x + (hand.x - x) * t, y0 + (hand.y - y0) * t, tableZ + (hand.z - tableZ) * t); return }
  const rest = d - up, side = hand.x > x ? 1 : -1, fall = Math.min(rest, hand.y - podium - 0.1), more = rest - fall
  const wide = Math.min(1, rest * 1.4)
  out.set(hand.x + side * (0.4 * wide + 0.1 * Math.sin(rest * 3 + time * 2.4)), hand.y - fall + 0.22 * Math.sin(wide * Math.PI), hand.z + (tableZ + tableDeep + 0.3 - hand.z) * wide + 0.06 * Math.sin(more * 9))
  if (more > 0) out.x += side * more * 0.5 + Math.sin(more * 7) * 0.14
}

function sprinkle(s: HatsScene, x: number, y: number, z: number) {
  const i = s.next
  s.next = (i + 1) % s.stars.length
  s.starAge[i] = 0
  s.starAt[i * 3] = x + Math.sin(i * 12.9) * 0.26; s.starAt[i * 3 + 1] = y + Math.sin(i * 7.7) * 0.1; s.starAt[i * 3 + 2] = z + 0.3
}

export function drawHats(s: HatsScene, show: Show<Hats>, seconds: number) {
  const { act } = show, { who, stage } = s, n = act.at.length, fallen = show.phase === 'fall', won = show.phase === 'won', spent = act.clock - act.since
  s.time += seconds
  s.was = show.phase
  const fresh = s.many !== n, move = moved(act), { swap } = act
  s.many = n
  // The hat over the flower goes up to show it, and down again; so does the one that was chosen.
  const showing = act.stage === 'show' ? ease(spent / 0.3) * (1 - ease((spent - coverTime + 0.42) / 0.36)) : 0
  const lifted = act.stage === 'reveal' ? ease(spent / 0.28) * (won || fallen ? 1 : 1 - ease((spent - 0.78) / 0.26)) : 0
  let left = -1, right = -1
  for (let i = 0; i < s.hats.length; i++) {
    const hat = s.hats[i]
    hat.setEnabled(i < n)
    if (i >= n) continue
    const x = hatX(act, i) * half, going = swap ? swap.to[i] - act.at[i] : 0
    let y = tableY + 0.03, z = tableZ, tip = 0
    if (going && swap) {
      if (swap.flying) { y += Math.sin(move * Math.PI) * (1.5 + 0.28 * ((i * 2) % n)); z += Math.sin(move * Math.PI) * (going > 0 ? 0.25 : -0.2); tip = Math.sin(move * Math.PI * 2) * 0.35 }
      // One goes round in front, the other behind.
      else { z += Math.sin(move * Math.PI) * (going > 0 ? 0.36 : -0.34); y += Math.sin(move * Math.PI) * 0.05; tip = Math.sin(move * Math.PI * 2) * -0.08 }
      if (going > 0) left = i; else right = i
    }
    const up = i === act.flower && showing > 0 ? showing : i === act.chosen ? lifted : 0
    const leaping = swap && swap.leap >= 0 && (i === act.flower || i === swap.leap) ? Math.sin(Math.min(1, (i === act.flower ? move : 1 - move) * 3.2) * Math.PI) * 0.22 : 0
    const wait = act.stage === 'choose' && !fallen ? Math.max(0, Math.sin(s.time * 4 - act.at[i] * 0.9)) * 0.035 + (i === act.aim ? 0.14 : 0) : 0
    // Hats that were dealt anew glide to their places.
    const soft = swap || !fresh && act.stage !== 'show' ? 1 : 1 - Math.exp(-seconds * 12)
    s.x[i] += (x - s.x[i]) * soft; s.y[i] = y + up * 0.72 + wait + leaping; s.z[i] += (z - s.z[i]) * soft
    hat.position.set(s.x[i], s.y[i], s.z[i] - up * 0.12)
    hat.rotation.set(-up * 0.75, 0, tip)
    hat.scaling.setAll(hatSize)
  }
  // --- the flower: under its hat, or on its way through the air to another one ---
  const leap = swap && swap.leap >= 0 ? swap.leap : -1
  const bare = Math.max(showing, act.chosen === act.flower ? lifted : 0), show1 = leap >= 0 || bare > 0.04
  s.rose.setEnabled(show1)
  if (show1) {
    s.rose.position.set(s.x[act.flower], tableY + 0.03 + 0.26 * roseSize + (won ? 0.35 * ease(show.at) : 0), tableZ)
    s.rose.rotation.set(0.35, s.time * 0.8, 0)
    s.rose.scaling.setAll(roseSize * (won ? 1 + 0.35 * ease(show.at) : 1))
    if (leap >= 0) {
      const x0 = s.x[act.flower], x1 = s.x[leap], arc = Math.sin(move * Math.PI)
      s.rose.position.set(x0 + (x1 - x0) * move, tableY + 0.3 + arc * (1.15 + 0.12 * Math.abs(x1 - x0)), tableZ + 0.05)
      s.rose.rotation.z = -move * Math.PI * 2 * Math.sign(x1 - x0)
      s.rose.scaling.setAll(roseSize * (0.35 + 0.65 * Math.min(1, arc * 2.4)))
    } else s.rose.rotation.z = 0
  }

  // --- whoever does it ---
  const chosenX = act.chosen >= 0 ? s.x[act.chosen] : 0
  if (swap && left >= 0 && right >= 0) {
    // Each hand leads the hat on its own side.
    const a = Math.min(s.x[left], s.x[right]), b = Math.max(s.x[left], s.x[right])
    armA[0] = 0.12 - a * 0.42; armB[0] = 0.12 + b * 0.42
    armA[1] = armB[1] = swap.flying ? 0.75 : -0.22
    look[0] = Math.sin(s.time * 3) * 0.12
  } else { armA[0] = armB[0] = 0.34; armA[1] = armB[1] = -0.2; look[0] = act.stage === 'show' ? -s.x[act.flower] * 0.22 : 0 }
  who.pose(won ? cheer : fallen ? pulling : act.stage === 'choose' ? inviting : guiding, seconds, 11)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.root.position.set(fallen ? chosenX * 0.4 : 0, podium + step + 0.01 + (won ? Math.abs(Math.sin(show.at * 5.5)) * 0.1 : 0), stand)
  who.turn(0, Math.PI + (fallen ? Math.sin(s.time * 7) * 0.05 : 0))

  // --- the scarf that has no end ---
  who.hand(1, hand)
  const drawn = fallen ? Math.min(squares * scarfLength, Math.max(0, show.at - 0.1) * 3.1) : 0
  for (let i = 0; i < s.scarf.length; i++) {
    const end = drawn - i * scarfLength, seen = end > 0
    s.scarf[i].setEnabled(seen)
    if (!seen) continue
    along(end, chosenX, s.time, from)
    along(Math.max(0, end - scarfLength), chosenX, s.time, to)
    to.subtractToRef(from, way)
    const long = way.length()
    s.scarf[i].position.copyFrom(from)
    s.scarf[i].scaling.set(1.25, Math.max(0.05, long / scarfLength), 1.25)
    if (long > 0.01) Quaternion.FromUnitVectorsToRef(down, way.scaleInPlace(1 / long), s.scarf[i].rotationQuaternion!)
  }

  // --- star dust: a little falls from the right hat while it flies, and a lot when it is found ---
  s.sprinkled += seconds
  const found = won || act.stage === 'reveal' && act.chosen === act.flower, every = found ? 0.05 : 0.16
  if (s.sprinkled > every && !fallen && (found || swap !== null && (swap.flying || swap.leap >= 0))) { s.sprinkled = 0; if (leap >= 0) sprinkle(s, s.rose.position.x, s.rose.position.y, tableZ); else sprinkle(s, s.x[act.flower], s.y[act.flower] + (found ? 0.1 : 0), s.z[act.flower]) }
  for (let i = 0; i < s.stars.length; i++) {
    const age = s.starAge[i] += seconds, { mesh } = s.stars[i], k = i * 3
    s.starAt[k + 1] -= seconds * (0.35 + age * 0.9)
    mesh.position.set(s.starAt[k] + Math.sin(age * 4 + i) * 0.05, s.starAt[k + 1], s.starAt[k + 2])
    mesh.scaling.setAll(0.07 + (i % 4) * 0.02)
    mesh.rotation.z = age * 1.4 + i
    s.stars[i].glow(Math.max(0, 1 - age / 1.1) * 0.95)
  }
  for (let i = 0; i < 2; i++) { stage.marks[i].place(0, 0, 0, 1, 0); stage.sparks[i].place(0, 0, 0, 1, 0) }
  if (act.stage === 'choose' && act.aim >= 0) stage.sparks[0].place(s.x[act.aim], s.y[act.aim] + 0.3, tableZ - 0.3, 0.75, 0.6)
  if (found) stage.sparks[1].place(s.x[act.flower], tableY + 0.4, tableZ - 0.2, 0.9, 0.3 * lifted)
  stage.follow(0, tableY + 0.4)
  who.root.computeWorldMatrix(true)
  who.settle()
}
