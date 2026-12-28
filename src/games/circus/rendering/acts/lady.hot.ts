// The lady in the air, in every frame: she lies on nothing, and rings of light come over her. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { nextRing, type Lady } from '../../gameplay/lady'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Where she is from the sand up, how far she can rise, and how large the rings are. */
export const ladyX = 0.2, low = 1.05, rise = 3.5, ringR = 0.86, pace = 1.55, tail = 14
export type LadyScene = {
  stage: Stage
  who: Performer
  lady: Performer
  rings: Mesh[]
  rims: Light[]
  gold: Light
  aura: Light
  pillows: Mesh[]
  /** Level 3: the storm clouds, and their glow. */ clouds: Mesh[]
  storms: Light[]
  time: number
  y: number
  fellFrom: number
  was: string
  tilt: number
  flash: number
  arm: [number, number, number]
  lead: Pose
}
const floating: Pose = { arm: [0.2, 0.95, 0.12], other: [0.18, -0.9, 0.3], foot: [0.07, 0.02, 0], foot2: [0.07, 0.12, -0.12], head: [0, -0.35] }
const falling: Pose = { arm: [0.8, 0.5, 0.3], foot: [0.2, 0.15, 0.15], head: [0.2, 0.1] }
const bowing: Pose = { arm: [0.75, 0.4, 0.3], foot: [0.12, 0, 0], head: [0, 0.05] }
const oh: Pose = { arm: [0.3, 0.75, 0.4], foot: [0.1, 0, 0], head: [-0.4, 0.1] }
const hip = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export function drawLady(s: LadyScene, show: Show<Lady>, seconds: number) {
  const { act } = show, { stage, who, lady } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  if (show.phase !== s.was) { s.was = show.phase; s.fellFrom = s.y }
  const floor = 0.62, down = fallen ? ease(show.at / 0.5) : 0, back = fallen ? ease((show.at - 1.7) / 0.6) : 0, home = low + act.y * rise
  // She drops onto the pillows, bounces once and floats up again.
  s.y = playing ? home : fallen ? s.fellFrom + (floor - s.fellFrom) * down + Math.max(0, Math.sin((show.at - 0.5) * 5)) * 0.35 * clamp(1.1 - show.at) + (low + 0.35 * rise - floor) * back : s.y + (low + rise * 0.45 + Math.sin(show.at * 2) * 0.35 - s.y) * (1 - Math.exp(-seconds * 3))
  s.tilt += ((playing ? act.speed * 0.42 : won ? show.at * 3 % (Math.PI * 2) * 0 : 0) - s.tilt) * (1 - Math.exp(-seconds * 8))
  lady.pose(fallen && show.at < 1.7 ? falling : floating, seconds, 9)
  lady.mood(fallen ? 'miss' : won ? 'fire' : 'normal')
  // Head ahead, towards where the rings come from, her face to the seats.
  lady.turn(-Math.PI / 2 + s.tilt, Math.PI + (won ? show.at * 2.4 : 0))
  hip.set(0, lady.hip * 1.12, 0).rotateByQuaternionToRef(lady.root.rotationQuaternion!, hip)
  lady.root.position.set(ladyX - hip.x, s.y - hip.y, 0.35 - hip.z)

  // --- the magician below: the hands go up and down with her ---
  const reach = clamp((s.y - low) / rise)
  s.arm[1] += (-0.25 + 1.2 * reach - s.arm[1]) * (1 - Math.exp(-seconds * 14))
  who.pose(fallen ? oh : won ? bowing : s.lead, seconds, 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(0, Math.PI + (won ? 0 : 0.75))
  who.root.position.set(-2, 0.05, 0.1)

  // --- the rings ---
  const next = nextRing(act)
  s.flash *= Math.exp(-seconds * 5)
  for (let i = 0; i < s.rings.length; i++) {
    const ring = s.rings[i], rim = s.rims[i], on = i < act.rings.length && !won
    if (!on) { ring.setEnabled(false); rim.glow(0); continue }
    const one = act.rings[i], x = ladyX + (one.at - act.clock) * pace, seen = (fallen ? 1 - clamp(show.at * 2.5) : 1) * clamp((x + 1.9) / 0.6) * clamp((4 - x) / 0.8)
    ring.setEnabled(seen > 0.02)
    ring.position.set(x, low + one.y * rise, 0.35)
    ring.rotation.set(0, 1.08, 0)
    ring.scaling.setAll(ringR)
    rim.mesh.position.copyFrom(ring.position)
    rim.mesh.rotation.copyFrom(ring.rotation)
    rim.glow(seen * (one.gone ? 0.25 : 0.6))
    if (one === next) {
      // It turns to gold while she is at the right height for it.
      s.gold.mesh.position.copyFrom(ring.position)
      s.gold.mesh.rotation.copyFrom(ring.rotation)
      s.gold.glow(playing && Math.abs(act.y - one.y) < act.gap ? seen * 0.9 : 0)
    }
    if (one.gone === 1 && act.clock - one.at < seconds * 1.5) s.flash = 1
  }
  for (let i = 0; i < s.clouds.length; i++) {
    const mesh = s.clouds[i], storm = s.storms[i], on = i < act.clouds.length && !won
    if (!on) { mesh.setEnabled(false); storm.glow(0); continue }
    const one = act.clouds[i], x = ladyX + (one.at - act.clock) * pace, seen = (fallen && !one.hit ? 1 - clamp(show.at * 2.5) : 1) * clamp((x + 1.9) / 0.6) * clamp((4 - x) / 0.8)
    mesh.setEnabled(seen > 0.02)
    mesh.position.set(x, low + one.y * rise + Math.sin(s.time * 2 + i) * 0.03, 0.55)
    mesh.scaling.setAll(Math.max(0.01, seen) * (1 + 0.04 * Math.sin(s.time * 5 + i)))
    storm.mesh.position.set(x, mesh.position.y, 0.3)
    storm.glow(seen * (0.5 + 0.35 * Math.sin(s.time * 9 + i)))
  }
  if (!next || won) s.gold.glow(0)
  s.aura.mesh.position.set(ladyX, s.y, 0.1)
  s.aura.mesh.scaling.set(1.6, 0.75 + 0.06 * Math.sin(s.time * 3), 1)
  s.aura.glow(fallen ? 0 : act.up ? 0.42 : 0.2)
  const soft = fallen ? ease(show.at / 0.25) * (1 - ease((show.at - 2) / 0.35)) : 0
  for (let i = 0; i < s.pillows.length; i++) {
    const pillow = s.pillows[i]
    pillow.setEnabled(soft > 0.02)
    pillow.position.set(ladyX + (i - 1) * 0.85, 0.02 + (i === 1 ? 0.18 : 0), 0.35 + (i === 1 ? 0.1 : -0.05))
    pillow.scaling.set(soft, soft * (show.at > 0.45 && show.at < 0.75 ? 0.75 : 1), soft)
  }
  stage.sparks[0].place(ladyX, s.y, 0.6, 2, s.flash * 0.5)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(ladyX, s.y)
  who.root.computeWorldMatrix(true)
  who.settle()
  lady.root.computeWorldMatrix(true)
  lady.settle()
}
