import { describe, expect, it } from 'vitest'
import { earn, spend } from './cityGame'
import { phoMenuIntent } from './phoInput'
import { phoLevels, phoLevelStars, phoLevelUnlocked, type PhoLevel } from './phoLevels'
import { advancePhoShift, closePhoShift, discardPhoBowl, nearbyPhoTarget, phoAverageSatisfaction, phoKitchen,
  phoStart, phoTables, startPhoShift, usePhoStation } from './phoShift'
import { readPhoWallet, settlePhoLevel } from './phoWallet'
import { route, type Point } from './walkmap'

const goal = (level: PhoLevel) => level.mode === 'rush' ? level.thresholds[0] : level.target

function result(level: PhoLevel, served = goal(level), satisfaction = 75) {
  return {
    ...startPhoShift(false, level), completed: served, satisfaction: served * satisfaction, finished: true,
    closing: level.mode === 'rush' ? 'expiry' as const : 'goal' as const,
  }
}

describe('Phở Cô Mike challenges', () => {
  it('uses the complete ten-level challenge table', () => {
    expect(phoLevels.map((level) => [level.id, level.mode, level.mode === 'rush' ? level.thresholds : level.target,
      level.durationMs, level.spawnMs, level.patienceMs, level.modifierChance, level.group, level.bonus, level.impatienceLimit ?? null])).toEqual([
      [1, 'target', 5, null, [25000, 30000], 90000, 0, [1, 1], 50, null],
      [2, 'target', 8, null, [20000, 25000], 80000, .10, [1, 1], 80, null],
      [3, 'timed', 10, 180000, [12000, 16000], 75000, .20, [1, 1], 120, null],
      [4, 'timed', 10, 150000, [10000, 14000], 70000, .25, [1, 1], 180, null],
      [5, 'rush', [5, 8, 12], 180000, [9000, 13000], 65000, .30, [1, 2], 250, null],
      [6, 'target', 12, null, [14000, 18000], 65000, 1, [1, 2], 300, null],
      [7, 'timed', 12, 180000, [8000, 12000], 60000, .40, [1, 2], 350, null],
      [8, 'target', 15, null, [7000, 11000], 50000, .50, [1, 2], 400, 3],
      [9, 'timed', 15, 180000, [6000, 10000], 45000, .60, [1, 2], 450, null],
      [10, 'rush', [10, 13, 16], 180000, [5000, 9000], 40000, .70, [1, 3], 500, null],
    ])
  })

  it('rates target and timed clears by satisfaction and patience, and rush only by served bowls', () => {
    const target = phoLevels[0]
    expect(phoLevelStars(target, 4, 100, 0)).toBe(0)
    expect(phoLevelStars(target, 5, 13, 0)).toBe(1)
    expect(phoLevelStars(target, 5, 80, 0)).toBe(2)
    expect(phoLevelStars(target, 5, 90, 1)).toBe(2)
    expect(phoLevelStars(target, 5, 90, 0)).toBe(3)
    expect(phoLevelStars(phoLevels[7], 15, 100, 3)).toBe(0)
    expect([4, 5, 8, 12].map((served) => phoLevelStars(phoLevels[4], served, 0, 20))).toEqual([0, 1, 2, 3])
  })

  it('migrates five existing claims and preserves balances, scores and one-time rewards on replay', () => {
    expect(readPhoWallet('135').xu).toBe(135)
    let wallet = readPhoWallet('{"version":1,"xu":500,"phoStars":[3,2,1,1,1]}')
    expect(wallet).toMatchObject({ version: 2, xu: 500, phoStars: [3, 2, 1, 1, 1, 0, 0, 0, 0, 0], phoScores: Array(10).fill(0) })
    expect(phoLevelUnlocked(6, wallet.phoStars)).toBe(true)
    expect(phoLevelUnlocked(7, wallet.phoStars)).toBe(false)
    expect(settlePhoLevel(wallet, result(phoLevels[6])).profile).toBe(wallet)
    const replay = settlePhoLevel(wallet, result(phoLevels[0], 5, 99))
    expect(replay.receipt).toEqual({ stars: 3, bonus: 0, best: 3, bestScore: 5 })
    expect(replay.profile.xu).toBe(500)
    wallet = { ...replay.profile, ...earn(replay.profile, 9) }
    wallet = { ...wallet, ...spend(wallet, 20).wallet }
    const claim = settlePhoLevel(wallet, result(phoLevels[5]))
    expect(claim.receipt.bonus).toBe(300)
    expect(claim.profile.xu).toBe(789)
    wallet = readPhoWallet(JSON.stringify(claim.profile))
    expect(phoLevelUnlocked(7, wallet.phoStars)).toBe(true)
    expect(settlePhoLevel(wallet, result(phoLevels[5])).profile).toBe(wallet)
  })

  it('stores failed challenge scores without awarding stars or bonuses, and ignores tutorial or manual exits', () => {
    const wallet = readPhoWallet('{"version":1,"xu":20,"phoStars":[1,1]}')
    const timed = { ...result(phoLevels[2], 9), closing: 'expiry' as const }
    const failed = settlePhoLevel(wallet, timed)
    expect(failed.receipt).toEqual({ stars: 0, bonus: 0, best: 0, bestScore: 9 })
    expect(phoLevelUnlocked(4, failed.profile.phoStars)).toBe(false)
    expect(settlePhoLevel(wallet, { ...timed, closing: 'quit' }).profile).toBe(wallet)
    expect(settlePhoLevel(wallet, { ...timed, tutorial: 'ready' }).profile).toBe(wallet)
    expect(settlePhoLevel(wallet, { ...timed, finished: false }).profile).toBe(wallet)
    const clear = settlePhoLevel(failed.profile, result(phoLevels[2]))
    expect(clear.receipt).toEqual({ stars: 1, bonus: 120, best: 1, bestScore: 10 })
  })

  it('wraps enabled menu choices and suppresses repeated Enter, while Escape stays with the dialog', () => {
    expect(phoMenuIntent('ArrowUp', false, 0, 2)).toEqual({ kind: 'focus', index: 1 })
    expect(phoMenuIntent('ArrowRight', false, 1, 2)).toEqual({ kind: 'focus', index: 0 })
    expect(phoMenuIntent('NumpadEnter', false, 1, 2)).toEqual({ kind: 'activate', index: 1 })
    expect(phoMenuIntent('Enter', true, 1, 2)).toEqual({ kind: 'suppress' })
    expect(phoMenuIntent('Escape', false, 1, 2)).toBeNull()
  })

  it('starts immediately and samples the group and interval bounds independently', () => {
    for (const extreme of [0, 1]) {
      const level = phoLevels[9]
      const shift = startPhoShift(false, level, () => extreme)
      advancePhoShift(shift, 0)
      expect(shift.arrivals).toBe(1)
      expect(shift.pendingArrivals).toBe(level.group[extreme] - 1)
      expect(shift.nextArrival).toBe(level.spawnMs[extreme])
      advancePhoShift(shift, level.spawnMs[extreme] - 1)
      expect(shift.arrivals).toBe(level.group[extreme])
      expect(shift.customers[0]?.order).toMatchObject(extreme === 0 ? { onions: false, extra: false } : { onions: true, extra: false })
    }
    const picky = startPhoShift(false, phoLevels[5], () => 1)
    advancePhoShift(picky, 0)
    expect(picky.customers[0]?.order).toMatchObject({ onions: false, extra: true })
  })

  it('uses separate patience clocks and gives the seated guest their full ordering time', () => {
    const level: PhoLevel = { ...phoLevels[0], spawnMs: [6_000, 6_000], patienceMs: 50_000 }
    const shift = startPhoShift(false, level, () => 0)
    advancePhoShift(shift, 23_000)
    const queued = shift.queue[0]
    expect(queued.seatedAt).toBeNull()
    expect(queued.arrivedAt).toBeGreaterThan(0)
    advancePhoShift(shift, 56_000)
    expect(queued.phase).toBe('waiting')
    expect(queued.seatedAt).toBeGreaterThan(queued.arrivedAt)
    advancePhoShift(shift, queued.arrivedAt + level.patienceMs)
    expect(queued.phase).toBe('waiting')
  })

  it('fails level eight on the third departure and separates closing cancellations', () => {
    const shift = startPhoShift(false, phoLevels[7], () => 1)
    advancePhoShift(shift, 160_000)
    expect(shift).toMatchObject({ impatient: 3, closing: 'impatience', finished: true, coins: 0 })
    expect(shift.cancelled).toBeGreaterThan(0)
    const closed = startPhoShift(false, phoLevels[7], () => 1)
    advancePhoShift(closed, 25_000)
    closePhoShift(closed)
    advancePhoShift(closed, 160_000)
    expect(closed).toMatchObject({ impatient: 0, closing: 'quit', finished: true, coins: 0 })
    expect(closed.cancelled).toBeGreaterThan(0)
  })

  it('carries groups over while the aisle is full without resampling or exceeding capacity', () => {
    const level: PhoLevel = { ...phoLevels[0], group: [3, 3], spawnMs: [2_500, 2_500], patienceMs: 90_000 }
    const shift = startPhoShift(false, level, () => 0.5)
    advancePhoShift(shift, 22_000)
    expect(shift.arrivals).toBe(7)
    expect(shift.queue).toHaveLength(4)
    expect(shift.pendingArrivals).toBe(2)
    const groupDeadline = shift.nextArrival
    advancePhoShift(shift, 80_000)
    expect(shift.nextArrival).toBe(groupDeadline)
    expect(shift.pendingArrivals).toBe(2)
    expect(shift.arrivals).toBe(7)
  })
})

function simulate(level: PhoLevel, random: () => number) {
  const shift = startPhoShift(false, level, random)
  let position: Point = phoStart
  function wait(duration: number) {
    advancePhoShift(shift, shift.elapsed + duration)
  }
  function walk(point: Point) {
    const path = route(position, point, true)
    expect(path.at(-1)).toEqual(point)
    for (const step of path) {
      wait(Math.ceil(Math.hypot(position.x - step.x, position.z - step.z) / 2.6 * 1000))
      position = step
    }
    wait(260)
  }

  const kitchen = phoKitchen.map(({ x, z }) => ({ x: x + 1.07, z }))
  while (shift.elapsed < 540_000 && !shift.closing) {
    const target = shift.customers.reduce((oldest, guest, i) => guest?.phase === 'waiting'
      && (oldest < 0 || guest.seatedAt! < shift.customers[oldest]!.seatedAt!) ? i : oldest, -1)
    if (target < 0) {
      wait(250)
      continue
    }
    const guest = shift.customers[target]!
    walk(kitchen[0])
    if (shift.closing) break
    expect(nearbyPhoTarget(position.x, position.z, shift)).toBe('noodles')
    usePhoStation(shift, 'noodles')
    wait(shift.completed % 8 === 7 ? 5_080 : 3_600)
    usePhoStation(shift, 'noodles')
    walk(kitchen[1])
    wait(guest.order.onions && !guest.order.extra ? 750 : 1_150)
    usePhoStation(shift, 'assembly', guest.order)
    walk(kitchen[2])
    usePhoStation(shift, 'broth')
    walk({ x: phoTables[target].x - 1.22, z: phoTables[target].z })
    if (shift.customers[target] !== guest || !usePhoStation(shift, target)) discardPhoBowl(shift)
  }
  advancePhoShift(shift, 580_000)
  return shift
}

it.each(phoLevels)('clears challenge $id with walk routes, real cook windows and sampled arrivals', (level) => {
  let seed = 73129
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  const shift = simulate(level, random)
  const average = phoAverageSatisfaction(shift)
  console.info(`Level ${level.id}: ${shift.completed} served, ${average}% satisfaction, ${shift.impatient} departures, ${shift.closing}`)
  expect(shift.finished).toBe(true)
  expect(shift.closing).toBe(level.mode === 'rush' ? 'expiry' : 'goal')
  expect(shift.coins).toBeGreaterThan(0)
  expect(phoLevelStars(level, shift.completed, average, shift.impatient)).toBeGreaterThan(0)
})

it.each([3, 4, 5, 7, 9, 10])('meets timed or rush level %i requirements with both spawn bounds', (id) => {
  const level = phoLevels[id - 1]
  for (const bound of [0, 1]) {
    const shift = simulate(level, () => bound)
    console.info(`Level ${id} RNG ${bound}: ${shift.completed} served, ${shift.closing}`)
    expect(shift.finished).toBe(true)
    expect(shift.completed).toBeGreaterThanOrEqual(goal(level))
    if (level.mode === 'rush') expect(shift.completed).toBeGreaterThanOrEqual(level.thresholds[2])
  }
})
