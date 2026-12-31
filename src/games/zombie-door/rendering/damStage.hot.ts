// Moves the water of the burst dam. Runs every frame while the park is laid out, so nothing here may allocate.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

/** One step of the water: itself and its edge, what drifts on it, and the line and the light that tell of it. `come` is how far it has come, 0 to 1. */
export type Tide = { water: Mesh; foam: Mesh; things: Mesh; line: Mesh; glow: Mesh; come: number }
/** Seconds the water takes to come. */
const coming = 1.8

function show(mesh: Mesh, on: boolean) {
  if (mesh.isEnabled(false) === on) return false
  mesh.setEnabled(on)
  return true
}

/** `risen` steps have come, -1 where no dam has burst; `soon` while the next is on its way. True while there is something new to draw. */
export function stepTides(tides: readonly Tide[], risen: number, soon: boolean, reduced: boolean, seconds: number, dt: number): boolean {
  let moved = false
  for (let i = 0; i < tides.length; i++) {
    const tide = tides[i], here = i < risen
    if (!here) tide.come = 0
    else if (tide.come < 1) {
      tide.come = reduced ? 1 : Math.min(1, tide.come + dt / coming)
      tide.water.scaling.z = tide.foam.scaling.z = Math.max(0.001, 1 - (1 - tide.come) * (1 - tide.come))
      moved = true
    }
    if (show(tide.water, here)) moved = true
    // The next step hides the edge of this one, once it has come all the way.
    if (show(tide.foam, here && !(i + 1 < risen && tides[i + 1].come >= 1))) moved = true
    if (show(tide.things, here && tide.come >= 1)) moved = true
    const next = i === risen
    if (show(tide.line, next)) moved = true
    if (show(tide.glow, next && soon)) moved = true
    if (next && soon) {
      tide.glow.visibility = reduced ? 0.3 : 0.3 + 0.14 * Math.sin(seconds * 5)
      moved = true
    }
  }
  return moved
}
