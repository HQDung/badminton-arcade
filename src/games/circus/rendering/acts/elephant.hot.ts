// The elephant that puts out fires, in every frame: its trunk, the water, and the torches. Nothing is made here.
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Elephant } from '../../gameplay/elephant'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'
import { flap, fold, type Winged } from './doves.hot'

/** The torches: how far they stand to the sides, how far ahead, and how high the fire is. */
export const half = 2.1, torchZ = 1.7, fireY = 0.92, torchSize = 1.12, middle = 1.6
export const beastZ = -2.1, links = 3, arcPieces = 20, drops = 18
const linkLong = 0.55, headY = 2.5, headZ = 2.2, slim = [1, 0.86, 0.72] as const, raised = [1.25, 2.05, 2.25] as const, hanging = [0.08, 0.1, 0.35] as const
export type ElephantScene = {
  stage: Stage
  who: Performer
  beast: Beast
  trunk: Mesh[]
  stands: Mesh[]
  flames: Mesh[]
  papers: TransformNode[]
  halos: Light[]
  reds: Light[]
  water: Light
  waterAt: Float32Array
  splash: Light
  drops: Mesh[]
  /** Level 3: those that must stay dry. */ doves: Omit<Winged, 'glow'>[]
  stools: Mesh[]
  heat: Float32Array
  time: number
  lift: number
  flow: number
}
const aiming: Pose = { arm: [0.4, 0.05, 0.85], other: [0.3, -0.45, 0.8], foot: [0.3, 0.52, 0.42], head: [0, 0.12] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.3, 0.52, 0.42], head: [0, -0.05] }
const oh: Pose = { arm: [0.32, 0.75, 0.4], foot: [0.3, 0.52, 0.42], head: [0, 0.1] }
const down = new Vector3(0, -1, 0), way = new Vector3(), tip = new Vector3()
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

/** Writes the soft strip of the water: along a bow from the trunk to where it falls. */
function bow(out: Float32Array, toX: number, toY: number, flow: number) {
  for (let i = 0; i <= arcPieces; i++) {
    const t = i / arcPieces * flow, x = tip.x + (toX - tip.x) * t, y = tip.y + (toY - tip.y) * t + 3.4 * t * (1 - t) * 0.62, wide = 0.05 + 0.08 * t
    const nx = -(toY - tip.y + 2.1 * (1 - 2 * t)), ny = toX - tip.x, long = Math.hypot(nx, ny) || 1
    for (let k = 0; k < 4; k++) {
      const side = (k < 2 ? -1 : 1) * (k === 0 || k === 3 ? 2.1 : 1) * wide, at = (i * 4 + k) * 3
      out[at] = x + nx / long * side
      out[at + 1] = y + ny / long * side
      out[at + 2] = tip.z + (torchZ - tip.z) * t
    }
  }
}

export function drawElephant(s: ElephantScene, show: Show<Elephant>, seconds: number) {
  const { act } = show, { stage, who, beast } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const { time } = s, aimX = act.aim * half
  // --- the elephant shifts its weight, looks where the water goes, and stamps when it has won ---
  const stamp = won ? Math.sin(show.at * 8) * 0.16 : Math.sin(time * 1.6) * 0.03, lean = won ? 0 : -act.aim * 0.16
  beast.one.rotation.x = stamp
  beast.two.rotation.x = -stamp
  beast.root.position.set(0, 0, beastZ)
  beast.root.rotation.y = -lean
  beast.body.position.y = Math.sin(time * 2.1) * 0.015
  who.pose(fallen ? oh : won ? cheer : aiming, seconds, 12)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(0, Math.PI - lean * 1.6)
  who.root.position.set(0, 3.14 - who.hip * 0.93 + 0.1 + beast.body.position.y, beastZ + 0.95)

  // --- the trunk: three links, raised to blow and turned towards the fire ---
  s.lift += ((playing || won ? 1 : 0) - s.lift) * (1 - Math.exp(-seconds * 8))
  const face = beast.root.rotation.y
  tip.set(Math.sin(face) * headZ, headY + beast.body.position.y, beastZ + Math.cos(face) * headZ)
  for (let i = 0; i < links; i++) {
    const angle = hanging[i] + (raised[i] - hanging[i]) * s.lift + Math.sin(time * 1.7 + i) * 0.05, turn = face + act.aim * 0.42 * (i + 1) * s.lift, link = s.trunk[i]
    way.set(Math.sin(angle) * Math.sin(turn), -Math.cos(angle), Math.sin(angle) * Math.cos(turn))
    Quaternion.FromUnitVectorsToRef(down, way, link.rotationQuaternion!)
    link.position.copyFrom(tip)
    link.scaling.set(slim[i], 1, slim[i])
    tip.addInPlaceFromFloats(way.x * linkLong, way.y * linkLong, way.z * linkLong)
  }

  // --- the water ---
  const wet = playing && act.flows && (act.led || act.part !== 'learn' || act.clock > 0.3) && act.calm < 0
  s.flow += ((wet ? 1 : won ? 0.7 : 0) - s.flow) * (1 - Math.exp(-seconds * 9))
  const toX = won ? Math.sin(show.at * 2.4) * half : aimX, toY = won ? 2.4 : fireY + 0.12, bright = clamp(s.flow * 1.3 - 0.15)
  bow(s.waterAt, toX, toY, 1)
  s.water.mesh.updateVerticesData('position', s.waterAt)
  s.water.glow(bright * 0.75)
  for (let i = 0; i < drops; i++) {
    const t = (time * 1.35 + i / drops) % 1, drop = s.drops[i], out = i % 3 - 1
    drop.setEnabled(bright > 0.1)
    drop.position.set(tip.x + (toX - tip.x) * t + out * 0.07 * t, tip.y + (toY - tip.y) * t + 3.4 * t * (1 - t) * 0.62 + (i % 2) * 0.05 * t, tip.z + (torchZ - tip.z) * t + 0.05)
    drop.scaling.setAll((0.6 + 0.4 * (i % 4) / 3) * bright)
  }
  s.splash.mesh.position.set(toX, toY, torchZ + 0.3)
  s.splash.mesh.scaling.setAll(1 + 0.12 * Math.sin(time * 30))
  s.splash.glow(bright * (won ? 0 : 0.6))

  // --- the torches: a fire grows and reddens as its time runs out, and shrinks under the water ---
  for (let i = 0; i < s.stands.length; i++) {
    const on = i < act.fires.length && !won, stand = s.stands[i], flame = s.flames[i], paper = s.papers[i], halo = s.halos[i], red = s.reds[i]
    stand.setEnabled(i < act.fires.length)
    if (i >= act.fires.length) { flame.setEnabled(false); paper.setEnabled(false); halo.glow(0); red.glow(0); continue }
    const fire = act.fires[i], x = fire.x * half, burst = fallen && act.lost === i, late = act.part === 'learn' ? 0 : clamp(1.25 - fire.left * 1.4)
    s.heat[i] += ((on && !burst ? fire.heat : 0) - s.heat[i]) * (1 - Math.exp(-seconds * 16))
    const heat = s.heat[i], size = heat <= 0.02 ? 0 : (0.45 + 0.55 * heat) * (1.15 + 0.75 * late), waver = Math.sin(time * 13 + i * 2)
    const hop = fire.speed && on && fire.heat > 0 ? Math.abs(Math.sin(time * 7 + i)) * 0.13 : 0, sideways = fire.speed && on && fire.heat > 0 ? Math.sin(time * 7 + i) * 0.07 : 0
    stand.position.set(x, hop, torchZ)
    stand.rotation.z = sideways
    flame.setEnabled(size > 0)
    flame.position.set(x - sideways * 0.9, fireY - 0.06 + hop, torchZ)
    flame.scaling.set(size * (1 + 0.06 * waver), size * (1 + 0.12 * Math.sin(time * 17 + i)), size)
    flame.rotation.z = 0.06 * Math.sin(time * 9 + i)
    halo.mesh.position.set(x, fireY + 0.25 * size, torchZ - 0.15)
    halo.mesh.scaling.setAll(0.9 + 0.35 * size + 0.04 * waver)
    halo.glow(heat * 0.6 * (1 - late * 0.6))
    red.mesh.position.copyFrom(halo.mesh.position)
    red.mesh.scaling.setAll(1.1 + 0.4 * size)
    red.glow(heat * late * (0.6 + 0.3 * Math.sin(time * (8 + 10 * late))))
    // One that was left alone bursts into a bunch of paper flowers.
    const bloom = burst ? ease(show.at / 0.3) * (1 - ease((show.at - 2) / 0.3)) : 0
    paper.setEnabled(bloom > 0.02)
    paper.position.set(x, fireY + 0.2 + 0.15 * Math.sin(clamp(show.at / 0.4) * Math.PI), torchZ + 0.05)
    paper.scaling.setAll(bloom)
  }
  // --- the doves: they sit on their stools, and one that got wet shakes itself and flies up ---
  for (let i = 0; i < s.doves.length; i++) {
    const dove = s.doves[i], stool = s.stools[i], bird = i < act.birds.length ? act.birds[i] : null
    dove.root.setEnabled(!!bird)
    stool.setEnabled(!!bird)
    if (!bird) continue
    const x = bird.x * half, off = bird.wet < 0 ? 0 : (fallen ? show.at : 0) + act.clock - bird.wet, up = off > 0.25 ? off - 0.25 : 0
    stool.position.set(x, 0, torchZ)
    dove.root.position.set(x + (off > 0 && up === 0 ? Math.sin(time * 60) * 0.03 : 0) + up * up * 0.8 * (x < 0 ? -1 : 1), 0.72 + up * up * 2.6, torchZ + 0.05)
    dove.root.rotation.set(-0.15, Math.sin(time * 1.3 + i * 2) * 0.5, 0)
    if (off > 0 || won) flap(dove, time * (off > 0 ? 18 : 14), 0.7)
    else fold(dove)
  }
  const lost = fallen && act.lost !== null && act.lost >= 0 && act.lost < act.fires.length ? act.fires[act.lost].x * half : 0
  stage.sparks[0].place(lost, fireY + 0.4, torchZ + 0.2, 2.4, fallen && act.lost !== -1 ? 0.9 * Math.exp(-show.at * 4) : 0)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  for (let i = 0; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.follow(0, 3)
  who.root.computeWorldMatrix(true)
  who.settle()
}
