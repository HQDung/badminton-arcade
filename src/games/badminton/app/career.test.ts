import { describe, expect, it, vi } from 'vitest'
import { createCareerTracker, emptyCareer, readCareer } from './career'
import { makeSoloMatch, type SoloMatchSnapshot } from '../gameplay/soloMatch'
import type { Opponent } from '../gameplay/rally'

function result(opponent: Opponent, winner: 'player' | 'opponent'): SoloMatchSnapshot {
  return { ...makeSoloMatch(12, opponent).state, phase: 'finished', winner }
}

describe('career progress', () => {
  it('recovers from malformed or incomplete saves without changing existing counters', () => {
    for (const raw of [null, '', '{', 'null', '[]', '17']) expect(readCareer(raw)).toEqual(emptyCareer())
    expect(readCareer('{"kiki":{"matches":3,"wins":8},"bruno":{"matches":-2,"wins":1}}')).toEqual({
      kiki: { matches: 3, wins: 3 }, bruno: { matches: 0, wins: 0 },
    })
    expect(readCareer('{"kiki":{"matches":4,"wins":2}}')).toEqual({
      kiki: { matches: 4, wins: 2 }, bruno: { matches: 0, wins: 0 },
    })
  })

  it('counts only completed matches once, persists per opponent, reloads and counts a rematch separately', () => {
    let saved = ''
    const save = vi.fn((value: string) => { saved = value })
    const tracker = createCareerTracker(null, save)
    const win = result('kiki', 'player')
    expect(tracker.finish(win)).toBeUndefined()
    tracker.start('kiki')
    expect(tracker.finish(makeSoloMatch(1).state)).toBeUndefined()
    expect(tracker.finish(result('bruno', 'player'))).toBeUndefined()
    expect(tracker.finish(win)?.kiki).toEqual({ matches: 1, wins: 1 })
    expect(tracker.finish(win)).toBeUndefined()
    tracker.start('kiki')
    expect(tracker.finish(win)).toBeUndefined()
    expect(tracker.finish(result('kiki', 'opponent'))?.kiki).toEqual({ matches: 2, wins: 1 })
    tracker.start('bruno')
    expect(tracker.finish(result('bruno', 'player'))?.bruno).toEqual({ matches: 1, wins: 1 })
    expect(save).toHaveBeenCalledTimes(3)
    expect(createCareerTracker(saved, save).progress).toEqual(tracker.progress)
  })

  it('does not count abandoned matches or other modes and survives storage failure', () => {
    const tracker = createCareerTracker(null, () => { throw new Error('storage unavailable') })
    tracker.start('kiki')
    tracker.cancel()
    expect(tracker.finish(result('kiki', 'player'))).toBeUndefined()
    tracker.start('kiki')
    tracker.start()
    expect(tracker.finish(result('kiki', 'player'))).toBeUndefined()
    tracker.start('bruno')
    expect(tracker.finish(result('bruno', 'opponent'))?.bruno).toEqual({ matches: 1, wins: 0 })
    expect(tracker.progress.bruno).toEqual({ matches: 1, wins: 0 })
  })
})
