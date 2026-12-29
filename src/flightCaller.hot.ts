// The bird in the ring of Flappy Bird hops, flaps and turns to whoever comes by, a light runs round its sign, and fireworks spray beside it. Runs in every frame near it.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export type Caller = { root: TransformNode; left: TransformNode; right: TransformNode; x: number; z: number; seat: number; size: number }

/** Seconds from one hop to the next, and the part of it spent on the ground. */
const beat = 0.85, ground = 0.26
const near = 45

/** Every fourth hop is a high one, with a turn right round. */
export function callIn(bird: Caller, now: number, x: number, z: number, still: boolean): boolean {
  const dx = x - bird.x, dz = z - bird.z
  if (dx * dx + dz * dz > near * near) return false
  // It looks at the walker, but never turns its back on the lane.
  const look = dz > 0 ? Math.max(-0.8, Math.min(0.8, Math.atan2(dx, dz))) : 0
  const { root, left, right, size } = bird
  if (still) {
    root.position.y = bird.seat
    root.rotation.set(0, look, 0)
    root.scaling.setAll(size)
    left.rotation.z = right.rotation.z = 0
    return false
  }
  const seconds = now / 1000 / beat, hop = Math.floor(seconds), at = seconds - hop, high = hop % 4 === 3
  const air = Math.max(0, (at - ground) / (1 - ground)), up = 4 * air * (1 - air)
  // It ducks before it leaps, and stretches on the way up.
  const duck = at < ground ? Math.sin(at / ground * Math.PI) : 0, tall = 1 - 0.2 * duck + 0.08 * up
  root.position.y = bird.seat + up * size * (high ? 0.97 : 0.5) - 0.5 * size * 0.2 * duck
  root.scaling.set(size / Math.sqrt(tall), size * tall, size / Math.sqrt(tall))
  root.rotation.set(-0.22 * up, look + (high ? air * air * (3 - 2 * air) * Math.PI * 2 : 0), high ? 0 : 0.12 * up * (hop % 2 ? 1 : -1))
  const flap = air > 0 ? 0.25 + 0.75 * Math.sin(air * Math.PI * 6) : -0.35 * duck
  left.rotation.z = -flap
  right.rotation.z = flap
  return true
}

type Lamp = { emissiveColor: { set(r: number, g: number, b: number): unknown } }
/** Red, green, gold, blue, pink and white, as on a Christmas tree: three numbers for each step of the light. */
const colours = [1, 0.16, 0.12, 0.12, 0.85, 0.28, 1, 0.76, 0.16, 0.2, 0.52, 1, 1, 0.3, 0.68, 1, 0.94, 0.82]

/** How bright a step of the running light is: full as the light comes to it, then a tail. */
export function lightAt(step: number, steps: number, seconds: number): number {
  const since = (((seconds * 1.1 - step / steps) % 1) + 1) % 1
  return 0.45 + 0.55 * (1 - since) * (1 - since)
}

/** The light runs round the sign; with reduced motion every bulb burns evenly. */
export function runLights(lamps: readonly Lamp[], seconds: number, still: boolean) {
  for (let i = 0; i < lamps.length; i++) {
    const level = still ? 0.85 : lightAt(i, lamps.length, seconds), at = i * 3 % colours.length
    lamps[i].emissiveColor.set(colours[at] * level, colours[at + 1] * level, colours[at + 2] * level)
  }
}

/** The alarm lamp turns, and its glass flares each time a beam comes by: under two flares a second, easy on the eyes. */
export function turnBeacon(beams: { rotation: { y: number }; visibility: number }, glass: Lamp, seconds: number, still: boolean) {
  const turn = still ? 0 : seconds * 0.8 * Math.PI * 2
  beams.rotation.y = turn % (Math.PI * 2)
  beams.visibility = still ? 0 : 1
  const level = still ? 0.8 : 0.45 + 0.55 * Math.sin(turn) ** 2
  glass.emissiveColor.set(level, 0.1 * level, 0.07 * level)
}

/** The big coins on the masts turn. */
export function turnCoins(coins: readonly { rotation: { y: number } }[], seconds: number, still: boolean) {
  for (let i = 0; i < coins.length; i++) coins[i].rotation.y = ((still ? 0 : seconds) * 2.4 + i * 0.7) % (Math.PI * 2)
}

/** Seconds a spark lives, how fast it leaves the tube and how fast it falls. */
const life = 1.15, leap = 5.1, fall = 5.2
/**
 * Two fountains of sparks, half of `data` each: a matrix of sixteen numbers for every spark, from its age alone.
 * They swell in turn, one while the other sinks. With reduced motion the sparks hang still.
 */
export function sprayFireworks(data: Float32Array, x: number, y: number, z: number, side: number, seconds: number, still: boolean) {
  const count = data.length / 16, half = count / 2, time = still ? 0 : seconds
  for (let i = 0; i < count; i++) {
    const n = i % half, right = i >= half
    const turn = time / life + n / half, age = turn - Math.floor(turn), t = age * life
    // Each spark has a way of its own, spread evenly by the golden angle.
    const angle = n * 2.39996 + (right ? 1 : 0), out = 0.15 + 0.85 * ((n * 0.618) % 1)
    const power = 0.86 + 0.14 * Math.sin(time * 1.8 + (right ? Math.PI : 0)) - out * 0.2
    const size = 0.27 * (1 - age * age), at = i * 16
    data[at] = data[at + 5] = data[at + 10] = size
    data[at + 15] = 1
    data[at + 12] = x + (right ? side : -side) + Math.sin(angle) * out * t
    data[at + 13] = y + leap * power * t - fall * t * t / 2
    data[at + 14] = z + Math.cos(angle) * out * t
  }
}
