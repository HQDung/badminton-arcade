// Pure rules for the cemetery rite on the island plot: light incense on the
// three ritual graves, then face the lingering soul. Each beat is a timing
// tap in the shared green window (fishZone, as at the stage and the smash
// court); a miss frightens you and burns one courage candle. Lose all three
// candles and the soul drives you back to the gate to try again. No Babylon
// or DOM imports; all player-visible strings live in ./i18n.
import { copyFor, defaultLocale, type Copy } from './i18n'
import { fishRingProgress, fishZone } from './cityGame'
import { cemeteryGraves } from './walkmap'

export const cemeteryRitualGraves = cemeteryGraves.filter(({ ritual }) => ritual)
export const cemeteryRites = cemeteryRitualGraves.length
export const cemeteryCourage = 3
export const cemeteryRewardXu = 15

export type CemeteryPhase = 'lighting' | 'scare' | 'done' | 'fled'
export type CemeteryState = {
  phase: CemeteryPhase
  lit: number
  courage: number
  scareSurvived: number
}

export function newCemeteryState(): CemeteryState {
  return { phase: 'lighting', lit: 0, courage: cemeteryCourage, scareSurvived: 0 }
}

// One timing tap: inside the green window counts as steady hands.
export function cemeteryTapHit(progress: number): boolean {
  return progress >= fishZone.start && progress <= fishZone.end
}

export type CemeteryBeat = { state: CemeteryState; hit: boolean }

// Lighting one grave: a steady tap lights the next ritual grave and the
// soul stirs (next beat is a scare); a trembling tap lights nothing.
export function lightIncense(state: CemeteryState, progress: number): CemeteryBeat {
  if (state.phase !== 'lighting') return { state, hit: false }
  if (!cemeteryTapHit(progress)) return { state, hit: false }
  const lit = Math.min(state.lit + 1, cemeteryRites)
  return { state: { ...state, lit, phase: 'scare' }, hit: true }
}

// Facing the soul: a steady tap keeps your nerve; a miss costs a candle.
// Surviving the scare after the last grave settles the soul for good.
export function faceSoul(state: CemeteryState, progress: number): CemeteryBeat {
  if (state.phase !== 'scare') return { state, hit: false }
  const hit = cemeteryTapHit(progress)
  const courage = hit ? state.courage : Math.max(0, state.courage - 1)
  if (courage <= 0) return { state: { ...state, courage, phase: 'fled' }, hit }
  const scareSurvived = state.scareSurvived + 1
  const phase: CemeteryPhase = state.lit >= cemeteryRites ? 'done' : 'lighting'
  return { state: { ...state, courage, scareSurvived, phase }, hit }
}

// The reward is paid once, when the soul settles.
export function cemeteryReward(state: CemeteryState): number {
  return state.phase === 'done' ? cemeteryRewardXu : 0
}

// Drifting whispers heard anywhere in the plot; the seed picks the line so
// the UI can rotate them without timers inside the rules.
export function cemeteryWhisper(seed: number, text: Copy = copyFor[defaultLocale]): string {
  const lines = text.city.cemetery.whisper
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

export function cemeteryLine(kind: 'lit' | 'calm' | 'miss' | 'scareMiss', seed: number, text: Copy = copyFor[defaultLocale]): string {
  const pack = text.city.cemetery
  const lines = kind === 'lit' ? pack.litLine : kind === 'calm' ? pack.calmLine : kind === 'miss' ? pack.missLine : pack.scareMissLine
  return lines[Math.abs(Math.floor(seed)) % lines.length]
}

// Re-exported so the UI progress loop needs one import for the ring sweep.
export const cemeteryRingProgress = fishRingProgress
