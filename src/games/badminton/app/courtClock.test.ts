import { describe, expect, it } from 'vitest'
import { makeCourtClock } from './courtClock'
import { makeRallyMatch, oppositeSide, rallyCue, rallyShuttle, rallySpeedScale, receiveX, returnLaunchAt } from '../gameplay/rally'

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

  it('keeps the hit-stop under tab hiding and advances the next lob once even if frames are skipped', () => {
    const clock = makeCourtClock()
    const match = makeRallyMatch()
    for (let i = 0; i < 3; i++) {
      const { feed, cover, receive } = match.state
      const shot = match.swing(feed.contact, oppositeSide(cover), receiveX(receive))
      if (shot.phase !== 'return') throw new Error('Expected a return')
      if (i < 2) {
        match.advance(shot.until)
        continue
      }
      const hit = shot.shot.at
      const launch = returnLaunchAt(shot)
      expect(launch - hit).toBe(120)
      expect(shot.until - launch).toBe(Math.round(740 * rallySpeedScale(shot.stroke)) + 250)
      expect(match.swing(hit + 50, 'left', receiveX(receive))).toBe(shot)
      clock.setHidden(true, hit + 50)
      clock.setHidden(false, hit + 50 + 60_000)
      expect(clock.accepts(hit + 50)).toBe(false)
      expect(rallyShuttle(shot, clock.at(hit + 60_000 + 120))).toEqual(shot.from)
      expect(rallyShuttle(shot, clock.at(hit + 60_000 + 121)).z).toBeLessThan(shot.from.z)
      const middle = rallyShuttle(shot, (launch + shot.until) / 2)
      expect(middle.x).toBeCloseTo((shot.from.x + shot.to.x) / 2)
      expect(rallyShuttle(shot, shot.until)).toMatchObject({ ...shot.to, y: expect.closeTo(shot.to.y) })
      expect(match.advance(shot.until - 1)).toBe(shot)
      const lob = match.advance(clock.at(shot.until + 60_000 + 140))
      expect(lob).toMatchObject({ phase: 'incoming', stroke: 4, readyAt: shot.until, reply: 'lift' })
      expect(match.advance(lob.feed.start)).toBe(lob)
      expect(rallyCue(lob, lob.feed.contact)).toBe('precise')
    }
  })
})
