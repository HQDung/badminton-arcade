// What one hears in Flappy Bird, made with the game's own sound engine: wings, a bell for each ring, the rim and the sea.
import { createAudioCore } from '../../../audioEngine'

export type FlightSound = {
  unlock(): void
  dispose(): void
  setMuted(on: boolean): void
  /** A beat of the wings and a small chirp. */ flap(): void
  /** Two bells for a ring, higher and higher up to every eighth. */ score(score: number): void
  /** A coin: bright and quick, on top of the bell. */ coin(): void
  /** How the round ended. */ end(cause: 'rim' | 'sea'): void
}

/** Steps of a scale on which every two notes sound well together. */
const scale = [0, 2, 4, 7, 9, 12, 14, 16]

export function makeFlightSound(): FlightSound {
  const core = createAudioCore()
  const now = () => core.getContext()?.currentTime ?? 0
  let flaps = 0
  return {
    unlock: core.unlock,
    dispose: core.dispose,
    setMuted(on) { core.setMuted(on); if (!on) core.unlock() },
    flap() {
      // No two beats are quite alike.
      const at = now(), k = 1 + (flaps++ * 5 % 4 - 1.5) * 0.04
      core.layer('noise', at, 0.17, 950 * k, 380 * k, 0.24, 0.008)
      core.layer('tone', at, 0.15, 560 * k, 880 * k, 0.15, 0.006)
    },
    score(score) {
      const at = now(), note = 659 * 2 ** (scale[(score - 1) % scale.length] / 12)
      core.layer('tone', at, 0.13, note, note, 0.15, 0.003)
      core.layer('tone', at + 0.085, 0.42, note * 1.5, note * 1.5, 0.15, 0.003)
      core.layer('tone', at + 0.085, 0.24, note * 3, note * 3, 0.035, 0.003)
    },
    coin() {
      const at = now() + 0.05
      for (const [wait, note] of [[0, 1976], [0.07, 2637]]) core.layer('tone', at + wait, 0.3, note, note, 0.11, 0.002)
    },
    end(cause) {
      const at = now()
      if (cause === 'sea') {
        core.layer('noise', at, 0.45, 1300, 260, 0.3, 0.004)
        for (let i = 0; i < 4; i++) core.layer('tone', at + 0.12 + i * 0.08, 0.07, 420 + i * 90, 760 + i * 110, 0.06, 0.004)
        return
      }
      core.layer('tone', at, 0.22, 210, 90, 0.32, 0.002)
      core.layer('noise', at, 0.08, 900, 300, 0.2, 0.002)
      core.layer('tone', at + 0.14, 0.42, 520, 170, 0.11, 0.01)
    },
  }
}
