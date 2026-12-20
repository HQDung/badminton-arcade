import { describe, expect, it } from 'vitest'
import { enqueueStinger, shiftStinger, stingerDurationMs, type GtaStinger } from './gtaStinger'

describe('gtaStinger queue', () => {
  const mission: GtaStinger = { kind: 'mission', id: 1, title: 'Mission Passed', subtitle: 'Pho' }
  const stamp: GtaStinger = { kind: 'stamp', id: 2, title: 'Stamp Earned', subtitle: 'Fish' }
  const done: GtaStinger = { kind: 'questComplete', id: 3, title: 'Quest Complete', subtitle: 'All done', rewardXu: 50 }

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

  it('uses shorter flat durations under reduced motion', () => {
    expect(stingerDurationMs('mission', true)).toBeLessThan(stingerDurationMs('mission', false))
    expect(stingerDurationMs('questComplete', true)).toBeLessThan(stingerDurationMs('questComplete', false))
    expect(stingerDurationMs(done.kind, false)).toBeGreaterThan(stingerDurationMs(stamp.kind, false))
  })
})
