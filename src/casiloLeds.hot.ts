// Per-frame blink of Casilô's LED sign and window edges. Hot path: every
// function here runs inside a render loop and must allocate nothing.
import type { CasiloLeds } from './casiloLeds'

// Brightness 0..1 for one LED finish at a time in seconds. Each named finish
// has its own rhythm so neighbouring bands alternate instead of flashing
// together.
export function casiloLedLevel(mode: number, seconds: number): number {
  switch (mode) {
    case 0: return 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(seconds * 1.7))
    case 1: return (seconds * 1.5) % 1 < 0.56 ? 1 : 0.16
    case 2: return (seconds * 1.5 + 0.5) % 1 < 0.56 ? 1 : 0.16
    case 3: return 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(seconds * 4.4))
    case 4: return 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(seconds * 4.4 + Math.PI))
    case 5: {
      const phase = (seconds * 1.1) % 1
      return phase < 0.16 || (phase > 0.26 && phase < 0.42) ? 1 : 0.14
    }
    case 6: return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(seconds * 2.1 + 0.9))
  }
  return 1
}

export function stepCasiloLeds(leds: CasiloLeds, seconds: number) {
  const materials = leds.materials
  const count = materials.length
  const motion = leds.motion
  for (let i = 0; i < count; i++) {
    const level = motion ? casiloLedLevel(leds.modes[i], seconds) : 1
    const material = materials[i]
    material.emissiveColor.set(leds.red[i] * level, leds.green[i] * level, leds.blue[i] * level)
  }
}
