import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Point } from '../../gameplay/game'
import type { makeGiantShuttle } from './giantShuttle'
import { returnArc, returnLaunchAt, returnProgress, type RallyReturn } from '../../gameplay/rally'

const corkAxis = new Vector3(0, -1, 0)
const tangent = Vector3.Zero()

export function aimGiantShuttle(state: RallyReturn, at: number, orientation: Quaternion) {
  const { from, to } = state
  const progress = returnProgress(state, at)
  // Derivative of the same quadratic as rallyShuttle, including at either end.
  tangent.set(to.x - from.x, to.y - from.y + returnArc(state) * (1 - 2 * progress), to.z - from.z)
  Quaternion.FromUnitVectorsToRef(corkAxis, tangent.normalize(), orientation)
}

export function drawGiantShuttle(visual: ReturnType<typeof makeGiantShuttle>, state: RallyReturn | false, point: Point, at: number, reducedMotion: boolean) {
  // Keep the model chosen at contact for the whole flight, even if loading finishes mid-shot.
  if (!visual.root.isEnabled(false) && state && visual.model) {
    visual.fallback.setEnabled(false)
    visual.model.setEnabled(true)
  }
  visual.root.setEnabled(state !== false)
  if (!state) return
  const age = Math.max(0, at - returnLaunchAt(state))
  visual.root.position.set(point.x, point.y, point.z)
  aimGiantShuttle(state, at, visual.orientation)
  visual.spin.rotation.y = reducedMotion ? 0 : 0.35 * (1 - Math.exp(-age / 210))
}
