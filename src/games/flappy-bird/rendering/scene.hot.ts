// Puts the bird, the eye, the sea and the sun where they are now, in every frame. Nothing is made here.
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { stepEye, type Eye } from '../gameplay/camera'
import { stepFlight, type Flight } from '../gameplay/flight'

export type FlightState = {
  flight: Flight; eye: Eye; camera: FreeCamera; sun: DirectionalLight
  bird: TransformNode; left: TransformNode; right: TransformNode; sea: TransformNode
  /** The sun in the sky, and its light lying on the sea. */ disc: TransformNode; glint: TransformNode
  /** One coin for each ring that is drawn. */ coins: readonly TransformNode[]; spin: number
  calm: boolean; sinceFlap: number; bank: number; was: number
}
/** Lines on the sea are this far apart; the sea goes along with the bird from line to line. */
export const gridStep = 22
/** The bird is seen a little below the middle, so that the way ahead is clear. */
const lookUp = 0.07, beat = 0.34, sunBack = 85, sunFar = 180
const target = new Vector3()

export function drawFlight(s: FlightState, seconds: number) {
  const { flight: f, eye, camera, bird } = s
  stepFlight(f, seconds)
  stepEye(eye, f, seconds)
  s.sinceFlap += seconds

  // It leans into a turn at once and rights itself slowly.
  s.bank = Math.max(-0.75, Math.min(0.75, s.bank * Math.exp(-seconds * 2.5) - (f.heading - s.was) * 1.6))
  s.was = f.heading
  bird.position.set(f.x, f.y, f.z)
  bird.rotation.set(s.calm ? 0 : Math.max(-0.45, Math.min(0.7, -f.vy * 0.06)), f.heading, s.calm ? 0 : s.bank)
  const wing = s.sinceFlap < beat ? Math.sin(s.sinceFlap / beat * Math.PI * 2) * 0.9 : f.state === 'ready' ? Math.sin(s.sinceFlap * 5) * 0.25 : -0.12
  s.left.rotation.z = wing
  s.right.rotation.z = -wing

  s.spin = (s.spin + seconds * (s.calm ? 0 : 3.4)) % (Math.PI * 2)
  for (let i = 0; i < s.coins.length; i++) s.coins[i].rotation.y = s.spin

  const pitch = eye.pitch + lookUp, flat = Math.cos(pitch)
  camera.position.set(eye.x, eye.y, eye.z)
  target.set(eye.x + Math.sin(eye.azimuth) * flat, eye.y + Math.sin(pitch), eye.z + Math.cos(eye.azimuth) * flat)
  camera.setTarget(target)
  // Far enough back to have every ring that throws a shadow before it.
  s.sun.position.set(f.x - s.sun.direction.x * sunBack, -s.sun.direction.y * sunBack, f.z - s.sun.direction.z * sunBack)
  // The sun stays as far away wherever one flies, and the sea mirrors it on the way towards it.
  const { direction } = s.sun, down = eye.y / -direction.y
  s.disc.position.set(eye.x - direction.x * sunFar, eye.y - direction.y * sunFar, eye.z - direction.z * sunFar)
  s.glint.position.set(eye.x - direction.x * down, 0.03, eye.z - direction.z * down)
  s.glint.scaling.set(eye.y * 0.62, 1, eye.y * 0.95)
  s.sea.position.set(Math.round(f.x / gridStep) * gridStep, 0, Math.round(f.z / gridStep) * gridStep)
}
