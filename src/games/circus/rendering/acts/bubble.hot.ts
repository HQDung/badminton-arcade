// The giant bubble, in every frame: it swells at the end of the wand, floats away whole or bursts. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Bubble } from '../../gameplay/bubble'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres where the rules count 1, the height that counts as 0, and where the bubble swells. */
export const half = 2, middle = 2.8, height = middle + 0.3 * half
export type BubbleScene = {
  stage: Stage
  who: Performer
  wand: Mesh
  /** The golden ring to fill, as wide as what still counts. */ goal: Light[]
  /** Level 3: how long it has been kept. */ fill: Light
  skin: Light
  rim: Light
  shine: Light
  drops: Light[]
  time: number
  popped: number
}
const blow: Pose = { arm: [0.3, 0.35, 0.9], other: [0.4, -0.8, 0.2], foot: [0.12, 0, 0], head: [0, -0.12] }
const rest: Pose = { arm: [0.3, 0.0, 0.8], other: [0.35, -0.85, 0.15], foot: [0.11, 0, 0], head: [0, 0] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const wet: Pose = { arm: [0.3, 0.5, 0.7], foot: [0.14, 0, 0], head: [0.2, 0.15] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const hand = new Vector3()

export function drawBubble(s: BubbleScene, show: Show<Bubble>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  who.pose(fallen ? wet : won ? cheer : act.blowing || act.clock - act.puffAt < 0.18 ? blow : rest, seconds, 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(Math.sin(s.time * 2) * 0.03, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.14 : 0, 0)
  who.root.computeWorldMatrix(true)
  who.hand(0, hand)
  s.wand.position.set(hand.x, hand.y + 0.1, hand.z + 0.05)
  s.wand.rotation.z = Math.sin(s.time * 3) * (act.blowing ? 0.08 : 0.03)

  // --- the ring to fill ---
  const want = act.target * half, low = (act.target - act.gap) * half, high = (act.target + act.gap) * half, inside = act.size > 0 && Math.abs(act.size - act.target) <= act.gap
  const asks = playing && act.away < 0
  s.goal[0].mesh.scaling.setAll(low); s.goal[1].mesh.scaling.setAll(want); s.goal[2].mesh.scaling.setAll(high)
  for (let i = 0; i < 3; i++) {
    s.goal[i].mesh.position.set(0, height, -0.1)
    s.goal[i].glow(!asks ? 0 : inside ? 0.95 : i === 1 ? 0.65 + 0.15 * Math.sin(s.time * 4) : 0.25)
  }
  // Kept in it on level 3, the ring fills with gold.
  s.fill.mesh.position.set(0, height, -0.12)
  s.fill.mesh.scaling.setAll(want * (0.2 + 0.8 * act.kept))
  s.fill.glow(asks && act.way === 3 ? act.kept * 0.55 : 0)
  // --- the bubble: at the wand it is small, and it rises to the middle of the ring as it grows ---
  const flying = act.away >= 0 && playing, size = flying ? act.flew : act.size, grown = clamp(size / Math.max(0.05, act.target)), t = flying ? clamp(act.away / 0.9) : 0
  const r = size * half * (1 + Math.sin(s.time * 13) * 0.018), x = Math.sin(s.time * 2.6) * 0.05 + t * t * 1.4, y = hand.y + 0.5 + (height - hand.y - 0.5) * grown + t * t * 3.4
  const there = r > 0.04 && !fallen
  s.rim.mesh.position.set(x, y, 0.2); s.skin.mesh.position.set(x, y, 0.18); s.shine.mesh.position.set(x - r * 0.42, y + r * 0.42, 0.24)
  s.rim.mesh.scaling.setAll(r); s.skin.mesh.scaling.setAll(r); s.shine.mesh.scaling.setAll(r)
  s.rim.glow(there ? inside || flying ? 1 : 0.85 : 0)
  s.skin.glow(there ? 0.16 : 0)
  s.shine.glow(there ? 0.9 : 0)
  // --- burst: drops fly out from where it was ---
  if (fallen && show.at < seconds * 1.5) s.popped = want
  const burst = fallen ? show.at : 9
  for (let i = 0; i < s.drops.length; i++) {
    const a = i / s.drops.length * Math.PI * 2, far = s.popped * (1 + burst * 1.6)
    s.drops[i].mesh.position.set(Math.cos(a) * far, height + Math.sin(a) * far - burst * burst * 1.8, 0.3)
    s.drops[i].glow(Math.max(0, 1 - burst * 1.4))
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (flying && act.away < 0.4) stage.sparks[0].place(0, height, 0.5, 2.2, (0.4 - act.away) * 1.2)
  stage.follow(0, 2.6)
  who.settle()
}
