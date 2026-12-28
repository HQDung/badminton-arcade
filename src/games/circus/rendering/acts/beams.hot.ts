// The mirrors of light, in every frame: the beam goes from mirror to mirror, the lamp burns down, the crystal wakes. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { beside, follow, lit, size, type Beams } from '../../gameplay/beams'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres where the rules count 1, and the height that counts as 0. */
export const half = 1.7, middle = 4.2
export type BeamsScene = {
  stage: Stage
  who: Performer
  mirrors: { mesh: Mesh; ring: Light; turn: number }[]
  /** One length of light for every stretch of the way. */ rays: Light[]
  /** Level 2: thin lights between those that turn together. */ links: Light[]
  /** How high the lamp stands. */ lampY: number
  ball: Mesh
  halo: Light
  lamp: Light
  wick: Light
  time: number
}
const hold: Pose = { arm: [0.75, 0.35, 0.35], foot: [0.12, 0, 0], head: [0, -0.2] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const oh: Pose = { arm: [0.35, 0.8, 0.45], foot: [0.14, 0, 0], head: [0, 0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const cell = 0.62 * half, edge = size / 2 * cell + 0.15
/** How far outside the board the crystal stands above and below it. */
const out = 0.45

export function drawBeams(s: BeamsScene, show: Show<Beams>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  who.pose(fallen ? oh : won ? cheer : hold, seconds, 12)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(Math.sin(s.time * 1.5) * 0.05, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.16 : 0, -0.3)
  who.root.scaling.setAll(0.62)
  for (let i = 0; i < s.mirrors.length; i++) {
    const view = s.mirrors[i], m = i < act.mirrors.length ? act.mirrors[i] : null
    view.mesh.setEnabled(!!m)
    if (!m) { view.ring.glow(0); continue }
    const x = (m.cell % size - 1) * cell, y = middle + (1 - Math.floor(m.cell / size)) * cell, goal = m.lean * Math.PI / 4
    view.turn += (goal - view.turn) * (1 - Math.exp(-seconds * 18))
    view.mesh.position.set(x, y, 0.2)
    view.mesh.rotation.z = view.turn
    view.ring.mesh.position.set(x, y, 0.05)
    view.ring.glow(playing && act.keyed && act.cursor === i ? 0.95 : playing ? 0.14 : 0)
  }
  let tie = 0
  if (act.way === 2) for (let i = 0; i < act.mirrors.length; i++) for (let k = i + 1; k < act.mirrors.length; k++) {
    const a = act.mirrors[i].cell, b = act.mirrors[k].cell
    if (!beside(a, b) || tie >= s.links.length) continue
    const link = s.links[tie++], down = a % size === b % size, fresh = clamp(1 - (act.clock - Math.max(act.mirrors[i].at, act.mirrors[k].at)) * 3)
    link.mesh.position.set(((a % size + b % size) / 2 - 1) * cell, middle + (1 - (Math.floor(a / size) + Math.floor(b / size)) / 2) * cell, 0.04)
    link.mesh.rotation.z = down ? Math.PI / 2 : 0
    link.mesh.scaling.y = 1 + fresh * 0.8
    link.glow(playing ? 0.6 + 0.4 * fresh : 0)
  }
  for (; tie < s.links.length; tie++) s.links[tie].glow(0)
  // --- the way of the light: in at the left, from cell to cell, and out ---
  const way = follow(act.entry, act.mirrors), on = lit(act), burning = !fallen
  let px = -edge - 0.35, py = middle + (1 - act.entry) * cell
  s.lampY += (py - s.lampY) * (act.way === 3 ? 1 - Math.exp(-seconds * 16) : 1)
  py = s.lampY
  s.lamp.mesh.position.set(px, py, 0.3)
  s.lamp.glow(burning ? 0.9 + 0.1 * Math.sin(s.time * 9) : 0.1)
  const share = act.long === Infinity || act.left === Infinity ? 1 : clamp(act.left / act.long)
  s.wick.mesh.position.set(px - 0.35, py - 0.75, 0.3)
  s.wick.mesh.scaling.x = Math.max(0.02, share)
  s.wick.glow(playing && act.long !== Infinity ? share < 0.3 ? 0.6 + 0.4 * Math.sin(s.time * 12) : 0.8 : 0)
  for (let i = 0; i < s.rays.length; i++) {
    let x = 0, y = 0
    if (i < way.cells.length) { x = (way.cells[i] % size - 1) * cell; y = middle + (1 - Math.floor(way.cells[i] / size)) * cell }
    else if (i === way.cells.length) {
      x = way.side === 'left' ? -edge : way.side === 'right' ? edge : (way.at - 1) * cell
      y = way.side === 'top' ? middle + edge : way.side === 'bottom' ? middle - edge : middle + (1 - way.at) * cell
    }
    const ray = s.rays[i], dx = x - px, dy = y - py
    if (i > way.cells.length || !burning) { ray.glow(0); continue }
    ray.mesh.position.set(px, py, 0.1)
    ray.mesh.rotation.z = Math.atan2(dy, dx)
    ray.mesh.scaling.set(Math.hypot(dx, dy), on ? 1.7 + 0.3 * Math.sin(s.time * 14) : 1, 1)
    ray.glow(on ? 1 : 0.75)
    px = x; py = y
  }
  const g = act.goal, gx = g.side === 'right' ? edge + 0.2 : (g.at - 1) * cell, gy = g.side === 'top' ? middle + edge + out : g.side === 'bottom' ? middle - edge - out : middle + (1 - g.at) * cell
  s.ball.position.set(gx, gy, 0.3)
  s.ball.scaling.setAll(on || won ? 1.2 + 0.08 * Math.sin(s.time * 10) : 1)
  s.halo.mesh.position.set(gx, gy, 0.15)
  s.halo.glow(on || won ? 1 : 0.3 + 0.12 * Math.sin(s.time * 4))
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (on && playing) stage.sparks[0].place(gx, gy, 0.8, 2, 0.45)
  stage.follow(0, 2.8)
  who.root.computeWorldMatrix(true)
  who.settle()
}
