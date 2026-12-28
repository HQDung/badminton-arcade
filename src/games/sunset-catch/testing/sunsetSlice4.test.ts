import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
const fresh = { motor: false, album: 0 }
import { stepFishing } from '../gameplay/fishing.hot'
import { bellStageX, current, isBellStage, openTarget, toolDuration, useTool } from '../modes/voyage/voyage.hot'
import { viStages } from '../i18n/viStages'
import { pondStages } from '../modes/pond/pond.hot'

describe('User feedback pass (bell 18/70, stage 54, stage 87, rain channel 33-36)', () => {
  it('keeps unlured fish inside the roots on bell stages 18 and 70', () => {
    for (const [stage, minAbs] of [[18, 157], [70, 166]] as const) {
      expect(isBellStage(stage)).toBe(true)
      const run = pondRun(7, fresh, stage)
      stepFishing(run, 100)
      for (const f of run.fish) {
        if (!f.species) continue
        expect(Math.abs(f.x - 320)).toBeGreaterThanOrEqual(minAbs)
      }
      // Verify bell lure moves fish smoothly into open water (|x - 320| < 120)
      const bell = run.fish.find(f => f.tool === 'bell')!
      expect(bell).toBeTruthy()
      useTool(run, bell)
      const lured = run.fish.filter(f => f.species && (f.luredUntil ?? 0) > run.motion)
      expect(lured.length).toBeGreaterThan(0)
      stepFishing(run, 500)
      for (const f of lured) {
        expect(Math.abs(f.x - 320)).toBeLessThan(120)
        expect(openTarget(run, f, run.motion, f.x)).toBe(true)
      }
    }
  })

  it('smoothly retreats fish back into the roots after lure expires', () => {
    const run = pondRun(3, fresh, 70)
    const fish = run.fish.find(f => f.species)!
    const dur = toolDuration(run, 'bell')
    const baseX = 320 + fish.span * 0.5
    fish.luredUntil = 5000
    const rootPos = bellStageX(70, fish, baseX, 1000, dur)
    const openPos = bellStageX(70, fish, baseX, 5000 - 100, dur)
    const midRetreat = bellStageX(70, fish, baseX, 5260, dur)
    const afterRetreat = bellStageX(70, fish, baseX, 6000, dur)
    expect(Math.abs(rootPos - 320)).toBeGreaterThanOrEqual(166)
    expect(Math.abs(openPos - 320)).toBeLessThan(120)
    expect(Math.abs(midRetreat - 320)).toBeGreaterThan(Math.abs(openPos - 320))
    expect(Math.abs(midRetreat - 320)).toBeLessThan(Math.abs(rootPos - 320))
    expect(afterRetreat).toBeCloseTo(rootPos, 5)
  })

  it('does not restrict non-bell stages 17 and 69', () => {
    expect(isBellStage(17)).toBe(false)
    expect(isBellStage(69)).toBe(false)
    const run17 = pondRun(11, fresh, 17)
    const run69 = pondRun(11, fresh, 69)
    let sawCenter17 = false
    let sawCenter69 = false
    for (let i = 0; i < 60; i++) {
      stepFishing(run17, 120)
      stepFishing(run69, 120)
      if (run17.fish.some(f => f.species && Math.abs(f.x - 320) < 120)) sawCenter17 = true
      if (run69.fish.some(f => f.species && Math.abs(f.x - 320) < 120)) sawCenter69 = true
    }
    expect(sawCenter17).toBe(true)
    expect(sawCenter69).toBe(true)
  })

  it('updates stage 54 Vietnamese tip while keeping EN tip intact', () => {
    const enTip = pondStages[53].tip!
    expect(enTip).toBe('Hook + Wind Flag · See two landing forecasts')
    expect(viStages[enTip]).toBe('Móc Cờ gió, ngắm đón cá chuồn tại điểm đáp vàng')
  })

  it('slows stage 87 current cycle to sin(t / 2400)', () => {
    for (const t of [0, 800, 2400 * Math.PI / 2, 2400 * Math.PI, 12000]) {
      expect(current(87, t)).toBeCloseTo(Math.sin(t / 2400), 6)
    }
    // Non-87 stage keeps sin(t / 1600)
    expect(current(85, 1600 * Math.PI / 2)).toBeCloseTo(1, 6)
  })
})
