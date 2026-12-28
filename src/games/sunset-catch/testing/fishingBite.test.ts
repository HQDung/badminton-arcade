import { expect, it } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import { castFishing, rodX, stepFishingFrame } from '../gameplay/fishing.hot'
function hooked(boss = false) {
  const run = boss ? pondRun(42, { motor: false, album: 0 }, 4) : makeFishingRun(42)
  run.fish = [{ kind: boss ? 'grouper' : 'minnow', x: rodX, y: 170, span: 0, offset: 0, speed: 0, direction: 1, readyAt: 0 }]
  run.angle = 0
  castFishing(run)
  for (let i = 0; i < 1000 && !run.caught; i++) stepFishingFrame(run, 1)
  expect(run.caught).toBeTruthy()
  return run
}
it('freezes both clocks for exactly 70/110 real milliseconds, preserving fractional remainder and held input', () => {
  for (const boss of [false, true]) {
    const run = hooked(boss)
    run.endless = true
    const motion = run.motion, elapsed = run.elapsed, fish = run.caught
    const left = run.biteStopMs!
    expect(left).toBeGreaterThan((boss ? 110 : 70) - 1)
    expect(left).toBeLessThanOrEqual(boss ? 110 : 70)
    run.held = true
    stepFishingFrame(run, left - .25)
    expect(run.motion).toBe(motion)
    expect(run.elapsed).toBe(elapsed)
    expect(run.held).toBe(true)
    // Pausing means no frame advancement; resuming with zero delta preserves the freeze.
    stepFishingFrame(run, 0)
    expect(run.biteStopMs).toBeCloseTo(.25)
    stepFishingFrame(run, .25)
    expect(run.motion).toBe(motion)
    stepFishingFrame(run, 30)
    expect(run.motion).toBeGreaterThan(motion)
    expect(run.elapsed).toBeGreaterThan(elapsed)
    expect(run.caught).toBe(fish)
    expect(run.biteStopMs).toBe(0)
  }
})
it('keeps excess real delta and bypasses freezing for reduced motion', () => {
  const a = hooked(), b = hooked()
  const freeze = a.biteStopMs!
  stepFishingFrame(a, freeze + 40)
  stepFishingFrame(b, freeze)
  stepFishingFrame(b, 40)
  expect(a.motion).toBeCloseTo(b.motion)
  expect(a.elapsed).toBeCloseTo(b.elapsed)
  const reduced = hooked()
  const before = reduced.motion
  stepFishingFrame(reduced, 30, true)
  expect(reduced.motion).toBeGreaterThan(before)
  expect(reduced.biteStopMs).toBe(0)
})

it('retains release input during boss hitstop without replaying the bite', () => {
  const run = hooked(true)
  const at = run.hookedAt
  const fish = run.caught
  run.held = true
  stepFishingFrame(run, 20)
  run.held = false
  run.releasedAt = run.motion
  stepFishingFrame(run, run.biteStopMs!)
  expect(run.held).toBe(false)
  expect(run.hookedAt).toBe(at)
  expect(run.caught).toBe(fish)
  stepFishingFrame(run, 1)
  expect(run.biteFlash).toBe(false)
  expect(run.biteStopMs).toBe(0)
})
