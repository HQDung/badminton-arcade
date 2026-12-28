// What one hears in the tent, made with the game's own sound engine: each night's tune and voice, murmur, clapping in time, drum roll, cheers.
import { createAudioCore } from '../../../audioEngine'
import type { ActId } from '../save/circusSave'
import { notes, tunes, voices, type Note } from './music'
import { clapsPerSecond, type Mood } from './stage.hot'

export type Sound = {
  unlock(): void
  dispose(): void
  setMuted(on: boolean): void
  mood(mood: Mood): void
  /** A short cheer for one more bulb. */ cheer(): void
  /** Something was caught or stood: a warm knock, higher and higher. */ knock(step: number): void
  /** One beat of the drum that counts a player in. */ count(): void
  gasp(): void
  tumble(act: ActId): void
  /** Which night is on the rack or in the ring, and whether its tune plays; a new night is greeted with its voice. */ night(index: number, music: boolean): void
  /** The voice of the night: an act of it begins. */ greet(): void
  /** One of the panda's drums is struck. */ strike(side: number): void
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
  // The tune keeps its own clock, so that it goes on where it was after a silence.
  let night = -1, playing = false, clock = 0, written = 0
  const sing = (note: Note, at: number) => core.layer(note.clip, at, note.long, note.from, note.to, note.loud, note.attack)
  const greet = () => { const at = now(); for (const note of voices[night] ?? []) sing(note, at + 0.05 + note.at) }

  return {
    unlock: core.unlock,
    dispose: core.dispose,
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
    cheer() { core.cheer(now(), 5) },
    knock(step) {
      const at = now(), note = 330 * 2 ** ((step % 8) / 12)
      core.layer('tone', at, 0.16, note * 2, note, 0.16, 0.003)
      core.layer('noise', at, 0.05, 1500, 700, 0.07, 0.002)
    },
    night(index, music) {
      playing = music
      if (index === night) return
      const first = night < 0
      night = index
      clock = written = 0
      if (!first) greet()
    },
    greet,
    strike(side) {
      const at = now(), deep = side ? 190 : 120
      core.layer('tone', at, 0.34, deep, deep * 0.45, 0.34, 0.003)
      core.layer('noise', at, 0.09, deep * 6, deep * 2, 0.18, 0.002)
    },
    count() { drum(now(), 0.5) },
    gasp() {
      const at = now()
      for (let i = 0; i < 7; i++) core.layer('tone', at + i * 0.012, 0.62, 250 + i * 34, 330 + i * 38, 0.032, 0.09)
      core.layer('noise', at, 0.5, 620, 900, 0.09, 0.08)
    },
    tumble(act) {
      const at = now()
      if (act === 'rope' || act === 'trapeze') {
        // The net takes them, and gives them back.
        for (const [wait, k] of act === 'rope' ? [[1.3, 1], [1.75, 0.5]] : [[0.62, 1], [1.12, 0.5]]) { core.layer('tone', at + wait, 0.5, 72, 150, 0.34 * k, 0.02); core.layer('noise', at + wait, 0.18, 420, 200, 0.1 * k) }
        return
      }
      if (act === 'spinning') {
        // One ring of china on a toe.
        for (const [wait, note] of [[0.62, 1480], [0.66, 2210]]) core.layer('tone', at + wait, 0.5, note, note * 0.97, 0.07, 0.002)
        return
      }
      if (act === 'hats') {
        // Silk running through a hand, higher and higher.
        core.layer('noise', at + 0.1, 1.7, 900, 2600, 0.07, 0.2)
        core.layer('tone', at + 0.1, 1.7, 240, 720, 0.09, 0.1)
        return
      }
      if (act === 'silks') {
        // Silk goes round and round, and lets go again.
        for (const [wait, from, to] of [[0, 700, 1900], [1.5, 1900, 800]]) core.layer('noise', at + wait, 0.7, from, to, 0.09, 0.12)
        return
      }
      if (act === 'seals') {
        // Three honks out of tune, and the balls hop away.
        for (const [wait, note] of [[0, 330], [0.16, 280], [0.34, 220]]) core.layer('tone', at + wait, 0.16, note, note * 0.7, 0.12, 0.01)
        for (let i = 0; i < 4; i++) core.layer('noise', at + 0.75 + i * 0.24, 0.06, 600, 260, 0.14 - i * 0.03, 0.002)
        return
      }
      if (act === 'lion') {
        // A deep roar, and feet that run.
        core.layer('noise', at, 0.95, 420, 130, 0.32, 0.08)
        core.layer('tone', at, 0.9, 150, 72, 0.2, 0.06)
        for (let i = 0; i < 7; i++) core.layer('noise', at + 0.5 + i * 0.1, 0.04, 900, 400, 0.08, 0.002)
        return
      }
      if (act === 'doves') {
        // Wings, and a raven that croaks twice.
        for (let i = 0; i < 8; i++) core.layer('noise', at + i * 0.07, 0.05, 1500, 700, 0.09, 0.004)
        for (const wait of [0.55, 0.85]) { core.layer('noise', at + wait, 0.18, 1100, 620, 0.2, 0.01); core.layer('tone', at + wait, 0.18, 330, 240, 0.08, 0.01) }
        return
      }
      if (act === 'mirror') {
        // The other one laughs.
        for (let i = 0; i < 5; i++) core.layer('tone', at + 0.15 + i * 0.15, 0.1, 620 - i * 45, 520 - i * 45, 0.1, 0.008)
        return
      }
      if (act === 'ostrich') {
        // Splat, and it drips.
        core.layer('noise', at, 0.22, 900, 180, 0.34, 0.002)
        for (const wait of [0.5, 0.8, 1.2]) core.layer('tone', at + wait, 0.07, 520, 900, 0.05, 0.004)
        return
      }
      if (act === 'pairs') { for (let i = 0; i < 5; i++) core.layer('noise', at + i * 0.07, 0.05, 2400, 1500, 0.14, 0.004); return }
      if (act === 'drums') { core.layer('tone', at, 0.5, 150, 48, 0.4, 0.004); core.layer('noise', at, 0.2, 700, 200, 0.2, 0.004); return }
      if (act === 'beams') { core.layer('tone', at, 0.7, 520, 90, 0.18, 0.02); core.layer('noise', at + 0.1, 0.4, 1800, 500, 0.08, 0.05); return }
      if (act === 'bubble') {
        // Pop, and a shower of drops.
        core.layer('tone', at, 0.08, 900, 180, 0.3, 0.002)
        for (let i = 0; i < 6; i++) core.layer('tone', at + 0.08 + i * 0.05, 0.05, 1400 - i * 110, 900 - i * 90, 0.06, 0.003)
        return
      }
      if (act === 'rabbits') {
        // A raven that croaks.
        for (const wait of [0.05, 0.35, 0.65]) { core.layer('noise', at + wait, 0.18, 1100, 620, 0.2, 0.01); core.layer('tone', at + wait, 0.18, 330, 240, 0.08, 0.01) }
        return
      }
      if (act === 'giraffe') {
        // The ring rings on the floor.
        for (let i = 0; i < 6; i++) core.layer('tone', at + i * i * 0.025, 0.08, 760 - i * 40, 700 - i * 40, 0.14 - i * 0.018, 0.002)
        return
      }
      if (act === 'strong') {
        // Down with a bang that rings on.
        core.layer('noise', at + 0.3, 0.3, 300, 90, 0.36, 0.002)
        core.layer('tone', at + 0.3, 0.7, 196, 186, 0.12, 0.003)
        core.layer('tone', at + 0.3, 0.5, 523, 512, 0.06, 0.003)
        return
      }
      if (act === 'wheel') {
        // It lets go of the wood, and sticks to a forehead.
        core.layer('tone', at, 0.32, 760, 240, 0.09, 0.01)
        core.layer('noise', at + 0.4, 0.07, 700, 260, 0.24, 0.002)
        for (let i = 0; i < 4; i++) core.layer('tone', at + 0.46 + i * 0.09, 0.08, 300 - i * 14, 250, 0.09 - i * 0.018, 0.004)
        return
      }
      if (act === 'cannon') {
        // Down with a whistle, and a heap of feathers.
        core.layer('tone', at, 0.5, 1150, 300, 0.09, 0.01)
        core.layer('noise', at + 0.52, 0.4, 380, 150, 0.24, 0.01)
        return
      }
      if (act === 'penguins') {
        // Flat on the belly, and a long slide.
        core.layer('noise', at + 0.26, 0.09, 520, 200, 0.26, 0.002)
        core.layer('noise', at + 0.35, 0.8, 1500, 500, 0.08, 0.03)
        for (const [wait, note] of [[0.9, 420], [1.04, 380]]) core.layer('tone', at + wait, 0.1, note, note * 0.85, 0.1, 0.008)
        return
      }
      if (act === 'monkey') {
        // The ring rattles down over the ears, and the monkey has its say.
        for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.07, 0.09, 900 - i * 110, 780 - i * 110, 0.08, 0.002)
        for (const [wait, note] of [[0.42, 620], [0.58, 760], [0.74, 560]]) core.layer('tone', at + wait, 0.13, note, note * 1.35, 0.1, 0.012)
        return
      }
      if (act === 'elephant') {
        // A puff of paper, and a sad trumpet.
        core.layer('noise', at, 0.3, 1400, 300, 0.2, 0.003)
        core.layer('tone', at + 0.3, 0.55, 330, 208, 0.13, 0.05)
        core.layer('tone', at + 0.3, 0.55, 336, 212, 0.08, 0.05)
        return
      }
      if (act === 'lady') {
        // Down, and softly onto feathers.
        core.layer('tone', at, 0.45, 880, 260, 0.09, 0.01)
        core.layer('noise', at + 0.45, 0.35, 420, 160, 0.2, 0.02)
        return
      }
      if (act === 'chest') {
        // The lock gives way, and the doors fly open on nobody.
        for (const [wait, note] of [[0, 420], [0.09, 300]]) { core.layer('tone', at + wait, 0.12, note, note * 0.7, 0.14, 0.002); core.layer('noise', at + wait, 0.08, 900, 400, 0.1, 0.002) }
        core.layer('tone', at + 0.35, 0.4, 500, 760, 0.07, 0.03)
        return
      }
      if (act === 'globe') {
        // Three bags of air, and the horn.
        for (let i = 0; i < 3; i++) core.layer('noise', at + i * 0.05, 0.4, 260, 900, 0.14, 0.02)
        for (const wait of [0.35, 0.55]) core.layer('tone', at + wait, 0.14, 415, 410, 0.09, 0.01)
        return
      }
      if (act === 'hoops') {
        // One ring after the other, lower and lower.
        ;[784, 659, 523, 392].forEach((note, i) => core.layer('tone', at + 0.1 + i * 0.12, 0.35, note, note * 0.98, 0.09, 0.004))
        return
      }
      if (act === 'seesaw') {
        // A fat cushion, and its springs.
        core.layer('noise', at + 0.5, 0.35, 300, 120, 0.22, 0.01)
        core.layer('tone', at + 0.5, 0.45, 90, 60, 0.3, 0.01)
        for (const [wait, note] of [[0.62, 240], [0.8, 320]]) core.layer('tone', at + wait, 0.25, note, note * 1.5, 0.06, 0.01)
        return
      }
      if (act !== 'juggling') {
        // China on the sand, or wood on wood.
        for (let i = 0; i < 9; i++) { const wait = 0.35 + i * 0.09 + (i % 3) * 0.03, note = act === 'plates' ? 1500 + (i * 397) % 1300 : 300 - i * 14; core.layer('tone', at + wait, 0.14, note, note * 0.8, 0.09 - i * 0.006, 0.002); core.layer('noise', at + wait, 0.06, note * 1.4, note, 0.07 - i * 0.005, 0.002) }
        return
      }
      // Off the head it goes, and hops away lower each time.
      for (const [wait, k] of [[0.62, 1], [1.12, 0.6], [1.45, 0.35]]) { core.layer('tone', at + wait, 0.34, 96, 190, 0.3 * k, 0.02); core.layer('noise', at + wait, 0.2, 480, 260, 0.12 * k) }
    },
    star(index) { const note = [784, 988, 1319][index] ?? 784, at = now(); core.layer('tone', at, 0.9, note, note, 0.12); core.layer('tone', at, 0.5, note * 2, note * 2, 0.045) },
    step(seconds, beat) {
      const at = now()
      if (!at) return
      since += seconds
      clock += seconds
      // The tune makes way for the drum roll and for the horns.
      const tune = tunes[night]
      if (tune && playing && mood !== 'hush' && mood !== 'burst') {
        const from = Math.max(written, clock - seconds)
        for (const note of notes(tune, from, clock + ahead)) sing(note, at + Math.max(0, note.at - clock))
        written = Math.max(from, clock + ahead)
      }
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
