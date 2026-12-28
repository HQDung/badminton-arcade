// The light of the lesson, frame by frame. Runs in the render loop: nothing here may allocate.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { otherGround } from '../../../otherSide'

/** One lamp from above: its pool on the ground, the light on its way down, and where it falls. */
export type Lamp = { pool: Mesh; beam: Mesh; x: number; z: number }
export type LessonLight = {
  dark: Mesh; me: Lamp; ring: Lamp; foe: Lamp
  /** How far the night has closed in, 0 to 1. */
  share: number
  /** Puts whoever the lesson is about before the dark, or back into the world. */
  lift: (up: boolean, walker: TransformNode) => void
}
export type Place = { x: number; z: number }
/** How dark the rest of the world gets, and how fast. */
const darkest = 0.7, closes = 3.2

function shine(lamp: Lamp, on: boolean, to: Place, share: number, dt: number) {
  const was = lamp.pool.isEnabled(false)
  if (was !== on) {
    lamp.pool.setEnabled(on)
    lamp.beam.setEnabled(on)
  }
  if (!on) return
  // It swings after whom it follows, and stands where it is wanted when it is lit.
  const near = was ? 1 - Math.exp(-dt * 12) : 1
  lamp.x += (to.x - lamp.x) * near
  lamp.z += (to.z - lamp.z) * near
  const y = otherGround(lamp.x, lamp.z)
  lamp.pool.position.set(lamp.x, y + 0.05, lamp.z)
  lamp.beam.position.set(lamp.x, y + 0.05, lamp.z)
  lamp.pool.visibility = lamp.beam.visibility = share
}

/** `target` 0 for none, 1 for the green ring, 2 for a zombie. True while there is something to draw. */
export function stepLessonLight(light: LessonLight, on: boolean, from: Place, to: Place, target: number, walker: TransformNode, dt: number): boolean {
  if (!on && !light.share) return false
  if (on && !light.share) light.lift(true, walker)
  light.share = on ? Math.min(1, light.share + dt * closes) : Math.max(0, light.share - dt * closes)
  const { share } = light
  light.dark.setEnabled(share > 0)
  light.dark.visibility = share * darkest
  shine(light.me, share > 0, on ? from : light.me, share, dt)
  shine(light.ring, share > 0 && (on ? target === 1 : light.ring.pool.isEnabled(false)), on ? to : light.ring, share, dt)
  shine(light.foe, share > 0 && (on ? target === 2 : light.foe.pool.isEnabled(false)), on ? to : light.foe, share, dt)
  if (!share) light.lift(false, walker)
  return true
}
