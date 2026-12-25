import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import {
  active,
  bellPulseMs,
  current,
  hasLuredFish,
  isBellStage,
  isFlagStage,
  isKnotStage,
  isLensStage,
  isSinkerStage,
  missionSide,
  recordCatch,
  useTool,
  wave,
} from '../modes/voyage/voyage.hot'
import { stepFishing } from '../gameplay/fishing.hot'

const fresh = { motor: false, album: 0 }

describe('Slice 3: Remaining tool helpers and state', () => {
  it.each([18, 70])('tracks bell pulse and lured fish on stage %i', stage => {
    expect(isBellStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const bell = run.fish.find(f => f.tool === 'bell')!
    expect(hasLuredFish(run)).toBe(false)

    v.warnToolAt = 100
    run.motion = 250
    useTool(run, bell)
    expect(v.bellPulseAt).toBe(250)
    expect(v.bellPulseX).toBe(bell.x)
    expect(v.bellPulseY).toBe(bell.y)
    expect(v.warnToolAt).toBeUndefined()
    expect(hasLuredFish(run)).toBe(true)
    expect(bellPulseMs).toBe(550)
  })

  it.each([22, 90, 118])('activates lens and clears warnToolAt on stage %i', stage => {
    expect(isLensStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const lens = run.fish.find(f => f.tool === 'lens')!
    v.warnToolAt = 80
    run.motion = 200
    useTool(run, lens)
    expect(active(v, run.motion)).toBe(true)
    expect(v.warnToolAt).toBeUndefined()
  })

  it('activates knot guard and clears warnToolAt on stage 34', () => {
    expect(isKnotStage(34)).toBe(true)
    const run = pondRun(42, fresh, 34)
    const v = run.voyage!
    const knot = run.fish.find(f => f.tool === 'knot')!
    v.warnToolAt = 50
    run.motion = 150
    useTool(run, knot)
    expect(v.charges).toBeGreaterThan(0)
    expect(v.warnToolAt).toBeUndefined()
  })

  it.each([42, 98])('activates sinker charges and clears warnToolAt on stage %i', stage => {
    expect(isSinkerStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const sinker = run.fish.find(f => f.tool === 'sinker')!
    v.warnToolAt = 60
    run.motion = 180
    useTool(run, sinker)
    expect(v.charges).toBeGreaterThan(0)
    expect(v.warnToolAt).toBeUndefined()
  })

  it.each([54, 114])('activates flag charges and clears warnToolAt on stage %i', stage => {
    expect(isFlagStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const v = run.voyage!
    const flag = run.fish.find(f => f.tool === 'flag')!
    v.warnToolAt = 70
    run.motion = 210
    useTool(run, flag)
    expect(v.charges).toBeGreaterThan(0)
    expect(v.warnToolAt).toBeUndefined()
  })

  it('sets warnToolAt when landing an uncredited fish before activating bell/lens/knot/sinker/flag', () => {
    for (const stage of [18, 22, 34, 42, 54]) {
      const run = pondRun(42, fresh, stage)
      const target = run.fish.find(f => Boolean(f.species) && !f.tool)!
      run.phase = 'reel'
      run.caught = target
      run.distance = 0
      run.hookX = 320
      run.hookY = 100
      run.voyage!.contact = run.motion
      stepFishing(run, 16)
      expect(run.lastCatchCredited).toBe(false)
      expect(run.voyage!.warnToolAt).toBe(run.motion)
    }
  })
})

describe('Slice 3: Special stage state & split counters (35, 71, 75, 79, 87, 98)', () => {
  it('opens and closes flash window on stage 35', () => {
    const run = pondRun(42, fresh, 35)
    const f = run.fish.find(x => Boolean(x.species))!
    expect(missionSide(run, f, 200, f.x)).toBe(1)
    expect(missionSide(run, f, 2000, f.x)).toBe(0)
    run.voyage!.lastFlash = 0
    expect(missionSide(run, f, 200, f.x)).toBe(0)
    expect(missionSide(run, f, 3200, f.x)).toBe(1)
  })

  it('alternates left and right sides on stage 71', () => {
    const run = pondRun(42, fresh, 71)
    const f = run.fish.find(x => Boolean(x.species))!
    run.voyage!.side = 0
    expect(missionSide(run, f, 0, 120)).toBe(1)
    expect(missionSide(run, f, 0, 520)).toBe(2)
    run.voyage!.side = 1
    expect(missionSide(run, f, 0, 120)).toBe(0)
    expect(missionSide(run, f, 0, 520)).toBe(2)
  })

  it('rotates moon holder every 4s on stage 75', () => {
    const run = pondRun(42, fresh, 75)
    expect(missionSide(run, run.fish[0], 500, run.fish[0].x)).toBe(1)
    expect(missionSide(run, run.fish[1], 500, run.fish[1].x)).toBe(0)
    expect(missionSide(run, run.fish[1], 4500, run.fish[1].x)).toBe(1)
  })

  it('distinguishes first and second targets on stage 79', () => {
    const run = pondRun(42, fresh, 79)
    const v = run.voyage!
    const [a, b] = run.fish.filter(x => Boolean(x.species))
    v.marked = a
    v.nextMarked = b
    expect(missionSide(run, a, 0, a.x)).toBe(1)
    expect(missionSide(run, b, 0, b.x)).toBe(0)
  })

  it('tracks left and right tide quotas on stage 87', () => {
    const run = pondRun(42, fresh, 87)
    const v = run.voyage!
    const f = run.fish.find(x => Boolean(x.species))!
    const tRight = 2500 // sin(2500/1600) > 0.12
    const tLeft = 9500  // sin(9500/2400) < -0.12
    expect(current(87, tRight)).toBeGreaterThan(0.12)
    expect(current(87, tLeft)).toBeLessThan(-0.12)
    expect(missionSide(run, f, tLeft, f.x)).toBe(1)
    expect(missionSide(run, f, tRight, f.x)).toBe(2)
    v.side = 2
    v.progress = 2
    expect(missionSide(run, f, tLeft, f.x)).toBe(0)
    expect(missionSide(run, f, tRight, f.x)).toBe(2)
  })

  it('tracks rising and falling wave quotas on stage 98', () => {
    const run = pondRun(42, fresh, 98)
    const v = run.voyage!
    const f = run.fish.find(x => Boolean(x.species))!
    const sinker = run.fish.find(x => x.tool === 'sinker')!
    useTool(run, sinker)
    const base = (3000 - (f.offset * 373) % 3000) % 3000
    expect(wave(f, base + 200)).toBeLessThan(750)
    expect(missionSide(run, f, base + 200, f.x)).toBe(1)
    expect(missionSide(run, f, base + 1000, f.x)).toBe(2)
    v.pending = 1
    recordCatch(run, f)
    expect(v.side).toBe(1)
    expect(v.progress).toBe(1)
  })
})
