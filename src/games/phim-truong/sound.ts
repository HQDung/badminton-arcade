// Every noise of the show, made on the spot, and the rule of when each is heard.
import type { AudioCore } from '../../audioEngine'
import type { Classroom } from './rules/classroom'
import type { Museum } from './rules/museum'
import type { PassageId, RoundId } from './rules/show'
import type { WatchPhase } from './rules/watch'

export const filmSetSounds = ['chalk', 'chalkStop', 'look', 'drop', 'caught', 'win', 'snore', 'keys', 'steps', 'sneeze', 'pop', 'splash'] as const
export type FilmSetSound = typeof filmSetSounds[number]

export function createFilmSetPlayer(core: AudioCore) {
  return function play(event: FilmSetSound | 'unlock'): void {
    if (event === 'unlock') return core.unlock()
    const context = core.getContext()
    if (!context || core.isMuted()) return
    const at = context.currentTime
    switch (event) {
      case 'chalk':
        core.layer('noise', at, 0.07, 3600, 2500, 0.03)
        core.layer('tone', at, 0.05, 1500, 1900, 0.008)
        break
      case 'chalkStop':
        // The chalk snaps, and somebody clears his throat.
        core.layer('noise', at, 0.05, 5200, 1500, 0.12)
        core.layer('tone', at + 0.16, 0.16, 190, 150, 0.13, 0.02)
        core.layer('tone', at + 0.38, 0.2, 210, 140, 0.13, 0.02)
        break
      case 'keys':
        for (let i = 0; i < 6; i++) core.layer('tone', at + i * 0.09, 0.09, 2300 + 420 * (i % 3), 2100 + 380 * (i % 3), 0.045)
        break
      case 'look':
        core.layer('noise', at, 0.18, 700, 2400, 0.09, 0.05)
        core.layer('tone', at + 0.12, 0.42, 311, 294, 0.1)
        core.layer('tone', at + 0.12, 0.42, 440, 415, 0.08)
        break
      case 'drop':
        core.layer('tone', at, 0.42, 1250, 260, 0.1, 0.02)
        core.layer('noise', at + 0.42, 0.09, 900, 260, 0.1)
        break
      case 'caught':
        for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.24, i === 3 ? 0.7 : 0.22, 311 - 18 * i, (i === 3 ? 225 : 302 - 18 * i), 0.1, 0.02)
        break
      case 'win':
        for (let i = 0; i < 4; i++) core.layer('tone', at + i * 0.1, i === 3 ? 0.4 : 0.12, [523, 659, 784, 1047][i], [523, 659, 784, 1047][i], 0.09)
        break
      case 'snore':
        core.layer('noise', at, 0.6, 240, 430, 0.1, 0.25)
        core.layer('tone', at + 0.68, 0.42, 720, 420, 0.022, 0.1)
        break
      case 'steps':
        core.layer('noise', at, 0.05, 520, 180, 0.06)
        break
      case 'sneeze':
        core.layer('noise', at, 0.22, 900, 1700, 0.05, 0.16)
        core.layer('noise', at + 0.26, 0.24, 3200, 650, 0.17)
        core.layer('tone', at + 0.26, 0.2, 620, 280, 0.08)
        break
      case 'pop':
        core.layer('tone', at, 0.09, 420, 1100, 0.12)
        break
      case 'splash':
        for (let i = 0; i < 7; i++) core.layer('tone', at + i * 0.055, 0.08, 380 + 130 * ((i * 5) % 4), 700 + 90 * ((i * 3) % 4), 0.06)
        core.layer('noise', at, 0.4, 800, 300, 0.12)
        break
    }
  }
}

// What is heard in a passage, and how many ms into it: his disguise landing on him,
// the ball pit, the party.
export const passageSounds: Record<PassageId, readonly (readonly [at: number, sound: FilmSetSound])[]> = {
  intro: [[1550, 'pop'], [1800, 'pop'], [2050, 'pop']],
  pit: [[450, 'splash']],
  end: [[0, 'win'], [1600, 'pop'], [2100, 'pop']],
}

// How often each running noise comes, and when in a look a statue sneezes.
const every: Partial<Record<FilmSetSound, number>> = { chalk: 260, snore: 1900, steps: 330 }
const sneezeAt = 500

// Listens to a round and calls for its sounds; the warning always has one.
export function makeCues(play: (event: FilmSetSound) => void) {
  const due = new Map<FilmSetSound, number>()
  let phase: WatchPhase = 'away'
  let looks = 0
  let sneeze = Infinity
  let over = false
  function repeat(event: FilmSetSound, on: boolean, deltaMs: number) {
    if (!on) { due.set(event, 0); return }
    const left = (due.get(event) ?? 0) - deltaMs
    due.set(event, left <= 0 ? every[event]! : left)
    if (left <= 0) play(event)
  }
  return function cue(round: RoundId, state: Classroom | Museum, deltaMs: number): void {
    if (state.status !== 'playing') {
      if (!over) play(state.status === 'won' ? 'win' : 'caught')
      over = true
      return
    }
    // A new round counts its looks afresh, as its picture does.
    if (over) { over = false; looks = 0; phase = 'away' }
    const now = state.watch.phase
    if (now !== phase) {
      if (now === 'warn') play(round === 'classroom' ? 'chalkStop' : 'keys')
      if (now === 'look') {
        play('look')
        sneeze = round === 'museum' && ++looks % 3 === 0 ? sneezeAt : Infinity
      }
      phase = now
    }
    sneeze -= deltaMs
    if (sneeze <= 0) { sneeze = Infinity; play('sneeze') }
    if (state.dropped) play('drop')
    repeat('chalk', round === 'classroom' && now === 'away', deltaMs)
    repeat('snore', 'asleep' in state && state.asleep, deltaMs)
    repeat('steps', 'walking' in state && state.walking, deltaMs)
  }
}
