// The air on the other side: dusk and haze, and nothing of the city 400 metres off.
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import type { Light } from '@babylonjs/core/Lights/light'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { MapId } from '../../../otherSide'

/** The dusk of one map: the haze and how thick it is, the light of its sky, and the sky from straight up (1) down to the land. */
export type Air = { mist: string; thick: number; lamp: readonly [number, number, number]; sky: readonly (readonly [number, string])[] }
export const airs: Record<MapId, Air> = {
  0: { mist: '#8fb9b4', thick: 0.01, lamp: [0.98, 0.97, 0.92], sky: [[1, '#355a78'], [0.6, '#5688a0'], [0.3, '#7fb0b8'], [0.14, '#8fb9b4'], [-1, '#8fb9b4']] },
  1: { mist: '#476f70', thick: 0.021, lamp: [0.895, 0.911, 0.858], sky: [[1, '#0e1628'], [0.8, '#182a3c'], [0.58, '#2b4c58'], [0.4, '#476f70'], [-1, '#476f70']] },
  2: { mist: '#d08a62', thick: 0.012, lamp: [1, 0.925, 0.84], sky: [[1, '#4a2747'], [0.8, '#74355a'], [0.55, '#a2455a'], [0.3, '#cf7258'], [0.14, '#d08a62'], [-1, '#d08a62']] },
  3: { mist: '#a9d6da', thick: 0.008, lamp: [1, 0.99, 0.95], sky: [[1, '#3c6f8f'], [0.6, '#5f9fb8'], [0.3, '#8fcbd6'], [0.14, '#a9d6da'], [-1, '#a9d6da']] },
  4: { mist: '#2b2a55', thick: 0.026, lamp: [0.62, 0.66, 0.86], sky: [[1, '#0e0d22'], [0.6, '#1a1938'], [0.3, '#2b2a55'], [-1, '#2b2a55']] },
  5: { mist: '#e0a468', thick: 0.008, lamp: [1, 0.93, 0.8], sky: [[1, '#8a3f3a'], [0.7, '#c9653f'], [0.4, '#eaa05a'], [0.16, '#ffd98a'], [0.08, '#e0a468'], [-1, '#e0a468']] },
  6: { mist: '#cfe4ee', thick: 0.008, lamp: [1, 0.99, 0.94], sky: [[1, '#4a7fc0'], [0.6, '#76a9da'], [0.3, '#a9cdea'], [0.14, '#cfe4ee'], [-1, '#cfe4ee']] },
  7: { mist: '#c9876a', thick: 0.013, lamp: [1, 0.9, 0.82], sky: [[1, '#3a3168'], [0.6, '#6b4a80'], [0.3, '#a8647a'], [0.14, '#c9876a'], [-1, '#c9876a']] },
  8: { mist: '#9fc7c4', thick: 0.014, lamp: [0.94, 0.97, 0.96], sky: [[1, '#2f5566'], [0.6, '#4d7f88'], [0.3, '#7aaaab'], [0.14, '#9fc7c4'], [-1, '#9fc7c4']] },
  9: { mist: '#ecc98a', thick: 0.01, lamp: [1, 0.95, 0.82], sky: [[1, '#4f8fc4'], [0.6, '#8ab8d4'], [0.3, '#d8cfa8'], [0.14, '#ecc98a'], [-1, '#ecc98a']] },
  10: { mist: '#cfe0b4', thick: 0.011, lamp: [0.98, 1, 0.9], sky: [[1, '#5a9a9a'], [0.6, '#86bcae'], [0.3, '#b4d6ba'], [0.14, '#cfe0b4'], [-1, '#cfe0b4']] },
  11: { mist: '#8fb894', thick: 0.014, lamp: [0.9, 0.97, 0.86], sky: [[1, '#3a7078'], [0.6, '#578f86'], [0.3, '#78a88c'], [0.14, '#8fb894'], [-1, '#8fb894']] },
}
/** The last level of a map may have a sky of its own: the storm over the bamboo, and night in the jungle. */
export const lastAirs: Partial<Record<MapId, Air>> = {
  10: { mist: '#6f8580', thick: 0.016, lamp: [0.8, 0.84, 0.84], sky: [[1, '#2c3a44'], [0.6, '#3f525a'], [0.3, '#5a7070'], [0.14, '#6f8580'], [-1, '#6f8580']] },
  11: { mist: '#17233a', thick: 0.026, lamp: [0.5, 0.58, 0.82], sky: [[1, '#060a18'], [0.6, '#0d1528'], [0.3, '#17233a'], [-1, '#17233a']] },
}
export const seen = 160
/** How much thicker the haze is in a sandstorm. */
const stormThick = 3.5

/** Swaps the scene's fog, sight and light; `set(false)` puts back what was there, or what `rebase` found since. */
export function otherAir(scene: Scene, camera: Camera, { sun, ambient, rim }: { sun: Light; ambient: HemisphericLight; rim: Light }) {
  const fog = Color3.FromHexString(airs[1].mist), lamp = new Color3(...airs[1].lamp), kept = { fog: new Color3(), clear: new Color4(), thick: 0, far: 0 }
  let on = false, blowing = false, high = 0, { thick } = airs[1], now = airs[1]
  const hold = () => {
    kept.fog.copyFrom(scene.fogColor)
    kept.clear.copyFrom(scene.clearColor)
  }
  const lay = () => {
    scene.fogColor.copyFrom(fog)
    scene.clearColor.set(fog.r, fog.g, fog.b, 1)
    scene.fogDensity = (blowing ? thick * stormThick : thick) * (1 - high * 0.88)
  }
  const clear = () => {
    scene.fogColor.copyFrom(kept.fog)
    scene.clearColor.copyFrom(kept.clear)
    scene.fogDensity = kept.thick
  }
  return {
    get on() { return on },
    /** A sandstorm thickens the haze while it blows. */
    storm(value: boolean) {
      if (value === blowing) return
      blowing = value
      if (on) lay()
    },
    /** From high above one sees the whole map: the haze thins, 0 to 1. */
    rise(value: number) {
      if (value === high) return
      high = value
      if (on) lay()
    },
    /** Which map's air it is, and whether its last level is played. Asked every frame. */
    of(map: MapId, ends = false) {
      const air = ends && lastAirs[map] || airs[map]
      if (air === now) return
      now = air
      fog.copyFrom(Color3.FromHexString(air.mist))
      lamp.copyFromFloats(...air.lamp)
      thick = air.thick
      if (on) lay()
    },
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
