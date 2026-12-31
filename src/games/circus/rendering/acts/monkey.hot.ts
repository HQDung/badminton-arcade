// The monkey on its ball, in every frame: it runs, it jumps, and the rings go by. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { clears, jumpNow, reaches, type Monkey } from '../../gameplay/monkey'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** Where the ball lies, how large it is, how large the monkey is, and how high it jumps. */
export const ballX = -0.75, ballR = 0.78, tall = 1.45, high = 1.75, ringR = 0.95, pace = 2.3
export const ringY = ballR * 2 + high * 0.94 + 0.62
/** Rings to run through hang low, and those for two jumps far up. */
export const hung = [ballR * 2 + 0.62, ringY, ballR * 2 + high * 1.72 + 0.62] as const
export type MonkeyScene = {
  stage: Stage
  who: Performer
  beast: Beast
  ball: TransformNode
  rings: Mesh[]
  rims: Light[]
  gold: Light
  time: number
  roll: number
  ready: number
  flash: number
  hop: number
  spin: number
}
const calling: Pose = { arm: [0.35, 0.1, 0.8], other: [0.25, -0.9, 0.1], foot: [0.12, 0, 0], head: [-0.3, 0] }
const up: Pose = { arm: [0.35, 0.95, 0.3], other: [0.35, 0.6, 0.4], foot: [0.13, 0, 0], head: [-0.3, -0.12] }
const oh: Pose = { arm: [0.3, 0.7, 0.45], foot: [0.1, 0, 0], head: [-0.3, 0.1] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export function drawMonkey(s: MonkeyScene, show: Show<Monkey>, seconds: number) {
  const { act } = show, { stage, who, beast, ball } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', flying = playing && act.jumped >= 0
  s.time += seconds
  who.pose(fallen ? oh : won ? cheer : flying ? up : calling, seconds, 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(0, Math.PI + (won ? 0 : 0.5))
  who.root.position.set(-2.35, 0.05 + (won ? Math.abs(Math.sin(show.at * 5)) * 0.15 : 0), 0.15)

  // --- the monkey: it runs on the spot and the ball turns under it ---
  const running = playing ? 1 : fallen ? 1 - clamp(show.at * 2.5) : 0, t = Math.min(1, act.jumped / 0.72), lift = playing ? act.height : won ? Math.abs(Math.sin(show.at * 4.4)) * 0.3 : 0
  s.roll += seconds * running * pace / ballR
  ball.rotation.z = s.roll
  ball.position.y = ballR
  const stride = Math.sin(s.roll * 5.2) * 0.6 * running * (flying ? 0 : 1)
  // In the air the front legs reach ahead and the hind ones trail; hit, it sits down hard and sways.
  beast.one.rotation.x = flying ? -0.75 * Math.min(1, act.height) : stride
  beast.two.rotation.x = flying ? 0.75 * Math.min(1, act.height) : -stride
  // The second jump is a somersault.
  s.spin = flying && act.twice ? Math.min(Math.PI * 2, s.spin + seconds * 9) : 0
  const dizzy = fallen ? clamp(show.at * 5) : 0
  beast.root.position.set(ballX, ballR * 2 - 0.04 + lift * high + Math.abs(stride) * 0.05, 0)
  beast.root.rotation.set(flying ? act.twice ? s.spin : (t - 0.5) * 0.9 : -0.35 * dizzy, Math.PI / 2 - 0.5 - (won ? 0.6 : 0) - dizzy * 0.5, dizzy * Math.sin(show.at * 7) * 0.12)
  beast.root.scaling.set(tall, tall * (1 + 0.1 * Math.sin(Math.min(1, act.height) * Math.PI) * (flying ? 1 : 0) - 0.12 * dizzy), tall)

  // --- the rings ---
  const soon = jumpNow(act) && playing
  s.ready += ((soon ? 1 : 0) - s.ready) * (1 - Math.exp(-seconds * 26))
  s.flash *= Math.exp(-seconds * 5)
  let next = -1
  for (let i = 0; i < s.rings.length; i++) {
    const ring = s.rings[i], on = i < act.rings.length && !won, rim = s.rims[i]
    ring.setEnabled(on)
    if (!on) { rim.glow(0); continue }
    const { at, passed } = act.rings[i], worn = fallen && act.lost !== null && !passed && act.clock >= at
    if (!passed && next < 0) next = i
    let x = ballX + (at - act.clock) * pace, y = hung[act.rings[i].tier], turn = 1.02, size = ringR
    if (worn) {
      // It lies round the neck like a collar, and flies off again.
      const k = ease(show.at / 0.25), off = ease((show.at - 1.7) / 0.5)
      x = ballX + 0.2 * k; y += (ballR * 2 + 1.02 - y) * k + off * 3; size = ringR * (1 - 0.36 * k); turn = 1.02
      ring.rotation.set(1.25 * k, turn * (1 - k), Math.sin(show.at * 7) * 0.12 * k)
    } else ring.rotation.set(0, turn, 0)
    ring.position.set(x, y + (worn ? 0 : Math.sin(s.time * 2 + i) * 0.03), 0)
    ring.scaling.setAll(size)
    // Rings that went by fade behind.
    const seen = fallen ? worn ? 0 : 1 - clamp(show.at * 3) : clamp((x + 2.1) / 0.5) * clamp((4.2 - x) / 0.8)
    if (seen < 0.02 && !worn) ring.setEnabled(false)
    rim.mesh.position.copyFrom(ring.position)
    rim.mesh.rotation.copyFrom(ring.rotation)
    rim.glow(seen * (i === next ? 0.75 : passed ? 0.35 : 0.4) * (1 - (i === next ? s.ready * 0.7 : 0)))
    if (i === next) { s.gold.mesh.position.copyFrom(ring.position); s.gold.mesh.rotation.copyFrom(ring.rotation) }
  }
  // The next ring turns to gold as long as a jump takes it through.
  s.gold.mesh.scaling.setAll(1 + 0.08 * s.ready)
  s.gold.glow(next >= 0 && playing ? s.ready : 0)
  if (playing && next >= 0 && act.height > (act.rings[next].tier === 2 ? reaches : act.rings[next].tier ? clears : -1) && act.rings.length && Math.abs(act.rings[Math.max(0, next)].at - act.clock) < seconds * 1.5) s.flash = 1
  stage.sparks[0].place(ballX, ballR * 2 + lift * high + 0.6, 0.3, 1.6, s.flash * 0.5)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  stage.marks[0].place(ballX, 0.12, 0, 1.5, 0.3)
  stage.marks[1].place(0, 0, 0, 1, 0)
  stage.follow(ballX * 0.8, 1.8)
  who.root.computeWorldMatrix(true)
  who.settle()
}
