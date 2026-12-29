// The eye behind the bird. Along the ground it is always as far
// from the bird, and quickly comes round behind it by itself. Its height runs smoothly from ring to ring,
// so that flapping does not shake the view; its slant follows the bird on a damped spring. No DOM or Babylon.
import { startHeight, type Flight } from './flight'

export type Eye = { x: number; y: number; z: number; azimuth: number; pitch: number; pitchSpeed: number }
export const eyeBack = 7.8
/** The eye is this much above the line of the rings. */
const above = 1.4
const quick = 18
// Loose: it falls behind a bird that drops or climbs, and swings past it.
const stiffness = 24, damping = 2 * 0.4 * Math.sqrt(stiffness)

/** Place 0 is the start, place n the nth ring. */
const knot = (f: Flight, n: number) => n <= 0 ? startHeight : f.rings[Math.min(n, f.rings.length) - 1].y

/** The height of the rings at any place between two of them (Catmull-Rom). */
export function heightAt(f: Flight, t: number): number {
  const i = Math.floor(t), u = t - i, a = knot(f, i - 1), b = knot(f, i), c = knot(f, i + 1), d = knot(f, i + 2)
  return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
}

/** Rings crossed, and how far it is on to the next: n + d_n / (d_n + d_(n+1)). */
export function placeOf(f: Flight): number {
  const last = f.next ? f.rings[f.next - 1] : null, next = f.rings[f.next]
  const from = Math.hypot(f.x - (last?.x ?? 0), f.z - (last?.z ?? 0)), to = Math.hypot(f.x - next.x, f.z - next.z)
  return f.next + from / Math.max(1e-6, from + to)
}

/** Up and down it turns further than to the bird, so that the horizon swings with every climb and drop. */
const slant = (eye: Eye, f: Flight) => Math.atan2((f.y - eye.y + above) * 1.5 - above, eyeBack)

function place(eye: Eye, f: Flight) {
  eye.x = f.x - Math.sin(eye.azimuth) * eyeBack
  eye.z = f.z - Math.cos(eye.azimuth) * eyeBack
  eye.y = heightAt(f, placeOf(f)) + above
}

export function createEye(f: Flight): Eye {
  const eye: Eye = { x: 0, y: 0, z: 0, azimuth: f.heading, pitch: 0, pitchSpeed: 0 }
  place(eye, f)
  eye.pitch = slant(eye, f)
  return eye
}

/** Comes round behind the bird by itself, the short way: most of a turn in a tenth of a second, as in the original. */
function follow(eye: Eye, f: Flight, seconds: number) {
  const off = f.heading - eye.azimuth
  eye.azimuth += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-seconds * quick))
}

export function stepEye(eye: Eye, f: Flight, seconds: number) {
  if (f.state === 'flying') follow(eye, f, seconds)
  place(eye, f)
  const goal = slant(eye, f)
  for (let left = Math.min(0.25, seconds); left > 1e-9;) {
    const dt = Math.min(1 / 120, left)
    left -= dt
    eye.pitchSpeed += ((goal - eye.pitch) * stiffness - eye.pitchSpeed * damping) * dt
    eye.pitch += eye.pitchSpeed * dt
  }
}
