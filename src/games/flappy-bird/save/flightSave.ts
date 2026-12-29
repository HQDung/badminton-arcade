export const flightStorageKey = 'badminton-arcade.flappy-bird-best'
/** The best score so far; anything that is not one counts as none. */
export function readBest(raw: string | null | undefined): number {
  const best = Number(raw || 0)
  return Number.isSafeInteger(best) && best > 0 ? best : 0
}
