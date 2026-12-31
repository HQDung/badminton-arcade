import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  RACE_DRIFT_TUNING,
  createManualDriftState,
  driftTurboMultiplier,
  resetManualDriftState,
  stepFreeDrive,
  stepManualDrift,
  type FreeDriveState,
} from './raceTuning'
import { parseRaceRoomCommand } from './raceRoomProtocol'
import { createRaceSimulation, stepRaceSimulation } from './raceSimulation'
import { streetHalfWidth } from '../track/grandPrix'
import { RaceHud, type RaceHudState } from '../ui/RaceHud'
import { copyFor } from '../../../i18n'
import { vi } from '../../../i18n.vi'

function makeCar(overrides?: Partial<FreeDriveState>): FreeDriveState {
  return {
    total: 0,
    lat: 0,
    speed: 8,
    heading: 0,
    yawRate: 0,
    velS: 8,
    velLat: 0,
    ...overrides,
  }
}

function advance(state: ReturnType<typeof createManualDriftState>, seconds: number, steer = 1, speed = 8, driftHeld = true) {
  const dt = 0.02
  const steps = Math.round(seconds / dt)
  let last = stepManualDrift(state, { driftHeld, steer, speed, dt: 0, onEdge: false, hitRock: false })
  for (let i = 0; i < steps; i++) {
    last = stepManualDrift(state, { driftHeld, steer, speed, dt, onEdge: false, hitRock: false })
  }
  return last
}

describe('manual drift & mini-turbo (step 3/6)', () => {
  it('cancels a charged drift released on takeoff without granting turbo', () => {
    const state = createManualDriftState()
    advance(state, RACE_DRIFT_TUNING.hopDurationSec + 0.5)
    expect(state.level).toBeGreaterThan(0)
    const result = stepManualDrift(state, { driftHeld: false, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false, airborne: true })
    expect(result.boostMs).toBe(0)
    expect(result.canceled).toBe(true)
  })

  it('requires speed, steering, and a fresh press; does not spam while held', () => {
    const d = createManualDriftState()
    // Too slow.
    let res = stepManualDrift(d, { driftHeld: true, steer: 1, speed: 3, dt: 0.02, onEdge: false, hitRock: false })
    expect(res.startedHop).toBe(false)
    // Speed picks up while still held: must NOT re-trigger.
    res = stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(res.startedHop).toBe(false)
    // Release and press again without steering: must NOT trigger.
    stepManualDrift(d, { driftHeld: false, steer: 0, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    res = stepManualDrift(d, { driftHeld: true, steer: 0.1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(res.startedHop).toBe(false)
    // Fresh press with speed + steer: triggers hop once.
    stepManualDrift(d, { driftHeld: false, steer: 0, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    res = stepManualDrift(d, { driftHeld: true, steer: -0.8, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(res.startedHop).toBe(true)
    expect(d.phase).toBe('hop')
    expect(d.sign).toBe(-1)
    expect(d.active).toBe(false)
  })

  it('hops once, then charges strictly after landing across <0.4s / >=0.4s / >=1.2s boundaries', () => {
    const d = createManualDriftState()
    // Enter hop.
    const start = stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(start.startedHop).toBe(true)
    // Midway through hop: lift > 0, not yet sliding, no charge.
    stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.05, onEdge: false, hitRock: false })
    expect(d.phase).toBe('hop')
    expect(d.hopLift).toBeGreaterThan(0)
    expect(d.hopLift).toBeLessThanOrEqual(RACE_DRIFT_TUNING.hopHeightM + 1e-6)
    expect(d.chargeTime).toBe(0)

    // Land hop.
    stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.05, onEdge: false, hitRock: false })
    const landed = stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.05, onEdge: false, hitRock: false })
    expect(landed.landedSlide).toBe(true)
    expect(d.phase).toBe('slide')
    expect(d.active).toBe(true)
    expect(d.hopLift).toBe(0)

    // < 0.4s: smoke only, no turbo on release.
    advance(d, 0.30)
    expect(d.level).toBe(0)
    const rel0 = stepManualDrift(d, { driftHeld: false, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(rel0.boostMs).toBe(0)
    expect(rel0.releasedLevel).toBe(0)

    // >= 0.4s: blue sparks (tier 1), 1.5s +25%.
    const d1 = createManualDriftState()
    stepManualDrift(d1, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    advance(d1, RACE_DRIFT_TUNING.hopDurationSec + 0.42)
    expect(d1.level).toBe(1)
    const rel1 = stepManualDrift(d1, { driftHeld: false, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(rel1.releasedLevel).toBe(1)
    expect(rel1.boostMs).toBe(1500)
    expect(driftTurboMultiplier(rel1.releasedLevel)).toBeCloseTo(1.25, 5)

    // >= 1.2s: orange sparks (tier 2), 1.5s +45%.
    const d2 = createManualDriftState()
    stepManualDrift(d2, { driftHeld: true, steer: -1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    advance(d2, RACE_DRIFT_TUNING.hopDurationSec + 1.22)
    expect(d2.level).toBe(2)
    const rel2 = stepManualDrift(d2, { driftHeld: false, steer: -1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(rel2.releasedLevel).toBe(2)
    expect(rel2.boostMs).toBe(1500)
    expect(driftTurboMultiplier(rel2.releasedLevel)).toBeCloseTo(1.45, 5)
  })

  it('cancels without turbo on early release, rock hit, edge, airborne, or reset (blur/pause)', () => {
    const d = createManualDriftState()
    stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    stepManualDrift(d, { driftHeld: true, steer: 1, speed: 8, dt: 0.05, onEdge: false, hitRock: false })
    const earlyRel = stepManualDrift(d, { driftHeld: false, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    expect(earlyRel.canceled).toBe(true)
    expect(earlyRel.boostMs).toBe(0)

    const d2 = createManualDriftState()
    stepManualDrift(d2, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    advance(d2, RACE_DRIFT_TUNING.hopDurationSec + 0.8)
    expect(d2.level).toBe(1)
    const rockCancel = stepManualDrift(d2, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: true })
    expect(rockCancel.canceled).toBe(true)
    expect(rockCancel.boostMs).toBe(0)

    // Blur/pause reset clears charge without granting turbo.
    const d3 = createManualDriftState()
    stepManualDrift(d3, { driftHeld: true, steer: 1, speed: 8, dt: 0.02, onEdge: false, hitRock: false })
    advance(d3, RACE_DRIFT_TUNING.hopDurationSec + 1.3)
    expect(d3.level).toBe(2)
    resetManualDriftState(d3)
    expect(d3.phase).toBe('none')
    expect(d3.level).toBe(0)
    expect(d3.active).toBe(false)
    expect(d3.heldPrev).toBe(false)
  })

  it('increases yaw and preserves slide inertia while drifting, and thrusts forward during turbo even without throttle', () => {
    const gripCar = makeCar()
    const driftCar = makeCar()
    for (let i = 0; i < 10; i++) {
      stepFreeDrive(gripCar, { steer: 1, throttle: 1, brake: 0, maxSpeed: 9, dt: 0.04, trackTurn: 0, halfWidth: streetHalfWidth })
      stepFreeDrive(driftCar, { steer: 1, throttle: 1, brake: 0, maxSpeed: 9, dt: 0.04, trackTurn: 0, halfWidth: streetHalfWidth, driftActive: true, driftSign: 1 })
    }
    expect(driftCar.heading).toBeGreaterThan(gripCar.heading)
    const gripSlip = Math.abs(gripCar.heading - Math.atan2(gripCar.velLat, gripCar.velS))
    const driftSlip = Math.abs(driftCar.heading - Math.atan2(driftCar.velLat, driftCar.velS))
    expect(driftSlip).toBeGreaterThan(gripSlip)

    // Turbo thrusts forward even when throttle is released (0).
    const turboCar = makeCar({ speed: 7, velS: 7 })
    stepFreeDrive(turboCar, {
      steer: 0, throttle: 0, brake: 0, maxSpeed: 9 * 1.45, dt: 0.05,
      trackTurn: 0, halfWidth: streetHalfWidth, turboBoost: true,
    })
    expect(turboCar.speed).toBeGreaterThan(7)
  })

  it('validates drift input in protocol and runs manual drift in online simulation', () => {
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 1, steer: 0.5, throttle: 1, brake: 0, drift: true })))
      .toEqual({ type: 'race_input', round: 1, seq: 1, steer: 0.5, throttle: 1, brake: 0, drift: true })
    expect(parseRaceRoomCommand(JSON.stringify({ type: 'race_input', round: 1, seq: 1, steer: 0.5, drift: 'yes' }))).toBeNull()

    const sim = createRaceSimulation([{ id: 'p1', pace: 'brisk' }, { id: 'p2', pace: 'brisk' }], 1, 2, 1, 'city')
    const p1 = sim.cars[0]
    p1.total = 10
    p1.speed = 8
    p1.velS = 8
    const inputs = new Map([['p1', { steer: 1, throttle: 1, brake: 0, drift: true }]])
    // Run past hop + 0.45s slide charge.
    for (let i = 0; i < 16; i++) stepRaceSimulation(sim, inputs)
    expect(p1.manualDrift.phase).toBe('slide')
    expect(p1.manualDrift.level).toBeGreaterThanOrEqual(1)
    expect(p1.carve.active).toBe(true)

    // Release drift with throttle = 0: turbo must still fire and thrust forward!
    inputs.set('p1', { steer: 0, throttle: 0, brake: 0, drift: false })
    const speedAtRelease = p1.speed
    stepRaceSimulation(sim, inputs)
    expect(p1.turboLevel).toBeGreaterThanOrEqual(1)
    expect(p1.driftReleaseTick).toBe(sim.tick)
    stepRaceSimulation(sim, inputs)
    expect(p1.speed).toBeGreaterThan(speedAtRelease - 0.5)
  })

  it('renders mobile Drift button and EN/VI drift copy', () => {
    const hud: RaceHudState = {
      place: 1, total: 6, lap: 1, laps: 3, sector: 0, elapsedSec: 10, countdown: 0,
      flyover: false, podium: false, boost: false, carveLevel: 2, carveSign: 1, wobble: false,
      speed: 9, gliding: false, xuCount: 2, progress: [], item: null, itemCharges: 0,
      itemSpinning: false, guide: '', underwater: false, rock: false, edge: false,
      finalStretch: false, trickOpen: false, drafting: false, callout: '', incomingThreat: false,
      pushOffOpen: false, glideCue: 'none', glideSpeedPct: 0,
    }
    const noop = () => {}
    const enHtml = renderToStaticMarkup(createElement(RaceHud, {
      text: copyFor.en, hud, xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop, onDrift: noop,
    }))
    expect(enHtml).toContain('race-drift-btn')
    expect(enHtml).toContain('data-tier="2"')
    expect(vi.race.driftLevel(1)).toContain('+25%')
    expect(vi.race.driftLevel(2)).toContain('+45%')
    expect(copyFor.en.race.driftGuideKeys('A', 'D')).toContain('Space/Shift')
  })
})
