// The rings of light, in every frame: four round the artist and one round the waist. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { shifted, wanted, type Hoops } from '../../gameplay/hoops'
import { ways } from '../../gameplay/seesaw'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** The middle between the rings, how far they hang from it, how large they are, and how high the artist stands. */
export const middle = 3.55, half = 1.85, hoopR = 0.66, standY = 2.42
export type HoopsScene = { stage: Stage; who: Performer; hoops: Mesh[]; waist: Mesh; rims: Light[]; discs: Light[]; shown: Float32Array; time: number; sway: number }
const poses: readonly Pose[] = [
  // The arm on the right of the picture is the one with 0 in `hand`: `other`.
  { arm: [0.5, -0.4, 0.4], other: [1, 0.15, 0.2], foot: [0.12, 0, 0], head: [-0.35, 0] },
  { arm: [0.25, 1, 0.1], foot: [0.1, 0, 0], head: [0, 0.3] },
  { arm: [1, 0.15, 0.2], other: [0.5, -0.4, 0.4], foot: [0.12, 0, 0], head: [0.35, 0] },
  { arm: [0.5, -0.75, 0.6], foot: [0.18, 0.1, 0.1], head: [0, -0.35] },
]
const easy: Pose = { arm: [0.75, 0.15, 0.3], foot: [0.12, 0, 0], head: [0, 0] }
const caught: Pose = { arm: [0.8, 0.5, 0.3], foot: [0.05, 0, 0], head: [0.15, 0.1] }
const proud: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.1, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export function drawHoops(s: HoopsScene, show: Show<Hoops>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const beat = act.clock - act.litAt, pointing = playing && beat < 0.42 && act.litAt > 0 ? act.lit >= 0 ? act.lit : -1 : -1
  who.pose(fallen ? caught : won ? proud : pointing >= 0 ? poses[act.place[pointing]] : easy, seconds, 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  s.sway += seconds * (won ? 9 : 5.5)
  const swing = fallen ? 0 : 0.07
  who.turn(Math.sin(s.sway) * swing, Math.PI)
  const bounce = won ? Math.abs(Math.sin(show.at * 5)) * 0.14 : 0
  who.root.position.set(-Math.sin(s.sway) * swing, standY + bounce, 0)
  // The one at the waist goes round and round, a little aslant.
  s.waist.position.set(Math.cos(s.sway) * 0.09, standY + bounce + who.hip * 1.03, Math.sin(s.sway) * 0.09)
  s.waist.rotation.set(Math.PI / 2 + Math.sin(s.sway) * 0.13, 0, Math.cos(s.sway) * 0.13)

  // Those that fell lie round the legs like a skirt, until they float back to their places.
  const down = fallen ? ease((show.at - 0.05) / 0.45) * (1 - ease((show.at - 1.7) / 0.6)) : 0
  // Level 2: they go round one another to their new places. Level 3: the one to begin with stays lit.
  const move = shifted(act), begins = act.way === 3 && playing && act.done === 0 ? wanted(act) : -1
  for (let i = 0; i < 4; i++) {
    const a = ways[act.from[i]], b = ways[act.place[i]], apart = Math.sin(move * Math.PI) * 0.3 * (act.from[i] === act.place[i] ? 0 : 1), wx = a[0] + (b[0] - a[0]) * move, wy = a[1] + (b[1] - a[1]) * move, lit = playing && act.lit === i ? 1 : won ? 0.5 + 0.5 * Math.sin(show.at * 7 - i * Math.PI / 2) : 0
    s.shown[i] += (lit - s.shown[i]) * (1 - Math.exp(-seconds * (lit > s.shown[i] ? 34 : 9)))
    const on = s.shown[i], hoop = s.hoops[i], home = 1 - down, float = Math.sin(s.time * 1.3 + i * 1.7) * 0.03
    hoop.position.set((wx + (b[1] - a[1]) * apart) * half * home, (middle + (wy - (b[0] - a[0]) * apart) * half + float) * home + (standY + 0.12 + i * 0.21) * down, 0.75 * (i === 3 ? home : 0))
    hoop.rotation.set(Math.PI / 2 * down + (i % 2 ? 0.1 : 0) * down, won ? show.at * 2.4 : 0, 0)
    hoop.scaling.setAll(hoopR * (1 + 0.13 * on) * (1 - 0.12 * down))
    // While one may touch them all of them glow a little.
    const calm = playing ? begins === i ? 0.75 + 0.25 * Math.sin(s.time * 7) : act.phase === 'move' ? 0.6 : act.phase === 'play' ? 0.42 + 0.08 * Math.sin(s.time * 4) : 0.14 : fallen ? 0 : 0.2
    for (let k = 0; k < 2; k++) {
      const { mesh, glow } = (k ? s.discs : s.rims)[i]
      mesh.position.copyFrom(hoop.position)
      mesh.position.z += 0.08
      mesh.scaling.setAll(1 + 0.13 * on)
      glow(home < 0.9 || won ? on * 0.8 * home : k ? on * 0.6 : Math.max(calm, on))
    }
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  stage.follow(0, standY + 1)
  who.root.computeWorldMatrix(true)
  who.settle()
}
