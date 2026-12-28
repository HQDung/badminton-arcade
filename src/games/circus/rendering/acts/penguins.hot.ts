// The penguins on the trampoline, in every frame: they hop from the tower over the cloth into the pool. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { nextLanding, type Penguins } from '../../gameplay/penguins'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'
import type { Beast } from './animal'

/** How far 1 is to the side, how high the cloth is held, the tower and the pool. */
export const half = 2.1, middle = 2.4, clothY = 2.42, towerX = -2.45, towerY = 3.3, poolX = 2.45, poolY = 0.45, high = 2.1, small = 1.02
export type PenguinsScene = {
  stage: Stage
  who: Performer
  birds: Beast[]
  cloth: Mesh
  /** Level 2: the other tower and the other pool. */ tower: Mesh
  tower2: Mesh
  pool: Mesh
  pool2: Mesh
  spot: Light
  gold: Light
  splash: Light
  time: number
  walk: number
  before: number
  dip: number
  splashed: number
}
const holding: Pose = { arm: [0.3, 0.95, 0.08], foot: [0.12, 0, 0], head: [0, -0.25] }
const stepA: Pose = { arm: [0.3, 0.95, 0.08], foot: [0.14, 0.14, 0.12], foot2: [0.12, 0, -0.1], head: [0, -0.25] }
const stepB: Pose = { arm: [0.3, 0.95, 0.08], foot: [0.12, 0, -0.1], foot2: [0.14, 0.14, 0.12], head: [0, -0.25] }
const oh: Pose = { arm: [0.32, 0.75, 0.4], foot: [0.12, 0, 0], head: [0.3, 0.1] }
const cheer: Pose = { arm: [0.55, 0.9, 0.15], foot: [0.12, 0, 0], head: [0, -0.1] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))

export function drawPenguins(s: PenguinsScene, show: Show<Penguins>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play'
  s.time += seconds
  const x = act.at * half, speed = (x - s.before) / Math.max(0.001, seconds), next = playing ? nextLanding(act) : null
  s.before = x
  s.walk += Math.abs(speed) * seconds * 3.2
  const running = playing && Math.abs(speed) > 0.25
  who.pose(fallen ? oh : won ? cheer : running ? Math.sin(s.walk * 2) > 0 ? stepA : stepB : holding, seconds, running ? 24 : 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  who.turn(Math.max(-0.14, Math.min(0.14, -speed * 0.02)), Math.PI)
  const bounce = Math.max(0, 1 - (act.clock - act.bouncedAt) / 0.28), sink = playing ? Math.sin(bounce * Math.PI) * 0.13 : 0
  who.root.position.set(x, 0.05 + (won ? Math.abs(Math.sin(show.at * 5)) * 0.14 : running ? Math.abs(Math.sin(s.walk * 2)) * 0.05 : 0), 0)
  s.cloth.position.set(x, clothY - sink, 0)
  s.cloth.rotation.z = Math.max(-0.12, Math.min(0.12, -speed * 0.015))
  s.cloth.scaling.set(1 + sink * 0.4, 1, 1 + sink * 0.4)
  s.cloth.setEnabled(!won)

  // --- the penguins ---
  let waiting = 0, waiting2 = 0
  // With two of each, the towers stand behind and the pools before them.
  const both = act.way === 2, back = both ? -1.05 : 0, front = both ? 0.45 : 0
  s.tower.position.z = back; s.tower2.position.z = back; s.pool.position.z = front; s.pool2.position.z = front
  s.tower2.setEnabled(both); s.pool2.setEnabled(both)
  s.splashed += seconds
  for (let i = 0; i < s.birds.length; i++) {
    const bird = s.birds[i], { root } = bird, one = act.birds[i], there = won || i < act.birds.length
    root.setEnabled(there)
    if (!there) continue
    if (won) {
      // They dance in a row round whoever caught them.
      const place = (i - 1.5) * 0.62 + (i < 2 ? -0.45 : 0.45), hop = Math.abs(Math.sin(show.at * 5 + i))
      root.position.set(Math.max(-0.6, Math.min(0.6, x)) + place, 0.05 + hop * 0.35, 0.15)
      root.rotation.set(0, Math.sin(show.at * 2.5 + i) * 0.6, Math.sin(show.at * 5 + i) * 0.18)
      root.scaling.setAll(small)
      continue
    }
    const since = act.clock - one.from, began = one.bounced ? one.lands[one.bounced - 1] : one.from, long = one.lands[one.bounced] - began, k = (act.clock - began) / long, { side } = one
    root.rotation.set(0, 0.35 * side, 0)
    let sx = small, sy = small
    if (since < 0) {
      // In a line on the tower, wings half up.
      const line = side > 0 ? waiting++ : waiting2++
      root.position.set((towerX - line * 0.4) * side, towerY + Math.abs(Math.sin(s.time * 5 + i)) * 0.04, back - line * 0.1)
      root.rotation.z = Math.sin(s.time * 5 + i) * 0.07
    } else if (one.home) root.setEnabled(false)
    else if (fallen && act.lost === i) {
      // Onto its belly, and away over the sand like a sledge.
      const from = one.spots[Math.min(2, one.bounced)] * half, down = clamp(show.at / 0.28), slide = 1 - Math.exp(-Math.max(0, show.at - 0.28) * 2.2)
      root.position.set(from + slide * 1.1, clothY + (0.26 - clothY) * down * down, 0.55 * down)
      root.rotation.set(0, Math.PI / 2 - 0.55 * down - slide * 5.2, 0)
      root.rotation.x = Math.PI / 2 * down
    } else {
      const from = one.bounced ? one.spots[one.bounced - 1] * half : towerX * side, y0 = one.bounced ? clothY : towerY, to = one.bounced < 3 ? one.spots[one.bounced] * half : poolX * side, y1 = one.bounced < 3 ? clothY : poolY, t = clamp(k)
      root.position.set(from + (to - from) * t, y0 + (y1 - y0) * t + 4 * (one.bounced ? high * Math.min(1.5, (long / act.hop) ** 2) : 1.1) * t * (1 - t), one.bounced === 0 ? back * (1 - t) : one.bounced === 3 ? front * t : 0)
      // A roll at the top of every bounce, head first into the water at the end.
      root.rotation.z = (one.bounced === 3 ? -Math.PI * clamp(t * 1.5) : one.bounced ? -Math.PI * 2 * clamp((t - 0.2) / 0.6) : 0) * side
      const squash = one.bounced ? Math.max(0, 1 - t * 9) : 0
      sx = small * (1 + squash * 0.25); sy = small * (1 - squash * 0.3)
      // It turns about its middle, not about its feet.
      const turn = root.rotation.z
      root.position.x += Math.sin(turn) * 0.55
      root.position.y += (1 - Math.cos(turn)) * 0.55
      if (one.bounced === 3 && t > 0.96) { s.splashed = 0; s.splash.mesh.position.x = poolX * side }
    }
    root.scaling.set(sx, sy, small)
    bird.one.rotation.x = bird.two.rotation.x = 0
  }

  // --- light: where the next one comes down, gold when the cloth is there ---
  const ok = next ? Math.abs(act.at - next.x) < 0.2 : false
  if (next) { s.spot.mesh.position.set(next.x * half, clothY, 0.1); s.gold.mesh.position.set(next.x * half, clothY, 0.12) }
  const soon = next ? clamp(1.2 - (next.at - act.clock) / act.hop) : 0
  s.spot.glow(next && !ok ? 0.45 + 0.5 * soon : 0)
  s.gold.glow(next && ok ? 0.75 : 0)
  s.spot.mesh.scaling.setAll(1 + 0.35 * (1 - soon))
  s.gold.mesh.scaling.setAll(1 + 0.2 * bounce)
  s.splash.mesh.scaling.setAll(0.6 + s.splashed * 2.4)
  s.splash.glow(s.splashed < 0.4 ? 1 - s.splashed / 0.4 : 0)
  for (let i = 0; i < 2; i++) stage.sparks[i].place(0, 0, 0, 1, 0)
  stage.marks[0].place(next ? next.x * half : 0, 0.12, 0, 1.1, next ? 0.35 : 0)
  stage.marks[1].place(0, 0, 0, 1, 0)
  stage.follow(x, 1.8)
  who.root.computeWorldMatrix(true)
  who.settle()
}
