import { describe, expect, it } from 'vitest'
import { expectCleanRobot, reportSummary } from '../../../robot'
import { makeFishingRun } from '../gameplay/fishing'
import { castFishing, fishingFightCue, stepFishingFrame, type CatchKind } from '../gameplay/fishing.hot'
import {
  fightPatterns, fishingSetups, probeFight, robotFrameMs, runFishingRobot, setupKey, sweepFishing,
  type FightPattern,
} from './robotFishing'

// One shared sweep: several hundred casts over every spot and rod, then the
// fight input patterns on every giant. Both suites below read the same result.
const sweep = sweepFishing()

describe('robot fishing: the whole loop, several hundred casts', () => {
  it('casts, bites, reels, lands or misses and recovers without a single finding', () => {
    expectCleanRobot(sweep.report)
  }, 120_000)

  it('covers every spot and rod the Pond menu offers', () => {
    const keys = Object.keys(sweep.stats.bySetup)
    expect(keys).toHaveLength(fishingSetups.length)
    for (const setup of fishingSetups) expect(sweep.stats.bySetup[setupKey(setup)]).toBeGreaterThan(0)
    // Several hundred casts, every one of them resolving to a catch or a miss.
    expect(sweep.stats.casts).toBeGreaterThan(300)
    expect(sweep.report.trials).toBe(sweep.stats.casts)
    expect(sweep.stats.landed).toBeGreaterThan(0)
    expect(sweep.stats.misses).toBeGreaterThan(0)
    expect(sweep.stats.junk).toBeGreaterThan(0)
  }, 120_000)

  it('opens a catch popup for the catches and closes it again', () => {
    expect(sweep.stats.popups).toBeGreaterThan(0)
  })

  it('lands the first fish inside the first three casts of a fresh trip everywhere', () => {
    for (const setup of fishingSetups) {
      expect(sweep.stats.firstCatch[setupKey(setup)]).toBeGreaterThan(0)
      expect(sweep.stats.firstCatch[setupKey(setup)]).toBeLessThanOrEqual(3)
    }
  })

  it('is fast enough for CI', () => {
    // The sweep is the whole robot; keep it far below the 60 s budget.
    expect(sweep.report.elapsedMs).toBeLessThan(20_000)
    console.log(reportSummary(sweep.report),
      `casts ${sweep.stats.casts}, landed ${sweep.stats.landed}, junk ${sweep.stats.junk},`,
      `misses ${sweep.stats.misses}, fights ${sweep.stats.fights}, popups ${sweep.stats.popups}`)
  })
})

describe('robot fishing: the reel meter', () => {
  const giantKinds: readonly CatchKind[] = ['grouper', 'balloon', 'tuna', 'shark', 'whale']

  it('lets a competent hold-and-release land every giant on every rod', () => {
    for (const setup of fishingSetups) {
      for (const kind of giantKinds) {
        const probe = probeFight(setup, 11, kind, 'competent')
        expect(probe.hooked, `${setupKey(setup)} ${kind} never hooked`).toBe(true)
        expect(probe.landed, `${setupKey(setup)} ${kind} could not be landed`).toBe(true)
        expect(probe.meter).toBeGreaterThanOrEqual(0)
        expect(probe.meter).toBeLessThanOrEqual(100)
      }
    }
  })

  it('keeps the meter in 0..100 for every input combination, and a competent angler can always finish', () => {
    for (const setup of fishingSetups) {
      for (const pattern of fightPatterns) {
        const probe = probeFight(setup, 4021, 'tuna', pattern)
        expect(probe.hooked).toBe(true)
        expect(probe.meter).toBeGreaterThanOrEqual(0)
        expect(probe.meter).toBeLessThanOrEqual(100)
        // Whatever the input did, the fight is never bricked: it either ends
        // there or the next competent press/release finishes it.
        expect(probe.recovered, `${setupKey(setup)} '${pattern}' left the fight stuck`).toBe(true)
      }
    }
  })

  it('reads full at the moment a fish comes ashore', () => {
    // A landing needs both bars maxed, which is exactly the 100% meter.
    const run = makeFishingRun(11, { motor: true, album: 31 }, 'sea', 'bamboo')
    run.count.minnow = 1
    run.fish = [{ kind: 'grouper', cm: 60, readyAt: 0, x: 320, y: 205, span: 0, offset: 0, speed: 0, direction: 1 }]
    run.angle = 0
    castFishing(run)
    let sawFight = false
    for (let frame = 0; frame < 4000 && run.phase !== 'land'; frame++) {
      run.held = run.phase === 'fight' ? fishingFightCue(run) !== 'release' : run.held
      stepFishingFrame(run, robotFrameMs)
      if (run.phase === 'fight') sawFight = true
    }
    expect(sawFight).toBe(true)
    expect(run.phase).toBe('land')
    expect(run.cleanBeats).toBe(2)
    expect(run.pulled).toBeGreaterThanOrEqual(950)
  })
})

describe('robot fishing: recovery and fail states', () => {
  it('returns to a castable aim after a lost lure, with or without a held finger', () => {
    for (const held of [true, false]) {
      const run = makeFishingRun(11, { motor: false, album: 0 }, 'sea', 'bamboo')
      run.count.boot = 2 // the second boot is the octopus that starts a rescue
      run.fish = [{ kind: 'boot', cm: 20, readyAt: 0, x: 320, y: 205, span: 0, offset: 0, speed: 0, direction: 1 }]
      run.held = held
      castFishing(run)
      let frames = 0
      // The finger stays where the player left it: a held press is never
      // re-pressed, because a real pointer cannot press while it is down.
      // Re-assigning run.held here would undo the resetLine() the rescue
      // depends on and hide the hang this test exists to catch.
      while (frames < 2000 && run.phase !== 'aim' && run.phase !== 'done') {
        stepFishingFrame(run, robotFrameMs)
        frames++
      }
      expect(run.phase, `rescue never ended with held=${held} after ${frames} frames`).toBe('aim')
      expect(castFishing(run), `aim refused a cast after the rescue (held=${held})`).toBe(true)
    }
  })

  it('lets the player cast again straight after an empty cast and after the trip ends', () => {
    const run = makeFishingRun(7, { motor: true, album: 31 }, 'night', 'precision')
    run.fish = [] // nothing to hook: this cast can only miss
    castFishing(run)
    let frames = 0
    while (frames < 2000 && run.phase !== 'aim' && run.phase !== 'done') {
      stepFishingFrame(run, robotFrameMs)
      frames++
    }
    expect(run.phase).toBe('aim')
    expect(run.missReason === null || run.statMisses >= 0).toBe(true)
    expect(castFishing(run)).toBe(true)

    run.elapsed = run.limit
    stepFishingFrame(run, robotFrameMs)
    expect(run.phase).toBe('done')
    const retry = makeFishingRun(run.seed, run.festival, 'night', 'precision')
    expect(castFishing(retry)).toBe(true)
  })

  it('never leaves the popup pool waiting on a catch', () => {
    // Every popup the sweep opened came back after its 900 ms window, which is
    // what lets the next catch through: see the sweep-level 'popup-never-closes'
    // finding, which stayed at zero across the whole run.
    const findings = sweep.report.findings.filter(f => f.kind.startsWith('popup'))
    expect(findings).toEqual([])
  })
})

describe('robot fishing: the shared harness', () => {
  it('reports in the shared shape', () => {
    expect(sweep.report.robot).toBe('fishing')
    expect(Array.isArray(sweep.report.findings)).toBe(true)
    expect(typeof sweep.report.elapsedMs).toBe('number')
    expect(sweep.report.findings).toEqual([])
  })

  it('survives a tiny sweep so the harness itself is exercised', () => {
    const small = runFishingRobot({
      setups: [fishingSetups[0]],
      seeds: [11],
      castsPerTrip: 2,
      patternFrames: 120,
    })
    expect(small.trials).toBeGreaterThan(0)
    expectCleanRobot(small)
  })
})

// Keeps the pattern list honest if someone edits it without wiring the fight.
const allPatterns: readonly FightPattern[] = ['competent', 'inverted', 'hold', 'mash', 'idle']
it('drives every declared fight pattern', () => {
  expect([...fightPatterns].sort()).toEqual([...allPatterns].sort())
})
