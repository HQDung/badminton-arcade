import { describe, expect, it } from 'vitest'
import { earn, spend } from './cityGame'
import { phoMenuIntent } from './phoInput'
import { phoLevels, phoLevelStars, phoLevelUnlocked, type PhoLevel } from './phoLevels'
import { advancePhoShift, closePhoShift, nearbyPhoTarget, phoAverageSatisfaction, phoKitchen, phoShiftMs,
  phoStart, phoTables, startPhoShift, usePhoStation } from './phoShift'
import { readPhoWallet, settlePhoLevel } from './phoWallet'
import { route, type Point } from './walkmap'

function result(level: PhoLevel, served = level.served, satisfaction = level.satisfaction) {
  return { ...startPhoShift(false, level), completed: served, satisfaction: served * satisfaction, finished: true }
}

describe('Phở Cô Mike levels', () => {
  it('configures exactly five levels with the requested objectives and bonuses', () => {
    expect(phoLevels.map(({ served, satisfaction, bonus }) => [served, satisfaction, bonus])).toEqual([
      [5, 60, 50], [8, 70, 80], [10, 75, 120], [12, 80, 180], [15, 85, 250],
    ])
    for (let index = 1; index < phoLevels.length; index++) {
      expect(phoLevels[index].arrivalMs).toBeLessThan(phoLevels[index - 1].arrivalMs)
      expect(phoLevels[index].patienceMs).toBeLessThan(phoLevels[index - 1].patienceMs)
    }
  })

  it('requires both objectives, then grades extra bowls and satisfaction independently', () => {
    const level = phoLevels[2]
    expect(phoLevelStars(level, 9, 99)).toBe(0)
    expect(phoLevelStars(level, 20, 74)).toBe(0)
    expect(phoLevelStars(level, 10, 75)).toBe(1)
    expect(phoLevelStars(level, 12, 75)).toBe(2)
    expect(phoLevelStars(level, 10, 83)).toBe(2)
    expect(phoLevelStars(level, 12, 83)).toBe(3)
  })

  it('migrates numeric balances and commits a single reward with the unlock across reloads and replay', () => {
    const [first, second, third] = phoLevels
    let wallet = readPhoWallet('135')
    expect(wallet).toMatchObject({ xu: 135, phoStars: [0, 0, 0, 0, 0] })
    expect(settlePhoLevel(wallet, result(second)).profile).toBe(wallet)
    expect(settlePhoLevel(wallet, result(first, 4, 100)).profile).toBe(wallet)
    expect(settlePhoLevel(wallet, result(first, 7, 50)).profile).toBe(wallet)

    const clear = settlePhoLevel(wallet, result(first))
    expect(clear.receipt).toEqual({ stars: 1, bonus: 50, best: 1 })
    expect(clear.profile.xu).toBe(185)
    wallet = readPhoWallet(JSON.stringify(clear.profile))
    expect(phoLevelUnlocked(second.id, wallet.phoStars)).toBe(true)
    expect(phoLevelUnlocked(third.id, wallet.phoStars)).toBe(false)
    expect(settlePhoLevel(wallet, result(first)).profile).toBe(wallet)

    wallet = { ...wallet, ...earn(wallet, 9) }
    wallet = { ...wallet, ...spend(wallet, 20).wallet }
    const replay = settlePhoLevel(wallet, result(first, 6, 88))
    expect(replay.receipt).toEqual({ stars: 3, bonus: 0, best: 3 })
    expect(replay.profile.xu).toBe(174)
    expect(settlePhoLevel(replay.profile, result(first, 5, 60)).profile).toBe(replay.profile)
    expect(settlePhoLevel(replay.profile, result(second)).profile.xu).toBe(254)
  })

  it('keeps all five one-time claims persistent and rejects unfinished, practice and early-closed shifts', () => {
    let wallet = readPhoWallet(null)
    const level = phoLevels[0]
    expect(settlePhoLevel(wallet, { ...result(level), finished: false }).profile).toBe(wallet)
    expect(settlePhoLevel(wallet, { ...result(level), tutorial: 'ready' }).profile).toBe(wallet)
    const early = { ...result(level), elapsed: 190_000 }
    closePhoShift(early)
    expect(settlePhoLevel(wallet, early).profile).toBe(wallet)
    for (const configuration of phoLevels) {
      const claimed = settlePhoLevel(wallet, result(configuration))
      expect(claimed.receipt.bonus).toBe(configuration.bonus)
      wallet = readPhoWallet(JSON.stringify(claimed.profile))
    }
    expect(wallet.xu).toBe(700)
    expect(wallet.phoStars).toEqual([1, 1, 1, 1, 1])
    for (const configuration of phoLevels) expect(settlePhoLevel(wallet, result(configuration)).receipt.bonus).toBe(0)
  })

  it('wraps over enabled menu choices, suppresses held Enter and leaves Escape to the sheet', () => {
    expect(phoMenuIntent('ArrowUp', false, 0, 2)).toEqual({ kind: 'focus', index: 1 })
    expect(phoMenuIntent('ArrowRight', false, 1, 2)).toEqual({ kind: 'focus', index: 0 })
    expect(phoMenuIntent('NumpadEnter', false, 1, 2)).toEqual({ kind: 'activate', index: 1 })
    expect(phoMenuIntent('Enter', true, 1, 2)).toEqual({ kind: 'suppress' })
    expect(phoMenuIntent('Enter', false, -1, 0)).toBeNull()
    expect(phoMenuIntent('Escape', false, 1, 2)).toBeNull()
  })

  it.each(phoLevels)('can clear level $id using walk routes, human-paced inputs and imperfect timing', (level) => {
    const shift = startPhoShift(false, level)
    let position: Point = phoStart
    function wait(duration: number) {
      advancePhoShift(shift, shift.elapsed + duration)
    }
    function walk(point: Point) {
      const path = route(position, point, true)
      expect(path.at(-1)).toEqual(point)
      for (const step of path) {
        wait(Math.ceil(Math.hypot(position.x - step.x, position.z - step.z) / 2.4 * 1000))
        position = step
      }
      wait(300)
    }
    const kitchen = phoKitchen.map(({ x, z }) => ({ x: x + 1.07, z }))
    while (shift.elapsed < phoShiftMs && !shift.closing) {
      const table = shift.customers.findIndex((guest) => guest?.phase === 'waiting')
      if (table < 0) {
        wait(500)
        continue
      }
      const order = shift.customers[table]!.order
      if (shift.completed % 5 === 4) wait(3_200)
      walk(kitchen[0])
      expect(nearbyPhoTarget(position.x, position.z, shift)).toBe('noodles')
      usePhoStation(shift, 'noodles')
      wait(shift.completed % 8 === 6 ? 5_100 : 4_000)
      usePhoStation(shift, 'noodles')
      walk(kitchen[1])
      wait(1_350)
      usePhoStation(shift, 'assembly', order)
      walk(kitchen[2])
      usePhoStation(shift, 'broth')
      walk({ x: phoTables[table].x - 1.22, z: phoTables[table].z })
      usePhoStation(shift, table)
    }
    advancePhoShift(shift, phoShiftMs + 40_000)
    const average = phoAverageSatisfaction(shift)
    expect(shift.finished).toBe(true)
    expect(shift.coins).toBeGreaterThan(0)
    expect(shift.completed).toBeGreaterThanOrEqual(level.served)
    expect(average).toBeGreaterThanOrEqual(level.satisfaction)
    expect(phoLevelStars(level, shift.completed, average)).toBeGreaterThan(0)
    console.info(`Level ${level.id}: ${shift.completed} served, ${average}% satisfaction, ${shift.failed} missed`)
  })
})
