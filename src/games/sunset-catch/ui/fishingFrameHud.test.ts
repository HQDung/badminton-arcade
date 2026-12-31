// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeFishingRun, pondRun } from '../gameplay/fishing'
import * as prompt from '../gameplay/fishingPrompt'
import { fishingFrameHud, hud } from './fishingHudState'

afterEach(() => { vi.restoreAllMocks(); document.documentElement.lang = 'en' })

describe('fishing frame HUD', () => {
  it('matches the former two-snapshot frame while creating only one', () => {
    const run = pondRun(42, { motor: false, album: 0 }, 1)
    const spy = vi.spyOn(prompt, 'adventureHudSnapshot')
    const oldDom = prompt.adventureHudSnapshot(run, 'en')
    const oldView = hud(run)
    expect(spy).toHaveBeenCalledTimes(2)
    spy.mockClear()
    const sync = vi.fn()
    const next = fishingFrameHud(run, sync)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(sync).toHaveBeenCalledWith(oldDom)
    expect(next).toEqual(oldView)
  })

  it.each(['en', 'vi'] as const)('creates one shared adventure snapshot in %s and leaves earlier snapshots unchanged', lang => {
    document.documentElement.lang = lang
    const run = pondRun(42, { motor: false, album: 0 }, 2)
    const expected = hud(run)
    const spy = vi.spyOn(prompt, 'adventureHudSnapshot')
    const sync = vi.fn()
    const first = fishingFrameHud(run, sync)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(first).toEqual(expected)
    expect(sync).toHaveBeenCalledWith(first.adv)
    expect(sync.mock.calls[0][0]).toBe(first.adv)
    const saved = structuredClone(first)
    run.motion += 1000
    run.score += 5
    const next = fishingFrameHud(run, sync)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(next).toEqual(hud(run))
    expect(first).toEqual(saved)
  })

  it('does not create or sync an adventure snapshot for Arcade', () => {
    const run = makeFishingRun(42)
    const spy = vi.spyOn(prompt, 'adventureHudSnapshot')
    const sync = vi.fn()
    expect(fishingFrameHud(run, sync).adv).toBeNull()
    expect(spy).not.toHaveBeenCalled()
    expect(sync).not.toHaveBeenCalled()
  })

  it('updates independently across feedback, pause-like unchanged frames, retry and Endless', () => {
    const run = pondRun(42, { motor: false, album: 0 }, 2)
    const sync = vi.fn()
    const first = fishingFrameHud(run, sync)
    expect(fishingFrameHud(run, sync)).toEqual(first)
    run.feedback = 'miss'
    run.missReason = 'early'
    run.feedbackAt = run.motion
    expect(fishingFrameHud(run, sync).adv?.action).not.toBe(first.adv?.action)
    const retry = pondRun(42, { motor: false, album: 0 }, 2)
    expect(fishingFrameHud(retry, sync)).toEqual(first)
    retry.endless = true
    const endless = fishingFrameHud(retry, sync)
    expect(endless).toEqual(hud(retry))
    expect(sync.mock.lastCall?.[0]).toBe(endless.adv)
  })
})
