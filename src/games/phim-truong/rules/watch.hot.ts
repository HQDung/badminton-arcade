import { awayMaxMs, awayMinMs, graceMs, lookMs, warnMs, type Watch } from './watch'

// mulberry32, with its state kept in the watch.
function roll(watch: Watch): number {
  watch.seed = (watch.seed + 0x6d2b79f5) >>> 0
  let t = watch.seed
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// What is left over from one phase counts into the next, so that the rhythm is the
// same at any frame rate.
export function stepWatch(watch: Watch, deltaMs: number, level: number): void {
  watch.left -= deltaMs
  if (watch.phase === 'look') watch.sinceLook += deltaMs
  while (watch.left <= 0) {
    if (watch.phase === 'away') {
      watch.phase = 'warn'
      watch.left += warnMs(level)
    } else if (watch.phase === 'warn') {
      watch.phase = 'look'
      watch.sinceLook = -watch.left
      watch.left += lookMs(level)
    } else {
      watch.phase = 'away'
      watch.sinceLook = 0
      watch.left += awayMinMs(level) + roll(watch) * (awayMaxMs(level) - awayMinMs(level))
    }
  }
}

export function canSee(watch: Watch): boolean {
  return watch.phase === 'look' && watch.sinceLook >= graceMs
}
