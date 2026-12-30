import { describe, expect, it } from 'vitest'
import { fishingVisit } from './fishingVisit'

describe('fishing visit stamp', () => {
  it('requires a cast on a shortcut, once per visit, and ignores stale callbacks', () => {
    const visit = fishingVisit()
    const old = visit.start(true)
    expect(visit.close()).toBe(false)
    const current = visit.start(true)
    visit.markCast(old)
    expect(visit.close()).toBe(false)
    const retry = visit.start(true)
    visit.markCast(current)
    visit.markCast(retry)
    visit.markCast(retry)
    expect(visit.close()).toBe(true)
    expect(visit.close()).toBe(false)
    visit.start(true)
    expect(visit.close()).toBe(false)
    expect(fishingVisit().close()).toBe(false)
  })
  it('preserves the walking visit and clears cancelled visits', () => {
    const visit = fishingVisit()
    visit.start(false)
    expect(visit.close()).toBe(true)
    const session = visit.start(true)
    visit.cancel()
    visit.markCast(session)
    expect(visit.close()).toBe(false)
  })
})
