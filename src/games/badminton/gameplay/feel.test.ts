import { describe, expect, it } from 'vitest'
import {
  returnAccent,
  cameraNudgeAt,
  cameraNudgeMs,
  canTapRetry,
  fireSmashHitStopMs,
  freezeRemaining,
  hitStopMs,
  isPressureRimActive,
  nearMissFreezeMs,
  nearMissFreezeRemaining,
  opponentTelegraph,
  perfectHitStopMs,
  rallyMusicLevel,
  retryLockMs,
  scoreMultiplier,
  shouldTriggerRecordFireworks,
  streakLightTier1,
  streakLightTier2,
  streakSignTier,
  streakTierLabel,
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

  it.each(['drive', 'lift'] as const)('joins the %s wind-up and follow-through at the neutral contact pose', reply => {
    for (const at of [-561, -560, -1, 0, 1, 89, 90, 91]) {
      const { crouch, lean, swingOffset, windupLift } = opponentTelegraph(reply, at)
      for (const offset of [crouch, lean, swingOffset, windupLift]) {
        expect(Math.abs(offset)).toBeLessThan(0.001)
      }
    }
    expect(Math.abs(opponentTelegraph(reply, 45).swingOffset)).toBeGreaterThan(0.1)
  })

  it('maps streak milestones to camera-facing LED light tiers (0 for <5, 1 for 5–9, 2 for 10+)', () => {
    expect(streakSignTier(0)).toBe(0)
    expect(streakSignTier(streakLightTier1 - 1)).toBe(0)
    expect(streakSignTier(streakLightTier1)).toBe(1)
    expect(streakSignTier(streakLightTier2 - 1)).toBe(1)
    expect(streakSignTier(streakLightTier2)).toBe(2)
    expect(streakSignTier(25)).toBe(2)
  })

  it('names the visible difficulty tier and multiplies points at ×5 and ×10 streaks', () => {
    expect(streakTierLabel(0)).toBe('Warm-up')
    expect(streakTierLabel(streakLightTier1 - 1)).toBe('Warm-up')
    expect(streakTierLabel(streakLightTier1)).toBe('Flow')
    expect(streakTierLabel(streakLightTier2 - 1)).toBe('Flow')
    expect(streakTierLabel(streakLightTier2)).toBe('Pressure')

    expect(scoreMultiplier(0)).toBe(1)
    expect(scoreMultiplier(streakLightTier1 - 1)).toBe(1)
    expect(scoreMultiplier(streakLightTier1)).toBe(2)
    expect(scoreMultiplier(streakLightTier2 - 1)).toBe(2)
    expect(scoreMultiplier(streakLightTier2)).toBe(3)
    expect(scoreMultiplier(30)).toBe(3)
  })

  it('holds a 50 ms perfect hit-stop (60 ms on Fire Smash) and skips it in reduced motion', () => {
    expect(perfectHitStopMs).toBe(50)
    expect(fireSmashHitStopMs).toBe(60)
    expect(hitStopMs(false)).toBe(50)
    expect(hitStopMs(true)).toBe(60)
    expect(freezeRemaining(1000, 1000, hitStopMs(false), false)).toBe(50)
    expect(freezeRemaining(1000, 1030, hitStopMs(false), false)).toBe(20)
    expect(freezeRemaining(1000, 1050, hitStopMs(false), false)).toBe(0)
    expect(freezeRemaining(1000, 1010, hitStopMs(false), true)).toBe(0)
  })

  it('decays a short camera nudge to zero for Fire Smash and misses', () => {
    expect(cameraNudgeMs).toBeGreaterThanOrEqual(200)
    expect(cameraNudgeAt(-1)).toBe(0)
    expect(cameraNudgeAt(0)).toBe(0)
    expect(Math.abs(cameraNudgeAt(80))).toBeGreaterThan(0.05)
    expect(cameraNudgeAt(cameraNudgeMs)).toBe(0)
    expect(cameraNudgeAt(cameraNudgeMs + 50)).toBe(0)
  })

  it('raises the rally music bed with the streak and clamps at full night pressure', () => {
    expect(rallyMusicLevel(0)).toBe(0)
    expect(rallyMusicLevel(-3)).toBe(0)
    expect(rallyMusicLevel(Number.NaN)).toBe(0)
    expect(rallyMusicLevel(streakLightTier1)).toBeCloseTo(0.5, 5)
    expect(rallyMusicLevel(streakLightTier2)).toBe(1)
    expect(rallyMusicLevel(40)).toBe(1)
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

it('matches contact feedback to the awarded return even when fire resets charge', () => {
  const hit = { fireSmash: false, clutchSave: false, perfectCharge: 0 }
  expect(returnAccent(hit)).toBe('good')
  expect(returnAccent({ ...hit, perfectCharge: 2 })).toBe('perfect')
  expect(returnAccent({ ...hit, clutchSave: true })).toBe('clutch')
  expect(returnAccent({ ...hit, fireSmash: true })).toBe('fire')
})


describe('quick corner reach', () => {
  it('reaches and recovers without motion when reduced', async () => {
    const { quickCornerReach } = await import('./feel')
    expect(quickCornerReach(0, false)).toBe(0)
    expect(quickCornerReach(0.5, false)).toBeCloseTo(0.3)
    expect(quickCornerReach(1, false)).toBe(0)
    expect(quickCornerReach(0.5, true)).toBe(0)
  })
})
