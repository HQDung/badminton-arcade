// Pure rules for the cemetery's air: how the mist parts, how the gloom settles
// over the bridge and when the visitor steps through the gate. No Babylon or
// DOM imports. The frights themselves live in ./cemeteryHaunt.
import { cemeteryBridge, cemeteryGateHalf, cemeteryGateX, cemeteryLand, cemeteryZone } from './walkmap'

// How much of a mist bank is drawn at `distance` metres: nothing within
// `near`, all of it beyond `far`, a smooth ramp between. The fade is what
// makes the fog melt away as the visitor walks up to it.
export const cemeteryMistNear = 6.0
export const cemeteryMistFar = 18.0
export function cemeteryMistAlpha(distance: number, near = cemeteryMistNear, far = cemeteryMistFar): number {
  if (distance <= near) return 0
  if (distance >= far) return 1
  const k = (distance - near) / (far - near)
  return k * k * (3 - 2 * k)
}

// The ring of cloud round the whole island reads at full weight from afar and
// parts puff by puff as the visitor comes within reach of it, so the bridge
// mouth and the gate walk are never hidden behind mist.
export const cemeteryShroudNear = 8.0
export const cemeteryShroudFar = 26.0
export function cemeteryShroudAlpha(distance: number): number {
  return cemeteryMistAlpha(distance, cemeteryShroudNear, cemeteryShroudFar)
}

// True on the frame the visitor steps through the gate from the bridge side.
// The gate is the only way in, so this fires once when entering, never while
// wandering the plot and never when walking back out to the bridge.
export const cemeteryGateStep = 0.4
export function cemeteryGateCrossed(prevZ: number, z: number, x: number): boolean {
  const line = cemeteryLand.z1 - cemeteryGateStep
  return Math.abs(x - cemeteryGateX) <= cemeteryGateHalf + 0.6 && prevZ > line && z <= line
}

// How deep the gloom of the plot lies, 0..1. It starts at the city foot of the
// bridge and closes in across the span, full by the gate, so the colours sink
// as the visitor walks in and lift again as soon as they step back off the
// bridge. Both the 3D atmosphere (fog, sky, mist) and the scene lights read it.
export const cemeteryGloomFoot = -9
export const cemeteryGloomDeep = cemeteryZone.z1 - 0.5
export function cemeteryGloom(x: number, z: number): number {
  const onBridge = x >= cemeteryBridge.x0 - 0.5 && x <= cemeteryBridge.x1 + 0.5
    && z <= cemeteryGloomFoot && z >= cemeteryGloomDeep
  const inside = x >= cemeteryZone.x0 && x <= cemeteryZone.x1
    && z >= cemeteryZone.z0 && z <= cemeteryZone.z1
  if (!onBridge && !inside) return 0
  const k = Math.max(0, Math.min(1, (cemeteryGloomFoot - z) / (cemeteryGloomFoot - cemeteryGloomDeep)))
  return k * k * (3 - 2 * k)
}

// The close view at a cemetery place: wide enough that a portrait phone still
// sees everything there that can be touched, and tighter on a wide screen, where
// the same view would leave the thing tiny in the middle.
export function cemeteryCloseFov(aspect: number): number {
  return Math.max(0.86, Math.min(1.2, 2 * Math.atan(0.315 / aspect)))
}
