// Seven plates on seven sticks and the one who runs between them, in every frame. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Show } from '../../gameplay/show'
import { stickX, traded, type Spinning, type SpunPlate } from '../../gameplay/spinning'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { stickHeight } from '../propSizes'
import type { Light, Stage } from '../stage'

/** Metres from the middle to the outermost stick. */
export const half = 2.5, benchY = 0.62, benchZ = 0.45
export const plateY = benchY + stickHeight
export type SpinningScene = {
  stage: Stage
  who: Performer
  sticks: Mesh[]
  plates: Mesh[]
  glows: Light[]
  /** The lamp on each plate that calls, and the ring that closes round it: gold, then coral. */ lamps: Light[]
  rings: Light[]
  late: Light[]
  /** 1 as a plate is spun up, dying away. */ flash: Float32Array
  called: Uint8Array
  time: number
  x: number
  speed: number
  pace: number
  /** How far each plate has turned, and how much of it is there: a new one rises onto its stick. */
  turn: Float32Array
  shown: Float32Array
  was: 'play' | 'fall' | 'won'
  caught: number
}
const footA = [0.09, 0, 0] as [number, number, number], footB = [0.09, 0, 0] as [number, number, number]
const reaching: Pose = { arm: [0.25, 0.85, 0.5], other: [0.5, 0.1, 0.6], foot: footA, foot2: footB, head: [0, -0.3] }
const watching: Pose = { arm: [0.5, 0.25, 0.7], foot: footA, foot2: footB, head: [0, -0.28] }
const catching: Pose = { arm: [0.95, 0.25, 0.1], foot: [0.12, 0.42, 0.52], foot2: [0.05, 0, 0], head: [0, 0.25] }
const cheer: Pose = { arm: [0.72, 0.72, 0.2], foot: [0.12, 0, 0], head: [0, -0.1] }
const leanBy = new Quaternion(), spinBy = new Quaternion(), axis = new Vector3()
const stand = -0.2, floor = benchY + 0.01, tipped = 0.7, beside = 0.36
const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }

function lay(mesh: Mesh, x: number, y: number, z: number, wobble: number, phase: number, turn: number) {
  axis.set(tipped + wobble * Math.cos(phase), 0, wobble * Math.sin(phase))
  const angle = axis.length()
  Quaternion.RotationAxisToRef(axis.scaleInPlace(1 / angle), angle, leanBy)
  Quaternion.RotationAxisToRef(Vector3.UpReadOnly, turn, spinBy)
  leanBy.multiplyToRef(spinBy, mesh.rotationQuaternion!)
  mesh.position.set(x, y, z)
}
function plateAt(plates: SpunPlate[], slot: number): SpunPlate | null {
  for (let i = 0; i < plates.length; i++) if (plates[i].slot === slot) return plates[i]
  return null
}

export function drawSpinning(s: SpinningScene, show: Show<Spinning>, seconds: number) {
  const { act } = show, { who, stage } = s, fallen = show.phase === 'fall', won = show.phase === 'won'
  s.time += seconds
  if (show.phase !== s.was) { s.was = show.phase; s.caught = 0 }
  // --- whoever keeps them turning ---
  const busy = act.touched >= 0 && act.clock - act.touchedAt < 0.55 && !fallen, home = show.part === 'breath' && act.touched < 0
  // They stand beside the stick, on the inner side, so that it never cuts through the face.
  const at = fallen ? act.lost ?? 3 : act.touched, wanted = won || home || at < 0 ? beside : stickX(act, at) * half + (stickX(act, at) > 0.05 ? -beside : beside)
  const before = s.x
  s.x += (wanted - s.x) * (1 - Math.exp(-seconds * (show.part === 'breath' ? 14 : 8)))
  s.speed += ((seconds > 0 ? (s.x - before) / seconds : 0) - s.speed) * (1 - Math.exp(-seconds * 16))
  s.pace += seconds * Math.min(14, 4 + Math.abs(s.speed) * 3.2)
  const run = Math.min(1, Math.abs(s.speed) / 1.6), swing = Math.sin(s.pace)
  footA[2] = swing * 0.22 * run; footB[2] = -swing * 0.22 * run
  footA[1] = Math.max(0, Math.cos(s.pace)) * 0.14 * run; footB[1] = Math.max(0, -Math.cos(s.pace)) * 0.14 * run
  who.pose(won ? cheer : fallen && show.at > 0.12 ? catching : busy ? reaching : watching, seconds, fallen ? 16 : 13)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.root.position.set(s.x, floor + (won ? Math.abs(Math.sin(show.at * 6)) * 0.12 : run * 0.03), stand)
  who.turn(-s.speed * 0.025, Math.PI + Math.max(-0.9, Math.min(0.9, s.speed * 0.3)))

  // --- the plates ---
  for (let slot = 0; slot < s.plates.length; slot++) {
    const plate = plateAt(act.plates, slot), mesh = s.plates[slot], stick = s.sticks[slot], x = stickX(act, slot) * half, { trade } = act, deep = benchZ + (trade ? Math.sin(traded(act) * Math.PI) * (slot === trade.a ? 0.2 : slot === trade.b ? -0.2 : 0) : 0)
    s.shown[slot] += ((plate ? 1 : 0) - s.shown[slot]) * (1 - Math.exp(-seconds * 6))
    const there = s.shown[slot]
    stick.setEnabled(there > 0.02)
    mesh.setEnabled(there > 0.02)
    if (!plate || there <= 0.02) { s.glows[slot].glow(0); s.lamps[slot].glow(0); s.rings[slot].glow(0); s.late[slot].glow(0); s.called[slot] = 0; continue }
    const asks = plate.asks && !won, slow = asks ? 0.35 + 0.65 * (1 - plate.left) : act.way === 3 ? 0.35 * (1 - plate.left) / 0.45 : 0, spin = 1 - slow * 0.85, reel = plate.wild > 0 ? 0.55 : 0
    const wobble = 0.03 + slow * 0.36 + reel * (0.6 + 0.4 * Math.sin(s.time * 17)), phase = s.time * (7 - slow * 2.4 + reel * 8) + slot
    s.turn[slot] += seconds * (2.2 + spin * 15)
    const bend = (slow * 0.045 + reel * 0.06) * Math.sin(phase), tip = benchY + stickHeight * there
    stick.position.set(x, benchY - (1 - there) * stickHeight, deep)
    stick.rotation.z = -bend
    const tipX = x + Math.sin(bend) * stickHeight
    if (fallen && slot === act.lost) {
      // Off the stick, and onto the toe of whoever ran under it.
      const t = Math.min(1, show.at / 0.62), over = ease(t), toeX = s.x - 0.16, toeY = floor + 0.72 + Math.sin(s.time * 5) * 0.02, toeZ = stand + 0.68
      lay(mesh, tipX + (toeX - tipX) * over, tip + (toeY - tip) * t * t + 0.35 * Math.sin(t * Math.PI), deep + (toeZ - deep) * over + 0.3 * Math.sin(t * Math.PI), t < 1 ? 0.5 : 0.14, s.time * 6, s.turn[slot])
      s.glows[slot].glow(0); s.lamps[slot].glow(0); s.rings[slot].glow(0); s.late[slot].glow(0); s.called[slot] = 0
      continue
    }
    lay(mesh, tipX, tip + 0.012, deep, wobble, phase, s.turn[slot])
    // Calm plates glow softly. The one that calls stands in a lamp of its own, and flares up once it is helped.
    if (s.called[slot] && !plate.asks && !fallen) s.flash[slot] = 1
    s.called[slot] = plate.asks ? 1 : 0
    s.flash[slot] *= Math.exp(-seconds * 4)
    const flash = s.flash[slot], bright = won ? 0.75 : asks ? 0.5 : 0.24 + flash * 0.76
    s.lamps[slot].mesh.position.set(x, tip - 0.35, deep - 0.3)
    s.lamps[slot].glow(asks && !fallen ? 0.6 : 0)
    const close = asks ? 0.62 + 0.62 * Math.min(1, act.way === 3 ? plate.left / 0.55 : plate.left) : 1, hurry = asks && plate.left < (act.way === 3 ? 0.22 : 0.4)
    s.rings[slot].mesh.position.set(tipX, tip + 0.05, deep + 0.3)
    s.late[slot].mesh.position.copyFrom(s.rings[slot].mesh.position)
    s.rings[slot].mesh.scaling.setAll(asks ? close : 0.7 + (1 - flash) * 0.9)
    s.late[slot].mesh.scaling.setAll(close * (1 + 0.05 * Math.sin(s.time * 22)))
    s.rings[slot].glow(fallen ? 0 : asks ? hurry ? 0 : 1 : flash)
    s.late[slot].glow(hurry && !fallen ? 1 : 0)
    s.glows[slot].mesh.position.set(tipX, tip + 0.05, deep - 0.22)
    s.glows[slot].mesh.scaling.setAll(0.72 + flash * 0.5 + (won ? 0.12 * Math.sin(show.at * 5 + slot) : 0))
    s.glows[slot].glow(bright * there * (fallen ? 0.4 : 1))
  }
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  stage.follow(show.part === 'breath' && show.phase === 'play' ? 0 : s.x, 2.2)
  who.root.computeWorldMatrix(true)
  who.settle()
}
