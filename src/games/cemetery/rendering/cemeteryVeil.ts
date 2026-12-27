// The fog and dusk that lie over the cemetery, mixed onto the city's own fog
// and taken off again on the way out.
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'

const mistTint = Color3.FromHexString('#9fb4be')
const mistDensity = 0.024
const gloomTint = Color3.FromHexString('#3a4660')
const gloomDensity = 0.022
const mix = new Color3()

export function makeCemeteryVeil(scene: Scene) {
  // The city's untouched fog, held from the first change until all has lifted.
  const base = new Color3()
  let baseDensity = 0
  let held = false
  let mist = 0
  let gloom = 0

  function lift() {
    mist = 0
    gloom = 0
    if (!held) return
    scene.fogColor.copyFrom(base)
    scene.fogDensity = baseDensity
    held = false
  }

  return {
    get gloom() { return gloom },
    get held() { return held },
    // Day turned to night, or the lights were set anew, under the veil: only the
    // colour is new then. The density still on the scene is the veil's own.
    rebase() { if (held) base.copyFrom(scene.fogColor) },
    // All of it off at once, for leaving the island without walking out.
    lift,
    // One frame: ease toward `inside` (mist) and `depth` (gloom), `jump` at once.
    step(dt: number, inside: boolean, depth: number, jump: boolean) {
      const wanted = inside ? 1 : 0
      if (!wanted && !depth && !held) return
      if (!held) {
        base.copyFrom(scene.fogColor)
        baseDensity = scene.fogDensity
        held = true
      }
      const k = jump ? 1 : Math.min(1, dt * 2.2)
      mist += (wanted - mist) * k
      if (Math.abs(wanted - mist) < 0.002) mist = wanted
      gloom += (depth - gloom) * k
      if (Math.abs(depth - gloom) < 0.002) gloom = depth
      if (!wanted && !depth && !mist && !gloom) return lift()
      // Both are measured from the held city fog, never from the last frame.
      Color3.LerpToRef(base, mistTint, mist * 0.9, mix)
      Color3.LerpToRef(mix, gloomTint, gloom * 0.72, scene.fogColor)
      const density = baseDensity + (mistDensity - baseDensity) * mist
      scene.fogDensity = density + (gloomDensity - density) * gloom * 0.8
    },
  }
}
