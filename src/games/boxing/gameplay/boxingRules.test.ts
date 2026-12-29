import { describe, expect, it } from 'vitest'
import {
  BOXING_DT,
  RING_HALF,
  aliveCount,
  boxingRewardXu,
  createBoxingMatch,
  createSoloRoster,
} from './boxingRules'
import { stepBoxingTick } from './boxingSim.hot'
import { stepBoxingBots } from './boxingBot'

describe('Jawbreaker Ring (Đấm vào mồm) gameplay rules', () => {
  it('spawns 2 to 6 fighters inside the ring facing inward', () => {
    const match = createBoxingMatch(createSoloRoster('Tester', 6), 'brawl', 42)
    expect(match.fighters).toHaveLength(6)
    expect(match.phase).toBe('countdown')
    for (const f of match.fighters) {
      expect(Math.abs(f.x)).toBeLessThan(RING_HALF)
      expect(Math.abs(f.z)).toBeLessThan(RING_HALF)
      expect(f.alive).toBe(true)
      expect(f.daze).toBe(0)
    }
  })

  it('escalates knockback with Smash-style Daze % and eliminates fighters knocked outside the ring', () => {
    const match = createBoxingMatch(createSoloRoster('Hero', 2), 'brawl', 7)
    match.phase = 'fighting'
    const [attacker, target] = match.fighters

    // Place target near the +X rope and attacker facing +X
    attacker.x = RING_HALF - 2.2
    attacker.z = 0
    attacker.yaw = Math.PI / 2 // +X
    target.x = RING_HALF - 0.9
    target.z = 0

    // First: a light jab at 0% Daze bounces safely off the ropes (no instant 1-hit KO!)
    attacker.inputPunchHeld = true
    stepBoxingTick(match, BOXING_DT)
    attacker.inputPunchHeld = false
    stepBoxingTick(match, BOXING_DT)
    for (let i = 0; i < 35; i++) stepBoxingTick(match, BOXING_DT)
    expect(target.daze).toBeGreaterThan(0)
    expect(target.alive).toBe(true)

    // Now build Daze and launch a charged haymaker to blast them over the ropes!
    target.daze = 85
    attacker.x = RING_HALF - 2.2
    attacker.z = 0
    attacker.yaw = Math.PI / 2
    target.x = RING_HALF - 0.9
    target.z = 0
    target.vx = 0
    target.vz = 0
    attacker.punchCooldownSec = 0

    attacker.inputPunchHeld = true
    for (let i = 0; i < 50; i++) stepBoxingTick(match, BOXING_DT)
    attacker.inputPunchHeld = false
    stepBoxingTick(match, BOXING_DT)

    expect(target.daze).toBeGreaterThan(100)
    expect(target.vx).toBeGreaterThan(12)
    expect(match.lastHitPower).toBeGreaterThan(12)

    // Step forward until target flies over the ropes and is eliminated
    for (let i = 0; i < 60 && match.phase === 'fighting'; i++) {
      stepBoxingTick(match, BOXING_DT)
    }
    expect(target.alive).toBe(false)
    expect(match.phase).toBe('finished')
    expect(match.winnerIndex).toBe(0)
    expect(attacker.kos).toBe(1)
  })

  it('bounces walking fighters gently off the ropes so they do not slip out accidentally', () => {
    const match = createBoxingMatch(createSoloRoster('Hero', 2), 'brawl', 9)
    match.phase = 'fighting'
    const [walker] = match.fighters
    walker.x = RING_HALF - 0.6
    walker.z = 0
    walker.inputX = 1
    walker.inputZ = 0

    for (let i = 0; i < 90; i++) stepBoxingTick(match, BOXING_DT)
    expect(walker.alive).toBe(true)
    expect(walker.x).toBeLessThanOrEqual(RING_HALF)
  })

  it('runs a full 4-bot match to a single survivor deterministically', () => {
    const roster = [
      { id: 'b1', name: 'Bot 1', bot: true },
      { id: 'b2', name: 'Bot 2', bot: true },
      { id: 'b3', name: 'Bot 3', bot: true },
      { id: 'b4', name: 'Bot 4', bot: true },
    ]
    const match = createBoxingMatch(roster, 'pro', 12345)
    match.phase = 'fighting'

    for (let t = 0; t < 60 * 140 && match.phase === 'fighting'; t++) {
      stepBoxingBots(match)
      stepBoxingTick(match, BOXING_DT)
    }
    expect(match.phase).toBe('finished')
    expect(aliveCount(match)).toBe(1)
    expect(match.winnerIndex).toBeGreaterThanOrEqual(0)
    expect(boxingRewardXu(true, 2, 4)).toBeGreaterThan(boxingRewardXu(false, 0, 4))
  })
})
