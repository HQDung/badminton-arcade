// Wall-clock budget only; this never advances a run's simulation clock.
export const PREPARATION_TIMEOUT_MS = 1800
export function preparationComplete(started: number, now: number, ready: boolean, failed: boolean) {
  return ready || failed || now - started >= PREPARATION_TIMEOUT_MS
}
