import { describe, expect, it } from 'vitest'
import {
  activeStingerFor,
  enqueueStinger,
  removeStinger,
  shiftStinger,
  stingerDurationMs,
  stingerToneFor,
  type GtaStinger,
} from './gtaStinger'

describe('gtaStinger queue', () => {
  const matchWin: GtaStinger = { kind: 'matchWin', id: 1, title: 'Match Won', subtitle: '6 streak' }
  const matchOut: GtaStinger = { kind: 'matchOut', id: 2, title: 'Out', subtitle: '12 points' }
  const raceFinish: GtaStinger = { kind: 'raceFinish', id: 3, title: '1ST / 6', subtitle: '0:42.3', rewardXu: 40 }

  it('queues back-to-back stingers FIFO and shifts cleanly', () => {
    let q = enqueueStinger(enqueueStinger([], matchWin), raceFinish)
    expect(q.map((item) => item.id)).toEqual([1, 3])
    q = shiftStinger(q)
    expect(q.map((item) => item.id)).toEqual([3])
    expect(shiftStinger(q)).toEqual([])
  })

  it('removes stingers idempotently by id', () => {
    const once = removeStinger([matchWin, matchOut, raceFinish], matchOut.id)
    expect(once.map((item) => item.id)).toEqual([1, 3])
    expect(removeStinger(once, matchOut.id)).toEqual(once)
  })

  it('caps queue depth at 4 so bursts cannot starve later rewards', () => {
    let q: GtaStinger[] = []
    for (let id = 1; id <= 6; id++) q = enqueueStinger(q, { ...raceFinish, id })
    expect(q.map((item) => item.id)).toEqual([3, 4, 5, 6])
  })

  it('plays only ahead of a result, never in the walk or behind another sheet', () => {
    const walk = { phase: 'walking' as const, overlay: null, raceRunning: false, studioOpen: false }
    expect(activeStingerFor([raceFinish], walk)).toBeNull()
    expect(activeStingerFor([raceFinish], { ...walk, overlay: 'shop' })).toBeNull()
    const raceResult = { ...walk, overlay: 'raceResult' as const }
    expect(activeStingerFor([raceFinish], raceResult)?.id).toBe(raceFinish.id)
    expect(activeStingerFor([raceFinish], { ...raceResult, raceRunning: true })).toBeNull()
    expect(activeStingerFor([raceFinish], { ...raceResult, studioOpen: true })).toBeNull()
    expect(activeStingerFor([], raceResult)).toBeNull()

    const court = { ...walk, phase: 'finished' as const }
    expect(activeStingerFor([matchOut], court)?.id).toBe(matchOut.id)
    expect(activeStingerFor([matchOut], { ...court, overlay: 'menu' })).toBeNull()
  })

  it('uses shorter durations under reduced motion, and a shorter one for a loss', () => {
    for (const kind of ['matchWin', 'matchOut', 'raceFinish'] as const) {
      expect(stingerDurationMs(kind, true), kind).toBeGreaterThan(0)
      expect(stingerDurationMs(kind, true), kind).toBeLessThan(stingerDurationMs(kind, false))
    }
    expect(stingerDurationMs('matchWin', false)).toBeGreaterThan(stingerDurationMs('matchOut', false))
  })

  it('maps every stinger kind to its audio and flash tone', () => {
    expect(stingerToneFor('matchWin')).toBe('pass')
    expect(stingerToneFor('raceFinish')).toBe('pass')
    expect(stingerToneFor('matchOut')).toBe('fail')
  })
})
