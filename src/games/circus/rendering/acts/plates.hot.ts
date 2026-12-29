// The rider under the falling plates, in every frame. Nothing is made here.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { comesBack, plateX, type Plates } from '../../gameplay/plates'
import type { Show } from '../../gameplay/show'
import type { Performer } from '../performer'
import { size, type Pose } from '../performer.hot'
import { crankLength, saddleHeight, wheelRadius } from '../propSizes'
import type { Stage } from '../stage'

export type PlatesScene = {
  stage: Stage
  who: Performer
  bike: TransformNode
  frame: Mesh
  wheel: Mesh
  crank: Mesh
  /** By colour. */ plates: Mesh[][]
  used: Uint8Array
  time: number
  yaw: number
  /** How far the stack bends back from the way the rider goes. */ bend: number
  lean: number
  before: number
  was: 'play' | 'fall' | 'won'
  /** The plates that fly about after a fall. */ place: Float32Array
  speed: Float32Array
  scattered: number
  /** How far the unicycle has run off by itself. */ away: number
  /** From the soles to the top of the cap. */ capY: number
}
const footRight = [0.115, 0, 0] as [number, number, number], footLeft = [0.115, 0, 0] as [number, number, number]
const armA = [0.95, 0, 0.15] as [number, number, number], armB = [0.95, 0, 0.15] as [number, number, number]
const riding: Pose = { arm: armA, other: armB, foot: footRight, foot2: footLeft, head: [0, 0] }
const flat: Pose = { arm: [0.7, -0.55, 0.4], foot: [0.13, 0.1, 0.36], foot2: [0.13, 0.12, 0.32], head: [0, 0.1] }
const shrug: Pose = { arm: [0.95, 0.1, 0.4], foot: [0.1, 0, 0], head: [0.2, 0] }
const cheer: Pose = { arm: [0.75, 0.7, 0.2], foot: footRight, foot2: footLeft, head: [0, 0] }
const between = 0.047, plateSize = 1.12
const clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v))

function show1(s: PlatesScene, look: number, x: number, y: number, z: number, tilt: number, turn: number) {
  const own = s.plates[look], i = s.used[look]++
  if (i >= own.length) return
  own[i].position.set(x, y, z)
  own[i].rotation.set(tilt * 0.4, turn, tilt)
  own[i].setEnabled(true)
}

export function drawPlates(s: PlatesScene, show: Show<Plates>, seconds: number) {
  const { act } = show, { who, bike, stage } = s, n = act.stack.length
  s.time += seconds
  for (let k = 0; k < s.plates.length; k++) { s.used[k] = 0; for (let i = 0; i < s.plates[k].length; i++) s.plates[k][i].setEnabled(false) }

  const push = seconds > 0 ? (act.speed - s.before) / seconds : 0, soft = 1 - Math.exp(-seconds * 6)
  s.before = act.speed
  const going = show.phase === 'play' ? act.speed : 0
  s.bend += (clamp(-push * 0.012 - going * 0.02, 0.16) + Math.sin(s.time * 2.1) * 0.012 - s.bend) * soft
  s.lean += (clamp(going * 0.045, 0.2) - s.lean) * soft
  // Facing us while standing still, and turned the way they ride.
  s.yaw += (clamp(going * 0.5, 1.05) - s.yaw) * soft

  const headY = (saddleHeight + 0.02 - who.hip) + s.capY
  if (show.phase !== s.was) {
    s.was = show.phase
    s.away = 0
    if (show.phase === 'fall') {
      s.scattered = Math.min(20, n + (act.lost ? 1 : 0))
      for (let i = 0; i < s.scattered; i++) {
        const k = i * 3, last = i === n
        // The stack opens like a fan, the top one furthest.
        s.place[k] = last ? act.lost!.x : act.x
        s.place[k + 1] = last ? 0.3 : headY + i * between
        s.place[k + 2] = last ? 0.2 : 0
        const side = last ? 0.6 : (act.lost && act.lost.x < act.x ? -1 : 1) * (0.5 + i * 0.22)
        s.speed[k] = side; s.speed[k + 1] = last ? 1.6 : 1.4 + i * 0.12; s.speed[k + 2] = 0.5 + (i % 3) * 0.4
      }
    }
  }

  // --- the unicycle and its rider ---
  const turned = act.x / wheelRadius + (show.phase === 'won' ? Math.sin(s.time * 2.4) * 0.7 : 0), fallen = show.phase === 'fall'
  const jig = show.phase === 'won' ? Math.sin(s.time * 2.4) * 0.24 : 0
  if (fallen) s.away += seconds * 2.6
  const x = act.x + jig
  bike.position.set(fallen ? act.x + s.away * (act.x > 0 ? -1 : 1) : x, 0, fallen ? -0.4 * Math.min(1, s.away) : 0)
  bike.rotation.set(0, fallen ? Math.PI / 2 : s.yaw, fallen ? 0 : -s.lean)
  const roll = fallen ? s.away / wheelRadius : turned
  s.wheel.rotation.x = roll
  s.crank.rotation.x = roll
  if (!fallen) {
    // Each foot goes round with its pedal.
    const up = Math.cos(roll) * crankLength, ahead = Math.sin(roll) * crankLength, base = wheelRadius + 0.045 - (saddleHeight + 0.02 - who.hip)
    footRight[1] = (base + up) / size; footRight[2] = -ahead / size
    footLeft[1] = (base - up) / size; footLeft[2] = ahead / size
    const wave = Math.sin(s.time * 3.1) * 0.12
    armA[1] = 0.12 + wave - s.lean * 1.6; armB[1] = 0.12 - wave + s.lean * 1.6
    who.pose(show.phase === 'won' ? cheer : riding, seconds, 26)
    who.mood(show.phase === 'won' || show.part === 'breath' ? 'fire' : 'normal')
    who.root.position.set(x, saddleHeight + 0.02 - who.hip, 0)
    who.turn(-s.lean, Math.PI + s.yaw)
  } else {
    const down = Math.min(1, show.at / 0.32), rise = Math.min(1, Math.max(0, (show.at - 1.5) / 0.35)), sit = down * down * (1 - rise)
    who.pose(show.at < 1.5 ? flat : shrug, seconds, 14)
    who.mood('miss')
    who.root.position.set(act.x, (saddleHeight + 0.02 - who.hip) * (1 - down * down) - (who.hip - 0.17) * sit, 0)
    who.turn(0, Math.PI, -0.12 * sit)
  }

  // --- the plates ---
  if (fallen) {
    for (let i = 0; i < s.scattered; i++) {
      const k = i * 3
      s.speed[k + 1] -= 9.5 * seconds
      s.place[k] += s.speed[k] * seconds; s.place[k + 1] += s.speed[k + 1] * seconds; s.place[k + 2] += s.speed[k + 2] * seconds
      const lying = s.place[k + 1] < 0.04
      if (lying) { s.place[k + 1] = 0.04; s.speed[k + 1] *= -0.3; s.speed[k] *= 0.9; s.speed[k + 2] *= 0.9 }
      show1(s, i === n ? act.lost!.look : act.stack[i].look, s.place[k], s.place[k + 1], s.place[k + 2], lying ? 0 : show.at * 5 + i, i)
    }
  } else {
    let off = 0
    const cos = Math.cos(s.lean), sin = Math.sin(s.lean)
    for (let i = 0; i < n; i++) {
      const share = i / 15, up = i * between
      off += act.stack[i].off
      const side = off + s.bend * share * share * 4
      show1(s, act.stack[i].look, x + sin * (headY + up) + side * cos, cos * (headY + up), 0, -s.lean - s.bend * share * 1.4, i * 1.3)
    }
    for (let i = 0; i < act.falling.length; i++) {
      const plate = act.falling[i], t = (act.clock - plate.up) / (plate.down - plate.up), top = headY + (n + i) * between, across = plate.from !== plate.x
      const px = plateX(plate, act.way, t), back = comesBack(act.way, t)
      const y = across && act.way === 3 ? top + 2.7 * (1 - t * t) : across ? top + 0.6 * (1 - t) + 4 * 2.6 * t * (1 - t) : top + (8.6 - top) * (1 - t * t)
      show1(s, plate.look, px, y, 0, act.way === 3 ? Math.sin(t * Math.PI * 2) * 0.5 : across ? 0.35 * (1 - t) : Math.sin(act.clock * 6 + i) * 0.12, act.clock * 7)
      // Where it comes down: a round of light on the sand that closes in.
      // Until a boomerang has turned, the light runs along under it.
      stage.marks[i].place(back ? plate.x : px, 0.09, 0, 1.15 - 0.65 * t, 0.25 + 0.6 * t)
    }
  }
  for (let i = fallen ? 0 : act.falling.length; i < 2; i++) stage.marks[i].place(0, 0, 0, 1, 0)
  stage.sparks[0].place(0, 0, 0, 1, 0)
  stage.sparks[1].place(0, 0, 0, 1, 0)
  const last = show.part === 'breath' && show.phase === 'play' ? act.falling[0] : undefined
  if (last) { const t = (act.clock - last.up) / (last.down - last.up); stage.follow(plateX(last, act.way, t), 4) } else stage.follow(x, 2)
  who.root.computeWorldMatrix(true)
  who.settle()
}
