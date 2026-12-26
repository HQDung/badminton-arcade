// The sea lion band, in every frame: whoever plays tosses its ball into its own light. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { seatAt, type Seals } from '../../gameplay/seals'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { drumHigh } from '../propSizes'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** How far 1 is to the side, how high a finger lands on them, how large they are, and where the ball lies on the nose. */
export const half = 2.35, middle = 1.6, big = 1.22, noseY = 1.2, noseZ = 0.93, ballAt = 0.24, boxTop = 1.62
export type SealsScene = {
  stage: Stage
  who: Performer
  seals: Beast[]
  balls: Mesh[]
  /** The light behind each, and the ring round it when it is the player's turn. */ glows: Light[]
  turn: Light[]
  time: number
}
type Arm = [number, number, number]
const left: Arm = [0.4, 0.2, 0.4], right: Arm = [0.4, 0.2, 0.4]
const lead: Pose = { arm: left, other: right, foot: [0.12, 0, 0], head: [0, 0.05] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const oh: Pose = { arm: [0.25, 0.75, 0.45], foot: [0.12, 0, 0], head: [0.25, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawSeals(s: SealsScene, show: Show<Seals>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const since = act.clock - act.litAt, struck = Math.max(0, 1 - since * 3), mine = playing && act.stage === 'answer'
  // --- the one who leads: a hand goes up for whoever plays ---
  left[1] = 0.15 + (act.lit === 0 ? 0.8 * struck : act.lit === 1 ? 0.5 * struck : 0) + 0.06 * Math.sin(s.time * 4)
  right[1] = 0.15 + (act.lit === 2 ? 0.8 * struck : act.lit === 1 ? 0.5 * struck : 0) - 0.06 * Math.sin(s.time * 4)
  who.pose(fallen ? oh : won ? cheer : lead, seconds, 18)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(playing ? Math.sin(s.time * 2) * 0.03 : 0, Math.PI)
  who.root.position.set(0, boxTop + (won ? Math.abs(Math.sin(show.at * 5)) * 0.18 : 0), -0.95)

  for (let i = 0; i < 3; i++) {
    const { root } = s.seals[i], ball = s.balls[i], x = seatAt(i) * half
    const toss = act.lit === i && since < 0.62 && !fallen ? since / 0.62 : 1, poke = act.poked === i ? Math.max(0, 1 - (act.clock - act.pokedAt) * 3.5) : 0
    const cheerAt = show.at * 5 + i * 0.7, hop = won ? Math.abs(Math.sin(cheerAt)) * 0.32 : 0, dip = toss < 0.16 ? Math.sin(toss / 0.16 * Math.PI) * 0.12 : toss < 1 && toss > 0.9 ? Math.sin((toss - 0.9) / 0.1 * Math.PI) * 0.06 : 0
    const sway = Math.sin(s.time * 2.4 + i * 2) * 0.05, yaw = -seatAt(i) * 0.5
    root.position.set(x, drumHigh + hop, 0.45)
    root.rotation.set(-0.05 + dip * 0.5, yaw + sway + Math.sin(poke * 9) * 0.12 * poke, sway * 0.5)
    root.scaling.set(big * (1 + dip * 0.4), big * (1 - dip), big)
    // The ball lies on the nose, and flies when it is tossed.
    const reach = noseZ * big, bx = x + Math.sin(root.rotation.y) * reach, by = drumHigh + hop + noseY * big * (1 - dip), bz = 0.45 + Math.cos(root.rotation.y) * reach
    if (fallen) {
      // It bounces off the nose and away over the sand.
      const t = Math.max(0, show.at - i * 0.12), way = i === 1 ? 0.25 : i - 1
      ball.position.set(bx + way * t * 0.75, Math.max(ballAt, by - t * t * 3.4 + t * 1.2) + (t > 0.8 ? Math.abs(Math.sin((t - 0.8) * 6)) * 0.5 * Math.exp(-(t - 0.8) * 2) : 0), bz + t * 0.25)
      ball.rotation.set(t * 3, 0, -way * t * 4)
    } else {
      const high = won ? 1.1 : 0.85, t = won ? clamp(Math.abs(Math.sin(cheerAt))) : 4 * toss * (1 - toss)
      ball.position.set(bx + (1 - (toss < 1 || won ? 1 : 0)) * sway * 0.4, by + ballAt * 0.9 + high * t, bz)
      ball.rotation.set(s.time * 1.4 + toss * 5, 0, s.time * 0.8)
    }
    const on = act.lit === i && since < 0.7 && !fallen ? 1 - since / 0.7 : 0
    s.glows[i].mesh.position.set(x, drumHigh + 1.15, -0.35)
    s.glows[i].mesh.scaling.setAll(1 + on * 0.25)
    s.glows[i].glow(won ? 0.8 : fallen ? 0 : on)
    s.turn[i].mesh.position.set(x, drumHigh + 0.02, 0.75)
    s.turn[i].glow(mine ? 0.55 + 0.25 * Math.sin(s.time * 5) : 0)
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (act.lit >= 0 && playing) stage.sparks[0].place(s.balls[act.lit].position.x, s.balls[act.lit].position.y, 1.5, 1.2, Math.max(0, 0.4 - since) * 0.7)
  // The light goes to whoever plays, and to all three when it is the player's turn.
  stage.follow(playing && act.stage === 'show' && act.lit >= 0 ? seatAt(act.lit) * half * 0.8 : 0, 1.7)
  who.root.computeWorldMatrix(true)
  who.settle()
}
