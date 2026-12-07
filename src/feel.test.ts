import { describe, expect, it } from 'vitest'
import {
  canTapRetry,
  isPressureRimActive,
  nearMissFreezeMs,
  nearMissFreezeRemaining,
  opponentTelegraph,
  retryLockMs,
  shouldTriggerRecordFireworks,
  streakLightTier1,
  streakLightTier2,
  streakSignTier,
} from './feel'

describe('Đợt 1 — Cảm giác Flappy Bird & Đèn mốc chuỗi Minecraft', () => {
  it('holds a ~150 ms near-miss hitstop freeze when motion is enabled and skips it in reduced motion', () => {
    expect(nearMissFreezeMs).toBe(150)
    expect(nearMissFreezeRemaining(1000, 1000, false)).toBe(150)
    expect(nearMissFreezeRemaining(1000, 1075, false)).toBe(75)
    expect(nearMissFreezeRemaining(1000, 1150, false)).toBe(0)
    expect(nearMissFreezeRemaining(1000, 1250, false)).toBe(0)
    expect(nearMissFreezeRemaining(1000, 1050, true)).toBe(0)
  })

  it('enforces a ~300 ms anti-misclick lock before enabling instant tap-anywhere retry', () => {
    expect(retryLockMs).toBe(300)
    expect(canTapRetry(5000, 5000)).toBe(false)
    expect(canTapRetry(5000, 5299)).toBe(false)
    expect(canTapRetry(5000, 5300)).toBe(true)
    expect(canTapRetry(5000, 5800)).toBe(true)
  })

  it('distinguishes Drive (low crouch, forward lean, negative swing) vs Lift (upward scoop, back lean, positive swing)', () => {
    const drive = opponentTelegraph('drive', -280)
    const lift = opponentTelegraph('lift', -280)
    const neutral = opponentTelegraph('short', -280)

    expect(drive.kind).toBe('drive')
    expect(lift.kind).toBe('lift')
    expect(neutral.kind).toBe('standard')

    expect(drive.crouch).toBeLessThan(lift.crouch)
    expect(drive.lean).toBeGreaterThan(0)
    expect(lift.lean).toBeLessThan(0)
    expect(drive.swingOffset).toBeLessThan(0)
    expect(lift.swingOffset).toBeGreaterThan(0)
    expect(lift.windupLift).toBeGreaterThan(drive.windupLift)

    // Outside wind-up window returns neutral
    expect(opponentTelegraph('drive', -700).kind).toBe('standard')
    expect(opponentTelegraph('lift', 200).kind).toBe('standard')
  })

  it('maps streak milestones to camera-facing LED light tiers (0 for <5, 1 for 5–9, 2 for 10+)', () => {
    expect(streakSignTier(0)).toBe(0)
    expect(streakSignTier(streakLightTier1 - 1)).toBe(0)
    expect(streakSignTier(streakLightTier1)).toBe(1)
    expect(streakSignTier(streakLightTier2 - 1)).toBe(1)
    expect(streakSignTier(streakLightTier2)).toBe(2)
    expect(streakSignTier(25)).toBe(2)
  })

  it('activates court pressure rim at streak >= 10 and triggers 4-corner fireworks once when breaking personal best streak', () => {
    expect(isPressureRimActive(0)).toBe(false)
    expect(isPressureRimActive(9)).toBe(false)
    expect(isPressureRimActive(10)).toBe(true)
    expect(isPressureRimActive(15)).toBe(true)

    // Never triggers when no prior record exists (first run)
    expect(shouldTriggerRecordFireworks(5, 0, false)).toBe(false)
    // Never triggers until strictly exceeding previous best
    expect(shouldTriggerRecordFireworks(8, 8, false)).toBe(false)
    // Triggers once at the exact breakthrough hit
    expect(shouldTriggerRecordFireworks(9, 8, false)).toBe(true)
    // Does not spam after already celebrated in the same run
    expect(shouldTriggerRecordFireworks(10, 8, true)).toBe(false)
  })
})
