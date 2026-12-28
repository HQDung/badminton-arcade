import { describe, expect, it } from 'vitest'
import { makeRallyMatch, rallyShuttle, receiveDepth, receiveX, returnLaunchAt } from '../gameplay/rally'
import { replayDuration, replayFrame, replayStart } from './shotPractice'

describe('Xem cú hụt và luyện một quả', () => {
  it('plays the same trajectory, cover and timestamps at half speed', () => {
    const match = makeRallyMatch()
    const incoming = match.state
    const at = incoming.feed.contact - 300
    expect(match.swing(at, 'left', receiveX(incoming.receive), receiveDepth(incoming)).phase).toBe('incoming')
    const drop = match.advance(incoming.feed.contact + 300)
    if (drop.phase !== 'drop') throw new Error('Expected a missed shot')
    expect(match.review.miss).toBeUndefined()
    match.advance(drop.until)
    const replay = match.review.miss!
    expect(replay.drop.shot).toMatchObject({ timing: 'early', at, side: 'left' })
    expect(replay.incoming).toBe(incoming)
    for (const sample of [incoming.feed.start, at, incoming.feed.contact, drop.until]) {
      const frame = replayFrame(replay, 2 * (sample - replayStart(replay)))
      expect(frame.at).toBe(sample)
      expect(frame.state.cover).toBe(incoming.cover)
      expect(rallyShuttle(frame.state, frame.at)).toEqual(rallyShuttle(sample < at ? incoming : drop, sample))
    }
    expect(replayFrame(replay, replayDuration(replay) + 100).at).toBe(drop.until)
  })

  it('captures a Perfect open-corner highlight and prefers a later stroke in the endless rally', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= 4; stroke++) {
      const { feed, cover, receive } = match.state
      const side = cover === 'left' ? 'right' : 'left'
      const shot = match.swing(feed.contact, side, receiveX(receive))
      if (shot.phase !== 'return') throw new Error('Expected an outbound shot')
      expect(shot.openCorner).toBe(true)
      const next = match.advance(shot.until)
      expect(next.phase).toBe('incoming')
    }
    const replay = match.review.highlight!
    expect(replay.winner.stroke).toBe(4)
    expect(replayFrame(replay, 0).state).toBe(replay.incoming)
    const frame = replayFrame(replay, replayDuration(replay))
    expect(frame.state).toBe(replay.winner)
    expect(rallyShuttle(frame.state, frame.at)).toMatchObject({ ...replay.winner.to, y: expect.closeTo(replay.winner.to.y) })
    expect(match.review.points).toBe(10)
  })

  it('distinguishes an untouched shuttle from a real late tap before landing', () => {
    const skipped = makeRallyMatch()
    skipped.advance(100_000)
    expect(skipped.review.miss?.drop.shot.side).toBeUndefined()
    const late = makeRallyMatch()
    const { feed } = late.state
    late.advance(feed.contact + 500)
    const drop = late.swing(feed.contact + 570, 'right', receiveX(late.state.receive), receiveDepth(late.state))
    if (drop.phase !== 'drop') throw new Error('Expected a missed shot')
    late.advance(drop.until)
    expect(late.review.miss?.drop.shot).toMatchObject({ timing: 'late', at: feed.contact + 570, side: 'right' })
  })

  it('replays the Fire Smash hold at half speed and resumes the same flight', () => {
    const match = makeRallyMatch()
    for (let i = 0; i < 3; i++) {
      const { feed, receive, cover } = match.state
      const shot = match.swing(feed.contact, cover === 'left' ? 'right' : 'left', receiveX(receive))
      if (shot.phase !== 'return') throw new Error('Expected a return')
      match.advance(shot.until)
    }
    const replay = match.review.highlight!
    const shot = replay.winner
    expect(shot.fireSmash).toBe(true)
    const hitElapsed = 2 * (shot.shot.at - replayStart(replay))
    expect(replayFrame(replay, hitElapsed - 1).state).toBe(replay.incoming)
    for (const elapsed of [hitElapsed, hitElapsed + 100, hitElapsed + 240]) {
      const frame = replayFrame(replay, elapsed)
      expect(frame.state).toBe(shot)
      expect(rallyShuttle(frame.state, frame.at)).toEqual(shot.from)
    }
    const moving = replayFrame(replay, hitElapsed + 280)
    expect(moving.at).toBe(returnLaunchAt(shot) + 20)
    expect(rallyShuttle(moving.state, moving.at).z).toBeLessThan(shot.from.z)
  })
})
