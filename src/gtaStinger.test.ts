import { describe, expect, it } from 'vitest'
import {
  activeStingerFor,
  clearResultStingers,
  enqueueStinger,
  isFinishStinger,
  isResultBlockingStinger,
  removeStinger,
  shiftStinger,
  stingerDurationMs,
  stingerToneFor,
  type GtaStinger,
} from './gtaStinger'

describe('gtaStinger queue', () => {
  const mission: GtaStinger = { kind: 'mission', id: 1, title: 'Mission Passed', subtitle: 'Pho' }
  const stamp: GtaStinger = { kind: 'stamp', id: 2, title: 'Stamp Earned', subtitle: 'Fish' }
  const done: GtaStinger = { kind: 'questComplete', id: 3, title: 'Quest Complete', subtitle: 'All done', rewardXu: 50 }
  const matchWin: GtaStinger = { kind: 'matchWin', id: 4, title: 'Match Won', subtitle: '6 streak' }
  const matchOut: GtaStinger = { kind: 'matchOut', id: 5, title: 'Out', subtitle: '12 points' }
  const raceFinish: GtaStinger = { kind: 'raceFinish', id: 6, title: '1ST / 6', subtitle: '0:42.3', rewardXu: 40 }
  const raceQuestDone: GtaStinger = { kind: 'questComplete', id: 7, title: 'Quest Complete', subtitle: 'Race', rewardXu: 50, blocksResult: true }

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

  it('removes stingers idempotently by id and clears only result-blocking stingers', () => {
    const q = [mission, raceFinish, raceQuestDone, stamp]
    const once = removeStinger(q, raceFinish.id)
    expect(once.map((item) => item.id)).toEqual([1, 7, 2])
    expect(removeStinger(once, raceFinish.id).map((item) => item.id)).toEqual([1, 7, 2])
    expect(clearResultStingers(q).map((item) => item.id)).toEqual([1, 2])
  })

  it('caps queue depth at 4 so bursts cannot starve later rewards', () => {
    let q: GtaStinger[] = []
    for (let i = 1; i <= 6; i++) {
      q = enqueueStinger(q, { kind: 'stamp', id: i, title: 'S', subtitle: `${i}` })
    }
    expect(q.map((item) => item.id)).toEqual([3, 4, 5, 6])
  })

  it('identifies finish and result-blocking stingers separately from city milestones', () => {
    expect(isFinishStinger(undefined)).toBe(false)
    expect(isFinishStinger(mission)).toBe(false)
    expect(isFinishStinger(stamp)).toBe(false)
    expect(isFinishStinger(done)).toBe(false)
    expect(isFinishStinger(matchWin)).toBe(true)
    expect(isFinishStinger(matchOut)).toBe(true)
    expect(isFinishStinger(raceFinish)).toBe(true)

    expect(isResultBlockingStinger(mission)).toBe(false)
    expect(isResultBlockingStinger(done)).toBe(false)
    expect(isResultBlockingStinger(raceFinish)).toBe(true)
    expect(isResultBlockingStinger(raceQuestDone)).toBe(true)
  })

  it('holds city stingers behind open overlays and plays result-blocking stingers ahead of result sheets', () => {
    const base = { phase: 'walking' as const, overlay: null, raceRunning: false, studioOpen: false }
    expect(activeStingerFor([mission, stamp], { ...base, overlay: 'shop' })).toBeNull()
    expect(activeStingerFor([mission, stamp], { ...base, overlay: 'wheel' })).toBeNull()
    expect(activeStingerFor([mission, stamp], { ...base, overlay: 'nursing' })).toBeNull()
    expect(activeStingerFor([mission, stamp], { ...base, studioOpen: true })).toBeNull()
    expect(activeStingerFor([mission, stamp], base)?.id).toBe(mission.id)

    // On race finish, result-blocking stingers (including race quest/stamp unlocks)
    // play even if an earlier city stinger is still in the queue.
    const raceQueue = [mission, raceFinish, raceQuestDone]
    const raceState = { ...base, overlay: 'raceResult' as const }
    expect(activeStingerFor(raceQueue, raceState)?.id).toBe(raceFinish.id)
    const afterFinish = removeStinger(raceQueue, raceFinish.id)
    expect(activeStingerFor(afterFinish, raceState)?.id).toBe(raceQuestDone.id)
    const afterQuest = removeStinger(afterFinish, raceQuestDone.id)
    expect(activeStingerFor(afterQuest, raceState)).toBeNull()
    expect(activeStingerFor(afterQuest, base)?.id).toBe(mission.id)

    // On court finish, match stingers play only when no overlay owns the screen.
    const courtState = { phase: 'finished' as const, overlay: null, raceRunning: false, studioOpen: false }
    expect(activeStingerFor([mission, matchOut], courtState)?.id).toBe(matchOut.id)
    expect(activeStingerFor([mission, matchOut], { ...courtState, overlay: 'menu' })).toBeNull()
  })

  it('uses shorter flat durations under reduced motion for every kind', () => {
    for (const kind of ['mission', 'stamp', 'questComplete', 'matchWin', 'matchOut', 'raceFinish'] as const) {
      expect(stingerDurationMs(kind, true), kind).toBeGreaterThan(0)
      expect(stingerDurationMs(kind, true), kind).toBeLessThan(stingerDurationMs(kind, false))
    }
    expect(stingerDurationMs(done.kind, false)).toBeGreaterThan(stingerDurationMs(stamp.kind, false))
    expect(stingerDurationMs(matchWin.kind, false)).toBeGreaterThan(stingerDurationMs(matchOut.kind, false))
  })

  it('maps every stinger kind to its audio and flash tone', () => {
    expect(stingerToneFor('mission')).toBe('pass')
    expect(stingerToneFor('questComplete')).toBe('pass')
    expect(stingerToneFor('matchWin')).toBe('pass')
    expect(stingerToneFor('raceFinish')).toBe('pass')
    expect(stingerToneFor('stamp')).toBe('stamp')
    expect(stingerToneFor('matchOut')).toBe('fail')
  })
})
