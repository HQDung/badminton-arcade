// The rabbits, in every frame: they come up out of the hats and duck again, and now and then it is a raven. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { holes, hopTime, type Rabbits } from '../../gameplay/rabbits'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres where the rules count 1, and the height that counts as 0. */
export const half = 2.3, middle = 3.85, big = 1.35
export type Hole = { rabbit: Mesh; raven: TransformNode; left: Mesh; right: Mesh; glow: Light; red: Light; ring: Light; /** Level 3: the puff as one turns into the other. */ smoke: Light }
export type RabbitsScene = { stage: Stage; who: Performer; holes: Hole[]; time: number }
const show_: Pose = { arm: [0.75, 0.35, 0.35], foot: [0.12, 0, 0], head: [0, -0.15] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const oh: Pose = { arm: [0.35, 0.8, 0.45], foot: [0.14, 0, 0], head: [0, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawRabbits(s: RabbitsScene, show: Show<Rabbits>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  who.pose(fallen ? oh : won ? cheer : show_, seconds, 12)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(Math.sin(s.time * 1.7) * 0.05, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : 0, -0.3)
  who.root.scaling.setAll(0.88)
  let caught = -1, at = 0
  for (let i = 0; i < holes.length; i++) {
    const h = s.holes[i], hx = holes[i][0] * half
    let x = hx, bow = 0, puff = 0, shiver = 0
    let y = middle + holes[i][1] * half
    let out = 0, raven = false, taken = -1
    for (let k = 0; k < act.pops.length; k++) {
      const p = act.pops[k]
      if (p.hole !== i) continue
      raven = p.raven
      const jump = clamp((act.clock - p.hopped) / hopTime)
      if (p.before !== p.hole && jump < 1) {
        // On its way from the hat before, in a bow.
        x = (holes[p.before][0] + (holes[i][0] - holes[p.before][0]) * jump) * half
        y = middle + (holes[p.before][1] + (holes[i][1] - holes[p.before][1]) * jump) * half
        bow = Math.sin(jump * Math.PI) * 0.55
      }
      if (act.way === 3 && p.caught < 0) {
        if (p.turns === Infinity) puff = clamp(1 - (act.clock - p.hopped) / 0.4)
        else shiver = clamp((act.clock - p.turns + 0.35) / 0.1) * Math.sin(s.time * 60) * 0.04
      }
      out = clamp((act.clock - p.from) / 0.16) * (p.till === Infinity ? 1 : clamp((p.till - act.clock) / 0.16))
      if (p.caught >= 0) { taken = act.clock - p.caught; out = 1 - clamp((taken - 0.2) / 0.25) }
    }
    // After a fall the one that did it stays to be seen; all of them come out to bow once it is won.
    const lost = fallen && act.lost === i
    if (lost) out = 1
    else if (fallen) out = 0
    if (won) { out = clamp((show.at - i * 0.08) / 0.3); raven = false; taken = -1 }
    const hop = won ? Math.abs(Math.sin(show.at * 6 + i)) * 0.16 : taken >= 0 ? Math.sin(clamp(taken / 0.3) * Math.PI) * 0.42 : lost ? Math.abs(Math.sin(show.at * 7)) * 0.12 : 0
    const up = y + (out - 1) * 0.22 + hop + bow
    x += shiver
    h.rabbit.setEnabled(!raven && out > 0.02)
    h.rabbit.position.set(x, up + 0.02, 0.02)
    h.rabbit.scaling.setAll(Math.max(0.01, big * out))
    h.rabbit.rotation.y = taken >= 0 && !raven ? clamp(taken / 0.3) * Math.PI * 2 : Math.sin(s.time * 3 + i) * 0.16
    h.raven.setEnabled(raven && out > 0.02)
    h.raven.position.set(x, up + 0.32, 0.05)
    h.raven.scaling.setAll(Math.max(0.01, 1.45 * out))
    h.raven.rotation.set(-0.25, Math.sin(s.time * 2 + i) * 0.35, 0)
    const flap = Math.sin(s.time * 11 + i) * 0.4 + 0.25
    h.left.rotation.z = -flap
    h.right.rotation.z = flap
    h.glow.mesh.position.set(x, y + 0.5 + bow, -0.1)
    h.glow.glow(!raven && playing && out > 0.5 && taken < 0 ? 0.75 : 0)
    h.red.mesh.position.set(x, y + 0.42, -0.1)
    h.red.glow(raven && out > 0.5 ? lost ? 0.95 : 0.6 + 0.15 * Math.sin(s.time * 8) : 0)
    h.smoke.mesh.position.set(x, y + 0.4, 0.4)
    h.smoke.mesh.scaling.setAll(0.7 + (1 - puff) * 0.9)
    h.smoke.glow(playing ? puff : 0)
    h.ring.mesh.position.set(hx, middle + holes[i][1] * half - 0.22, 0.45)
    h.ring.glow(playing && act.keyed && act.cursor === i ? 0.95 : 0)
    if (taken >= 0 && taken < 0.3 && !raven) { caught = i; at = taken }
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (caught >= 0) stage.sparks[0].place(holes[caught][0] * half, middle + holes[caught][1] * half + 0.7, 0.5, 1.5, (0.3 - at) * 2)
  stage.follow(0, 2.5)
  who.root.computeWorldMatrix(true)
  who.settle()
}
