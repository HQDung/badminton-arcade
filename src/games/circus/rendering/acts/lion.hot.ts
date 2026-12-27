// The sleeping lion, in every frame: the tiptoe, the eyes, the bubble at its nose, and the flowers in its mane. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { placeTime, walkNow, type Lion } from '../../gameplay/lion'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { drumHigh } from '../propSizes'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** The way there, and where the lion lies: it looks half at whoever comes and half at us. */
export const fromX = -2.25, toX = -0.42, walkZ = 0.95, lionX = 1.25, lionTurn = -0.62, lionSize = 1.3, sunk = 0.84, wide = 1.45
export type LionScene = {
  stage: Stage
  who: Performer
  lion: Beast
  shut: Mesh[]
  open: Mesh[]
  blooms: Mesh[]
  crown: Mesh
  held: Mesh
  heldCrown: Mesh
  bubble: Light
  gold: Light
  red: Light
  wake: Light
  time: number
  steps: number
  x: number
  rise: number
  ready: number
}
const still: Pose = { arm: [0.6, 0.25, 0.3], foot: [0.09, 0, 0], head: [-0.3, 0] }
const tipA: Pose = { arm: [0.5, 0.45, 0.45], foot: [0.09, 0.13, 0.13], foot2: [0.09, 0, -0.1], head: [-0.3, 0] }
const tipB: Pose = { arm: [0.5, 0.45, 0.45], foot: [0.09, 0, -0.1], foot2: [0.09, 0.13, 0.13], head: [-0.3, 0] }
const give: Pose = { arm: [0.25, 0.75, 0.75], foot: [0.1, 0, 0], head: [-0.2, -0.15] }
const flee: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0.12, 0.16], foot2: [0.12, 0, -0.16], head: [0.2, -0.2] }
const flee2: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, -0.16], foot2: [0.12, 0.12, 0.16], head: [-0.2, -0.2] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const a = new Vector3(), b = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawLion(s: LionScene, show: Show<Lion>, seconds: number) {
  const { act } = show, { stage, who, lion } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const goal = fallen ? fromX : won ? toX + 0.1 : fromX + (toX - fromX) * act.at, moved = goal - s.x
  s.x += Math.max(-seconds * 6, Math.min(seconds * 6, moved))
  if (Math.abs(moved) > 0.001) s.steps += seconds * (fallen ? 26 : act.stage === 'back' ? 22 : 9)
  const going = playing && act.stage === 'walk' && act.walking && act.at < 1, away = (fallen && Math.abs(s.x - fromX) > 0.02) || (playing && act.stage === 'back' && s.x > fromX + 0.02), odd = Math.sin(s.steps) > 0
  who.pose(won ? cheer : away ? odd ? flee : flee2 : playing && act.stage === 'place' ? give : going ? odd ? tipA : tipB : still, seconds, going ? 16 : 22)
  who.mood(fallen || act.eye === 'open' ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  // Half turned to the lion on the way there; the other way when running.
  const yaw = won ? Math.PI : away ? Math.PI + 1.1 : Math.PI - 0.75
  who.turn(playing && act.eye === 'open' ? Math.sin(s.time * 40) * 0.012 : 0, yaw)
  who.root.position.set(s.x, 0.05 + (won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : going ? Math.abs(Math.sin(s.steps)) * 0.05 : away ? Math.abs(Math.sin(s.steps)) * 0.12 : 0), walkZ)

  // --- the lion ---
  const awake = act.eye === 'open' || fallen || won
  s.rise += ((fallen ? 1 : won ? 0.45 : act.eye === 'open' ? 0.3 : act.eye === 'stir' ? 0.12 : 0) - s.rise) * (1 - Math.exp(-seconds * 12))
  const breath = Math.sin(s.time * 1.9), roar = fallen ? Math.max(0, 1 - Math.abs(show.at - 0.45) / 0.45) : 0
  const { root } = lion
  root.position.set(lionX, drumHigh - sunk * (1 - s.rise * 0.85), 0.1)
  root.rotation.set(-s.rise * 0.14 - roar * 0.12 + (awake ? 0 : breath * 0.012 + 0.03), lionTurn + (won ? Math.sin(show.at * 3) * 0.12 : act.eye === 'stir' && playing ? Math.sin(s.time * 18) * 0.02 : 0), 0)
  root.scaling.set(lionSize * (1 + roar * 0.08), lionSize * (1 + (awake ? 0 : breath * 0.018) + roar * 0.05), lionSize * (1 + roar * 0.08))
  for (let i = 0; i < 2; i++) {
    s.shut[i].setEnabled(!awake || won)
    s.open[i].setEnabled(awake && !won)
    s.open[i].scaling.setAll(1 + roar * 0.35)
  }
  // The flowers: one for each bulb, and the one that is just being put in.
  const put = playing && act.stage === 'place' ? clamp((act.clock - act.since) / placeTime * 1.6) : 0, last = show.part === 'breath'
  for (let i = 0; i < s.blooms.length; i++) {
    const there = i < show.bulbs || (i === show.bulbs && put >= 1 && !last), bloom = s.blooms[i]
    bloom.setEnabled(there)
    if (there) bloom.scaling.setAll(won ? 1.15 + 0.12 * Math.sin(show.at * 8 + i) : 1)
  }
  s.crown.setEnabled(won || (last && put >= 1))

  // --- what is carried ---
  who.root.computeWorldMatrix(true)
  who.hand(0, a); who.hand(1, b)
  const carried = last ? s.heldCrown : s.held, other = last ? s.held : s.heldCrown, there = playing && put < 1 && act.stage !== 'back' && !won
  other.setEnabled(false)
  carried.setEnabled(there)
  if (there) {
    // From between the hands over to the mane.
    const mx = (a.x + b.x) / 2 + 0.12, my = Math.max(a.y, b.y) + 0.12, mz = Math.max(a.z, b.z) + 0.12, t = put * put * (3 - 2 * put)
    carried.position.set(mx + (lionX - 0.55 - mx) * t, my + (2 - my) * t + Math.sin(t * Math.PI) * 0.3, mz + (0.9 - mz) * t)
    carried.rotation.set(0, Math.sin(s.time * 2) * 0.3, 0)
  }

  // --- light: gold under the feet while a step is safe, red while it looks ---
  const go = playing && walkNow(act)
  s.ready += ((go ? 1 : 0) - s.ready) * (1 - Math.exp(-seconds * 24))
  s.gold.mesh.position.set(s.x, 0.06, walkZ + 0.1)
  s.red.mesh.position.set(s.x, 0.06, walkZ + 0.1)
  s.gold.glow(playing ? 0.85 * s.ready : 0)
  s.red.glow(playing && act.stage === 'walk' && act.eye === 'open' ? 0.9 : 0)
  // Behind its head: amber when it stirs, red when it looks.
  const nx = Math.sin(root.rotation.y), nz = Math.cos(root.rotation.y), headY = root.position.y + 1.22 * lionSize
  s.wake.mesh.position.set(lionX + nx * 0.7, headY, -0.5)
  s.wake.glow(!playing ? roar : act.eye === 'open' ? 1 : act.eye === 'stir' ? 0.45 + 0.35 * Math.sin((act.clock - act.eyeAt) * 22) : 0)
  // A bubble swells at its nose with every breath; it is gone the moment the lion stirs.
  const swell = 0.5 + 0.5 * breath
  s.bubble.mesh.position.set(lionX + nx * 2 - 0.12, headY - 0.3 + swell * 0.06, 0.1 + nz * 1.95)
  s.bubble.mesh.scaling.setAll(0.55 + swell * 0.6)
  s.bubble.glow(!awake && act.eye === 'sleep' ? 0.75 : 0)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (playing && put > 0.6) stage.sparks[0].place(lionX - 0.55, 2.05, 1.4, 1.6, (put - 0.6) * 0.8)
  stage.follow(s.x * 0.55 + 0.35, 1.5)
  who.settle()
}
