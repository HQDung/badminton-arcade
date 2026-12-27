// What one hears in the tent, made with the game's own sound engine: murmur, clapping in time, drum roll, cheers.
import { createAudioCore } from '../../../../src/audioEngine'
import type { Mood } from './stage'
import { clapsPerSecond } from './stage.hot'

export type Sound = {
  unlock(): void
  setMuted(on: boolean): void
  mood(mood: Mood): void
  /** A short cheer for one more bulb. */ good(): void
  gasp(): void
  tumble(): void
  /** A bell for each star. */ star(index: number): void
  /** `beat` is the crowd's own clock, so that hands and sound meet. */ step(seconds: number, beat: number): void
}

/** Sounds are handed over this long before they are heard. */
const ahead = 0.12

export function makeSound(): Sound {
  const core = createAudioCore()
  let mood: Mood = 'watch', since = 0, nextMurmur = 0, nextRoll = 0, nextCheer = 0, claps = -1
  const now = () => core.getContext()?.currentTime ?? 0
  const drum = (at: number, volume: number) => { core.layer('tone', at, 0.5, 118, 46, volume); core.layer('noise', at, 0.16, 210, 90, volume * 0.7) }

  return {
    unlock: core.unlock,
    setMuted(on) { core.setMuted(on); if (!on) core.unlock() },
    mood(next) {
      if (next === mood) return
      mood = next
      since = nextRoll = nextCheer = nextMurmur = 0
      if (next !== 'burst') return
      const at = now()
      drum(at, 0.6)
      drum(at + 0.17, 0.4)
      // Three horns going up, the last one held.
      ;[[0.1, 392, 0.2], [0.3, 494, 0.2], [0.5, 587, 1.1]].forEach(([wait, note, long]) => { for (const k of [1, 1.004, 2]) core.layer('tone', at + wait, long, note * k, note * k, k === 2 ? 0.05 : 0.11, 0.025) })
    },
    good() { core.cheer(now(), 5) },
    gasp() {
      const at = now()
      for (let i = 0; i < 7; i++) core.layer('tone', at + i * 0.012, 0.62, 250 + i * 34, 330 + i * 38, 0.032, 0.09)
      core.layer('noise', at, 0.5, 620, 900, 0.09, 0.08)
    },
    tumble() {
      const at = now()
      // The net gives and springs back, lower each time.
      for (const [wait, k] of [[0.62, 1], [1.12, 0.6], [1.45, 0.35]]) { core.layer('tone', at + wait, 0.34, 96, 190, 0.3 * k, 0.02); core.layer('noise', at + wait, 0.2, 480, 260, 0.12 * k) }
    },
    star(index) { const note = [784, 988, 1319][index] ?? 784, at = now(); core.layer('tone', at, 0.9, note, note, 0.12); core.layer('tone', at, 0.5, note * 2, note * 2, 0.045) },
    step(seconds, beat) {
      const at = now()
      if (!at) return
      since += seconds
      if (mood === 'watch' && since >= nextMurmur) {
        nextMurmur = since + 0.8
        core.layer('noise', at, 1.5, 480 + Math.random() * 120, 420, 0.03, 0.5)
        if (Math.random() < 0.5) core.layer('tone', at + Math.random() * 0.5, 0.3, 190 + Math.random() * 120, 180, 0.011, 0.08)
      }
      const hands = Math.floor(beat * clapsPerSecond - 0.25)
      if (hands !== claps && (mood === 'clap' || mood === 'burst')) for (let i = 0; i < 7; i++) core.layer('noise', at + Math.random() * 0.045, 0.055, 1100 + Math.random() * 1500, 900, mood === 'clap' ? 0.075 : 0.055, 0.003)
      claps = hands
      if (mood === 'hush' && since > 0.5) while (nextRoll < since + ahead) {
        nextRoll = Math.max(nextRoll, since)
        const loud = Math.min(1, since / 9)
        core.layer('noise', at + nextRoll - since, 0.06, 330, 190, 0.035 + 0.11 * loud, 0.004)
        core.layer('tone', at + nextRoll - since, 0.09, 104, 78, 0.03 + 0.09 * loud, 0.004)
        nextRoll += 0.085 - 0.03 * loud
      }
      if (mood === 'burst' && since >= nextCheer && since < 3) { nextCheer = since + 1.35; core.cheer(at, 24) }
    },
  }
}
