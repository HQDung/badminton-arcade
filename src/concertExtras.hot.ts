import { concertBeat, concertBpm } from './concertMath'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

const beatMs = 60000 / concertBpm

// Start on the fireworks' quarter-beat crest every sixteen beats.
export function potatoRainSeconds(now: number) {
  const beat = now / beatMs
  const phase = Math.floor(beat) % 16 + concertBeat(now) - 0.25
  return phase >= 0 && phase < 3 ? phase * beatMs / 1000 : -1
}

export function nextCheer(previous: number, count: number, roll: number) {
  const index = Math.floor(roll * (previous < 0 ? count : count - 1))
  return previous >= 0 && index >= previous ? index + 1 : index
}

export function updatePotatoRain(pieces: readonly Mesh[], seconds: number, x: number, z: number) {
  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i]!
    const age = seconds - (i % 6) * 0.075
    piece.setEnabled(age >= 0 && age < 1.2)
    if (age < 0 || age >= 1.2) continue
    const side = i % 2 ? 1 : -1
    piece.position.set(x + side * (5 + i % 4 * 0.6 + age * 0.4),
      4.4 + (i % 3) * 0.25 - age * 1.75,
      z + (i % 5) * 0.48)
    piece.rotation.set(i + age * 6, age * 4, i + age * 3)
  }
}
