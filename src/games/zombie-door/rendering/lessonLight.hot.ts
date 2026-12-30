// The light of the lesson, frame by frame. Runs in the render loop: nothing here may allocate.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { otherGround } from '../../../otherSide'

/** One lamp from above: its pool on the ground, the light on its way down, and where it falls. */
export type Lamp = { pool: Mesh; beam: Mesh; x: number; z: number }
/** What the lesson is about out there: nothing at all, the night alone while a button is the thing to do, or one thing under the lamp.
 *  `set` is the ring with the friend held over it: softer, for the button is the thing to do then. */
export type Lit = 'none' | 'night' | 'ring' | 'set' | 'friend' | 'foe' | 'crowd' | 'place'
export type LessonLight = {
  dark: Mesh; green: Lamp; warm: Lamp
  /** How far the night has closed in, 0 to 1, and what the lamp falls on. */
  share: number; lit: Lit
  /** Brings those it is about before the dark, and puts everybody else back into the world. */
  lift: (lit: Lit, walker: TransformNode) => void
}
export type Place = { x: number; z: number }
/** How dark the rest of the world gets, and how fast. */
const darkest = 0.7, closes = 2.4
/** How much of the lamp stays on the ring once the friend is held over it. */
const softer = 0.55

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

/** One night from the first step to the last, whatever is lit in it. True while there is something to draw. */
export function stepLessonLight(light: LessonLight, lit: Lit, at: Place, walker: TransformNode, dt: number): boolean {
  if (lit === 'none' && !light.share) return false
  if (lit !== light.lit) {
    light.lit = lit
    light.lift(lit, walker)
  }
  light.share = lit === 'none' ? Math.max(0, light.share - dt * closes) : Math.min(1, light.share + dt * closes)
  light.dark.setEnabled(light.share > 0)
  light.dark.visibility = light.share * darkest
  shine(light.green, lit === 'ring' || lit === 'set', at, lit === 'set' ? light.share * softer : light.share, dt)
  shine(light.warm, lit === 'friend' || lit === 'foe' || lit === 'crowd' || lit === 'place', at, light.share, dt)
  return true
}
