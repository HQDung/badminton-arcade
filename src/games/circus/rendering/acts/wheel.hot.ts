// The wheel of balloons, in every frame: it turns, the plunger flies up to its lowest point, and balloons go pop. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Show } from '../../gameplay/show'
import { flight, throwNow, type Wheel } from '../../gameplay/wheel'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** The middle of the wheel, how far out the balloons hang, and the place that is hit. */
export const wheelY = 4.55, wheelZ = -0.25, hang = 1.12, hitY = wheelY - hang, stuckMost = 6
export type WheelScene = {
  stage: Stage
  who: Performer
  wheel: TransformNode
  balloons: Mesh[]
  halos: Light[]
  /** Level 3: what shines behind the golden one, and the ring round it. */ prize: Light
  crown: Light
  bursts: Light[]
  dart: Mesh
  stuck: Mesh[]
  spot: Light
  gold: Light
  beam: Light
  time: number
  ready: number
  since: number
  was: number
  /** From the soles to between the raised hands. */ hands: number
}
const aiming: Pose = { arm: [0.28, 0.9, 0.18], foot: [0.13, 0, 0], head: [0, -0.22] }
const thrown: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.15, 0, 0], head: [0, -0.35] }
const hit: Pose = { arm: [0.85, 0.15, 0.35], foot: [0.13, 0, 0], head: [0, -0.1] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawWheel(s: WheelScene, show: Show<Wheel>, seconds: number) {
  const { act } = show, { stage, who, wheel } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  if (act.throws !== s.was) { s.was = act.throws; s.since = 0 }
  s.since += seconds
  if (won) wheel.rotation.z += seconds * 3
  else wheel.rotation.z = act.angle
  who.pose(fallen ? hit : won ? cheer : s.since < 0.35 ? thrown : aiming, seconds, 16)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(fallen ? Math.sin(show.at * 9) * 0.08 * Math.exp(-show.at) : 0, Math.PI)
  const hop = won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : playing && s.since < 0.3 ? Math.sin(s.since / 0.3 * Math.PI) * 0.12 : 0
  who.root.position.set(0, 0.05 + hop, 0.75)

  // --- the plunger: in the hands, on its way, or back on one's own head ---
  const from = s.hands + 0.56, k = act.thrown >= 0 && playing ? clamp(act.thrown / flight) : 0, back = clamp(show.at / 0.4)
  s.dart.setEnabled(fallen || (playing && (act.thrown >= 0 || s.since > 0.42)) || won)
  if (fallen) {
    // It lets go of the wood, comes down again and stays on the forehead.
    const y = 0.05 + who.overHead(0.05), t = back * back
    s.dart.position.set(0, hitY + (y - hitY) * t, 0.3 + (0.75 + 0.42 - 0.3) * back)
    s.dart.rotation.set(-Math.PI / 2 * back + (back < 1 ? 0 : Math.sin(show.at * 22) * 0.2 * Math.exp(-(show.at - 0.4) * 3)), 0, 0)
    s.dart.setEnabled(show.at < 2)
  } else {
    s.dart.position.set(0, from + (hitY - from) * k + hop * (1 - k), 0.72 + (0.12 - 0.72) * k)
    s.dart.rotation.set(0, 0, 0)
  }
  for (let i = 0; i < s.stuck.length; i++) {
    const one = s.stuck[i], on = i < act.stuck.length && !won
    one.setEnabled(on)
    if (!on) continue
    const at = act.stuck[i]
    one.position.set(Math.sin(at) * hang, -Math.cos(at) * hang, 0.07)
    one.rotation.set(-Math.PI / 2 + 0.25, 0, 0)
  }

  // --- the balloons: always the right way up, however the wheel stands ---
  const now = playing && throwNow(act)
  s.ready += ((now ? 1 : 0) - s.ready) * (1 - Math.exp(-seconds * 28))
  for (let i = 0; i < s.balloons.length; i++) {
    const balloon = s.balloons[i], halo = s.halos[i], burst = s.bursts[i], there = i < act.balloons.length && !won
    if (!there) { balloon.setEnabled(false); halo.glow(0); burst.glow(0); continue }
    const one = act.balloons[i], a = one.at + act.angle, x = Math.sin(a) * hang, y = wheelY - Math.cos(a) * hang, live = one.popped < 0, gone = act.clock - one.popped
    balloon.setEnabled(live)
    balloon.position.set(x, y, 0.28)
    balloon.rotation.z = Math.sin(s.time * 3 + i) * 0.08
    const grown = clamp(act.clock * 4)
    balloon.scaling.setAll(1.55 * (0.4 + 0.6 * grown))
    halo.mesh.position.set(x, y + 0.04, 0.15)
    halo.glow(live && !fallen ? act.way === 3 ? 0.12 : 0.42 : 0)
    if (act.way === 3 && i === act.gold) { s.prize.mesh.position.set(x, y + 0.04, 0.16); s.crown.mesh.position.set(x, y + 0.04, 0.5) }
    burst.mesh.position.set(x, y, 0.35)
    burst.mesh.scaling.setAll(0.5 + gone * 5)
    burst.glow(!live && gone < 0.3 ? 1 - gone / 0.3 : 0)
  }
  const prize = playing && act.way === 3 && act.gold >= 0
  s.prize.glow(prize ? 1 : 0)
  s.crown.glow(prize ? 0.85 + 0.15 * Math.sin(s.time * 8) : 0)
  s.crown.mesh.scaling.setAll(1 + 0.08 * Math.sin(s.time * 8))
  // A beam runs up from the hands to the place that is hit; it turns to gold while a throw would meet a balloon.
  s.beam.glow(playing && act.thrown < 0 && act.calm < 0 ? 0.3 + 0.55 * s.ready : 0)
  s.spot.glow(playing ? 0.5 * (1 - s.ready) : 0)
  s.gold.glow(playing ? s.ready : 0)
  s.gold.mesh.scaling.setAll(1 + 0.1 * s.ready)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  stage.follow(0, 2.4)
  who.root.computeWorldMatrix(true)
  who.settle()
}
