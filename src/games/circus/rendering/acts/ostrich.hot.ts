// The ostriches, in every frame: they trot on, the rider leaps from back to back, and pies come down. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { hopTime, leapTime, type Ostrich } from '../../gameplay/ostrich'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** How far 1 is to the side, how large they are, and how high their backs. */
export const half = 2.3, big = 0.86, back = 1.72 * big, backZ = -0.12, top = 5.4
export type OstrichScene = {
  stage: Stage
  who: Performer
  birds: Beast[]
  cushions: Mesh[]
  pies: Mesh[]
  splats: Mesh[]
  /** The red light a pie comes down in, and the ring on a back that is free. */ beams: Light[]
  rims: Light[]
  free: Light[]
  /** Level 2: the light along which a pie flies in from the side. */ low: Light
  time: number
}
const ride: Pose = { arm: [0.8, 0.25, 0.15], foot: [0.1, 0, 0.02], head: [0, 0] }
const fly: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.16, 0.22, 0.12], head: [0, -0.1] }
const wipe: Pose = { arm: [0.3, 0.5, 0.7], foot: [0.13, 0, 0], head: [0, 0.05] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawOstrich(s: OstrichScene, show: Show<Ostrich>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const t = clamp((act.clock - act.leaptAt) / leapTime), air = playing && t < 1 ? Math.sin(t * Math.PI) : 0, far = Math.abs(act.lane - act.from), high = act.way === 2, hop = clamp((act.clock - act.hoppedAt) / (high ? hopTime : 0.28)), small = playing && hop < 1 ? Math.sin(hop * Math.PI) * (high ? 1.15 : 0.28) : 0
  const pace = s.time * 13, faced = fallen || (playing && act.clock - act.hitAt < 0.9), since = act.clock - act.fellAt

  // --- the three of them ---
  for (let i = 0; i < 3; i++) {
    const { root, one, two } = s.birds[i], x = act.at[i] * half, step = pace + i * 2.1, bob = Math.abs(Math.sin(step)) * 0.07, danger = playing && act.flat === 0 && act.red.includes(i), mine = act.lane === i
    // It pulls its head in where a pie comes down.
    const low = danger ? clamp((act.clock - act.lands + 0.45) / 0.3) : (playing || fallen) && since < 0.5 && act.fell.includes(i) ? clamp(1 - (since - 0.2) / 0.3) : 0
    root.position.set(x, bob - low * 0.2, 0)
    root.rotation.set(low * 0.1, Math.sin(s.time * 1.6 + i * 2) * 0.12 - act.at[i] * 0.15, Math.sin(step) * 0.025)
    root.scaling.set(big * (1 + low * 0.05), big * (1 - low * 0.05), big)
    one.rotation.x = Math.sin(step) * 0.6
    two.rotation.x = -Math.sin(step) * 0.6
    s.cushions[i].position.set(x, back + bob - low * 0.27, backZ)
    // The red light, and the pie in it: it shakes up there, and then it falls.
    const wait = act.lands - act.clock, warned = danger ? clamp((act.warned - wait) / 0.15) : 0, fall = danger ? clamp(1 - wait / 0.34) : 0, head = mine && !fallen ? 0.9 : 0
    s.beams[i].mesh.position.set(x, back + 0.05, -0.35)
    s.beams[i].glow(warned * (0.55 + 0.25 * Math.sin(s.time * 16)))
    s.rims[i].mesh.position.set(x, back + bob + 0.05, 0.3)
    s.rims[i].glow(warned * 0.9)
    s.free[i].mesh.position.set(x, back + bob + 0.05, 0.3)
    s.free[i].glow(playing && act.red.length > 0 && !danger && !mine ? 0.75 + 0.25 * Math.sin(s.time * 10) : 0)
    s.pies[i].setEnabled(danger)
    s.pies[i].position.set(x + (fall ? 0 : Math.sin(s.time * 30 + i) * 0.03), top + (back + 0.3 + head - top) * fall * fall, 0.05)
    s.pies[i].rotation.set(0.35, s.time * 2, Math.sin(s.time * 9 + i) * 0.12)
    // What is left lies on the cushion for a moment, unless a face was in the way.
    const face = faced && act.fell.includes(i) && i === (act.lost ?? act.lane), shown = !face && act.fell.includes(i) && since < 0.55
    s.splats[i].setEnabled(shown || face)
    if (face) {
      const slide = clamp((fallen ? show.at : act.clock - act.hitAt) / 2) * 0.1
      s.splats[i].position.set(who.root.position.x, who.root.position.y + who.overHead(-0.05) - slide, who.root.position.z + 0.44)
      s.splats[i].rotation.set(0, 0, 0)
      s.splats[i].scaling.setAll(1.15)
    } else if (shown) {
      s.splats[i].position.set(x, back + 0.13 + bob, backZ + 0.05)
      s.splats[i].rotation.set(-1.25, 0, 0.6)
      s.splats[i].scaling.setAll(clamp(since / 0.06) * 1.25 * (since > 0.4 ? (0.55 - since) / 0.15 : 1))
      if (act.way === 2 && act.flat !== 0) s.splats[i].setEnabled(false)
    }
  }
  // A pie that comes flat: a red line at the height of the knees, and the pie along it, there in time.
  const flat = playing && act.flat !== 0 && (act.red.length > 0 || since < 0.5), togo = act.red.length ? act.lands - act.clock : -since
  s.low.mesh.position.set(0, back + 0.5, 0.35)
  s.low.glow(flat && act.red.length ? clamp((act.warned - togo) / 0.15) * (0.65 + 0.3 * Math.sin(s.time * 16)) : 0)
  if (flat) {
    const pie = s.pies[0], from = act.flat * 4.6, k = togo / Math.max(0.6, act.warned)
    pie.setEnabled(!(faced && act.red.length === 0))
    pie.position.set(act.x * half + from * (k > 0 ? k : k * 1.6), back + 0.5, 0.3)
    pie.rotation.set(0, 0, act.flat * (1.2 + togo * 3))
  }

  // --- the rider ---
  const under = Math.abs(Math.sin(pace + act.lane * 2.1)) * 0.07 * (1 - air), wins = won ? Math.abs(Math.sin(show.at * 5)) * 0.3 : 0
  who.pose(faced ? wipe : won ? cheer : air > 0.1 ? fly : ride, seconds, 20)
  who.mood(faced ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(air * (act.from - act.lane) * 0.16 + (faced ? Math.sin(s.time * 7) * 0.06 : Math.sin(pace * 0.5) * 0.03), Math.PI)
  who.root.position.set((fallen ? act.at[act.lost ?? act.lane] : act.x) * half, back + 0.08 + under + air * (0.5 + far * 0.2) + small + wins, backZ)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (playing && since < 0.35 && !faced) stage.sparks[0].place(act.x * half, back + 0.9, 0.7, 1.6, (0.35 - since) * 1.1)
  stage.follow(act.x * half * 0.6, 2.3)
  who.root.computeWorldMatrix(true)
  who.settle()
}
