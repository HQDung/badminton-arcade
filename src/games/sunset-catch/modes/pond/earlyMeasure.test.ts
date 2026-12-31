import { expect, it } from 'vitest'
import { pondRun } from '../../gameplay/fishing'
import { castFishing, fishingAimTarget, stepFishing } from '../../gameplay/fishing.hot'
import { pondStars } from './pond.hot'

it('measures early stages with the same 36 seeds and a deterministic target policy', () => {
  for (const stage of [1, 2, 3]) {
    const times: number[] = []
    let failures = 0
    for (let seed = 1; seed <= 36; seed++) {
      const run = pondRun(seed, { album: 0, motor: false }, stage)
      run.waterScale = seed % 2 ? 1.2 : 2.25
      for (let i = 0; i < 3500 && run.phase !== 'done'; i++) {
        if (run.phase === 'aim') {
          const fish = run.fish[fishingAimTarget(run)]
          if (fish && !fish.visitor && (stage === 2 ? fish.kind === 'puffer' : fish.kind !== 'boot')) castFishing(run)
        }
        stepFishing(run, 20)
      }
      if (run.phase === 'done' && pondStars(run) > 0) times.push(run.elapsed / 1000)
      else failures++
    }
    expect(failures, `stage ${stage} failures`).toBe(0)
    expect(times).toHaveLength(36)
    times.sort((a, b) => a - b)
    console.info(`stage ${stage}: success ${times.length}/36, failed ${failures}, median ${(times[17] + times[18]) / 2}s, range ${times[0]}–${times.at(-1)}s`)
  }
})
