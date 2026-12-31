import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  RACE_CAMERA_TUNING,
  computeArcadeCameraLag,
  computeArcadeFovExtra,
  computeArcadeTurnRoll,
  computeSpeedLineIntensity,
  dampExp,
  dampTau,
  sampleMicroShakeInto,
  trackLookAheadWeight,
} from './raceTuning'
import { aimRaceView, raceView } from '../rendering/racers/raceView.hot'
import { approachYaw, pointAt, turnDelta } from '../track/grandPrix'
import { RaceSpeedLines } from '../ui/RaceSpeedLines'
import { RaceHud, type RaceHudState } from '../ui/RaceHud'
import { copyFor } from '../../../i18n'

describe('arcade race camera math (step 2/6)', () => {
  it('stays at standard FOV, zero lag, zero roll, and no speed lines when stationary', () => {
    expect(computeArcadeFovExtra(0, false, 0, false, false)).toBe(0)
    expect(computeArcadeCameraLag(0, 0, false, false, false)).toBe(0)
    expect(computeArcadeTurnRoll(0, 0, 0, false, false)).toBe(0)
    expect(computeSpeedLineIntensity(0, false, false)).toBe(0)
  })

  it('widens FOV proportionally to speed and boost, fades on steep slopes, and respects reduced/rear', () => {
    const slow = computeArcadeFovExtra(3, false, 0, false, false)
    const fast = computeArcadeFovExtra(10.5, false, 0, false, false)
    const boosted = computeArcadeFovExtra(10.5, true, 0, false, false)
    expect(fast).toBeGreaterThan(slow)
    expect(boosted).toBeGreaterThan(fast)
    expect(boosted).toBeLessThanOrEqual(RACE_CAMERA_TUNING.fovExtraCap)

    const onSteepSlope = computeArcadeFovExtra(10.5, true, 0.22, false, false)
    expect(onSteepSlope).toBe(0)

    expect(computeArcadeFovExtra(12, true, 0, true, false)).toBe(0)
    expect(computeArcadeFovExtra(12, true, 0, false, true)).toBe(0)
  })

  it('adds chase lag on speed, positive acceleration, and boost; catches up cleanly and respects reduced/rear', () => {
    const cruise = computeArcadeCameraLag(9, 0, false, false, false)
    const accel = computeArcadeCameraLag(9, 8, false, false, false)
    const boost = computeArcadeCameraLag(9, 0, true, false, false)
    expect(cruise).toBeGreaterThan(0)
    expect(accel).toBeGreaterThan(cruise)
    expect(boost).toBeGreaterThan(cruise)
    expect(computeArcadeCameraLag(9, 8, true, true, false)).toBe(0)
    expect(computeArcadeCameraLag(9, 8, true, false, true)).toBe(0)
  })

  it('damps independently of frame rate (30 vs 60 vs 120 FPS)', () => {
    const simulateExp = (fps: number) => {
      let v = 0
      const dt = 1 / fps
      for (let i = 0; i < fps; i++) v = dampExp(v, 10, dt, RACE_CAMERA_TUNING.yawFollowRate)
      return v
    }
    const simulateTau = (fps: number) => {
      let v = 0
      const dt = 1 / fps
      for (let i = 0; i < fps; i++) v = dampTau(v, 1, dt, RACE_CAMERA_TUNING.fovOpenTau)
      return v
    }
    expect(simulateExp(30)).toBeCloseTo(simulateExp(60), 3)
    expect(simulateExp(120)).toBeCloseTo(simulateExp(60), 3)
    expect(simulateTau(30)).toBeCloseTo(simulateTau(60), 3)
    expect(simulateTau(120)).toBeCloseTo(simulateTau(60), 3)
  })

  it('fades track look-ahead to zero on U-turns and 360° spins across ±π', () => {
    expect(trackLookAheadWeight(0.2)).toBe(1)
    expect(trackLookAheadWeight(RACE_CAMERA_TUNING.yawLookAheadFadeStart)).toBe(1)
    expect(trackLookAheadWeight(RACE_CAMERA_TUNING.yawLookAheadFadeEnd)).toBe(0)
    expect(trackLookAheadWeight(Math.PI)).toBe(0)

    // Facing opposite the track tangent: aimRaceView must match the car's actual heading exactly.
    const trackYaw = pointAt(20).yaw
    const backwards = turnDelta(0, trackYaw + Math.PI)
    aimRaceView(20, backwards, false)
    expect(Math.abs(turnDelta(backwards, raceView.yaw))).toBeLessThan(1e-6)

    // Sweeping past ±π stays on the shortest arc.
    const nextYaw = approachYaw(Math.PI - 0.1, -Math.PI + 0.1, 1 / 60, RACE_CAMERA_TUNING.yawFollowRateFast)
    expect(Math.abs(turnDelta(Math.PI - 0.1, nextYaw))).toBeLessThan(0.1)
  })

  it('applies subtle speed-scaled turn roll and obeys reduced/rear', () => {
    const roll = computeArcadeTurnRoll(1.5, 9, 0.02, false, false)
    expect(roll).toBeGreaterThan(0.02)
    expect(roll).toBeLessThanOrEqual(0.02 + RACE_CAMERA_TUNING.turnRollMax + 1e-6)
    expect(computeArcadeTurnRoll(1.5, 9, 0.02, true, false)).toBe(0)
    expect(computeArcadeTurnRoll(1.5, 9, 0.02, false, true)).toBe(0)
  })

  it('emits bounded micro-shake that decays to zero and shuts off under reduced motion', () => {
    const out = { x: 0, y: 0, roll: 0 }
    sampleMicroShakeInto(out, RACE_CAMERA_TUNING.shakeDurationSec * 0.7, RACE_CAMERA_TUNING.shakePosPad, false)
    expect(Math.hypot(out.x, out.y)).toBeGreaterThan(0)
    expect(Math.abs(out.x)).toBeLessThanOrEqual(RACE_CAMERA_TUNING.shakePosPad)
    expect(Math.abs(out.roll)).toBeLessThanOrEqual(RACE_CAMERA_TUNING.shakeRollAmp)

    sampleMicroShakeInto(out, 0, RACE_CAMERA_TUNING.shakePosPad, false)
    expect(out).toEqual({ x: 0, y: 0, roll: 0 })

    sampleMicroShakeInto(out, RACE_CAMERA_TUNING.shakeDurationSec * 0.5, RACE_CAMERA_TUNING.shakePosPad, true)
    expect(out).toEqual({ x: 0, y: 0, roll: 0 })
  })

  it('renders 4-corner speed lines when fast/boosting and hides them when slow, countdown, or reduced', () => {
    expect(renderToStaticMarkup(createElement(RaceSpeedLines, { speed: 2, boost: false }))).toBe('')
    expect(renderToStaticMarkup(createElement(RaceSpeedLines, { speed: 12, boost: true, reduced: true }))).toBe('')

    const boostHtml = renderToStaticMarkup(createElement(RaceSpeedLines, { speed: 11, boost: true }))
    expect(boostHtml).toContain('race-speed-lines')
    expect(boostHtml).toContain('data-corner="tl"')
    expect(boostHtml).toContain('data-corner="tr"')
    expect(boostHtml).toContain('data-corner="bl"')
    expect(boostHtml).toContain('data-corner="br"')
    expect(boostHtml).toContain('data-boost="true"')

    const baseHud: RaceHudState = {
      place: 1, total: 6, lap: 1, laps: 3, sector: 0, elapsedSec: 12, countdown: 0,
      flyover: false, podium: false, boost: true, carveLevel: 0, carveSign: 0, wobble: false,
      speed: 11, gliding: false, xuCount: 3, progress: [], item: null, itemCharges: 0,
      itemSpinning: false, guide: '', underwater: false, rock: false, edge: false,
      finalStretch: false, trickOpen: false, drafting: false, callout: '', incomingThreat: false,
      pushOffOpen: false, glideCue: 'none', glideSpeedPct: 0,
    }
    const noop = () => {}
    const hudLive = renderToStaticMarkup(createElement(RaceHud, {
      text: copyFor.en, hud: baseHud, xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
    expect(hudLive).toContain('race-speed-lines')

    const hudCountdown = renderToStaticMarkup(createElement(RaceHud, {
      text: copyFor.en, hud: { ...baseHud, countdown: 3 }, xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
    expect(hudCountdown).not.toContain('race-speed-lines')
  })
})
