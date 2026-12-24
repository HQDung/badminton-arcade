import { describe, expect, it } from 'vitest'
import { awayMaxMs, awayMinMs, lookMs, makeWatch, warnMs, type Watch } from './watch'
import { canSee, stepWatch } from './watch.hot'

function phasesEvery50(seed: number, delta: number) {
  const watch = makeWatch(seed)
  const phases: string[] = []
  for (let t = delta; t <= 60_000; t += delta) {
    stepWatch(watch, delta, 0)
    if (t % 50 === 0) phases.push(watch.phase)
  }
  return phases.join()
}

describe('the watcher', () => {
  it('has the times of each level, and never warns for less than 400 ms', () => {
    for (const [level, warn, look, min, max] of [[0, 900, 1200, 3000, 5000], [1, 600, 1800, 2000, 4000]] as const) {
      expect([warnMs(level), lookMs(level), awayMinMs(level), awayMaxMs(level)]).toEqual([warn, look, min, max])
    }
    expect(warnMs(9)).toBeGreaterThanOrEqual(400)
  })

  it('turns away, warns, then looks, over and over', () => {
    const watch = makeWatch(7)
    const seen: string[] = [watch.phase]
    for (let t = 0; t < 30_000; t += 10) {
      stepWatch(watch, 10, 0)
      if (seen.at(-1) !== watch.phase) seen.push(watch.phase)
    }
    expect(seen.slice(0, 6)).toEqual(['away', 'warn', 'look', 'away', 'warn', 'look'])
  })

  it('keeps one rhythm per seed at any frame rate', () => {
    expect(phasesEvery50(1, 10)).toBe(phasesEvery50(1, 50))
    expect(phasesEvery50(1, 50)).not.toBe(phasesEvery50(2, 50))
  })

  it('sees nobody in the first 150 ms of a look', () => {
    const watch: Watch = { phase: 'look', left: 1200, sinceLook: 0, seed: 1 }
    expect(canSee(watch)).toBe(false)
    stepWatch(watch, 149, 0)
    expect(canSee(watch)).toBe(false)
    stepWatch(watch, 1, 0)
    expect(canSee(watch)).toBe(true)
  })
})
