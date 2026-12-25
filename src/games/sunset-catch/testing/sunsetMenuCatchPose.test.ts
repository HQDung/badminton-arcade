import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { makeFishingRun } from '../gameplay/fishing'
import { castFishing } from '../gameplay/fishing.hot'
import { landscapePanelCopy } from '../i18n/fishingI18n'
import { rodPassiveInfo } from '../gameplay/fishingRods'
import {
  anglerV7Pose,
  catchBodyBob,
  catchFishAngleDeg,
  catchLowerOffset,
  catchPoseDurationMs,
  catchPoseElapsed,
  catchPoseReducedMs,
} from '../rendering/art/fishingArt.hot'

describe('Landscape right-side menu copy & rod info', () => {
  it('provides concise VI and EN strings for the right-side panel', () => {
    const vi = landscapePanelCopy('vi')
    const en = landscapePanelCopy('en')
    expect(vi.goalLabel).toBe('Mục tiêu')
    expect(vi.emptySlot).toBe('Ô trống')
    expect(vi.slotReady).toBe('Sẵn sàng')
    expect(en.goalLabel).toBe('Goal')
    expect(en.emptySlot).toBe('Empty slot')
    expect(en.slotReady).toBe('Ready')
    expect(rodPassiveInfo(0, 'vi').summary.length).toBeGreaterThan(0)
    expect(rodPassiveInfo(0, 'en').summary.length).toBeGreaterThan(0)
  })
})

describe('Angler v7 catch pose (pose 5 v2)', () => {
  it('matches the exact v2 fish wobble keyframes (0/-5/+2/-2/0) and zeroes under reduced motion', () => {
    expect(catchFishAngleDeg(0)).toBeCloseTo(0)
    expect(catchFishAngleDeg(100)).toBeCloseTo(-5)
    expect(catchFishAngleDeg(240)).toBeCloseTo(2)
    expect(catchFishAngleDeg(420)).toBeCloseTo(-2)
    expect(catchFishAngleDeg(640)).toBeCloseTo(0)
    expect(catchFishAngleDeg(900)).toBeCloseTo(0)
    for (const t of [0, 100, 240, 420, 640]) {
      expect(catchFishAngleDeg(t, true)).toBe(0)
    }
  })

  it('bobs <= 2 units during 0-120ms and lowers smoothly during 900-1050ms', () => {
    expect(catchBodyBob(60)).toBeLessThanOrEqual(2)
    expect(catchBodyBob(60)).toBeGreaterThan(0)
    expect(catchBodyBob(150)).toBe(0)
    expect(catchBodyBob(60, true)).toBe(0)
    expect(catchLowerOffset(800)).toBe(0)
    expect(catchLowerOffset(975)).toBeGreaterThan(0)
    expect(catchLowerOffset(1050)).toBeCloseTo(10)
    expect(catchLowerOffset(1050, true)).toBe(0)
  })

  it('keeps pose 5 within 1050ms (650ms reduced) and interrupts immediately on a new cast', () => {
    const run = makeFishingRun(42)
    run.phase = 'aim'
    run.feedback = 'minnow'
    run.awarded = 10
    run.lastCatchCredited = true
    run.feedbackAt = 1000
    run.motion = 1500
    expect(catchPoseElapsed(run, false)).toBe(500)
    expect(anglerV7Pose(run, false)).toBe(5)
    expect(anglerV7Pose(run, true)).toBe(5)

    run.motion = 1000 + catchPoseReducedMs
    expect(anglerV7Pose(run, true)).toBe(0)
    expect(anglerV7Pose(run, false)).toBe(5)

    run.motion = 1000 + catchPoseDurationMs
    expect(anglerV7Pose(run, false)).toBe(0)

    // Practice catch also keeps pose 5 when lastCatchCredited is true
    run.feedback = 'practice'
    run.awarded = 0
    run.motion = 1200
    expect(catchPoseElapsed(run, false)).toBe(200)
    expect(anglerV7Pose(run, false)).toBe(5)

    // Immediate interrupt on cast start resets awarded and blocks pose 5
    expect(castFishing(run)).toBe(true)
    expect(run.awarded).toBe(0)
    expect(catchPoseElapsed(run, false)).toBe(-1)
    expect(anglerV7Pose(run, false)).toBe(0)
  })

  it('blocks pose 5 after catching a fish and then missing or recalling', () => {
    const run = makeFishingRun(42)
    run.phase = 'aim'
    run.feedback = 'gold'
    run.awarded = 120
    run.lastCatchCredited = true
    run.feedbackAt = 1000
    run.motion = 1200
    expect(anglerV7Pose(run, false)).toBe(5)

    // Simulate new cast + miss / recall / escaped / bomb / splash
    expect(castFishing(run)).toBe(true)
    expect(run.awarded).toBe(0)
    for (const bad of ['miss', 'splash', 'escaped', 'bomb', 'boot'] as const) {
      run.phase = 'aim'
      run.feedback = bad
      run.feedbackAt = 1300
      run.motion = 1400
      run.awarded = 0
      expect(catchPoseElapsed(run, false)).toBe(-1)
      expect(anglerV7Pose(run, false)).not.toBe(5)
    }
    run.feedback = 'miss'
    expect(anglerV7Pose(run, false)).toBe(4)
  })

  it('does not raise arm (pose 5) on boss celebrate or done+bossLanded phases', () => {
    const run = makeFishingRun(42)
    run.stage = 10
    run.bossLanded = true
    run.lastCatchCredited = true
    run.awarded = 300
    run.feedback = 'whale'
    run.feedbackAt = 1000
    run.motion = 1200

    for (const phase of ['celebrate', 'done'] as const) {
      run.phase = phase
      for (const reduced of [false, true]) {
        expect(catchPoseElapsed(run, reduced)).toBe(-1)
        expect(anglerV7Pose(run, reduced)).toBe(0)
      }
    }
  })

  it('uses crispEdges L-arm behind body, front arm at x=242, no loose finger rect, and happy ^ eye', async () => {
    const empty = await readFile(new URL('../../../assets/fishing/voxel/angler-v7-catch-empty.svg', import.meta.url), 'utf8')
    const fallback = await readFile(new URL('../../../assets/fishing/voxel/angler-v7-6-0.svg', import.meta.url), 'utf8')
    const front = await readFile(new URL('../../../assets/fishing/voxel/angler-v7-6-1.svg', import.meta.url), 'utf8')
    for (const svg of [empty, fallback]) {
      expect(svg).toContain('id="arm-lift"')
      expect(svg).toContain('M224 90H219L209 80H203V86H209L218 98H224Z')
      expect(svg).not.toContain('linejoin="bevel"')
      expect(svg).not.toContain('M196 72h3v4h-3z')
      expect(svg).toContain('fill="#167078"')
      expect(svg).toContain('M244 79')
      expect(svg).toContain('#f57968')
    }
    expect(empty).not.toContain('fill="#82e5cf"')
    expect(fallback).toContain('fill="#82e5cf"')
    expect(front).toContain('x="242" y="94" width="14" height="9"')
    expect(front).toContain('x="260" y="89" width="9" height="9"')
    expect(front).not.toContain('M222 91')
  })

  it('keeps rod summary outside .catch-rod-locked and restores 640:520 left-aligned landscape grid', async () => {
    const tsx = await readFile(new URL('../ui/SunsetCatch.tsx', import.meta.url), 'utf8')
    const css = await readFile(new URL('../ui/fishing.css', import.meta.url), 'utf8')
    const art = await readFile(new URL('../rendering/art/fishingArt.hot.ts', import.meta.url), 'utf8')
    expect(tsx).toContain('</div>}\n    {useSidePanel && <small className="catch-rod-summary">{rodMeta.summary}</small>}')
    // sceneNode must stay mounted outside the widePlay/useSidePanel ternary so Pause -> Continue never recreates the canvas
    expect(tsx).toMatch(/role="dialog"[^>]*>\s*\{sceneNode\}\s*\{widePlay \?/)
    expect(tsx).toContain('(orientation: landscape) and (min-width: 1024px)')
    expect(tsx).toContain("const widePlay = Boolean(largeLayout && screenName === 'play')")
    expect(tsx).toContain('catch-modal-box')
    expect(tsx).toContain('hideHome={Boolean(wideModalOpen && resting && !isEndless)}')
    expect(tsx).toContain('showHomeInPause={wideModalOpen}')
    expect(tsx).toContain('[view.phase, view.practice, resting, screen, collection]')
    expect(tsx).toContain('className="catch-side-scroll-inner"')
    expect(tsx).toContain('className="catch-home-side-panel"')
    expect(css).toContain('min(calc((100dvh - 16px) * 640 / 520), calc(100% - 224px)) minmax(208px, 1fr)')
    expect(css).toContain('min(calc((100dvh - 32px) * 640 / 520), calc(100% - 320px)) minmax(280px, 440px)')
    expect(css).toContain('height: auto; min-height: 44px; overflow: visible; white-space: normal;')
    expect(css).toContain('@media (orientation: landscape) and (min-width: 1024px)')
    expect(css).not.toContain('(min-aspect-ratio: 8/5)')
    expect(css).toContain('.fishing[data-layout="wide"][data-screen="play"]')
    expect(css).toContain('height: 100dvh;')
    expect(css).toContain('.catch-modal-box')
    expect(css).not.toContain('.fishing[data-layout="wide"][data-adventure-play="true"][data-side-panel="true"]')
    expect(css).toContain('.catch-side-scroll-inner')
    expect(css).toContain('.catch-home-side-panel')
    expect(css).toContain('.pond-regions { width: min(100%, 600px)')
    expect(art).toContain('paintLayeredShoreDepth')
  })

  it('translates Daily, Arcade, Rods, and Weather strings into Vietnamese while preserving EN', async () => {
    const { objectives, readJournal } = await import('../gameplay/fishingJournal')
    const { nextRod } = await import('../gameplay/fishingRods')
    const { sunsetText } = await import('../i18n/sunsetLocale')
    const j = readJournal()
    const dailyVi = objectives(j, 20000, undefined, 'vi')
    expect(dailyVi[0].text).toMatch(/^Cá /)
    expect(dailyVi[2].text).toMatch(/^Điểm /)
    const seaVi = objectives(j, 20000, 'sea', 'vi')
    expect(seaVi.map(t => t.text)).toEqual(['Cá nóc 0/1', 'Điểm 0/500', 'Liên tiếp 0/5'])
    expect(objectives(j, 20000, 'sea', 'en').map(t => t.text)).toEqual(['Pufferfish 0/1', 'Points 0/500', 'In a row 0/5'])
    expect(nextRod([], 0, 'vi')).toBe('Big Crane · 0/1 màn thưởng · Màn 4')
    expect(nextRod([], 0, 'en')).toBe('Big Crane · 0/1 reward stages · Stage 4')
    expect(sunsetText('Tailwind', 'vi')).toBe('Gió thuận')
    expect(sunsetText('Lotus Pond', 'vi')).toBe('Ao sen')
  })
})
