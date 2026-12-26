// The air on the other side: green dusk and mist, and nothing of the city 400 metres off.
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { Light } from '@babylonjs/core/Lights/light'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'

export const mist = '#476f70'
export const seen = 160
const thick = 0.021
const lamp = new Color3(0.895, 0.911, 0.858)

/** Swaps the scene's fog, sight and light; `set(false)` puts back what was there, or what `rebase` found since. */
export function otherAir(scene: Scene, camera: Camera, { sun, ambient, rim }: { sun: Light; ambient: HemisphericLight; rim: Light }) {
  const fog = Color3.FromHexString(mist), kept = { fog: new Color3(), clear: new Color4(), thick: 0, far: 0 }
  let on = false
  const hold = () => {
    kept.fog.copyFrom(scene.fogColor)
    kept.clear.copyFrom(scene.clearColor)
  }
  const lay = () => {
    scene.fogColor.copyFrom(fog)
    scene.clearColor.set(fog.r, fog.g, fog.b, 1)
    scene.fogDensity = thick
  }
  const clear = () => {
    scene.fogColor.copyFrom(kept.fog)
    scene.clearColor.copyFrom(kept.clear)
    scene.fogDensity = kept.thick
  }
  return {
    get on() { return on },
    set(value: boolean) {
      if (value === on) return
      on = value
      if (on) {
        hold()
        kept.thick = scene.fogDensity
        kept.far = camera.maxZ
        camera.maxZ = seen
        return lay()
      }
      clear()
      camera.maxZ = kept.far
    },
    /** For one picture of the world beyond the gate: its air, then `turn(on)` for the one shown. */
    turn(there: boolean) {
      if (there === on) return on ? lay() : clear()
      if (!there) return clear()
      hold()
      kept.thick = scene.fogDensity
      lay()
    },
    /** Day turned to night in the city meanwhile. */
    rebase() {
      if (!on) return
      hold()
      lay()
    },
    /** The lamps of that sky; the lobby puts its own back when `on` ends. */
    light() {
      sun.intensity = 1
      ambient.intensity = 1
      rim.intensity = 0
      lamp.scaleToRef(0.6, sun.diffuse)
      lamp.scaleToRef(0.4, ambient.diffuse)
      ambient.groundColor.set(0, 0, 0)
    },
  }
}
