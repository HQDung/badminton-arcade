import { describe, expect, it } from 'vitest'
import { makeCourtClock } from './courtClock'
import { makeRallyMatch, oppositeSide, rallyCue } from './rally'

describe('Court clock', () => {
  it('keeps an open timing window through a long tab hide without awarding either side a point', () => {
    const clock = makeCourtClock()
    const match = makeRallyMatch()
    const serve = match.state
    const origin = 100
    const hiddenAt = origin + serve.feed.contact - 100
    clock.setHidden(true, hiddenAt)
    const resumedAt = hiddenAt + 60_000
    expect(clock.accepts(resumedAt)).toBe(false)
    expect(clock.at(resumedAt) - origin).toBe(serve.feed.contact - 100)
    clock.setHidden(false, resumedAt)
    expect(clock.accepts(hiddenAt)).toBe(false)
    const elapsed = clock.at(resumedAt) - origin
    expect(rallyCue(match.advance(elapsed), elapsed)).toBe('open')
    expect(match.state.score).toEqual({ player: 0, opponent: 0 })
    expect(clock.accepts(resumedAt + 100)).toBe(true)
    expect(match.swing(clock.at(resumedAt + 100) - origin, oppositeSide(serve.cover), 0)).toMatchObject({
      phase: 'return', depth: 'deep', openCorner: true, points: 2, streak: 1,
    })
  })

  it('excludes multiple hidden periods without counting duplicate visibility events', () => {
    const clock = makeCourtClock()
    clock.setHidden(true, 100)
    clock.setHidden(true, 200)
    clock.setHidden(false, 1000)
    clock.setHidden(false, 1100)
    clock.setHidden(true, 1200)
    expect(clock.at(1300)).toBe(300)
    clock.setHidden(false, 1500)
    expect(clock.at(1550)).toBe(350)
  })
})
