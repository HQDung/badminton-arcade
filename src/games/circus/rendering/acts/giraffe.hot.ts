// Rings for the giraffe, in every frame: its head sways, a way of dots shows the throw, and the rings fly. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { hand, type Giraffe } from '../../gameplay/giraffe'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** Metres where the rules count 1 and the height that counts as 0; how high and how far before it the head of the animal is at size 1. */
export const half = 2.2, middle = 2.7, headHigh = 4.45, headOut = 1.55
/** The player stands to one side, so that the whole of the animal is seen. */
const aside = -1.25
export type GiraffeScene = {
  stage: Stage
  who: Performer
  beast: Beast
  ring: Mesh
  /** The rings it has round its neck already. */ worn: Mesh[]
  dots: Light[]
  mark: Light
  head: Light
  /** A golden ring round the head: the thing to hit. */ halo: Light
  /** Level 2: streaks that run with the wind. */ gusts: Light[]
  /** Level 3: the trap door it goes through. */ door: Light
  time: number
  bulbs: number
}
const aim: Pose = { arm: [0.35, -0.1, 0.9], other: [0.4, -0.8, 0.2], foot: [0.14, 0, 0.03], head: [0, -0.2] }
const throwing: Pose = { arm: [0.35, 0.9, 0.35], other: [0.4, -0.6, 0.1], foot: [0.14, 0, 0.05], head: [0, -0.25] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const sorry: Pose = { arm: [0.3, 0.6, 0.6], foot: [0.12, 0, 0], head: [0.2, 0.2] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawGiraffe(s: GiraffeScene, show: Show<Giraffe>, seconds: number) {
  const { act } = show, { stage, who, beast } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', thrown = act.thrown >= 0
  s.time += seconds
  s.bulbs = show.bulbs
  who.pose(fallen ? sorry : won ? cheer : thrown ? throwing : aim, seconds, 16)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(act.aiming ? -act.aimX * 0.2 : 0, Math.PI)
  who.root.position.set(aside, won ? Math.abs(Math.sin(show.at * 5)) * 0.14 : 0, 0.5)

  // --- the animal: as tall as its head has to reach, its head where the rules say ---
  const hx = act.headX * half, hy = middle + act.headY * half, k = hy / headHigh, t = thrown ? clamp((act.thrown - act.flight) / 0.6) : 0
  const glad = won || (thrown && act.hit && t > 0) ? Math.abs(Math.sin(s.time * 8)) * 0.08 : 0
  beast.root.position.set(hx, glad - (playing ? 1 - act.up : 0) * (hy + 0.7), -headOut * k)
  beast.root.setEnabled(!playing || act.up > 0.02)
  beast.root.scaling.setAll(k)
  beast.root.rotation.z = 0
  beast.one.rotation.x = Math.sin(s.time * 2) * 0.05
  beast.two.rotation.x = -Math.sin(s.time * 2) * 0.05

  // --- the ring ---
  const fromX = aside + 0.45, fromY = middle + hand[1] * half
  if (thrown) {
    const u = clamp(act.thrown / act.flight), toX = act.toX * half, toY = middle + act.toY * half
    let x = fromX + (toX - act.wind * half - fromX) * u + act.wind * half * u * u, y = fromY + (toY - fromY) * u + Math.sin(u * Math.PI) * 0.8, z = 0.6 - 0.5 * u
    if (act.thrown > act.flight) {
      // On the head it slides down the neck; past it, it drops to the sand.
      if (act.hit) { x += (hx - x) * clamp(t * 3); y += (hy - 0.55 * k - y) * t; z += -0.35 * t }
      else { const d = act.thrown - act.flight; y = Math.max(0.1, toY - d * d * 9); x = toX + d * 0.4 }
    }
    s.ring.setEnabled(true)
    s.ring.position.set(x, y, z)
    s.ring.rotation.set(act.hit && t > 0 ? 0.35 : 1.15 + Math.sin(act.thrown * 9) * 0.25, 0, Math.sin(act.thrown * 14) * 0.2)
  } else {
    // Ready in the hand; after a fall it lies on the sand.
    s.ring.setEnabled(!won)
    if (fallen) { s.ring.position.set((act.lost ?? 0) * half + 0.4, 0.1, 0.5); s.ring.rotation.set(0.05, 0, 0) }
    else { s.ring.position.set(fromX, fromY + 0.05, 0.75); s.ring.rotation.set(1.2, 0, 0.25) }
  }
  s.ring.scaling.setAll(1.15)
  // Up to three of the rings it caught stay round its neck.
  for (let i = 0; i < s.worn.length; i++) {
    const has = i < Math.min(3, Math.floor(s.bulbs / 3))
    s.worn[i].setEnabled(has && (!playing || act.up > 0.95))
    s.worn[i].position.set(hx, hy - (1.0 + i * 0.3) * k, -0.55 * k)
    s.worn[i].rotation.x = 0.45
  }

  // --- where it will go ---
  const aiming = playing && act.aiming && !thrown, tx = (act.aimX + act.wind) * half, ty = middle + act.aimY * half
  for (let i = 0; i < s.dots.length; i++) {
    const u = (i + 1) / (s.dots.length + 1)
    // The wind takes hold little by little, so the way bends.
    s.dots[i].mesh.position.set(fromX + (tx - act.wind * half - fromX) * u + act.wind * half * u * u, fromY + (ty - fromY) * u + Math.sin(u * Math.PI) * 0.8, 0.45)
    s.dots[i].glow(aiming ? 0.85 : 0)
  }
  s.mark.mesh.position.set(tx, ty, 0.45)
  s.mark.glow(aiming ? 0.95 : 0)
  s.head.mesh.position.set(hx, hy, -0.6)
  s.halo.mesh.position.set(hx, hy, 0.35)
  s.halo.mesh.scaling.setAll(1 + 0.08 * Math.sin(s.time * 5))
  s.halo.glow(playing && !thrown && act.up > 0.9 ? 0.9 : 0)
  for (let i = 0; i < s.gusts.length; i++) {
    const run = (s.time * (0.35 + 0.1 * (i % 3)) + i * 0.37) % 1, gust = s.gusts[i], way = act.wind < 0 ? -1 : 1
    gust.mesh.position.set((run * 2 - 1) * 2.7 * way, middle - 0.7 + (i * 0.618 % 1) * 3 + Math.sin(run * 6 + i) * 0.08, 0.5)
    gust.mesh.scaling.x = way * (0.7 + 2 * Math.abs(act.wind))
    gust.glow(playing && act.way === 2 ? Math.sin(run * Math.PI) * 0.6 : 0)
  }
  s.door.mesh.position.set(hx, 0.07, -headOut * k + 0.2)
  s.door.glow(act.way === 3 && playing ? act.up < 1 ? 0.9 : 0.35 : 0)
  s.head.glow(playing && !thrown && act.up > 0.9 ? 0.5 + 0.15 * Math.sin(s.time * 5) : 0)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (thrown && act.hit && t > 0 && t < 0.6) stage.sparks[0].place(hx, hy, 0.5, 1.8, (0.6 - t) * 1.1)
  stage.follow(0, 2.6)
  who.root.computeWorldMatrix(true)
  who.settle()
}
