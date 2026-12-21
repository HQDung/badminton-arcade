import { describe, expect, it } from 'vitest'
import {
  createNinjaLeadMotion, ninjaLeadAnchor, ninjaLeadAnchorYaw, stepNinjaLeadMotion,
} from './ninjaLeadMotion'
import {
  createVillageDogMotion, stepVillageDogMotion, villageDogAnchor, villageDogAnchorYaw,
  villageDogFriendlyRadius,
} from './villageDogMotion'

function simulateNinjaLead(hz: number, seconds: number) {
  const state = createNinjaLeadMotion()
  const steps = Math.round(seconds * hz)
  for (let i = 0; i < steps; i++) stepNinjaLeadMotion(state, 1 / hz)
  return state
}

describe('Ninja Lead motion', () => {
  it('creeps, bursts, swerves with a left signal, then turns around', () => {
    const state = createNinjaLeadMotion()
    const modes = new Set<string>()
    let maxSpeed = 0
    let minZ = Infinity
    let maxZ = -Infinity
    let signalSeen = false
    for (let i = 0; i < 220; i++) {
      stepNinjaLeadMotion(state, 0.1)
      modes.add(state.mode)
      maxSpeed = Math.max(maxSpeed, state.speed)
      minZ = Math.min(minZ, state.z)
      maxZ = Math.max(maxZ, state.z)
      if (state.signalLeft && state.signalPulse > 0) signalSeen = true
    }
    expect([...modes].sort()).toEqual(['burst', 'creep', 'pause', 'swerve'])
    expect(maxSpeed).toBeGreaterThan(2)
    expect(signalSeen).toBe(true)
    expect(minZ).toBeGreaterThanOrEqual(29.6 - 1e-6)
    expect(maxZ).toBeLessThanOrEqual(33.38 + 1e-6)
    expect(state.cycle).toBeGreaterThan(0)
  })

  it('matches direction and position at 30, 60 and 120 Hz', () => {
    const fast = simulateNinjaLead(120, 6.2)
    for (const hz of [30, 60]) {
      const state = simulateNinjaLead(hz, 6.2)
      expect(state.direction).toBe(fast.direction)
      expect(state.cycle).toBe(fast.cycle)
      expect(state.z).toBeCloseTo(fast.z, 3)
      expect(state.x).toBeCloseTo(fast.x, 3)
      expect(state.yaw).toBeCloseTo(fast.yaw, 3)
    }
  })

  it('reverses once when entering a pause and keeps that direction after it', () => {
    const state = createNinjaLeadMotion()
    while (state.mode !== 'pause') stepNinjaLeadMotion(state, 1 / 60)
    const direction = state.direction
    const pausedZ = state.z
    expect(direction).toBe(-1)
    for (let i = 0; i < 75; i++) stepNinjaLeadMotion(state, 1 / 60)
    expect(state.direction).toBe(direction)
    expect(state.mode).toBe('creep')
    expect((state.z - pausedZ) * direction).toBeGreaterThan(0.01)
  })

  it('holds still at the plaza anchor under reduced motion', () => {
    const state = createNinjaLeadMotion()
    stepNinjaLeadMotion(state, 0.1, true)
    expect(state.x).toBe(ninjaLeadAnchor.x)
    expect(state.z).toBe(ninjaLeadAnchor.z)
    expect(state.yaw).toBeCloseTo(ninjaLeadAnchorYaw)
    expect(state.moving).toBe(false)
    expect(state.signalLeft).toBe(false)
  })
})

describe('Vietnamese Village Dog motion', () => {
  it('cycles through idle, trot, sit, bark and sniff', () => {
    const state = createVillageDogMotion()
    const modes = new Set<string>()
    let trotX = 0
    for (let i = 0; i < 140; i++) {
      stepVillageDogMotion(state, 0.1)
      modes.add(state.mode)
      if (state.mode === 'trot' && state.moving) trotX = Math.min(trotX, state.x - villageDogAnchor.x)
    }
    expect([...modes].sort()).toEqual(['bark', 'idle', 'sit', 'sniff', 'trot'])
    expect(trotX).toBeLessThan(-0.3)
    expect(state.yaw).toBeCloseTo(villageDogAnchorYaw)
  })

  it('turns friendly near the player and relaxes again when they leave', () => {
    const state = createVillageDogMotion()
    for (let i = 0; i < 30; i++) {
      stepVillageDogMotion(state, 0.1, villageDogAnchor.x + villageDogFriendlyRadius * 0.4, villageDogAnchor.z)
    }
    expect(state.friendly).toBeGreaterThan(0.7)
    const friendlyHeadYaw = state.headYaw
    for (let i = 0; i < 80; i++) {
      stepVillageDogMotion(state, 0.1, villageDogAnchor.x + 20, villageDogAnchor.z + 20)
    }
    expect(state.friendly).toBeLessThan(0.05)
    expect(Math.abs(state.headYaw - friendlyHeadYaw)).toBeGreaterThan(0.01)
  })

  it('freezes the pose under reduced motion', () => {
    const state = createVillageDogMotion()
    stepVillageDogMotion(state, 1, villageDogAnchor.x, villageDogAnchor.z, true)
    expect(state.mode).toBe('idle')
    expect(state.x).toBe(villageDogAnchor.x)
    expect(state.z).toBe(villageDogAnchor.z)
    expect(state.friendly).toBe(0)
    expect(state.headYaw).toBe(0)
  })
})
