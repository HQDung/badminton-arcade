import { describe, expect, it } from 'vitest'
import { enqueueStinger, isFinishStinger, shiftStinger, stingerDurationMs, type GtaStinger } from './gtaStinger'

describe('gtaStinger queue', () => {
  const mission: GtaStinger = { kind: 'mission', id: 1, title: 'Mission Passed', subtitle: 'Pho' }
  const stamp: GtaStinger = { kind: 'stamp', id: 2, title: 'Stamp Earned', subtitle: 'Fish' }
  const done: GtaStinger = { kind: 'questComplete', id: 3, title: 'Quest Complete', subtitle: 'All done', rewardXu: 50 }
  const matchWin: GtaStinger = { kind: 'matchWin', id: 4, title: 'Match Won', subtitle: '6 streak' }
  const matchOut: GtaStinger = { kind: 'matchOut', id: 5, title: 'Out', subtitle: '12 points' }
  const raceFinish: GtaStinger = { kind: 'raceFinish', id: 6, title: '1ST / 6', subtitle: '0:42.3', rewardXu: 40 }

  it('queues back-to-back stingers FIFO and shifts cleanly', () => {
    let q: GtaStinger[] = []
    q = enqueueStinger(q, mission)
    q = enqueueStinger(q, stamp)
    expect(q.map((item) => item.id)).toEqual([1, 2])
    q = shiftStinger(q)
    expect(q.map((item) => item.id)).toEqual([2])
    q = shiftStinger(q)
    expect(q).toEqual([])
  })

  it('caps queue depth at 4 so bursts cannot starve later rewards', () => {
    let q: GtaStinger[] = []
    for (let i = 1; i <= 6; i++) {
      q = enqueueStinger(q, { kind: 'stamp', id: i, title: 'S', subtitle: `${i}` })
    }
    expect(q.map((item) => item.id)).toEqual([3, 4, 5, 6])
  })

  it('identifies finish stingers separately from city milestones', () => {
    expect(isFinishStinger(undefined)).toBe(false)
    expect(isFinishStinger(mission)).toBe(false)
    expect(isFinishStinger(stamp)).toBe(false)
    expect(isFinishStinger(done)).toBe(false)
    expect(isFinishStinger(matchWin)).toBe(true)
    expect(isFinishStinger(matchOut)).toBe(true)
    expect(isFinishStinger(raceFinish)).toBe(true)
  })

  it('uses shorter flat durations under reduced motion for every kind', () => {
    for (const kind of ['mission', 'stamp', 'questComplete', 'matchWin', 'matchOut', 'raceFinish'] as const) {
      expect(stingerDurationMs(kind, true), kind).toBeGreaterThan(0)
      expect(stingerDurationMs(kind, true), kind).toBeLessThan(stingerDurationMs(kind, false))
    }
    expect(stingerDurationMs(done.kind, false)).toBeGreaterThan(stingerDurationMs(stamp.kind, false))
    expect(stingerDurationMs(matchWin.kind, false)).toBeGreaterThan(stingerDurationMs(matchOut.kind, false))
  })
})
