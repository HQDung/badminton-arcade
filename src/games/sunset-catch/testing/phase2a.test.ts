import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import {
  armorBodyX,
  armorPenaltyMs,
  bossWarning,
  bossWeakpointKind,
  castFishing,
  diveMs,
  fastNextWarning,
  fightCycle,
  fishingAimTarget,
  fishingFightCue,
  fishingMeterPercent,
  hookRadius,
  rehookDecoyPenalty,
  rehookDuration,
  rehookZone,
  requiredStagePull,
  rodX,
  rodY,
  stepFishing,
  tapBoss,
  tapRadius,
  twinDecoyX,
  weakpointX,
} from '../gameplay/fishing.hot'
import {
  adventureHudSnapshot,
  adventureRodLabel,
  adventureSwitchTargetLabel,
  adventureUiLabels,
  canCommandBarAct,
  clampFrameDelta,
  syncAdventureCommandDom,
  type AdventureCommandDomRefs,
} from '../gameplay/fishingPrompt'
import { pondStages, pondStars, starTime } from '../modes/pond/pond.hot'
import { lanternOpen } from '../modes/voyage/voyage.hot'

const fresh = { album: 0, motor: false }

function engageSingleBoss(stage: number, seed = 10) {
  const run = pondRun(seed, fresh, stage)
  const boss = run.fish[0]
  boss.offset = boss.speed = 0
  run.fish = [boss]
  const tx = weakpointX(run, boss, 320, boss.direction)
  run.angle = tx !== 320 ? Math.atan2(tx - rodX, boss.y - rodY) : 0
  castFishing(run)
  stepFishing(run, 1000)
  expect(run.phase).toBe('fight')
  stepFishing(run, run.beatAt - run.motion)
  return run
}

describe('Sunset Catch Phase 2A mechanics & HUD snapshot', () => {
  it('detects mouth weakpoint vs body armor on ID 8 from both swimming directions without time penalty', () => {
    for (const dir of [-1, 1] as const) {
      const run = pondRun(10, fresh, 8)
      const grouper = run.fish[0]
      grouper.offset = grouper.speed = 0
      grouper.x = 320
      grouper.direction = dir
      run.fish = [grouper]

      expect(bossWeakpointKind(run, grouper)).toBe('mouth')
      expect(hookRadius(run, grouper, 0)).toBe(28)
      expect(armorPenaltyMs(run)).toBe(0)

      // Mouth weakpoint sits ahead of swim direction; center/back armor sits behind it.
      const mouthX = weakpointX(run, grouper, 320, dir)
      const bodyX = armorBodyX(run, grouper, 320, dir)
      expect((mouthX - 320) * dir).toBeGreaterThan(0)
      expect((bodyX - 320) * dir).toBeLessThan(0)

      // Hit body armor -> deflects with armor feedback, 0s time penalty, returns to aim.
      const armorRun = pondRun(10, fresh, 8)
      const aBoss = armorRun.fish[0]
      aBoss.offset = aBoss.speed = 0
      aBoss.direction = dir
      armorRun.fish = [aBoss]
      armorRun.angle = Math.atan2(armorBodyX(armorRun, aBoss, 320, dir) - rodX, aBoss.y - rodY)
      castFishing(armorRun)
      stepFishing(armorRun, 1000)
      expect(armorRun.phase).toBe('aim')
      expect(armorRun.feedback).toBe('armor')
      expect(armorRun.limit).toBe(26_000)

      // Hit mouth weakpoint -> hooks cleanly and starts fight.
      const hitRun = pondRun(10, fresh, 8)
      const hBoss = hitRun.fish[0]
      hBoss.offset = hBoss.speed = 0
      hBoss.direction = dir
      hitRun.fish = [hBoss]
      hitRun.angle = Math.atan2(weakpointX(hitRun, hBoss, 320, dir) - rodX, hBoss.y - rodY)
      expect(fishingAimTarget(hitRun)).toBe(0)
      castFishing(hitRun)
      stepFishing(hitRun, 1000)
      expect(hitRun.phase).toBe('fight')
      expect(hitRun.caught).toBe(hBoss)
    }

    // Chapter penalty flag stays ready for ID 12+ (excluding ID 100).
    expect(armorPenaltyMs(pondRun(10, fresh, 12))).toBe(1500)
  })

  it('keeps Ember Lobster ID 44 heat meter active from start with 60% warning marker and fair >=282ms grace', () => {
    const run = engageSingleBoss(44)
    const startSnap = adventureHudSnapshot(run, 'en')
    expect(startSnap.meterMarkerPercent).toBe(60)
    expect(startSnap.hot).toBe(false)

    // Hold slightly past full release so heat reaches 100%, verifying >=282ms fair grace.
    run.held = true
    stepFishing(run, run.voyage!.holdMs)
    const fullHeatSnap = adventureHudSnapshot(run, 'en')
    expect(fullHeatSnap.heat).toBeGreaterThanOrEqual(80)
    stepFishing(run, 280)
    expect(run.voyage!.heat).toBe(100)
    expect(run.slips).toBe(0)
    const hotSnap = adventureHudSnapshot(run, 'en')
    expect(hotSnap.hot).toBe(true)
    expect(hotSnap.secondary).toBe('HOT')
    const hotVi = adventureHudSnapshot(run, 'vi')
    expect(hotVi.secondary).toBe('NÓNG')
  })

  it('handles Twin Carp ID 48 separated rehook, 4 outcomes, non-penalized decoy, and blocks castFishing auto-tap', () => {
    const run = engageSingleBoss(48)
    for (let b = 0; b < 2; b++) {
      const cyc = fightCycle(run)
      const hold = run.voyage!.holdMs
      run.held = true
      stepFishing(run, hold)
      expect(fishingFightCue(run)).toBe('release')
      run.held = false
      stepFishing(run, cyc - hold)
    }
    expect(run.phase).toBe('aim')
    expect(run.voyage!.rehookUntil).toBeGreaterThan(0)
    expect(rehookDuration(run)).toBe(2600)
    expect(rehookDecoyPenalty(run)).toBe(false)
    expect(rehookDecoyPenalty(pondRun(10, fresh, 60))).toBe(true)

    // Dive locks input and stops stage clock.
    expect(rehookZone(run)).toBe('dive')
    const elapsedAtDive = run.elapsed
    expect(castFishing(run)).toBe(false)
    expect(tapBoss(run, 0, 0, 1.75)).toBe(false)
    stepFishing(run, diveMs)
    expect(run.elapsed).toBe(elapsedAtDive)

    // Surface starts 2.6s rehook clock and separates twins cleanly.
    const boss = run.fish[0]
    expect(Math.abs(twinDecoyX(run, boss) - boss.x)).toBeGreaterThan(tapRadius(run, 1.75))

    // Early zone tap returns false & records 'early'.
    expect(rehookZone(run)).toBe('early')
    expect(castFishing(run)).toBe(false) // Space/cast cannot bypass hitbox!
    expect(tapBoss(run, 0, 0, 1.75)).toBe(false)
    expect(run.lastOutcome).toBe('early')
    expect(adventureHudSnapshot(run, 'vi').secondary).toBe('Trước · Sớm')

    // Decoy tap on ID 48 returns false without adding an error/time penalty.
    const decoyDx = twinDecoyX(run, boss) - boss.x
    const prevErrors = run.voyage!.errors
    const prevLimit = run.limit
    expect(tapBoss(run, decoyDx, 0, 1.75)).toBe(false)
    expect(run.lastOutcome).toBe('decoy')
    expect(run.voyage!.errors).toBe(prevErrors)
    expect(run.limit).toBe(prevLimit)
    expect(adventureHudSnapshot(run, 'en').secondary).toBe('Last · Decoy ◇×')

    // Wait into valid zone -> TAP succeeds on real twin.
    while (rehookZone(run) === 'early') stepFishing(run, 20)
    expect(rehookZone(run)).toBe('valid')
    expect(adventureHudSnapshot(run, 'en').tone).toBe('tap')
    expect(tapBoss(run, 0, 0, 1.75)).toBe(true)
    expect(run.phase).toBe('fight')
    expect(run.lastOutcome).toBe('rehook')

    // Late zone check on a fresh dive.
    const lateRun = engageSingleBoss(48, 22)
    for (let b = 0; b < 2; b++) {
      const cyc = fightCycle(lateRun)
      lateRun.held = true
      stepFishing(lateRun, lateRun.voyage!.holdMs)
      lateRun.held = false
      stepFishing(lateRun, cyc - lateRun.voyage!.holdMs)
    }
    stepFishing(lateRun, diveMs)
    while (rehookZone(lateRun) !== 'late') stepFishing(lateRun, 20)
    expect(tapBoss(lateRun, 0, 0, 1.75)).toBe(false)
    expect(lateRun.lastOutcome).toBe('lateTap')
    expect(adventureHudSnapshot(lateRun, 'vi').secondary).toBe('Trước · Muộn')
  })

  it('distinguishes Anchor Crab ID 52 early release slip from late claw (-1 only when >0)', () => {
    // Late claw when cleanBeats === 0 emits clawZero (no negative cleanBeats!).
    const zeroRun = engageSingleBoss(52)
    zeroRun.held = true
    stepFishing(zeroRun, zeroRun.voyage!.holdMs + 400)
    expect(zeroRun.cleanBeats).toBe(0)
    expect(zeroRun.lastOutcome).toBe('clawZero')
    expect(adventureHudSnapshot(zeroRun, 'en').secondary).toBe('Last · Claw locked')

    // Clean beat 0 then early release drains line ('slip').
    const run = engageSingleBoss(52)
    run.held = true
    stepFishing(run, run.voyage!.holdMs)
    run.held = false
    stepFishing(run, fightCycle(run) - run.voyage!.holdMs)
    expect(run.cleanBeats).toBe(1)

    // Hold briefly then release early on beat 1 -> drains pulled & shows slip.
    run.held = true
    stepFishing(run, 250)
    run.held = false
    const beforeDrain = run.beatPull
    stepFishing(run, 400)
    expect(run.beatPull).toBeLessThan(beforeDrain)
    expect((run.beatSlip ?? 0)).toBeGreaterThan(0)
    stepFishing(run, fightCycle(run) - (run.motion - run.beatAt))
    expect(run.lastOutcome).toBe('slip')
    expect(adventureHudSnapshot(run, 'vi').secondary).toBe('Trước · Dây xổ')

    // Late release when cleanBeats === 1 -> decrements cleanBeats by 1 & shows Claw -1.
    run.held = true
    stepFishing(run, run.voyage!.holdMs + 400)
    expect(run.cleanBeats).toBe(0)
    expect(run.lastOutcome).toBe('claw')
    expect(adventureHudSnapshot(run, 'en').secondary).toBe('Last · Claw −1')
    expect(adventureHudSnapshot(run, 'en').clawLost).toBe(true)
  })

  it('tracks Golden Leviathan ID 100 milestones, >=400ms real-time FAST NEXT warning, and Bamboo Classic 3-star margin', () => {
    const run = engageSingleBoss(100)
    expect(pondStages[99].seconds).toBe(30)
    expect(adventureHudSnapshot(run, 'en').phaseIndex).toBe(1)
    expect(fastNextWarning(run)).toBe(false)

    // Beat 0, 1 (break armor), Beat 2 (triggers dive -> rehook phase 2), Beat 3 -> FAST NEXT triggers before speed-up on Beat 4.
    let sawFastNextMs = 0
    for (let b = 0; b < 4; b++) {
      if (run.voyage?.rehookUntil) {
        stepFishing(run, diveMs)
        while (rehookZone(run) === 'early') stepFishing(run, 10)
        expect(adventureHudSnapshot(run, 'en').phaseIndex).toBe(2)
        expect(tapBoss(run, 0, 0, 1.75)).toBe(true)
        stepFishing(run, run.beatAt - run.motion)
      }
      const cyc = fightCycle(run)
      const hold = run.voyage!.holdMs
      run.held = true
      stepFishing(run, hold)
      if (b === 3) {
        let elapsed = 0
        while (fastNextWarning(run) && elapsed < 1500) {
          if (fishingFightCue(run) === 'release') run.held = false
          stepFishing(run, 10)
          elapsed += 10
        }
        sawFastNextMs = elapsed
      } else {
        run.held = false
        stepFishing(run, cyc - hold)
      }
    }
    // 100% real-time warning duration exceeds 400ms before beat 4 speeds up.
    expect(sawFastNextMs / 1.06).toBeGreaterThanOrEqual(400)
    expect(adventureHudSnapshot(run, 'en').phaseIndex).toBe(3)
    expect(starTime(run, 3)).toBeLessThanOrEqual(11)

    // Cleanly land remaining beats with Bamboo Classic -> achieves 3 stars.
    while (run.phase === 'fight') {
      run.held = fishingFightCue(run) === 'pull'
      stepFishing(run, 10)
    }
    while (run.phase !== 'done') stepFishing(run, 20)
    expect(run.bossLanded).toBe(true)
    expect(pondStars(run)).toBe(3)
  })

  it('guarantees an open unblocked first cast within <=2 flash cycles on ID 60 & ID 96 across 100 seeds', () => {
    for (const stage of [60, 96]) {
      for (let seed = 0; seed < 100; seed++) {
        const run = pondRun(seed * 7919 + 1, fresh, stage)
        run.waterScale = 2.19
        let landedClean = false
        for (let t = 0; t <= 6400; t += 16) {
          if (run.phase === 'aim' && fishingAimTarget(run, 0, false) === 0) {
            expect(castFishing(run)).toBe(true)
            stepFishing(run, 1400)
            break
          }
          stepFishing(run, 16)
        }
        landedClean = run.phase === 'fight' || run.caught === run.fish[0]
        expect(landedClean, `stage ${stage} seed ${seed}`).toBe(true)
      }
    }
  })

  it('keeps adventureHudSnapshot single-source-of-truth across cues, VI/EN copy, and 800ms outcome TTL', () => {
    const run = engageSingleBoss(4)
    expect(adventureSwitchTargetLabel('en')).toBe('Target')
    expect(adventureSwitchTargetLabel('vi')).toBe('Đổi cá')

    // At pull start -> HOLD / GIỮ
    const holdEn = adventureHudSnapshot(run, 'en')
    const holdVi = adventureHudSnapshot(run, 'vi')
    expect(holdEn).toMatchObject({ tone: 'hold', action: 'HOLD', secondary: '' })
    expect(holdVi).toMatchObject({ tone: 'hold', action: 'GIỮ' })

    // Holding past requiredStagePull and entering the 400ms warning window -> KEEP HOLDING / GIỮ TIẾP
    run.held = true
    const req = requiredStagePull(run)
    while (run.beatPull < req || fishingMeterPercent(run) < 100 || !bossWarning(run)) stepFishing(run, 10)
    expect(adventureHudSnapshot(run, 'en').action).toBe('KEEP HOLDING')
    expect(adventureHudSnapshot(run, 'vi').action).toBe('GIỮ TIẾP')

    // At release -> RELEASE / NHẢ, and past outcome never overwrites active command or tone
    while (fishingFightCue(run) !== 'release') stepFishing(run, 10)
    run.lastOutcome = 'short'
    run.lastOutcomeAt = run.motion
    const relEn = adventureHudSnapshot(run, 'en')
    expect(relEn.tone).toBe('release')
    expect(relEn.action).toBe('RELEASE')
    expect(relEn.secondary).toBe('Last · Too short')
    expect(adventureHudSnapshot(run, 'vi').secondary).toBe('Trước · Giữ quá ngắn')

    // After 800ms motion, past outcome clears automatically without altering active command
    run.held = false
    run.motion = (run.lastOutcomeAt ?? 0) + 800
    expect(adventureHudSnapshot(run, 'en').secondary).toBe('')
  })

  it('syncs command DOM synchronously with cue transitions, toggles command-bar pointer eligibility, and clamps hitch deltas', () => {
    function makeEl() {
      const attrs = new Map<string, string>()
      return {
        hidden: false,
        textContent: '',
        style: { width: '', left: '' },
        getAttribute: (name: string) => attrs.get(name) ?? null,
        setAttribute: (name: string, value: string) => { attrs.set(name, value) },
      } as unknown as HTMLElement
    }
    const refs: AdventureCommandDomRefs = {
      commandBox: makeEl(),
      commandSub: makeEl(),
      commandHot: makeEl(),
      commandSubText: makeEl(),
      commandMain: makeEl(),
      commandIcon: makeEl(),
      commandAction: makeEl(),
      commandFill: makeEl(),
      commandSlip: makeEl(),
      commandNotch: makeEl(),
      stripGoal: makeEl(),
      stripPhase: makeEl(),
      castButton: makeEl(),
    }

    const run = engageSingleBoss(4)
    expect(canCommandBarAct(run)).toBe(true)

    run.held = true
    syncAdventureCommandDom(refs, adventureHudSnapshot(run, 'vi'))
    expect(refs.commandMain!.getAttribute('data-tone')).toBe('hold')
    expect(refs.commandMain!.getAttribute('data-rehook')).toBe('false')
    expect(refs.commandAction!.textContent).toBe('GIỮ')

    while (!bossWarning(run)) stepFishing(run, 16)
    syncAdventureCommandDom(refs, adventureHudSnapshot(run, 'vi'))
    expect(refs.commandMain!.getAttribute('data-tone')).toBe('warn')
    expect(refs.commandAction!.textContent).toBe('GIỮ TIẾP')

    // At exact transition to release cue, synchronous DOM update never keeps HOLD/KEEP HOLDING.
    while (fishingFightCue(run) !== 'release') stepFishing(run, 16)
    syncAdventureCommandDom(refs, adventureHudSnapshot(run, 'vi'))
    expect(fishingFightCue(run)).toBe('release')
    expect(refs.commandBox!.getAttribute('data-tone')).toBe('release')
    expect(refs.commandMain!.getAttribute('data-tone')).toBe('release')
    expect(refs.commandAction!.textContent).toBe('NHẢ')
    expect(refs.castButton!.getAttribute('aria-label')).toBe('NHẢ')

    // During rehook on ID 48, command bar is locked out from acting while canvas target stays active.
    const twin = engageSingleBoss(48)
    for (let b = 0; b < 2; b++) {
      const cyc = fightCycle(twin)
      twin.held = true
      stepFishing(twin, twin.voyage!.holdMs)
      twin.held = false
      stepFishing(twin, cyc - twin.voyage!.holdMs)
    }
    expect(canCommandBarAct(twin)).toBe(false)
    syncAdventureCommandDom(refs, adventureHudSnapshot(twin, 'vi'))
    expect(refs.commandMain!.getAttribute('data-rehook')).toBe('true')

    // Frame delta clamp preserves parity values (16.67, 33.33, 50) and prevents >50ms hitches from skipping RELEASE.
    expect(clampFrameDelta(-5)).toBe(0)
    expect(clampFrameDelta(16.67)).toBe(16.67)
    expect(clampFrameDelta(33.33)).toBe(33.33)
    expect(clampFrameDelta(50)).toBe(50)
    expect(clampFrameDelta(477)).toBe(50)
    expect(clampFrameDelta(1009)).toBe(50)
  })

  it('translates all Phase 2A boss phases, UI controls, and short rod names into Vietnamese without leftover English', () => {
    expect(adventureUiLabels('vi').map).toBe('Bản đồ')
    expect(adventureRodLabel(0, 'en')).toBe('Bamboo')
    expect(adventureRodLabel(0, 'vi')).toBe('Cần tre')

    const expectedViPhases: Array<[number, number, string]> = [
      [44, 0, 'Nhiệt'],
      [48, 0, 'Song sinh 1'],
      [48, 2, 'Song sinh 2'],
      [52, 0, 'Khóa càng'],
      [60, 0, 'Chớp đôi'],
      [96, 0, 'Xung sáng'],
      [100, 0, 'Khiên'],
      [100, 2, 'Móc · Sóng'],
      [100, 4, 'Cuồng nộ'],
    ]
    for (const [stage, cleanBeats, expectedPhase] of expectedViPhases) {
      const run = pondRun(10, fresh, stage)
      run.cleanBeats = cleanBeats
      const snap = adventureHudSnapshot(run, 'vi')
      expect(snap.stripPhase).toContain(expectedPhase)
      expect(snap.stripPhase).not.toMatch(/First twin|Second twin|Heat|Claw lock|Double flash|Pulse|Armor|Rehook|Frenzy/)
    }
  })
})
