// The tower of chairs and whoever climbs it, in every frame. Nothing is made here.
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { fallsIn, hangingX, overTower, type Chairs } from '../../gameplay/chairs'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import type { Pose } from '../performer.hot'
import { seatHeight } from '../propSizes'
import type { Light, Stage } from '../stage'

export type ChairsScene = {
  stage: Stage
  who: Performer
  tower: TransformNode
  chairs: Mesh[]
  /** Under the feet of a tower that rolls. */ wheels: Mesh[]
  rope: Mesh
  /** The light from the chair down to the tower: faint, and bright once a tap is right. */ line: Light
  hit: Light
  shone: number
  time: number
  tilt: number
  /** 1 while they hang beside the tower to let a chair by. */ aside: number
  height: number
  x: number
  was: 'play' | 'fall' | 'won'
  lostX: number
  lostY: number
  lostSpeed: number
  ropeUp: number
  /** From the soles to the top of the hair. */ crown: number
  /** 0 upright, 1 on the hands. */ flip: number
}
const standing: Pose = { arm: [0.95, 0.12, 0.15], foot: [0.09, 0, 0], head: [0, 0.3] }
const swaying: Pose = { arm: [0.98, 0.35, 0.1], other: [0.98, -0.1, 0.1], foot: [0.1, 0, 0.02], head: [0, 0] }
const beside: Pose = { arm: [0.6, 0.55, 0.3], other: [1, 0.05, 0.1], foot: [0.09, 0, 0.02], foot2: [0.16, 0.12, 0.1], head: [-0.4, 0.2] }
const sliding: Pose = { arm: [0.55, 0.85, 0.2], foot: [0.12, 0.12, 0.2], head: [0, 0.1] }
const shrug: Pose = { arm: [0.95, -0.1, 0.45], foot: [0.1, 0, 0], head: [0.22, 0] }
const onHands: Pose = { arm: [0.26, 0.97, 0.06], foot: [0.22, 0.02, 0.12], foot2: [0.22, 0.02, -0.16], head: [0, 0.5] }
export const wheelSize = 0.09
const over = 1.98
const hands = new Vector3()
const ease = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t) }

export function drawChairs(s: ChairsScene, show: Show<Chairs>, seconds: number) {
  const { act } = show, { who, tower, stage } = s, n = act.chairs.length, top = n * seatHeight, { shift } = act, local = act.topX - shift
  s.time += seconds
  if (show.phase !== s.was) {
    s.was = show.phase
    if (show.phase === 'fall') { s.lostX = act.lost ?? 0; s.lostY = top; s.lostSpeed = 0 }
  }
  const soft = 1 - Math.exp(-seconds * 7), fallen = show.phase === 'fall'
  const wobble = fallen ? Math.sin(show.at * 9) * 0.1 * Math.exp(-show.at * 1.6) : 0
  s.tilt += (act.lean * 0.075 - s.tilt) * soft
  // The higher it stands, the more it sways of itself.
  const tilt = s.tilt + wobble + (show.phase === 'play' ? Math.sin(s.time * 1.7) * 0.0016 * n : 0), cos = Math.cos(tilt), sin = Math.sin(tilt)
  tower.rotation.z = -tilt
  tower.position.x = shift
  for (let i = 0; i < s.wheels.length; i++) { s.wheels[i].setEnabled(act.way > 1); s.wheels[i].rotation.z = -shift / wheelSize }
  for (let i = 0; i < s.chairs.length; i++) {
    const mesh = s.chairs[i]
    mesh.setEnabled(i < n)
    if (i >= n) continue
    mesh.parent = tower
    mesh.position.set(act.chairs[i], i * seatHeight, 0)
    mesh.rotation.set(0, i % 2 ? 0.35 : -0.35, 0)
  }

  // --- the next chair on its rope ---
  const waiting = show.phase === 'play' && n < s.chairs.length, topX = shift + local * cos + top * sin
  s.ropeUp = act.dropping || !waiting ? s.ropeUp + seconds * 5 : 0
  if (waiting) {
    const mesh = s.chairs[n], x = hangingX(act) - act.topX + topX, coming = act.dropping || act.way === 3 ? 1 : ease((act.clock - act.since) / act.comesIn)
    const fell = act.dropping ? Math.min(1, (act.clock - act.dropping.at) / fallsIn) : 0, y = top + over * (1 - fell * fell) + (1 - coming) * 3
    mesh.parent = s.who.root.parent
    mesh.position.set(x + (1 - coming) * (act.way === 2 ? 0 : Math.sign(x - topX || 1) * 1.5), y, 0)
    mesh.rotation.set(0, n % 2 ? 0.35 : -0.35, act.dropping || act.way === 2 ? 0 : act.way === 3 ? Math.sin(s.time * 3) * 0.08 : (x - topX) * 0.12)
    mesh.setEnabled(true)
    s.rope.position.set(mesh.position.x, top + over + (1 - coming) * 3 + s.ropeUp, 0)
  } else if (fallen && act.lost !== null && n < s.chairs.length) {
    // The one that missed goes over and tumbles down to the sand.
    const mesh = s.chairs[n], side = Math.sign(act.lost - act.topX) || 1
    s.lostSpeed -= 9.5 * seconds
    s.lostX += side * 1.3 * seconds * (s.lostY > 0.2 ? 1 : 0)
    s.lostY = Math.max(0.2, s.lostY + s.lostSpeed * seconds)
    mesh.parent = s.who.root.parent
    mesh.position.set(s.lostX, s.lostY, 0.3)
    mesh.rotation.set(0, 0.4, -side * Math.min(1.57, show.at * 3))
    mesh.setEnabled(true)
  }
  s.rope.setEnabled(waiting || s.ropeUp < 6 && s.ropeUp > 0)

  // --- whoever climbs ---
  const dodge = act.dropping ? 1 : 0
  s.aside += (dodge - s.aside) * (1 - Math.exp(-seconds * (dodge ? 20 : 6)))
  s.flip += ((show.phase === 'won' ? 1 : 0) - s.flip) * (1 - Math.exp(-seconds * 6))
  s.x += (local - s.x) * soft
  if (fallen) {
    // Down from chair to chair, a bump at each.
    const down = Math.min(1, Math.max(0, show.at - 0.25) / 1.15), steps = down * n, bump = Math.abs(Math.sin(steps * Math.PI)) * 0.12 * (down < 1 ? 1 : 0)
    s.height = top * (1 - down) + bump
    const away = ease(down * 2.4) * 0.62
    who.pose(down < 1 ? sliding : shrug, seconds, 14)
    who.mood('miss')
    who.root.position.set(shift + (s.x * cos + s.height * sin) * (1 - down) - away, s.height, 0.32 * ease(down * 3))
    who.turn(down < 1 ? 0.16 : 0, Math.PI)
  } else if (s.flip > 0.02) {
    who.pose(onHands, seconds, 9)
    who.mood('fire')
    who.turn(Math.PI * ease(s.flip) + Math.sin(s.time * 2.2) * 0.03, Math.PI)
    who.hands.rotateByQuaternionToRef(who.root.rotationQuaternion!, hands)
    const k = ease(s.flip)
    who.root.position.set(shift + (s.x * cos + top * sin) - hands.x * k, top - Math.min(hands.y, -s.crown) * k + Math.sin(k * Math.PI) * 0.35, 0.05 + 0.24 * k - hands.z * k)
  } else {
    // Up onto the new chair with a hop.
    s.height += (top - s.height) * (1 - Math.exp(-seconds * 7))
    const hop = Math.min(0.5, Math.max(0, top - s.height)) * 0.5, a = s.aside
    who.pose(a > 0.4 ? beside : show.part === 'breath' ? swaying : standing, seconds, 14)
    who.mood(show.part === 'breath' ? 'fire' : 'normal')
    who.root.position.set(shift + s.x * cos + s.height * sin - a * 0.42, s.height + hop - a * 0.42, a * 0.2)
    who.turn(-tilt * 1.2 + a * 0.24, Math.PI)
  }

  for (let i = 0; i < 2; i++) { stage.sparks[i].place(0, 0, 0, 1, 0); stage.marks[i].place(0, 0, 0, 1, 0) }
  // Light falls from the chair to where it would land, and flares up while it hangs right over the tower.
  const aiming = waiting && act.ready && !act.dropping, now = aiming && overTower(act)
  s.shone += ((now ? 1 : 0) - s.shone) * (1 - Math.exp(-seconds * (now ? 30 : 14)))
  const from = hangingX(act) - act.topX + topX
  s.line.mesh.position.set(from, top, -0.25); s.line.mesh.scaling.set(1, over, 1)
  s.hit.mesh.position.set(from, top, -0.24); s.hit.mesh.scaling.set(1.7, over + 0.5, 1)
  s.line.glow(aiming ? 0.3 : 0)
  s.hit.glow(waiting ? s.shone * 0.85 : 0)
  if (waiting) stage.sparks[0].place(from, top + over + 0.35, -0.3, 1.2, s.shone * 0.9)
  stage.follow(topX, fallen ? s.height + 0.8 : top + 0.8)
  who.root.computeWorldMatrix(true)
  who.settle()
}
