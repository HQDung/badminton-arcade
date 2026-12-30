import { describe, expect, it } from 'vitest'
import { pondRun } from '../gameplay/fishing'
import { castFishing, fishingAimTarget, rodX, stepFishing } from '../gameplay/fishing.hot'
import { sampleKelpCurrent } from '../rendering/art/fishingArt.hot'
import { fishingCopy } from '../i18n/fishingI18n'
import { formatWrongTargetMessage } from '../gameplay/fishingPrompt'
import {
  isPearlLit,
  isPearlStage,
  isPinActive,
  isPinPeak,
  isPinStage,
  missionSide,
  pearlWarnMs,
  pinFishLayerY,
  pinWarnMs,
  recordCatch,
  useTool,
} from '../modes/voyage/voyage.hot'

const fresh = { motor: false, album: 0 }

function placeFish(run: ReturnType<typeof pondRun>, fish: ReturnType<typeof pondRun>['fish'][number], x: number, y: number) {
  fish.x = x
  fish.y = y
  fish.lane = y
  fish.offset = 0
  fish.speed = 0
  fish.span = 0
  fish.readyAt = 0
}

describe('Slice 1: Pin stages (30, 62, 86, 106)', () => {
  it.each([30, 62, 86, 106])('enforces two-layer water and aim lock on stage %i', stage => {
    expect(isPinStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    run.started = true
    const pin = run.fish.find(f => f.tool === 'pin')!
    const fish = run.fish.find(f => f.species && !f.tool)!
    placeFish(run, fish, rodX, 260)
    pin.readyAt = 99999
    run.fish = [pin, fish]
    run.angle = 0

    // Without active pin: aim never locks onto deep fish.
    expect(isPinActive(run)).toBe(false)
    expect(fishingAimTarget(run, 0, false)).toBe(-1)
    expect(fishingAimTarget(run, 0, true)).toBe(-1)

    // Pin in shallow layer (y=177) CAN be targeted directly.
    placeFish(run, pin, rodX, 177)
    expect(fishingAimTarget(run, 0, false)).toBe(0)

    // Casting past the pin layer into fish layer without pin deflects cleanly and keeps combo.
    pin.readyAt = 99999
    run.combo = 3
    run.voyage!.errors = 0
    expect(castFishing(run)).toBe(true)
    stepFishing(run, 2500)
    expect(run.voyage!.pinDeflectAt).toBeDefined()
    expect(run.voyage!.pinDeflectY).toBeLessThanOrEqual(pinFishLayerY + 0.01)
    expect(run.combo).toBe(3)
    expect(run.voyage!.errors).toBe(0)
    expect(run.phase).toBe('aim')
    expect(run.voyage!.progress).toBe(0)
  })

  it('allows catching during the final 1s shiver and deflects only at exact expiry t >= v.until', () => {
    const run = pondRun(42, fresh, 30)
    run.started = true
    const pin = run.fish.find(f => f.tool === 'pin')!
    const seahorse = run.fish.find(f => f.species === 'Seahorse')!
    placeFish(run, seahorse, rodX, 250)
    run.fish = [pin, seahorse]

    useTool(run, pin)
    expect(isPinActive(run)).toBe(true)

    // Enter last 1s warning window (600ms left): visual current shivers, but fish IS still catchable.
    run.motion = run.voyage!.until - 600
    expect(run.voyage!.until - run.motion).toBeLessThanOrEqual(pinWarnMs)
    const warnFlow = sampleKelpCurrent(run, false)
    expect(warnFlow.visibility).toBeGreaterThan(0)
    expect(Math.abs(warnFlow.velocity)).toBeGreaterThan(0)
    run.angle = 0
    expect(fishingAimTarget(run, 0, false)).toBe(1)
    expect(castFishing(run)).toBe(true)
    stepFishing(run, 2000)
    expect(run.voyage!.progress).toBe(1)

    // Reset seahorse and test exact expiry boundary (t === v.until): now locked and deflected.
    const run2 = pondRun(42, fresh, 30)
    run2.started = true
    const pin2 = run2.fish.find(f => f.tool === 'pin')!
    const sh2 = run2.fish.find(f => f.species === 'Seahorse')!
    placeFish(run2, sh2, rodX, 260)
    run2.fish = [pin2, sh2]
    useTool(run2, pin2)
    pin2.readyAt = 99999
    run2.motion = run2.voyage!.until
    expect(isPinActive(run2)).toBe(false)
    run2.angle = 0
    expect(fishingAimTarget(run2, 0, false)).toBe(-1)
    expect(castFishing(run2)).toBe(true)
    stepFishing(run2, 2000)
    expect(run2.voyage!.progress).toBe(0)
    expect(run2.voyage!.pinDeflectAt).toBeDefined()
  })

  it('distinguishes peak vs normal flow on stage 86 and records rejection feedback', () => {
    const run = pondRun(42, fresh, 86)
    const pin = run.fish.find(f => f.tool === 'pin')!
    pin.x = 300
    pin.y = 177

    // Non-peak (t = 0 => sin(0) = 0)
    run.motion = 0
    expect(isPinPeak(86, 0)).toBe(false)
    useTool(run, pin)
    expect(isPinActive(run)).toBe(false)
    expect(run.voyage!.pinRejectAt).toBe(0)
    expect(run.voyage!.pinRejectX).toBe(300)
    expect(run.voyage!.pinTotalMs).toBeUndefined()

    // Peak (t = 2800 => |sin(2800/1600)| >= 0.7)
    run.motion = 2800
    expect(isPinPeak(86, 2800)).toBe(true)
    useTool(run, pin)
    expect(isPinActive(run)).toBe(true)
    expect(run.voyage!.pinRejectAt).toBeUndefined()
    expect(run.voyage!.pinTotalMs).toBeGreaterThan(0)
  })

  it('samples non-zero flow before pinning across all 4 pin stages and brakes to zero after pinDropMs', () => {
    for (const stage of [30, 62, 86, 106]) {
      const run = pondRun(42, fresh, stage)
      run.motion = stage === 86 ? 2800 : 1200
      const before = sampleKelpCurrent(run, false)
      expect(before.visibility).toBeGreaterThan(0)
      useTool(run, run.fish.find(f => f.tool === 'pin')!)
      run.motion += 600
      const after = sampleKelpCurrent(run, false)
      expect(after.velocity).toBe(0)
      expect(after.visibility).toBe(0)
    }
  })
})

describe('Slice 1: Pearl stages (46, 66, 74, 110)', () => {
  it.each([46, 66, 74, 110])('tracks pearl lighting metadata and warning window on stage %i', stage => {
    expect(isPearlStage(stage)).toBe(true)
    const run = pondRun(42, fresh, stage)
    const pearl = run.fish.find(f => f.tool === 'pearl')!
    pearl.x = 240
    pearl.y = 177
    expect(isPearlLit(run)).toBe(false)

    run.motion = 100
    useTool(run, pearl)
    expect(isPearlLit(run)).toBe(true)
    expect(run.voyage!.pearlStartMs).toBe(100)
    expect(run.voyage!.pearlTotalMs).toBeGreaterThan(pearlWarnMs)
    expect(run.voyage!.pearlX).toBe(240)
    expect(run.voyage!.pearlY).toBe(177)

    run.motion = run.voyage!.until
    expect(isPearlLit(run)).toBe(false)
  })

  it('marks firstCatch on stage 74, requires a distinct second fish, and keeps expiry untouched on re-hook', () => {
    const run = pondRun(42, fresh, 74)
    const v = run.voyage!
    const [a, b] = run.fish
    const pearl = run.fish.find(f => f.tool === 'pearl')!
    run.motion = 0
    useTool(run, pearl)
    const expiry = v.until

    // First catch sets firstCatch and blocks re-counting the same fish
    v.contact = 500
    v.pending = missionSide(run, a, 500, a.x)
    run.motion = 900
    recordCatch(run, a)
    expect(v.firstCatch).toBe(a)
    expect(missionSide(run, a, 1200, a.x)).toBe(0)
    expect(missionSide(run, b, 1200, b.x)).toBe(1)

    // Re-hooking pearl while lit preserves expiry and firstCatch
    run.motion = 1500
    useTool(run, pearl)
    expect(v.until).toBe(expiry)
    expect(v.firstCatch).toBe(a)
    expect(v.pearlStartMs).toBe(0)

    // Second distinct fish completes the pair and clears firstCatch
    v.contact = 2000
    v.pending = missionSide(run, b, 2000, b.x)
    run.motion = 2400
    recordCatch(run, b)
    expect(v.progress).toBe(1)
    expect(v.firstCatch).toBeUndefined()
  })

  it('shows 1/2 catch copy instead of pearl-perfect error on stage 74 after first catch (EN/VI)', () => {
    for (const lang of ['en', 'vi'] as const) {
      const { hud } = fishingCopy(lang)
      const afterFirst = formatWrongTargetMessage({
        stageNum: 74,
        metric: 'combo',
        tool: 'pearl',
        goalText: 'Moon pairs',
        toolName: 'Echo Pearl',
        pearlLit: true,
        hasFirstCatch: true,
        hud,
      })
      expect(afterFirst).toBe(hud.moonNeedOneMore)
      expect(afterFirst).not.toBe(hud.caughtNeedPearlPerfect)

      const beforeLight = formatWrongTargetMessage({
        stageNum: 74,
        metric: 'combo',
        tool: 'pearl',
        goalText: 'Moon pairs',
        toolName: 'Echo Pearl',
        pearlLit: false,
        hasFirstCatch: false,
        hud,
      })
      expect(beforeLight).toBe(hud.caughtNeedTool('Echo Pearl'))
      expect(beforeLight).not.toBe(hud.caughtNeedPearlPerfect)
    }
    expect(fishingCopy('vi').hud.moonLit).toBe('Hồ sáng lên! Bắt 2 cá khác nhau')
    expect(fishingCopy('en').hud.moonLit).toBe('Lake lit! Catch 2 different fish')
  })

  it('formats wrong-target messages with natural EN/VI copy for species and non-species goals', () => {
    const en = fishingCopy('en')
    const vi = fishingCopy('vi')

    // Species goal with known caught species (never "Need Catch pufferfish")
    const enSpecies = formatWrongTargetMessage({
      stageNum: 2,
      metric: 'puffer',
      goalText: 'Catch pufferfish',
      toolName: '',
      pearlLit: false,
      hasFirstCatch: false,
      caughtName: en.speciesNames.minnow,
      targetSpecies: en.speciesNames.puffer,
      hud: en.hud,
    })
    expect(enSpecies).toBe('Caught Striped fish — aim for Pufferfish')
    expect(enSpecies).not.toMatch(/Need Catch/i)

    const viSpecies = formatWrongTargetMessage({
      stageNum: 2,
      metric: 'puffer',
      goalText: 'Bắt cá nóc',
      toolName: '',
      pearlLit: false,
      hasFirstCatch: false,
      caughtName: vi.speciesNames.minnow,
      targetSpecies: vi.speciesNames.puffer,
      hud: vi.hud,
    })
    expect(viSpecies).toBe('Đã bắt Cá sọc — hãy nhắm Cá nóc')
    expect(viSpecies).not.toMatch(/Cần Bắt/i)

    // Species goal without caughtName
    const enUnknown = formatWrongTargetMessage({
      stageNum: 2,
      metric: 'puffer',
      goalText: 'Catch pufferfish',
      toolName: '',
      pearlLit: false,
      hasFirstCatch: false,
      targetSpecies: en.speciesNames.puffer,
      hud: en.hud,
    })
    expect(enUnknown).toBe('Wrong target — aim for Pufferfish')

    // Non-species goal (combo / fish)
    const enCombo = formatWrongTargetMessage({
      stageNum: 3,
      metric: 'combo',
      goalText: 'Fish in a row',
      toolName: '',
      pearlLit: false,
      hasFirstCatch: false,
      hud: en.hud,
    })
    expect(enCombo).toBe('Caught the wrong target — goal: Fish in a row')

    const viCombo = formatWrongTargetMessage({
      stageNum: 3,
      metric: 'combo',
      goalText: 'Cá liên tiếp',
      toolName: '',
      pearlLit: false,
      hasFirstCatch: false,
      hud: vi.hud,
    })
    expect(viCombo).toBe('Bắt nhầm mục tiêu — cần: Cá liên tiếp')
  })

  it('keeps final-second pin warning current clearly visible (normal and reduced motion)', () => {
    const run = pondRun(42, fresh, 30)
    const pin = run.fish.find(f => f.tool === 'pin')!
    run.motion = 100
    useTool(run, pin)
    run.motion = run.voyage!.until - 900
    const warn = sampleKelpCurrent(run, false)
    expect(warn.visibility).toBeGreaterThanOrEqual(0.55)
    expect(Math.abs(warn.velocity)).toBeGreaterThan(0.25)
    const warnReduced = sampleKelpCurrent(run, true)
    expect(warnReduced.visibility).toBe(0.65)
  })
})
