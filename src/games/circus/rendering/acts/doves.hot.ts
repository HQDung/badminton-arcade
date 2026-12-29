// The doves, in every frame: they fly out of the hat, the ribbon of light runs after the finger, and home they go. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { start, type Doves } from '../../gameplay/doves'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import type { Light, Stage } from '../stage'

/** Metres from the middle of the picture to where the rules count 1, and how high that middle is. */
export const half = 2.2, middle = 3.45, points = 48, hatZ = 0.62
export type Winged = { root: TransformNode; left: Mesh; right: Mesh; glow: Light }
export type DovesScene = {
  stage: Stage
  who: Performer
  hat: Mesh
  /** White ones first, then the dark ones. */ doves: Winged[]
  ravens: Winged[]
  ribbon: { light: Light; at: Float32Array; strength: Float32Array }
  /** How much time is left. */ clock: Light
  mouth: Light
  time: number
}
type Arm = [number, number, number]
const arm: Arm = [0.16, 0.12, 0.8]
const hold: Pose = { arm, foot: [0.11, 0, 0], head: [0, -0.12] }
const cheer: Pose = { arm: [0.5, 0.95, 0.1], foot: [0.12, 0, 0], head: [0, -0.15] }
const duck: Pose = { arm: [0.35, 0.75, 0.45], foot: [0.17, 0.04, 0.05], head: [0.2, 0.2] }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const hatX = start[0] * half, hatY = middle + start[1] * half

/** Wings go up and down, wider when it hurries. */
export function flap(bird: Pick<Winged, 'left' | 'right'>, beat: number, wide: number) {
  const up = Math.sin(beat) * wide + 0.12
  bird.left.rotation.z = -up
  bird.right.rotation.z = up
  bird.left.rotation.y = bird.right.rotation.y = 0
}

/** Laid back along the body, for a bird that sits. */
export function fold(bird: Pick<Winged, 'left' | 'right'>) {
  bird.left.rotation.set(0, -1.25, -0.25)
  bird.right.rotation.set(0, 1.25, 0.25)
}

/** The ribbon behind the finger: thin at its old end, full at the finger. */
function drawRibbon(s: DovesScene, trail: readonly number[], strong: number) {
  const { at, strength, light } = s.ribbon, long = trail.length / 2
  light.glow(long > 1 ? strong : 0)
  if (long < 2) return
  for (let i = 0; i < points; i++) {
    const k = Math.min(long - 1, i), last = Math.max(0, k - 1), next = Math.min(long - 1, k + 1), x = trail[k * 2], y = trail[k * 2 + 1]
    const dx = trail[next * 2] - trail[last * 2], dy = trail[next * 2 + 1] - trail[last * 2 + 1], far = Math.hypot(dx, dy) || 1, t = k / (long - 1), wide = 0.05 + 0.13 * t
    for (let c = 0; c < 3; c++) {
      const o = (i * 3 + c) * 3, side = (c - 1) * wide
      at[o] = x * half - dy / far * side
      at[o + 1] = middle + y * half + dx / far * side
      strength[(i * 3 + c) * 4 + 3] = c === 1 ? 0.25 + 0.75 * t : 0
    }
  }
  light.mesh.updateVerticesData('position', at)
  light.mesh.updateVerticesData('color', strength)
}

function drawBird(s: DovesScene, show: Show<Doves>, bird: Winged, i: number, seconds: number) {
  const { act } = show, b = act.birds[i], fallen = show.phase === 'fall', won = show.phase === 'won'
  bird.root.setEnabled(!!b)
  bird.glow.glow(0)
  if (!b) return
  const spent = act.clock - act.since, out = act.stage === 'rise' ? clamp(spent / 0.7) : 1, soft = out * out * (3 - 2 * out), dark = b.dark
  let x = hatX + (b.x * half - hatX) * soft, y = hatY + (middle + b.y * half - hatY) * soft + Math.sin(soft * Math.PI) * 0.3, k = 0.25 + 0.75 * soft, wide = 0.62, beat = s.time * 13 + i * 1.7
  // Which way it looks: along its round, half towards us.
  let yaw = Math.sin(b.at + act.clock * b.turn) * -0.9 * Math.sign(b.turn)
  if (act.stage === 'back' || won) {
    const t = clamp((won ? 1 : spent / 0.75) - i * 0.05), in2 = t * t
    if (dark) { y += in2 * 4; x += Math.sign(b.x || 1) * in2 * 2 } else { x += (hatX - x) * in2; y += (hatY - 0.1 - y) * in2 + Math.sin(t * Math.PI) * 0.35; k *= 1 - 0.75 * in2; if (t >= 1) bird.root.setEnabled(false) }
    beat *= 1.5
  }
  if (won && !dark) {
    // They all come out once more and circle over the crowd.
    const a = show.at * 1.5 + i / 5 * Math.PI * 2, open = clamp(show.at / 0.8)
    bird.root.setEnabled(true)
    x = hatX + Math.cos(a) * 1.75 * open; y = hatY + (1.9 + Math.sin(a) * 0.75) * open; k = 0.4 + 0.6 * open; yaw = Math.sin(a) > 0 ? -1.1 : 1.1
  }
  if (fallen) {
    const t = show.at
    if (act.lost === i) {
      // The raven comes down on the head and stays there.
      const land = clamp(t / 0.6), eased = land * land * (3 - 2 * land)
      x += (0 - x) * eased; y += (s.who.overHead(0.42) + 0.12 - y) * eased; yaw = 0.35 * Math.sin(t * 3); if (land === 1) { wide = 0.12; beat = t * 5 }
    } else { y += t * t * 1.6; x += Math.sign(b.x || 1) * t * 1.1; yaw = Math.sign(b.x || 1) * 1.1; beat *= 1.6 }
  }
  bird.root.position.set(x, y, fallen && act.lost === i ? 0.1 : 0.12)
  bird.root.rotation.set(-0.32, yaw, 0)
  bird.root.scaling.setAll(k * (dark ? 1.18 : 1.1) * (1 + (b.got && act.stage === 'out' ? 0.16 : 0)))
  flap(bird, beat, wide)
  const seen = show.phase === 'play' && act.stage === 'out'
  bird.glow.mesh.position.set(x, y, 0.02)
  bird.glow.glow(!seen ? 0 : dark ? 0.62 + 0.14 * Math.sin(s.time * 6) : b.got ? 0.95 : 0.28)
  bird.glow.mesh.scaling.setAll(dark ? 1 : b.got ? 1.25 : 0.95)
  void seconds
}

export function drawDoves(s: DovesScene, show: Show<Doves>, seconds: number) {
  const { act } = show, { stage, who } = s, fallen = show.phase === 'fall', won = show.phase === 'won', playing = show.phase === 'play', spent = act.clock - act.since
  s.time += seconds
  who.pose(fallen ? duck : won ? cheer : hold, seconds, 14)
  who.mood(fallen ? 'miss' : won || show.part === 'breath' ? 'fire' : 'normal')
  const puff = playing && (act.stage === 'rise' || act.stage === 'back') ? Math.max(0, Math.sin(clamp(spent / 0.6) * Math.PI)) : 0
  who.turn(playing ? Math.sin(s.time * 1.8) * 0.025 : 0, Math.PI)
  who.root.position.set(0, won ? Math.abs(Math.sin(show.at * 5)) * 0.14 : 0, 0)
  // The hat is held out with its mouth up; it swells when they come and go.
  s.hat.position.set(hatX, hatY - 0.02 - (fallen ? clamp(show.at * 2) * 0.9 : 0) - (won ? 0.35 : 0), hatZ)
  s.hat.rotation.set(0.12, 0, Math.PI + (fallen ? clamp(show.at * 2) * 0.7 : Math.sin(s.time * 1.8) * 0.03))
  s.hat.scaling.set(1 + puff * 0.14, 1 - puff * 0.12, 1 + puff * 0.14)
  s.mouth.mesh.position.set(hatX, hatY + 0.05, hatZ + 0.05)
  s.mouth.glow(playing ? puff * 0.9 : won ? 0.5 : 0)

  for (let i = 0; i < s.doves.length; i++) { s.doves[i].root.setEnabled(false); s.doves[i].glow.glow(0) }
  for (let i = 0; i < s.ravens.length; i++) { s.ravens[i].root.setEnabled(false); s.ravens[i].glow.glow(0) }
  let white = 0, black = 0
  for (let i = 0; i < act.birds.length; i++) drawBird(s, show, act.birds[i].dark ? s.ravens[black++] : s.doves[white++], i, seconds)
  drawRibbon(s, act.trail, fallen ? Math.max(0, 0.9 - show.at * 3) : act.stage === 'back' ? Math.max(0, 0.9 - spent * 2) : playing && act.drawing ? 0.95 : 0)

  const left = act.stage === 'out' && playing && act.time < Infinity ? clamp(1 - spent / act.time) : 0
  s.clock.mesh.scaling.x = Math.max(0.001, left)
  s.clock.glow(left > 0 ? left < 0.3 ? 0.6 + 0.4 * Math.sin(s.time * 14) : 0.75 : 0)
  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  if (act.drawing && playing) stage.sparks[0].place(act.x * half, middle + act.y * half, 0.4, 0.9, 0.5)
  stage.follow(0, 2.7)
  who.root.computeWorldMatrix(true)
  who.settle()
}
