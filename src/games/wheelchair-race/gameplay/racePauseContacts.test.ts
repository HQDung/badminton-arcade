import { expect, it, vi } from 'vitest'
import { shiftRaceContactDeadlines, shiftRaceItemDeadlines } from '../track/grandPrix'

it('freezes active rock and pair cooldowns for players and bots during a pause', () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(10_100)
    const racers = [
      { wobbleCooldownUntil: 11_100, yieldUntil: 10_650 },
      { wobbleCooldownUntil: 11_100, yieldUntil: 10_050 },
    ]
    const pairs = new Map([[1, 10_220], [2, 10_050]])
    const pausedAt = Date.now()
    vi.advanceTimersByTime(2000)
    shiftRaceContactDeadlines(racers, pairs, pausedAt, Date.now())
    expect(racers[0].wobbleCooldownUntil - Date.now()).toBe(1000)
    expect(racers[1].wobbleCooldownUntil - Date.now()).toBe(1000)
    expect(racers[0].yieldUntil - Date.now()).toBe(550)
    expect(racers[1].yieldUntil).toBe(10_050)
    expect(pairs.get(1)! - Date.now()).toBe(120)
    expect(pairs.get(2)).toBe(10_050)
  } finally { vi.useRealTimers() }
})

it('keeps a chair contact from applying a second impulse before its remaining cooldown expires', async () => {
  const { resolveChairContact } = await import('./raceRules')
  const racers = [
    { total: 2, lat: 0, speed: 5, wobbleCooldownUntil: 0, yieldUntil: 0, bumpVel: 0 },
    { total: 2, lat: 0.1, speed: 5, wobbleCooldownUntil: 0, yieldUntil: 0, bumpVel: 0 },
  ]
  const pairs = new Map<number, number>()
  resolveChairContact(racers, 3.4, { dt: 0.016, nowMs: 10_000, pairCooldowns: pairs })
  expect(pairs.get(1)).toBe(10_220)
  shiftRaceContactDeadlines(racers, pairs, 10_100, 12_100)
  racers[0].bumpVel = racers[1].bumpVel = 0
  resolveChairContact(racers, 3.4, { dt: 0.016, nowMs: 12_219, pairCooldowns: pairs })
  expect(racers[0].bumpVel).toBe(0)
  resolveChairContact(racers, 3.4, { dt: 0.016, nowMs: 12_220, pairCooldowns: pairs })
  expect(racers[0].bumpVel).not.toBe(0)
})


it('freezes player and bot item waits and active peel safety without reviving expired deadlines', () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(10_100)
    const racers = [
      { itemSpinUntil: 10_800, botItemWaitUntil: 11_100 },
      { itemSpinUntil: 10_600, botItemWaitUntil: 10_050 },
      { itemSpinUntil: 10_100, botItemWaitUntil: 11_000 },
    ]
    const peels = [{ active: true, safeUntil: 10_400 }, { active: true, safeUntil: 10_000 }, { active: false, safeUntil: 10_800 }]
    const pausedAt = Date.now()
    vi.advanceTimersByTime(2000)
    shiftRaceItemDeadlines(racers, peels, pausedAt, Date.now() - pausedAt)
    expect(racers.map(r => [r.itemSpinUntil, r.botItemWaitUntil])).toEqual([[12_800, 13_100], [12_600, 10_050], [10_100, 13_000]])
    expect(peels.map(p => p.safeUntil)).toEqual([12_400, 10_000, 10_800])
    shiftRaceItemDeadlines(racers, peels, Date.now(), 0)
    expect(racers[0].itemSpinUntil).toBe(12_800)
    shiftRaceItemDeadlines(racers, peels, Date.now(), 4750) // clipped hidden interval
    expect(racers[0].itemSpinUntil).toBe(17_550)
    expect(peels.map(p => p.safeUntil)).toEqual([17_150, 10_000, 10_800])
  } finally { vi.useRealTimers() }
})
