// The one who watches: turned away, about to turn, then looking. The rhythm comes
// from a seed, so a round can be replayed and tested. No DOM or Babylon.
export type WatchPhase = 'away' | 'warn' | 'look'
export type Watch = { phase: WatchPhase; left: number; sinceLook: number; seed: number }

// A look counts only after this long, so letting go on the turn itself is in time.
export const graceMs = 150

// `level` runs from 0, the first moments of the show, to 1, the end of the museum.
const between = (from: number, to: number, level: number) => from + (to - from) * Math.min(1, Math.max(0, level))
export const warnMs = (level: number) => between(900, 600, level)
export const lookMs = (level: number) => between(1200, 1800, level)
export const awayMinMs = (level: number) => between(3000, 2000, level)
export const awayMaxMs = (level: number) => between(5000, 4000, level)

export function makeWatch(seed: number): Watch {
  return { phase: 'away', left: awayMinMs(0), sinceLook: 0, seed: seed >>> 0 }
}
