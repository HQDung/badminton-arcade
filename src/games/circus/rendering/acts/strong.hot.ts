// The strongman, in every frame: the weight goes up in the hands, the knees shake, and it comes down with a bang. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Show } from '../../gameplay/show'
import { pushNow, toBeat, type Strong } from '../../gameplay/strong'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

export type StrongScene = {
  stage: Stage
  who: Performer
  load: TransformNode
  small: Mesh
  big: Mesh
  board: Mesh
  birds: Beast[]
  voi: Beast
  goal: Light
  gold: Light
  /** The bar of light at the side: how far up. */ gauge: Light
  dust: Light
  /** Level 2: the ring that closes, and the one it closes on. */ pulse: Light
  rim: Light
  /** Level 3: under the side that hangs. */ low: Light
  tip: number
  time: number
  lift: number
  y: number
  /** How high the hands get, and where the board lies on the head. */ hands: number
  crown: number
}
type Arm = [number, number, number]
const arm: Arm = [0.3, -0.2, 0.6], foot: Arm = [0.17, 0, 0]
const push: Pose = { arm, foot, head: [0, 0] }
const sit: Pose = { arm: [0.85, -0.1, 0.35], foot: [0.24, 0.05, 0.25], head: [0, -0.1] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.14, 0, 0], head: [0, -0.1] }
const a = new Vector3(), b = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawStrong(s: StrongScene, show: Show<Strong>, seconds: number) {
  const { act } = show, { stage, who, load } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  s.lift += ((won ? 1 : fallen ? 0 : act.lift) - s.lift) * (1 - Math.exp(-seconds * 22))
  const up = playing && act.upAt >= 0, hit = Math.max(0, 1 - (act.clock - act.pushedAt) * 6), strain = playing && !up ? 0.25 + 0.75 * act.tired : 0
  const slip = Math.max(0, 1 - (act.clock - act.slipAt) * 4)
  s.tip += ((playing && !up && act.way === 3 ? -act.side * 0.2 : 0) - s.tip) * (1 - Math.exp(-seconds * 18))
  // The arms go from the chest to over the head; the knees give a little at every push.
  arm[0] = 0.42 - 0.12 * s.lift; arm[1] = -0.35 + 1.3 * s.lift; arm[2] = 0.75 * (1 - s.lift) + 0.05
  foot[1] = 0
  who.pose(fallen ? sit : push, seconds, fallen ? 12 : 0)
  who.mood(fallen ? 'miss' : up || won || act.tired > 0.45 || show.part === 'breath' ? 'fire' : 'normal')
  const shake = strain * Math.sin(s.time * 46) * 0.02 + slip * Math.sin(s.time * 50) * 0.05
  who.turn(shake, Math.PI)
  who.root.position.set(shake, 0.05 - (playing ? hit * 0.05 : 0) + (fallen ? -0.22 * clamp(show.at * 5) : 0), 0)
  who.root.computeWorldMatrix(true)
  who.hand(0, a); who.hand(1, b)

  // --- the weight ---
  const elephant = show.part === 'breath', heavy = act.load >= 3, held = (a.y + b.y) / 2 + 0.02
  s.small.setEnabled(!elephant && !heavy)
  s.big.setEnabled(!elephant && heavy)
  s.board.setEnabled(elephant)
  s.voi.root.setEnabled(elephant)
  if (fallen) {
    // Down in front with a bang; the board tips and the elephant sits down behind.
    const t = clamp(show.at / 0.32), low = elephant ? 0.1 : heavy ? 0.52 : 0.36, bump = show.at > 0.32 ? Math.abs(Math.sin((show.at - 0.32) * 11)) * 0.14 * Math.exp(-(show.at - 0.32) * 5) : 0
    load.position.set(0, s.y + (low - s.y) * t * t + bump, elephant ? load.position.z + (-1.3 - load.position.z) * t : 0.75 * t)
    load.rotation.z = Math.sin(show.at * 14) * 0.08 * Math.exp(-show.at * 3)
  } else {
    // The elephant comes up behind the back, and forward over the head at the very end: it never hides the face.
    const over = clamp((s.lift - 0.7) / 0.3), rise = clamp(s.lift / 0.72)
    s.y = elephant ? 0.45 + (s.crown - 0.45) * rise : held
    load.position.set(0, s.y + (won ? Math.abs(Math.sin(show.at * 4)) * 0.12 : 0), elephant ? -1.3 * (1 - over * over * (3 - 2 * over)) : (a.z + b.z) / 2)
    load.rotation.z = s.tip + shake * 2.2 + (up || won ? Math.sin(s.time * 5) * 0.015 : 0)
  }
  load.scaling.setAll(1 + (playing ? hit * 0.03 : 0))
  // From the seventh on two penguins sit on it.
  for (let i = 0; i < 2; i++) {
    const { root } = s.birds[i]
    root.setEnabled(!elephant && act.load >= 6)
    root.position.set((i ? 1 : -1) * 1.02, 0.5 + (up ? Math.abs(Math.sin(s.time * 9 + i)) * 0.16 : 0), 0)
    root.rotation.set(0, Math.sin(s.time * 2 + i * 2) * 0.3, Math.sin(s.time * 7 + i) * (0.05 + strain * 0.08))
  }
  s.voi.root.rotation.set(0, Math.PI / 2 - 0.45 + Math.sin(s.time * 1.5) * 0.04, 0)
  s.voi.root.position.y = 0.06 + (won ? Math.abs(Math.sin(show.at * 5)) * 0.12 : 0)
  if (s.voi.trunk) s.voi.trunk.rotation.x = -0.4 - 0.3 * Math.sin(s.time * 2.2) - (won || fallen ? 1.1 : 0)

  // --- light: the line it has to reach, and a column that fills ---
  const line = elephant ? s.crown : s.hands
  s.goal.mesh.position.set(0, line, -0.6)
  s.gold.mesh.position.set(0, line, -0.59)
  s.goal.glow(playing && !up ? 0.55 : 0)
  s.gold.glow(up ? 1 : 0)
  s.gold.mesh.scaling.y = 1 + (up ? 0.4 * Math.sin(s.time * 14) : 0)
  s.gauge.mesh.scaling.y = Math.max(0.01, s.lift)
  s.gauge.glow(playing ? 0.55 + 0.35 * hit : 0)
  const beats = playing && !up && act.way === 2, near = beats && pushNow(act) ? 1 : 0, k = toBeat(act) / act.beat
  s.pulse.mesh.position.set(0, 1.9, 1.1); s.rim.mesh.position.set(0, 1.9, 1.08)
  s.pulse.mesh.scaling.setAll(1 + 1.5 * k)
  s.pulse.glow(beats ? 0.25 + 0.75 * (1 - k) : 0)
  s.rim.mesh.scaling.setAll(1 + 0.12 * hit)
  s.rim.glow(beats ? 0.35 + 0.65 * Math.max(near, hit) : 0)
  s.low.mesh.position.set(act.side * 1.25, load.position.y - 0.3, 0.8)
  s.low.glow(playing && !up && act.way === 3 ? 0.75 + 0.25 * Math.sin(s.time * 9) : 0)
  const thud = fallen && show.at > 0.3 ? Math.max(0, 1 - (show.at - 0.3) * 2.2) : 0
  s.dust.mesh.scaling.setAll(1.5 - thud * 0.7)
  s.dust.glow(thud * 0.7)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (up) { stage.sparks[0].place(-1, line + 0.1, 0.5, 1.6, 0.35); stage.sparks[1].place(1, line + 0.1, 0.5, 1.6, 0.35) }
  stage.follow(0, 1.9)
  who.settle()
}
