// Per-frame step of the Casilô model viewer: blink the LED finishes, then
// draw. Hot path: every call here allocates nothing.
import type { Scene } from '@babylonjs/core/scene'
import type { CasiloLeds } from './casiloLeds'
import { stepCasiloLeds } from './casiloLeds.hot'

export function renderCasiloPreview(scene: Scene, leds: CasiloLeds, seconds: number) {
  stepCasiloLeds(leds, seconds)
  scene.render()
}
