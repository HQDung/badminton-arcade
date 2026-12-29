// The cabinet one escapes from, in every frame: its doors, the rings of light that are felt, and who is inside. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Chest } from '../../gameplay/chest'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { cabinetFloor } from '../propSizes'
import type { Light, Stage } from '../stage'

/** The middle of the rings, and how large they are, from the outermost on. */
export const middle = 2.08, half = 1.3, radii = [1.3, 1.04, 0.78] as const, clockPieces = 64
/** How far forward the lock stands: before the closed door. */
export const front = 0.85
export type ChestScene = {
  stage: Stage
  who: Performer
  door: Mesh
  shoes: Mesh[]
  /** The padlock that stands on the ring, its shackle, the key in the finger and the light round the keyhole. */
  plate: TransformNode
  shackle: Mesh
  key: Mesh
  halo: Light
  cold: Light[]
  warm: Light[]
  finger: Light
  /** Level 3: what runs round the ring. */ bolt: Light
  clock: Light
  clockStrength: Float32Array
  time: number
  open: number
  z: number
  x: number
  hop: number
  flash: number
  rings: number
}
const listening: Pose = { arm: [0.3, 0.25, 0.9], foot: [0.1, 0, 0], head: [0, 0.05] }
const feeling: Pose = { arm: [0.45, 0.5, 0.8], other: [0.3, -0.2, 0.75], foot: [0.12, 0, 0.03], head: [0.15, 0.05] }
const free: Pose = { arm: [0.6, 0.9, 0.2], foot: [0.12, 0, 0], head: [0, -0.1] }
const puzzled: Pose = { arm: [0.35, 0.85, 0.1], other: [0.3, -0.8, 0.2], foot: [0.1, 0, 0], head: [-0.2, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

export function drawChest(s: ChestScene, show: Show<Chest>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', opened = playing && act.opened >= 0
  s.time += seconds
  // After a fall the doors fly open and there is nobody inside: they look round the corner instead.
  const wide = won || (fallen && show.at < 1.9) || (opened && act.opened < 0.5)
  s.open += ((wide ? 1 : 0) - s.open) * (1 - Math.exp(-seconds * (wide ? 13 : 9)))
  s.door.rotation.y = -s.open * 1.85
  const hidden = fallen && show.at < 0.35, beside = fallen && show.at >= 0.35 && show.at < 1.75
  who.root.setEnabled(!hidden)
  for (let i = 0; i < 2; i++) s.shoes[i].setEnabled(fallen && show.at < 1.75)
  const wantZ = won ? 1.35 : opened ? 0.75 * Math.sin(clamp(act.opened / 0.7) * Math.PI) : 0
  s.z += (wantZ - s.z) * (1 - Math.exp(-seconds * 9))
  s.x = beside ? 1.2 + 0.5 * (1 - ease((show.at - 0.35) / 0.3)) : 0
  who.pose(won || opened ? free : beside ? puzzled : act.feeling ? feeling : listening, seconds, 11)
  who.mood(beside ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  // They turn towards the place that is felt.
  who.turn(beside ? -0.14 : 0, Math.PI + (won || opened || fallen ? 0 : Math.sin(act.angle) * 0.35))
  const jump = won ? Math.abs(Math.sin(show.at * 5)) * 0.16 * clamp((show.at - 0.4) * 2) : 0
  who.root.position.set(s.x, (s.z > 0.7 ? 0.05 : beside ? 0.05 : cabinetFloor + 0.05) + jump, beside ? 1.1 : s.z)

  // --- the rings ---
  if (opened && act.opened < seconds * 1.5) s.flash = 1
  if (act.ring !== s.rings) { if (act.ring > s.rings) s.flash = 1; s.rings = act.ring }
  s.flash *= Math.exp(-seconds * 4)
  const there = playing ? clamp(act.clock * 4) : 0
  for (let i = 0; i < 3; i++) {
    const mine = i < act.rings, done = i < act.ring, now = i === act.ring && !opened
    s.cold[i].glow(there * (!mine || done ? 0 : now ? 0.55 : 0.16))
    s.warm[i].glow(there * (!mine ? 0 : done ? (opened ? 0.9 * (1 - act.opened / 0.75) : 0.3) : now ? act.held * (0.8 + 0.2 * Math.sin(s.time * 14)) : 0))
    s.warm[i].mesh.scaling.setAll(opened ? 1 + act.opened * 0.5 : 1)
  }
  // The padlock stands where the keyhole is and the key where the finger is; open, the shackle springs up.
  const r = radii[Math.min(2, act.ring)], locked = playing && !opened, hx = Math.sin(act.target) * r, hy = middle + Math.cos(act.target) * r
  s.plate.setEnabled(there > 0 && !won && !(opened && act.opened > 0.35) && !(fallen && show.at < 1.9))
  s.plate.position.set(hx, hy, front)
  s.plate.scaling.setAll(1.4 + s.flash * 0.25 + act.held * 0.08 * (1 + Math.sin(s.time * 22)))
  s.shackle.position.y = opened ? Math.min(0.16, act.opened * 0.9) : 0
  s.shackle.rotation.y = opened ? Math.min(0.7, act.opened * 3) : 0
  s.halo.mesh.position.set(hx, hy, front - 0.12)
  s.halo.glow(there * (locked ? 0.6 + 0.3 * Math.sin(s.time * 6) : 0))
  const flies = locked && act.way === 3
  s.bolt.mesh.position.set(Math.sin(act.bolt) * r, middle + Math.cos(act.bolt) * r, front + 0.2)
  s.bolt.mesh.scaling.setAll(1 + 0.18 * Math.sin(s.time * 23))
  s.bolt.glow(flies ? 1 : 0)
  const shake = act.clock < act.shaken + 0.3 && locked ? Math.sin(s.time * 70) * 0.05 : 0
  const x = Math.sin(act.angle) * r + shake, y = middle + Math.cos(act.angle) * r, inside = locked && act.held > 0
  s.key.setEnabled(locked)
  // In the keyhole the key turns over as the stay runs out.
  s.key.position.set(x, y + (inside ? 0.02 : 0), front + 0.16)
  s.key.rotation.set(0, inside ? act.held * Math.PI * 0.6 : 0, inside ? 0 : -0.25)
  s.key.scaling.setAll(1.35)
  s.finger.mesh.position.x = x
  s.finger.mesh.position.y = y + 0.2
  s.finger.mesh.scaling.setAll(0.9 + 0.35 * act.close + 0.35 * act.held)
  s.finger.glow(there * (opened ? 0 : 0.4 + 0.4 * act.close))
  // The light that is left runs round the outside and gets shorter.
  const timed = playing && act.part !== 'learn' && !opened, late = act.left < 0.25 ? 0.65 + 0.35 * Math.sin(s.time * 10) : 0.7
  for (let i = 0; i <= clockPieces; i++) { const on = i / clockPieces <= act.left ? 1 : 0; s.clockStrength[(i * 4 + 1) * 4 + 3] = on; s.clockStrength[(i * 4 + 2) * 4 + 3] = on }
  s.clock.mesh.updateVerticesData('color', s.clockStrength)
  s.clock.glow(timed ? late : 0)
  stage.sparks[0].place(0, middle, 0.9, 1.2 + 1.6 * (1 - s.flash), s.flash * 0.6)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(s.x, 1.8)
  who.root.computeWorldMatrix(true)
  who.settle()
}
