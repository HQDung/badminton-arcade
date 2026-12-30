import { readFileSync } from 'node:fs'
import { createElement, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import { castFishing, fightCycle, fishingFightCue, rodX, stealMs, stepFishing, type Fish } from '../gameplay/fishing.hot'
import { fishingCopy, endlessCopy, landscapePanelCopy } from '../i18n/fishingI18n'
import { hud, pickLossTip } from '../ui/fishingHudState'
import { FishingHud } from '../ui/FishingHud'
import { pondStages } from '../modes/pond/pond.hot'
import { powerAvailable } from '../gameplay/fishingPowers.hot'
import { adventureHudSnapshot, formatStage30CatchMessage, formatStagePinBadge, resolveAdventureMissionDisplay, syncAdventureCommandDom, type AdventureCommandDomRefs } from '../gameplay/fishingPrompt'
import { recall, tugGoal } from '../modes/pond/pond.hot'
import { speciesList } from '../gameplay/fishingJournal'
import { gear } from '../gameplay/fishingRods'
import { pinDuration, useTool } from '../modes/voyage/voyage.hot'
import { computePinPlantLayout, kelpLineSlack, pinDropMs, sampleKelpCurrent } from '../rendering/art/fishingArt.hot'

const fresh = { motor: false, album: 0 }

const staticFish = (kind: Fish['kind'], y: number, x = rodX, direction = 1, speed = 0): Fish => ({
  kind, y, x, center: x, span: 0, offset: 0, speed, direction, readyAt: 0,
})

describe('Sunset Catch P0/P1/P2 polish', () => {
  it('uses the fish drift direction before casting and brakes the foam and submerged line at pin impact', () => {
    const run = pondRun(42, fresh, 30)
    run.spot = 'pond'
    expect(run.started).toBe(false)
    expect(sampleKelpCurrent(run, false)).toEqual({ shift: 0, velocity: 1, visibility: 1 })
    expect(sampleKelpCurrent(run, true)).toEqual({ shift: 0, velocity: 0, visibility: 1 })
    const start = Math.PI * 1600
    run.motion = start
    const before = { ...sampleKelpCurrent(run, false) }
    expect(before.velocity).toBeCloseTo(-1)
    expect(kelpLineSlack(240, before.velocity)).toBeCloseTo(-18)
    useTool(run, run.fish.find(f => f.tool === 'pin')!)
    expect(sampleKelpCurrent(run, false)).toEqual(before)
    expect(sampleKelpCurrent(run, true)).toEqual({ shift: 0, velocity: 0, visibility: 0 })
    run.motion = start + 300
    const halfway = { ...sampleKelpCurrent(run, false) }
    expect(halfway.velocity).toBeCloseTo(Math.cos(run.motion / 1600) / 2)
    expect(halfway.shift).toBeLessThan(before.shift)
    expect(Math.abs(kelpLineSlack(240, halfway.velocity))).toBeLessThan(9)
    run.motion = start + 599
    expect(sampleKelpCurrent(run, false).velocity).toBeLessThan(0)
    run.motion = start + 600
    const landed = { ...sampleKelpCurrent(run, false) }
    expect(landed.velocity).toBe(0)
    expect(landed.visibility).toBe(0)
    run.motion += 900
    expect(sampleKelpCurrent(run, false)).toEqual(landed)
    expect(kelpLineSlack(240, landed.velocity)).toBe(0)
    run.motion = run.voyage!.until + 180
    expect(sampleKelpCurrent(run, false).velocity).toBeCloseTo(Math.cos(run.motion / 1600))
    expect(sampleKelpCurrent(pondRun(42, fresh, 62), false).velocity).toBeLessThan(0)
  })

  it('runs a zero-timer Stage 1 practice cast and resets cleanly into the real 35s round', () => {
    const run = pondRun(7, fresh, 1)
    run.practice = true
    const powerFish = run.fish.find(f => f.power)!
    expect(powerAvailable(run, powerFish, 10_000)).toBe(false)

    // Missing during practice keeps the clock at 0 and remains in practice mode.
    run.fish = [staticFish('minnow', 220, rodX + 180)]
    run.angle = 0
    expect(castFishing(run)).toBe(true)
    expect(recall(run)).toBe(false)
    stepFishing(run, 1500)
    expect(run).toMatchObject({ practice: true, started: false, elapsed: 0, phase: 'aim' })

    // Landing a fish completes practice and resets stats/timer for the real round.
    run.fish = [staticFish('minnow', 210, rodX)]
    run.angle = 0
    castFishing(run)
    stepFishing(run, 1200)
    expect(run).toMatchObject({
      practice: false,
      started: false,
      elapsed: 0,
      feedback: 'practice',
      phase: 'aim',
      score: 0,
      statMisses: 0,
    })
    expect(run.count.minnow).toBe(0)
  })

  it.each([
    [1, true, false],
    [1, false, false],
    [2, false, true],
  ] as const)('gates recall in stage %i (practice: %s)', (stage, practice, allowed) => {
    const run = pondRun(7, fresh, stage)
    run.practice = practice
    expect(castFishing(run)).toBe(true)
    for (const lang of ['en', 'vi'] as const) {
      const snap = adventureHudSnapshot(run, lang)
      expect(snap.canAct).toBe(allowed)
      expect(snap.ariaLabel).toBe(lang === 'vi'
        ? (allowed ? 'Chạm thu dây' : 'Đang thả…')
        : (allowed ? 'Tap to recall' : 'Casting…'))
    }
    expect(recall(run)).toBe(allowed)
    expect(run.phase).toBe(allowed ? 'reel' : 'cast')
  })

  it('classifies early, late, wide, and recalled misses while ignoring bombs', () => {
    // Recalled mid-cast in stage 2
    const recalled = pondRun(4, fresh, 2)
    castFishing(recalled)
    stepFishing(recalled, 100)
    expect(recall(recalled)).toBe(true)
    stepFishing(recalled, 300)
    expect(recalled).toMatchObject({ missReason: 'recalled', statRecalls: 1, statMisses: 0 })

    // Early: fish swimming right (+1) and hook crosses ahead of it (+x)
    const early = pondRun(4, fresh, 2)
    early.fish = [staticFish('puffer', 260, rodX - 50, 1, 0.001)]
    early.angle = 0
    castFishing(early)
    stepFishing(early, 1400)
    expect(early).toMatchObject({ missReason: 'early', statEarly: 1, statMisses: 1 })

    // Late: fish swimming right (+1) and hook crosses behind it (-x)
    const late = pondRun(4, fresh, 2)
    late.fish = [staticFish('puffer', 260, rodX + 55, 1, 0.001)]
    late.angle = 0
    castFishing(late)
    stepFishing(late, 1400)
    expect(late).toMatchObject({ missReason: 'late', statLate: 1, statMisses: 1 })

    // Wide miss + bomb ignored in miss direction tracking
    const wide = pondRun(4, fresh, 2)
    wide.fish = [staticFish('bomb', 240, rodX + 35, 1, 0.001), staticFish('puffer', 260, rodX + 200, 1, 0.001)]
    wide.angle = 0
    castFishing(wide)
    stepFishing(wide, 1400)
    expect(wide).toMatchObject({ missReason: 'wide', statEarly: 0, statLate: 0, statMisses: 1 })
  })

  it('gives timed, localised correction only for a known early or late miss', () => {
    const run = pondRun(4, fresh, 2)
    run.phase = 'aim'
    run.feedback = 'miss'
    run.feedbackAt = run.motion
    run.missReason = 'early'
    expect(adventureHudSnapshot(run, 'en', -1).action).toBe('Early · Tap later')
    expect(adventureHudSnapshot(run, 'vi', -1).action).toBe('Sớm · Chạm muộn hơn')
    run.missReason = 'late'
    expect(adventureHudSnapshot(run, 'en', -1).action).toBe('Late · Tap earlier')
    run.motion += 650
    expect(adventureHudSnapshot(run, 'en', -1).action).not.toBe('Late · Tap earlier')
    run.motion -= 650
    run.missReason = 'recalled'
    expect(adventureHudSnapshot(run, 'en', -1).action).not.toBe('Late · Tap earlier')
  })

  it('uses only a unique dominant recorded cause for the loss tip', () => {
    const run = pondRun(4, fresh, 4)
    const copy = fishingCopy('en')
    expect(pickLossTip(run, copy)).toBeNull()
    run.statBossLate = 1
    run.statEarly = 2
    run.statMisses = 2
    expect(pickLossTip(run, copy)).toBe(copy.result.lossTips.early)
    run.statBossLate = 2
    expect(pickLossTip(run, copy)).toBeNull()
    run.statHazards = 3
    expect(pickLossTip(run, copy)).toBe(copy.result.lossTips.hazards)
  })

  it('tracks credited vs wrong-target catches on conditional stages', () => {
    const run = pondRun(9, fresh, 2) // Puff patrol (goal: puffer)
    run.fish = [staticFish('minnow', 210, rodX), staticFish('puffer', 290, rodX)]
    run.angle = 0
    castFishing(run)
    stepFishing(run, 1000)
    expect(run).toMatchObject({ lastCatch: 'minnow', lastCatchCredited: false, statWrongTarget: 1 })

    run.fish = [staticFish('puffer', 220, rodX)]
    run.angle = 0
    castFishing(run)
    stepFishing(run, 1500)
    expect(run).toMatchObject({ lastCatch: 'puffer', lastCatchCredited: true, statWrongTarget: 1 })
  })

  it('supports hold-to-tug accessibility during octopus and crab rescues', () => {
    const run = pondRun(5, fresh, 3)
    run.started = true
    run.phase = 'rescue'
    run.feedback = 'octopus'
    run.feedbackAt = 0
    stepFishing(run, stealMs)
    run.held = true
    stepFishing(run, 420 * tugGoal(run))
    expect(run.tugs).toBe(tugGoal(run))
    run.held = false
    stepFishing(run, 1000)
    expect(run.phase).toBe('aim')
  })

  it('records boss short-pull, late-release, and rehook-timeout telemetry', () => {
    const koi = pondRun(10, fresh, 4)
    const boss = koi.fish[0]
    boss.offset = boss.speed = 0
    koi.fish = [boss]
    castFishing(koi)
    stepFishing(koi, 1000)
    stepFishing(koi, koi.beatAt - koi.motion)
    // Short pull (release before 200ms)
    koi.held = true
    stepFishing(koi, 50)
    koi.held = false
    stepFishing(koi, fightCycle(koi) - 50)
    expect(koi.statBossShort).toBe(1)
    expect(koi.koiPractice).toBe(true)
    const elapsed = koi.elapsed
    const timedState = [koi.limit, koi.beats, koi.cleanBeats, koi.score, koi.pulled]
    koi.held = true
    stepFishing(koi, 1700)
    expect(fishingFightCue(koi)).toBe('release')
    expect(koi.elapsed).toBe(elapsed)
    koi.held = false
    stepFishing(koi, 50)
    expect(koi.koiPractice).toBe(false)
    expect([koi.limit, koi.beats, koi.cleanBeats, koi.score, koi.pulled]).toEqual(timedState)
    expect(koi.elapsed - elapsed).toBeLessThan(50)

    // Late release (hold through red grace)
    koi.held = true
    stepFishing(koi, fightCycle(koi))
    expect(koi.statBossLate).toBe(1)

    // Rehook timeout on Mud King (stage 20)
    const mud = pondRun(10, fresh, 20)
    const mudBoss = mud.fish[0]
    mudBoss.offset = mudBoss.speed = 0
    mud.fish = [mudBoss]
    castFishing(mud)
    stepFishing(mud, 1000)
    stepFishing(mud, mud.beatAt - mud.motion)
    for (let i = 0; i < 2; i++) {
      const cycle = fightCycle(mud)
      const hold = mud.voyage!.holdMs
      mud.held = true
      stepFishing(mud, hold)
      expect(fishingFightCue(mud)).toBe('release')
      mud.held = false
      stepFishing(mud, cycle - hold)
    }
    stepFishing(mud, mud.voyage!.rehookUntil! - mud.motion + 20)
    expect(mud.statBossRehook).toBe(1)
  })

  it('keeps complete EN and VI Sunset Catch dictionaries and species guides', () => {
    const en = fishingCopy('en')
    const vi = fishingCopy('vi')
    expect(en.tagline.length).toBeGreaterThan(10)
    expect(vi.tagline.length).toBeGreaterThan(10)
    for (const kind of speciesList) {
      expect(en.speciesNames[kind]).toBeTruthy()
      expect(vi.speciesNames[kind]).toBeTruthy()
      expect(en.speciesGuide[kind]?.region).toBeTruthy()
      expect(vi.speciesGuide[kind]?.cue).toBeTruthy()
    }
    expect(Object.keys(en.result.lossTips)).toEqual(Object.keys(vi.result.lossTips))
    expect(Object.keys(en.coastalGuide)).toEqual(Object.keys(vi.coastalGuide))
    expect(Object.keys(en.practice)).toEqual(Object.keys(vi.practice))
    expect(Object.keys(en.buttons)).toEqual(Object.keys(vi.buttons))
    for (const val of Object.values(en.practice)) expect(val.length).toBeGreaterThan(0)
    for (const val of Object.values(vi.practice)) expect(val.length).toBeGreaterThan(0)
  })

  it('restores Adventure mission feedback priority without letting live strip updates overwrite it', () => {
    const en = fishingCopy('en')
    const vi = fishingCopy('vi')
    const base = {
      practice: false,
      practiceText: en.practice.prompt,
      practiceDone: false,
      practiceDoneText: en.practice.done,
      beforeCast: false,
      tip: 'Stage tip',
      isBoss: false,
      wrongTargetMsg: '',
      message: '',
      phase: 'aim' as const,
      stage: 30,
      tapToRecallText: en.hud.tapToRecall,
      reelingInText: en.hud.reelingIn,
      stageToolStep: '2. Still catches',
      stageOneEmpty: false,
      waitForRingText: en.hud.waitForRing,
      stripPhase: '30. Kelp Forest',
    }

    // Practice, practice done, and beforeCast stay React-owned (live: false)
    expect(resolveAdventureMissionDisplay({ ...base, practice: true })).toEqual({ text: en.practice.prompt, live: false })
    expect(resolveAdventureMissionDisplay({ ...base, practiceDone: true })).toEqual({ text: en.practice.done, live: false })
    expect(resolveAdventureMissionDisplay({ ...base, beforeCast: true })).toEqual({ text: 'Stage tip', live: false })

    // Normal Adventure play shows message (currentStopped, missionHint, miss...) over stageToolStep and stripPhase
    expect(resolveAdventureMissionDisplay({ ...base, message: en.feedback.currentStopped })).toEqual({
      text: en.feedback.currentStopped,
      live: false,
    })
    expect(resolveAdventureMissionDisplay({ ...base, message: vi.feedback.currentStopped })).toEqual({
      text: vi.feedback.currentStopped,
      live: false,
    })
    expect(resolveAdventureMissionDisplay({ ...base, message: en.hud.moonNeedTwo })).toEqual({
      text: en.hud.moonNeedTwo,
      live: false,
    })
    expect(resolveAdventureMissionDisplay({ ...base, message: 'Missed early' })).toEqual({
      text: 'Missed early',
      live: false,
    })

    // Casting, tool step, stage 1 empty, and idle fallback
    expect(resolveAdventureMissionDisplay({ ...base, phase: 'cast', stage: 2 })).toEqual({ text: en.hud.tapToRecall, live: false })
    expect(resolveAdventureMissionDisplay({ ...base, phase: 'cast', stage: 1 })).toEqual({ text: en.hud.reelingIn, live: false })
    expect(resolveAdventureMissionDisplay(base)).toEqual({ text: '2. Still catches', live: false })
    expect(resolveAdventureMissionDisplay({ ...base, stageToolStep: '', stage: 1, stageOneEmpty: true })).toEqual({
      text: en.hud.waitForRing,
      live: false,
    })
    expect(resolveAdventureMissionDisplay({ ...base, stageToolStep: '', stage: 2 })).toEqual({
      text: '30. Kelp Forest',
      live: true,
    })

    // Boss stages keep live stripPhase unless wrongTargetMsg interrupts
    expect(resolveAdventureMissionDisplay({ ...base, isBoss: true, message: 'Ignored boss msg', stripPhase: 'Boss · Shield' })).toEqual({
      text: 'Boss · Shield',
      live: true,
    })
    expect(resolveAdventureMissionDisplay({ ...base, isBoss: true, wrongTargetMsg: 'Wrong target', stripPhase: 'Boss · Shield' })).toEqual({
      text: 'Wrong target',
      live: false,
    })

    // When stripPhase ref is detached (live: false), syncAdventureCommandDom leaves the mission text alone
    const missionEl = { textContent: vi.feedback.currentStopped, attrs: new Map<string, string>(), getAttribute(k: string) { return this.attrs.get(k) ?? null }, setAttribute(k: string, v: string) { this.attrs.set(k, v) } }
    const goalEl = { textContent: '', attrs: new Map<string, string>(), getAttribute(k: string) { return this.attrs.get(k) ?? null }, setAttribute(k: string, v: string) { this.attrs.set(k, v) } }
    const refs: AdventureCommandDomRefs = {
      commandBox: null, commandSub: null, commandHot: null, commandSubText: null,
      commandMain: null, commandIcon: null, commandAction: null, commandFill: null,
      commandSlip: null, commandNotch: null,
      stripGoal: goalEl as unknown as HTMLElement,
      stripPhase: null,
      castButton: null,
    }
    const stage30 = pondRun(7, fresh, 30)
    syncAdventureCommandDom(refs, adventureHudSnapshot(stage30, 'vi'))
    expect(missionEl.textContent).toBe(vi.feedback.currentStopped)
    expect(goalEl.textContent.length).toBeGreaterThan(0)
  })

  it('always shows reserve pins and active seconds on ID 30 including last pin in EN/VI and narrow CSS', () => {
    const en = fishingCopy('en')
    const vi = fishingCopy('vi')
    expect(formatStagePinBadge(4, 0, en.hud.pinsLeft)).toEqual({ text: '4📌', label: '4 pins left' })
    expect(formatStagePinBadge(3, 4, en.hud.pinsLeft)).toEqual({ text: '3📌·4s', label: '3 pins left · 4s' })
    expect(formatStagePinBadge(0, 4, en.hud.pinsLeft)).toEqual({ text: '0📌·4s', label: '0 pins left · 4s' })
    expect(formatStagePinBadge(0, 1, vi.hud.pinsLeft)).toEqual({ text: '0📌·1s', label: 'Còn 0 ghim · 1s' })
    expect(formatStagePinBadge(1, 3, vi.hud.pinsLeft)).toEqual({ text: '1📌·3s', label: 'Còn 1 ghim · 3s' })

    const css = readFileSync(new URL('../ui/fishing.css', import.meta.url), 'utf8')
    const narrowStart = css.indexOf('@media (max-width: 354px)')
    expect(narrowStart).toBeGreaterThan(-1)
    const narrowEnd = css.indexOf('\n}\n', narrowStart)
    const narrowBlock = css.slice(narrowStart, narrowEnd === -1 ? css.length : narrowEnd)
    expect(narrowBlock).toContain('[data-has-effects="true"]')
    expect(narrowBlock).toContain('display: flex')
    expect(narrowBlock).not.toMatch(/catch-rod-effects[^}]*display:\s*none/)
  })

  it('tracks ID 30 pin plant geometry/bonus duration, contact-time credit, and EN/VI prompts without touching 26/62/86', () => {
    const en = fishingCopy('en')
    const vi = fishingCopy('vi')
    expect(vi.hud.hookPinToStop).toBe('Móc ghim để chặn dòng nước')
    expect(vi.hud.hookPinFirst).toBe('Cần móc ghim trước!')
    expect(vi.feedback.currentStoppedShort).toBe('Bắt cá ngựa ngay!')
    expect(vi.hud.lastPinRemaining(2)).toBe('Ghim cuối · Còn 2 con!')
    expect(vi.hud.lastPinActivated(2)).toBe('Ghim cuối · Còn 2 con · Bắt ngay!')
    expect(vi.hud.lastPinActivated(3).length).toBeLessThanOrEqual(38)
    expect(vi.hud.stage30Goal).toBe('Cá ngựa')
    expect(vi.hud.stage30Species).toBe('Cá ngựa')
    expect(vi.hud.stage30Rule).toContain('3 ghim')
    expect(vi.hud.stage30Rule).toContain('4 cá ngựa')
    expect(en.hud.stage30Goal).toBe('Seahorses')
    expect(en.hud.stage30Species).toBe('Seahorse')
    expect(en.hud.stage30Rule).toContain('3 pins')
    expect(en.hud.stage30Rule).toContain('4 seahorses')
    expect(en.hud.hookPinToStop).toBe('Hook the pin to stop the current')
    expect(en.hud.hookPinFirst).toBe('Hook the pin first!')
    expect(en.feedback.currentStoppedShort).toBe('Catch seahorses now!')
    expect(en.hud.lastPinRemaining(1)).toBe('Last pin · 1 left!')
    expect(en.hud.lastPinActivated(1)).toBe('Last pin · 1 left · Catch now!')

    // Valid catch message on ID 30 keeps last-pin remaining count and localizes non-last pins (never raw "Seahorse" in VI)
    expect(formatStage30CatchMessage(0, 3, false, vi.hud.lastPinRemaining, vi.feedback.perfectSpecies, vi.hud.stage30Species)).toBe('Ghim cuối · Còn 3 con!')
    expect(formatStage30CatchMessage(0, 3, true, vi.hud.lastPinRemaining, vi.feedback.perfectSpecies, vi.hud.stage30Species)).toBe('Chuẩn +1s · Ghim cuối · Còn 3 con!')
    expect(formatStage30CatchMessage(2, 3, false, vi.hud.lastPinRemaining, vi.feedback.perfectSpecies, vi.hud.stage30Species)).toBe('Cá ngựa')
    expect(formatStage30CatchMessage(2, 3, true, vi.hud.lastPinRemaining, vi.feedback.perfectSpecies, vi.hud.stage30Species)).toBe('Chuẩn +1s · Cá ngựa')
    expect(formatStage30CatchMessage(0, 1, false, en.hud.lastPinRemaining, en.feedback.perfectSpecies, en.hud.stage30Species)).toBe('Last pin · 1 left!')
    expect(formatStage30CatchMessage(0, 1, true, en.hud.lastPinRemaining, en.feedback.perfectSpecies, en.hud.stage30Species)).toBe('Perfect +1s · Last pin · 1 left!')
    expect(formatStage30CatchMessage(1, 2, false, en.hud.lastPinRemaining, en.feedback.perfectSpecies, en.hud.stage30Species)).toBe('Seahorse')
    expect(formatStage30CatchMessage(1, 2, true, en.hud.lastPinRemaining, en.feedback.perfectSpecies, en.hud.stage30Species)).toBe('Perfect +1s · Seahorse')

    // Avoid duplicating stageTipText inside Pause/Loss <details> on ID 30
    const sunsetSrc = readFileSync(new URL('../ui/SunsetCatch.tsx', import.meta.url), 'utf8')
    expect(sunsetSrc).toContain('{run.stage !== 30 && <p>{stageTipText}</p>}')
    expect(sunsetSrc).toContain('{!stars && run.stage !== 30 && <p>{stageTipText}</p>}')

    // Localized ID 30 goal/subText and pre-cast prompt (never leaks English "Still catches")
    const entry30 = pondRun(42, fresh, 30)
    const snapVi = adventureHudSnapshot(entry30, 'vi')
    const snapEn = adventureHudSnapshot(entry30, 'en')
    expect(snapVi.stripGoal).toBe('Cá ngựa · 0/4')
    expect(snapVi.subText).toBe('Cá ngựa')
    expect(snapEn.stripGoal).toBe('Seahorses · 0/4')
    expect(snapEn.subText).toBe('Seahorses')
    expect(resolveAdventureMissionDisplay({
      practice: false,
      practiceText: '',
      practiceDone: false,
      practiceDoneText: '',
      beforeCast: true,
      tip: vi.hud.hookPinToStop,
      isBoss: false,
      wrongTargetMsg: '',
      message: '',
      phase: 'aim',
      stage: 30,
      tapToRecallText: vi.hud.tapToRecall,
      reelingInText: vi.hud.reelingIn,
      stageToolStep: vi.hud.hookPinToStop,
      stageOneEmpty: false,
      waitForRingText: vi.hud.waitForRing,
      stripPhase: snapVi.stripPhase,
    })).toEqual({ text: 'Móc ghim để chặn dòng nước', live: false })

    // The drop accelerates and the ripple starts on impact.
    expect(pinDropMs).toBe(600)
    for (const [surface, waterScale, unit] of [[136, 1.0, 2.1], [136, 1.2, 1.64], [136, 1.35, 1.45], [100, 0.85, 1.29]] as const) {
      const start = { ...computePinPlantLayout(200, 210, 0, surface, 384, surface / 136, waterScale, unit, false) }
      const mid = { ...computePinPlantLayout(200, 210, pinDropMs / 2, surface, 384, surface / 136, waterScale, unit, false) }
      const landed = { ...computePinPlantLayout(200, 210, pinDropMs, surface, 384, surface / 136, waterScale, unit, false) }
      const reducedPos = { ...computePinPlantLayout(200, 210, 0, surface, 384, surface / 136, waterScale, unit, true) }
      expect(start.y).toBeLessThan(landed.y)
      expect(mid.y - start.y).toBeCloseTo((landed.y - start.y) / 4)
      expect(mid.rippleProgress).toBe(0)
      expect(landed.dropProgress).toBe(1)
      expect(landed.rippleProgress).toBe(0)
      expect(computePinPlantLayout(200, 210, 675, surface, 384, surface / 136, waterScale, unit, false).rippleProgress).toBeCloseTo(0.1)
      expect(landed.y).toBe(landed.targetY)
      expect(reducedPos.y).toBe(reducedPos.targetY)
      expect(reducedPos.dropProgress).toBe(1)
      expect(landed.y + landed.ringRadius + landed.shaftBelow).toBeLessThan(landed.waterBottom)
      expect(landed.fontPx).toBeGreaterThanOrEqual(18)
    }

    // Base pin duration (6.5s) and rod 4 bonus (+25% = 8125ms) recorded on ID 30 only
    const baseRun = pondRun(42, fresh, 30)
    const pin = baseRun.fish.find(f => f.tool === 'pin')!
    pin.x = 12 // clamped to safe margin 48
    baseRun.started = true
    useTool(baseRun, pin)
    expect(baseRun.voyage!.pins).toBe(2)
    expect(baseRun.voyage!.pinX).toBe(48)
    expect(baseRun.voyage!.pinTotalMs).toBe(pinDuration)
    expect(baseRun.voyage!.until - baseRun.motion).toBe(pinDuration)

    const bonusRun = pondRun(42, fresh, 30, gear(12, 4))
    const bonusPin = bonusRun.fish.find(f => f.tool === 'pin')!
    bonusRun.started = true
    useTool(bonusRun, bonusPin)
    expect(bonusRun.voyage!.pinTotalMs).toBe(Math.round(pinDuration * 1.25))

    // Stage 26 (Glow Float) does not receive pinX/pinTotalMs; all Pin stages (30/62/86/106) do when activated
    const floatRun = pondRun(42, fresh, 26)
    useTool(floatRun, floatRun.fish.find(f => f.tool)!)
    expect(floatRun.voyage!.pinTotalMs).toBeUndefined()
    expect(floatRun.voyage!.pinX).toBeUndefined()

    const auroraRun = pondRun(42, fresh, 62)
    useTool(auroraRun, auroraRun.fish.find(f => f.tool)!)
    expect(auroraRun.voyage!.pinTotalMs).toBe(4000)
    expect(auroraRun.voyage!.pinX).toBeDefined()

    const stormRun = pondRun(42, fresh, 86)
    stormRun.motion = 0
    useTool(stormRun, stormRun.fish.find(f => f.tool)!)
    expect(stormRun.voyage!.pinTotalMs).toBeUndefined()
    expect(stormRun.voyage!.pinRejectAt).toBe(0)
    stormRun.motion = 2800
    useTool(stormRun, stormRun.fish.find(f => f.tool)!)
    expect(stormRun.voyage!.pinTotalMs).toBe(4000)
    expect(stormRun.voyage!.pinX).toBeDefined()

    // Contact-time credit: hooking seahorse while pin is active still credits even if reeled in after pin expires
    const creditRun = pondRun(42, fresh, 30)
    const creditPin = creditRun.fish.find(f => f.tool === 'pin')!
    creditRun.started = true
    useTool(creditRun, creditPin)
    const seahorse = creditRun.fish.find(f => f.species === 'Seahorse')!
    creditRun.fish = [creditPin, seahorse]
    creditRun.motion = creditRun.voyage!.until - 450
    seahorse.x = rodX
    seahorse.y = 260
    seahorse.lane = 260
    seahorse.offset = 0
    seahorse.speed = 0
    seahorse.span = 0
    seahorse.readyAt = 0
    creditRun.angle = 0
    castFishing(creditRun)
    stepFishing(creditRun, 2500)
    expect(creditRun.voyage!.contact).toBeLessThan(creditRun.voyage!.until)
    expect(creditRun.voyage!.until).toBeLessThanOrEqual(creditRun.motion)
    expect(creditRun.voyage!.progress).toBe(1)
    expect(creditRun.lastCatchCredited).toBe(true)

    // Casting into deep fish layer without active pin deflects hook back without hooking fish or breaking combo
    const missRun = pondRun(42, fresh, 30)
    missRun.started = true
    missRun.combo = 2
    const missPin = missRun.fish.find(f => f.tool === 'pin')!
    const missSeahorse = missRun.fish.find(f => f.species === 'Seahorse')!
    missPin.readyAt = 99999
    missRun.fish = [missPin, missSeahorse]
    missSeahorse.x = rodX
    missSeahorse.y = 260
    missSeahorse.lane = 260
    missSeahorse.offset = 0
    missSeahorse.speed = 0
    missSeahorse.span = 0
    missSeahorse.readyAt = 0
    missRun.angle = 0
    castFishing(missRun)
    stepFishing(missRun, 2500)
    expect(missRun.voyage!.pinDeflectAt).toBeDefined()
    expect(missRun.voyage!.progress).toBe(0)
    expect(missRun.combo).toBe(2)
    expect(missRun.lastCatchCredited).toBe(false)
  })

  it('never leaks random Arcade orders into Practice or Adventure stage 1 across seeds', () => {
    for (const lang of ['en', 'vi'] as const) {
      const copy = fishingCopy(lang)
      const stage = pondStages[0]
      for (const seed of [1, 7, 42, 99, 12345]) {
        const run = pondRun(seed, fresh, 1)
        run.order = 'puffer'
        const view = hud(run)
        const html = renderToStaticMarkup(createElement(FishingHud, {
          useSidePanel: false,
          isEndless: false,
          endlessState: null,
          endlessInRest: false,
          endlessPhaseNum: 1,
          endlessBanner: '',
          te: endlessCopy(lang),
          view,
          adv: adventureHudSnapshot(run, lang),
          panelCopy: landscapePanelCopy(lang),
          stage,
          run,
          copy,
          stageGoalText: stage.goal,
          starRow: null,
          stars: 0,
          target: stage.target,
          uiLang: lang,
          paused: false,
          adventureMission: null,
          rescue: false,
          message: '',
          action: '',
          orderCount: 0,
          orderGoal: 2,
          orderBonus: 100,
          stripGoalRef: createRef<HTMLElement>(),
          stripPhaseRef: createRef<HTMLSpanElement>(),
        }))
        expect(html).not.toContain('+100')
        expect(html).not.toContain(copy.arcade.missions.puffer)
      }

      // Practice run never leaks Arcade order either
      const practiceRun = pondRun(42, fresh, 1)
      practiceRun.practice = true
      practiceRun.order = 'gold'
      const practiceHtml = renderToStaticMarkup(createElement(FishingHud, {
        useSidePanel: false,
        isEndless: false,
        endlessState: null,
        endlessInRest: false,
        endlessPhaseNum: 1,
        endlessBanner: '',
        te: endlessCopy(lang),
        view: hud(practiceRun),
        adv: adventureHudSnapshot(practiceRun, lang),
        panelCopy: landscapePanelCopy(lang),
        stage,
        run: practiceRun,
        copy,
        stageGoalText: stage.goal,
        starRow: null,
        stars: 0,
        target: stage.target,
        uiLang: lang,
        paused: false,
        adventureMission: null,
        rescue: false,
        message: '',
        action: '',
        orderCount: 0,
        orderGoal: 2,
        orderBonus: 100,
        stripGoalRef: createRef<HTMLElement>(),
        stripPhaseRef: createRef<HTMLSpanElement>(),
      }))
      expect(practiceHtml).not.toContain('+100')
      expect(practiceHtml).not.toContain(copy.arcade.missions.gold)
    }

    // Real Arcade mode still shows its mission order and bonus
    const en = fishingCopy('en')
    const arcadeRun = pondRun(42, fresh, 1)
    arcadeRun.stage = 0
    arcadeRun.order = 'puffer'
    const arcadeHtml = renderToStaticMarkup(createElement(FishingHud, {
      useSidePanel: false,
      isEndless: false,
      endlessState: null,
      endlessInRest: false,
      endlessPhaseNum: 1,
      endlessBanner: '',
      te: endlessCopy('en'),
      view: hud(arcadeRun),
      adv: null,
      panelCopy: landscapePanelCopy('en'),
      stage: undefined,
      run: arcadeRun,
      copy: en,
      stageGoalText: '',
      starRow: null,
      stars: 0,
      target: 300,
      uiLang: 'en',
      paused: false,
      adventureMission: null,
      rescue: false,
      message: '',
      action: '',
      orderCount: 0,
      orderGoal: 2,
      orderBonus: 100,
      stripGoalRef: createRef<HTMLElement>(),
      stripPhaseRef: createRef<HTMLSpanElement>(),
    }))
    expect(arcadeHtml).toContain(en.arcade.missions.puffer)
    expect(arcadeHtml).toContain('+100')
  })

  it('uses state-accurate done aria labels for win, timeout, and out-of-pins (EN/VI)', () => {
    // Won stage 1
    const won = pondRun(42, fresh, 1)
    won.phase = 'done'
    won.count.minnow = 3
    expect(adventureHudSnapshot(won, 'en').ariaLabel).toBe('ROUND CLEAR')
    expect(adventureHudSnapshot(won, 'vi').ariaLabel).toBe('HOÀN THÀNH')

    // Timed out stage 1
    const lost = pondRun(42, fresh, 1)
    lost.phase = 'done'
    lost.elapsed = lost.limit
    expect(adventureHudSnapshot(lost, 'en').ariaLabel).toBe('ROUND OVER')
    expect(adventureHudSnapshot(lost, 'vi').ariaLabel).toBe('HẾT GIỜ')

    // Stage 30 out of pins with time left
    const pinsOut = pondRun(42, fresh, 30)
    pinsOut.phase = 'done'
    pinsOut.elapsed = 1000
    expect(adventureHudSnapshot(pinsOut, 'en').ariaLabel).toBe('OUT OF PINS')
    expect(adventureHudSnapshot(pinsOut, 'vi').ariaLabel).toBe('HẾT GHIM')
  })

  it('keeps Stage 1 adventure mission non-empty and moves No Miss/Perfect Run into Details in SunsetCatch', () => {
    const src = readFileSync('src/games/sunset-catch/ui/SunsetCatch.tsx', 'utf8')
    expect(src).toContain('const adventureMission = stage && adv\n    ? resolveAdventureMissionDisplay')
    expect(src).not.toContain("(run.stage !== 1 || view.feedback === 'practice')")
    expect(src).toContain('const waterHidden = (done && !isEndless) || endlessEnded || collection')
    expect(src).toContain('inert={waterHidden || undefined}')
    expect(src).not.toContain('aria-hidden={((done && !isEndless) || endlessEnded || collection) || undefined}')
    expect(src).toContain("else if (view.phase === 'done' || endlessEnded) retryButton.current?.focus({ preventScroll: true })")
    expect(src).toContain('else if (!disabled) castButton.current?.focus({ preventScroll: true })')
    const detailsIdx = src.indexOf('<summary>{copy.result.details}</summary>')
    const challengeIdx = src.indexOf('copy.result.challengeNoMiss')
    const goalIdx = src.indexOf('catch-next-goal')
    expect(goalIdx).toBeGreaterThan(-1)
    expect(detailsIdx).toBeGreaterThan(-1)
    expect(goalIdx).toBeLessThan(detailsIdx)
    expect(challengeIdx).toBeGreaterThan(detailsIdx)
  })
})
