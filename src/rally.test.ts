import { describe, expect, it } from 'vitest'
import { isPerfect, perfectWindow, timingWindowFor } from './game'
import type { Side } from './game'
import { brunoStrokeLimit, guidedReceive, lineCallAt, makeRallyMatch, missReason, nextOpponent, rallyContact, rallyCue, rallyLiftAt,
  rallyShuttle, receiveX, serveWalkProgress, winningScore } from './rally'

const other = (side: Side): Side => side === 'left' ? 'right' : 'left'

describe('Zinnia vs Kiki', () => {
  it('returns both a precise shot into coverage and a regular shot into the open corner', () => {
    for (const precise of [true, false]) {
      const match = makeRallyMatch()
      const { cover, feed } = match.state
      const result = match.swing(feed.contact + (precise ? 0 : perfectWindow + 1), precise ? cover : other(cover), receiveX(match.state.receive))
      if (result.phase !== 'return') throw new Error('Expected an outbound shot')
      expect(isPerfect(feed, result.shot)).toBe(precise)
      expect(result.openCorner).toBe(false)
      const next = match.advance(result.until)
      expect(next).toMatchObject({ phase: 'incoming', stroke: 2, score: { player: 0, opponent: 0 } })
      expect(rallyShuttle(next, result.until)).toEqual(result.to)
    }
  })

  it('continues past four deep returns and lets Kiki attack a short one at any stroke', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= 4; stroke++) {
      const { cover, feed, receive } = match.state
      const result = match.swing(feed.contact, cover, receiveX(receive))
      if (result.phase !== 'return') throw new Error('Expected a defended shot')
      expect(result.depth).toBe('deep')
      expect(result.to.z).toBe(-6.36)
      const next = match.advance(result.until)
      expect(next).toMatchObject({ phase: 'incoming', stroke: stroke + 1, launch: result.to })
      expect(next.score).toEqual({ player: 0, opponent: 0 })
    }
    const { cover, feed, receive } = match.state
    const short = match.swing(feed.contact - Math.round(timingWindowFor(feed) * 0.8), cover, receiveX(receive))
    if (short.phase !== 'return') throw new Error('Expected a short shot')
    expect(short.depth).toBe('short')
    expect(short.to.z).toBeGreaterThan(short.launch.z)
    const strike = match.advance(short.until)
    if (strike.phase !== 'winner') throw new Error('Expected Kiki to smash')
    expect(strike.from).toEqual(short.to)
    const netAt = strike.struckAt + (strike.until - strike.struckAt) * (-strike.from.z / (strike.to.z - strike.from.z))
    expect(rallyShuttle(strike, netAt).y).toBeGreaterThan(1.55)
    expect(match.advance(strike.until - 1).score.opponent).toBe(0)
    expect(match.advance(strike.until).score.opponent).toBe(1)
    expect(match.advance(strike.until + 1).score.opponent).toBe(1)
  })

  it('keeps the fourth defended shot limit for Bruno', () => {
    const match = makeRallyMatch('bruno')
    for (let stroke = 1; stroke <= brunoStrokeLimit; stroke++) {
      const { cover, feed } = match.state
      const result = match.swing(feed.contact, cover, receiveX(match.state.receive))
      if (result.phase !== 'return') throw new Error('Expected a defended shot')
      const next = match.advance(result.until)
      expect(next.score).toEqual({ player: 0, opponent: 0 })
      expect(next.phase).toBe(stroke === brunoStrokeLimit ? 'winner' : 'incoming')
    }
    const winner = match.state
    if (winner.phase !== 'winner') throw new Error('Expected Kiki to play a winner')
    expect(match.swing(winner.until - 1, 'right', 0)).toBe(winner)
    const point = match.advance(winner.until)
    expect(point).toMatchObject({ phase: 'point', stroke: 4, score: { player: 0, opponent: 1 }, result: { finishingShot: undefined } })
    expect(match.advance(winner.until + 1)).toBe(point)
  })

  it('lets Zinnia win the point on the fourth shot into an open corner', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= rallyLiftAt; stroke++) {
      const { cover, feed } = match.state
      const result = match.swing(feed.contact, cover, receiveX(match.state.receive))
      if (result.phase !== 'return') throw new Error('Expected a defended shot')
      match.advance(result.until)
    }
    const { cover, feed } = match.state
    const result = match.swing(feed.contact, other(cover), receiveX(match.state.receive))
    if (result.phase !== 'return') throw new Error('Expected an outbound shot')
    expect(match.advance(result.until)).toMatchObject({ phase: 'point', stroke: 4,
      score: { player: 1, opponent: 0 }, result: { finishingShot: result } })
  })

  it('scores a precise open corner at floor contact, including the match point exactly once', () => {
    const match = makeRallyMatch()
    for (let score = 1; score <= winningScore; score++) {
      const { cover, feed } = match.state
      const result = match.swing(feed.contact, other(cover), receiveX(match.state.receive))
      if (result.phase !== 'return') throw new Error('Expected an outbound shot')
      expect(result.openCorner).toBe(true)
      expect(result.to.y).toBe(0.075)
      expect(match.advance(result.until - 1).score.player).toBe(score - 1)
      const point = match.advance(result.until)
      expect(point).toMatchObject({ score: { player: score, opponent: 0 } })
      expect(match.advance(result.until)).toBe(point)
      if (point.phase !== 'point' && point.phase !== 'finished') throw new Error('Expected a point')
      match.advance(point.until)
    }
    expect(match.state.phase).toBe('finished')
    expect(nextOpponent(match.state)).toBe('bruno')
    expect(match.swing(300_000, 'right', 0)).toBe(match.state)
    expect(match.state.score).toEqual({ player: winningScore, opponent: 0 })
  })

  it('closes the timing cue outside its window and gives Kiki one point for each failed timing', () => {
    for (const timing of ['early', 'late', 'miss']) {
      const match = makeRallyMatch()
      const initial = match.state
      const { feed } = initial
      const window = timingWindowFor(feed)
      expect(rallyCue(initial, feed.contact - window - 1)).toBe('closed')
      expect(rallyCue(initial, feed.contact - window)).toBe('open')
      expect(rallyCue(initial, feed.contact)).toBe('precise')
      expect(rallyCue(initial, feed.contact + window + 1)).toBe('closed')
      match.advance(feed.contact + (timing === 'early' ? -window - 1 : window + 1))
      const drop = timing === 'miss' ? match.state : match.swing(feed.contact + (timing === 'early' ? -window - 1 : window + 1), 'left', receiveX(match.state.receive))
      if (drop.phase !== 'drop') throw new Error('Expected a dropped shuttle')
      expect(drop.shot.timing).toBe(timing)
      expect(match.advance(drop.until - 1).score.opponent).toBe(0)
      expect(match.advance(drop.until).score.opponent).toBe(1)
    }
  })

  it('opens with a straight center feed and gives the second feed a regular-timing winner', () => {
    for (const endsFirstPoint of [false, true]) {
      const match = makeRallyMatch()
      const first = match.state
      expect(first.receive).toBe(0)
      expect(guidedReceive(first)).toBe(true)
      expect(first.launch.x).toBe(rallyContact(0).x)
      expect(match.swing(first.feed.start + 100, 'left', 0)).toMatchObject({
        phase: 'incoming', notice: 'short', score: { player: 0, opponent: 0 },
      })
      const reply = match.swing(first.feed.contact, endsFirstPoint ? other(first.cover) : first.cover, 0)
      if (reply.phase !== 'return') throw new Error('Expected an outbound shot')
      let second = match.advance(reply.until)
      if (second.phase === 'point') second = match.advance(second.until)
      expect(second).toMatchObject({ phase: 'incoming', receive: 1, feedNumber: 2 })
      expect(guidedReceive(second)).toBe(false)
      expect(second.feed.contact - second.feed.start).toBeGreaterThan(3000)

      const at = second.feed.contact + timingWindowFor(second.feed)
      const winner = match.swing(at, other(second.cover), receiveX(second.receive))
      if (winner.phase !== 'return') throw new Error('Expected a lesson winner')
      expect(isPerfect(second.feed, winner.shot)).toBe(false)
      expect(winner.openCorner).toBe(true)
      const point = match.advance(winner.until)
      if (point.phase !== 'point') throw new Error('Expected a point')
      expect(point.score.player).toBe(endsFirstPoint ? 2 : 1)
      const third = match.advance(point.until)
      expect(third).toMatchObject({ phase: 'incoming', receive: 0, feedNumber: 3 })
      expect(guidedReceive(third)).toBe(false)
      expect(match.swing(third.feed.contact, 'left', receiveX(second.receive))).toMatchObject({ notice: 'wide' })
      match.clearNotice()
      expect(match.state).toMatchObject({ notice: undefined })
    }
  })

  it.each([false, true])('holds Kiki’s second feed for a confirmed move, even when the first shot ends the point (%s)', (endsFirstPoint) => {
    const match = makeRallyMatch('kiki', { teachMovement: true })
    const first = match.state
    const reply = match.swing(first.feed.contact, endsFirstPoint ? other(first.cover) : first.cover, 0)
    if (reply.phase !== 'return') throw new Error('Expected an outbound shot')
    let second = match.advance(reply.until)
    if (second.phase === 'point') second = match.advance(second.until)
    expect(second).toMatchObject({ phase: 'incoming', receive: 1, positionLesson: 'move' })
    const late = second.feed.contact + 10_000
    expect(match.advance(late, 0)).toBe(second)
    expect(rallyCue(second, second.feed.contact)).toBe('closed')
    expect(match.swing(late, 'left', 0)).toBe(second)

    const right = receiveX(1)
    const confirmed = match.advance(late + 10, right)
    expect(confirmed).toMatchObject({ positionLesson: 'confirm' })
    expect(match.advance(confirmed.feed.start - 1, 0)).toMatchObject({ positionLesson: 'move' })
    const restored = match.advance(confirmed.feed.start, right)
    expect(restored.feed.start).toBeGreaterThan(confirmed.feed.start)
    expect(match.advance(restored.feed.start - 1, right)).toBe(restored)
    const launched = match.advance(restored.feed.start, right)
    expect(launched).toMatchObject({ positionLesson: undefined })
    expect(launched.feed.contact - launched.feed.start).toBe(second.feed.contact - second.feed.start)
    expect(rallyCue(launched, launched.feed.contact)).toBe('precise')
  })

  it('does not award the second feed bonus into a covered corner or to Bruno', () => {
    for (const rival of ['kiki', 'bruno'] as const) {
      const match = makeRallyMatch(rival)
      const first = match.state
      const reply = match.swing(first.feed.contact, first.cover, receiveX(first.receive))
      if (reply.phase !== 'return') throw new Error('Expected a defended shot')
      const second = match.advance(reply.until)
      const at = second.feed.contact + perfectWindow + 1
      const shot = match.swing(at, rival === 'kiki' ? second.cover : other(second.cover), receiveX(second.receive))
      expect(shot).toMatchObject({ phase: 'return', openCorner: false })
    }
  })

  it('reaches the deciding point at 3–3 and resets the stroke count', () => {
    const match = makeRallyMatch()
    for (let pair = 1; pair <= 3; pair++) {
      const state = match.state
      const shot = match.swing(state.feed.contact, other(state.cover), receiveX(state.receive))
      if (shot.phase !== 'return') throw new Error('Expected a winning shot')
      const won = match.advance(shot.until)
      if (won.phase !== 'point') throw new Error('Expected a point')
      const next = match.advance(won.until)
      const lost = match.advance(next.feed.contact + timingWindowFor(next.feed) + 465)
      if (lost.phase !== 'point') throw new Error('Expected a point')
      expect(lost.score).toEqual({ player: pair, opponent: pair })
      expect(match.advance(lost.until)).toMatchObject({ phase: 'incoming', stroke: 1 })
    }
    const { cover, feed, receive } = match.state
    const shot = match.swing(feed.contact, other(cover), receiveX(receive))
    if (shot.phase !== 'return') throw new Error('Expected a winning shot')
    const finish = match.advance(shot.until)
    expect(finish).toMatchObject({ phase: 'finished', score: { player: 4, opponent: 3 } })
    expect(match.advance(shot.until + 60_000)).toBe(finish)
  })

  it('restarts with preparation and the same time to make the first contact', () => {
    const match = makeRallyMatch()
    const initial = match.state
    const { feed } = initial
    expect(feed.start).toBe(2250)
    expect(feed.contact - feed.start).toBe(2800)
    expect(feed.contact).toBe(5050)
    expect(serveWalkProgress(initial, 500)).toBe(0.5)
    expect(rallyShuttle(initial, feed.start - 440).x).not.toBe(initial.launch.x)
    expect(rallyShuttle(initial, feed.start)).toEqual(initial.launch)
    expect(makeRallyMatch().state).toEqual(initial)
  })

  it('records a wrong-position tap at the correct time even after an untouched point', () => {
    const match = makeRallyMatch()
    const first = match.state
    const dropped = match.advance(first.feed.contact + timingWindowFor(first.feed) + 465)
    expect(missReason(match.review.miss!.drop)).toBe('untouched')
    if (dropped.phase !== 'point') throw new Error('Expected a point')
    const next = match.advance(dropped.until)
    const at = next.feed.contact
    match.swing(at, 'right', 0)
    match.advance(at + timingWindowFor(next.feed) + 465)
    expect(match.review.miss?.drop.attempt).toEqual({ at, side: 'right', playerX: 0, reason: 'position' })
  })
})

describe('Mốc 2', () => {
  it('only unlocks Bruno after a Kiki win', () => {
    const kiki = makeRallyMatch()
    expect(nextOpponent(kiki.state)).toBeUndefined()
    expect(nextOpponent(kiki.advance(60_000))).toBeUndefined()
    const bruno = makeRallyMatch('bruno')
    for (let score = 0; score < winningScore; score++) {
      const { cover, feed } = bruno.state
      const shot = bruno.swing(feed.contact, other(cover), receiveX(bruno.state.receive))
      if (shot.phase !== 'return') throw new Error('Expected a winning shot')
      const point = bruno.advance(shot.until)
      if (point.phase !== 'point' && point.phase !== 'finished') throw new Error('Expected a point')
      bruno.advance(point.until)
    }
    expect(bruno.state).toMatchObject({ phase: 'finished', score: { player: 4 } })
    expect(nextOpponent(bruno.state)).toBeUndefined()
  })

  it('has Bruno track the last attack across points and retries the same opening', () => {
    const bruno = makeRallyMatch('bruno')
    const kiki = makeRallyMatch()
    const initial = bruno.state
    expect(bruno.state.feed.contact).toBe(kiki.state.feed.contact)
    const nextCover = other(initial.cover)
    for (const match of [bruno, kiki]) {
      const shot = match.swing(initial.feed.contact, nextCover, receiveX(match.state.receive))
      if (shot.phase !== 'return') throw new Error('Expected a winning shot')
      const point = match.advance(shot.until)
      if (point.phase !== 'point') throw new Error('Expected a point')
      const next = match.advance(point.until)
      expect(timingWindowFor(next.feed)).toBe(225)
    }
    expect(kiki.state.receive).toBe(1)
    expect(bruno.state.receive).toBe(1)
    expect(guidedReceive(initial)).toBe(false)
    expect(bruno.state.cover).toBe(nextCover)
    expect(rallyCue(bruno.state, bruno.state.feed.start)).toBe('closed')
    const returned = bruno.swing(bruno.state.feed.contact, nextCover, receiveX(bruno.state.receive))
    expect(returned).toMatchObject({ phase: 'return', openCorner: false })
    expect(makeRallyMatch('bruno').state).toEqual(initial)
  })

  it('describes one landing for the score, line judges and applause', () => {
    const match = makeRallyMatch()
    const { feed, cover } = match.state
    const shot = match.swing(feed.contact, other(cover), receiveX(match.state.receive))
    if (shot.phase !== 'return') throw new Error('Expected a winning shot')
    expect(match.advance(shot.until - 1)).toBe(shot)
    const point = match.advance(shot.until)
    expect(point).toMatchObject({ phase: 'point', score: { player: 1, opponent: 0 },
      result: { scorer: 'player', at: shot.until, position: shot.to, lineCall: { end: 'far', inside: true }, applause: true } })
    expect(match.advance(shot.until)).toBe(point)
    const missed = makeRallyMatch().advance(feed.contact + 800)
    expect(missed).toMatchObject({ phase: 'point', score: { player: 0, opponent: 1 },
      result: { scorer: 'opponent', lineCall: { end: 'near', inside: true }, applause: false } })
    expect(lineCallAt({ x: 0, y: 0, z: 6.8 })).toEqual({ end: 'near', inside: false })
    expect(lineCallAt({ x: 0, y: 0, z: 5 })).toBeUndefined()
  })
})
