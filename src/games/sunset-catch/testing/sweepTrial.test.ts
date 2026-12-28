import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import { castFishing, fightCycle, fishingFramePace, skipKoiPractice, stepFishing, stepFishingFrame } from '../gameplay/fishing.hot'
import { sweepHookDepth } from '../ui/SweepWater'
import { sweepTrialCopy } from '../i18n/fishingI18n'
import { newSweepTrial, stepSweep, sweepAction, sweepDuration, toggleSweepPause } from '../modes/pond/sweepTrial'

const progress = { motor: false, album: 0 }

describe('offline practice', () => {
  it('slows only the practice opportunity after two misses with reduced motion enabled', () => {
    const run = pondRun(42, progress, 1)
    run.practice = true
    run.fish = []
    for (const pace of [1, 1, .65]) {
      expect(fishingFramePace(run)).toBe(pace)
      expect(castFishing(run)).toBe(true)
      stepFishingFrame(run, 2_500, true)
      expect(run.phase).toBe('aim')
      expect(run.elapsed).toBe(0)
      expect(run.score).toBe(0)
    }
    expect(run.practiceMisses).toBe(3)
    expect(fishingFramePace(run)).toBe(1)
  })

  it('skips Koi practice without awarding a clean beat or shortening the live allowance', () => {
    const run = pondRun(10, progress, 4)
    const koi = run.fish[0]
    koi.offset = koi.speed = 0
    run.fish = [koi]
    castFishing(run)
    stepFishing(run, 1000)
    stepFishing(run, run.beatAt - run.motion + fightCycle(run))
    expect(run.koiPractice).toBe(true)
    const elapsed = run.elapsed
    skipKoiPractice(run)
    expect(run.koiPractice).toBe(false)
    expect(run.limit).toBe(28_000)
    expect(run.elapsed).toBe(elapsed)
    expect(run.cleanBeats).toBe(0)
  })
})

describe('25-second sweep trial', () => {
  const started = () => sweepAction(newSweepTrial())
  const reelAt = (castAt: number, duration: number) => sweepAction(stepSweep(sweepAction(stepSweep(started(), castAt)), duration))

  it('supports a safe shallow catch, a deep sweep of three, and an obstacle that keeps the base catch', () => {
    expect(reelAt(0, 390)).toMatchObject({ fish: 0, missed: 'shallow', preview: false })
    const shallow = reelAt(1_200, 400)
    expect(shallow).toMatchObject({ fish: 1, blocked: false })
    expect(sweepAction(stepSweep(sweepAction(shallow), 390)).fish).toBe(1)
    expect(reelAt(500, 1_100)).toMatchObject({ fish: 3, blocked: false })
    expect(reelAt(350, 1_100)).toMatchObject({ fish: 1, blocked: true, missed: 'deep' })
  })

  it('draws the hook at progressively deeper positions and freezes it during pause', () => {
    const cast = sweepAction(started())
    const shallow = stepSweep(cast, 390)
    const descending = stepSweep(shallow, 300)
    const paused = toggleSweepPause(descending)
    const deep = stepSweep(descending, 310)
    expect(sweepHookDepth(cast)).toBeLessThan(sweepHookDepth(shallow))
    expect(sweepHookDepth(shallow)).toBeLessThan(sweepHookDepth(descending))
    expect(sweepHookDepth(stepSweep(paused, 500))).toBe(sweepHookDepth(descending))
    expect(sweepHookDepth(deep)).toBeGreaterThan(sweepHookDepth(descending))
    expect(sweepHookDepth(stepSweep(deep, 500))).toBe(sweepHookDepth(deep))
  })

  it('pauses the round and cast together, ends at 25 seconds, and retries from a clean state', () => {
    const cast = sweepAction(started())
    const paused = toggleSweepPause(stepSweep(cast, 400))
    expect(stepSweep(paused, sweepDuration)).toBe(paused)
    expect(sweepAction(paused)).toBe(paused)
    const end = stepSweep(toggleSweepPause(paused), sweepDuration)
    expect(end).toMatchObject({ status: 'done', time: sweepDuration, castAt: null })
    expect(sweepAction(end)).toBe(end)
    expect(newSweepTrial()).toEqual({ duration: sweepDuration, phaseOffset: 0, status: 'ready', time: 0, castAt: null, fish: 0, missed: null, blocked: false, preview: true })
  })

  it('names retry, exit, and the missed layer in both locales', () => {
    expect(sweepTrialCopy('en')).toMatchObject({ retry: 'Retry', exit: 'Exit', deep: 'Deep layer' })
    expect(sweepTrialCopy('vi')).toMatchObject({ retry: 'Thử lại', exit: 'Thoát', deep: 'Tầng sâu' })
  })
})
