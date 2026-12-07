import { describe, expect, it } from 'vitest'
import { makeRallyMatch, missReason, rallyShuttle, receiveDepth, receiveX } from './rally'
import { makeShotPractice, replayDuration, replayFrame, replayStart } from './shotPractice'
import { acceptOrEquip, finishGripMatch, readGripQuest, switchUnlockedGrip } from './gripQuest'

const reload = <T>(value: T) => readGripQuest(JSON.stringify(value))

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

  it('awards practice at the end of the shot and keeps the match score and corners immutable', () => {
    const match = makeRallyMatch()
    const { feed, cover } = match.state
    match.swing(feed.contact - 300, 'left', receiveX(match.state.receive), receiveDepth(match.state))
    const finished = match.advance(100_000)
    const review = match.review
    const practice = makeShotPractice(review.miss!)
    const x = receiveX(review.miss!.incoming.receive)
    const openSide = cover === 'left' ? 'right' : 'left'
    const result = practice.swing(feed.contact, openSide, x)
    if (result.phase !== 'return') throw new Error('Expected an outbound shot')
    expect(result.openCorner).toBe(true)
    practice.advance(result.until - 1)
    expect(practice.result).toBeUndefined()
    practice.advance(result.until)
    expect(practice.result).toEqual({ points: 100, timing: 'hit', offset: 0, openCorner: true })
    practice.swing(result.until + 10, 'right', x)
    expect(match.state).toBe(finished)
    expect(match.review).toEqual(review)
    expect(match.review.corners).toEqual([])
  })

  it('replays an on-time tap in the wrong lane and lets practice correct the position', () => {
    const match = makeRallyMatch()
    const { feed, receive } = match.state
    const wrongLane = receiveX(1)
    match.swing(feed.contact, 'left', wrongLane)
    match.advance(100_000)
    const replay = match.review.miss!
    expect(missReason(replay.drop)).toBe('position')
    expect(replayFrame(replay, (feed.contact - replayStart(replay)) * 2).state).toBe(replay.drop)
    const practice = makeShotPractice(replay)
    practice.swing(feed.contact, 'left', wrongLane)
    practice.advance(replay.drop.until)
    expect(practice.result).toMatchObject({ offset: 0, reason: 'position' })
    const retry = makeShotPractice(replay)
    const shot = retry.swing(feed.contact, 'left', receiveX(receive), 0)
    if (shot.phase !== 'return') throw new Error('Expected an outbound shot')
    retry.advance(shot.until)
    expect(retry.result).toMatchObject({ points: 100 })
  })
})

describe('Nhiệm vụ hai góc', () => {
  it('counts each Perfect open corner during the endless rally and clears the record in each new run', () => {
    const match = makeRallyMatch()
    for (let stroke = 1; stroke <= 4; stroke++) {
      const { feed, cover, receive } = match.state
      const side = cover === 'left' ? 'right' : 'left'
      const shot = match.swing(feed.contact, side, receiveX(receive))
      if (shot.phase !== 'return') throw new Error('Expected an outbound shot')
      expect(shot.openCorner).toBe(true)
      match.advance(shot.until)
    }
    expect(match.review.corners).toEqual(expect.arrayContaining(['left', 'right']))
    expect(makeRallyMatch().review.corners).toEqual([])
  })

  it('can put the original grip back and re-equip the unlocked grip after reloading', () => {
    const unlocked = finishGripMatch(acceptOrEquip(readGripQuest(null)), ['left', 'right'])
    const equipped = switchUnlockedGrip(unlocked)
    expect(equipped.status).toBe('equipped')
    const original = reload(switchUnlockedGrip(equipped))
    expect(original).toEqual(unlocked)
    expect(switchUnlockedGrip(original)).toEqual(equipped)
  })

  it('restores progress and the grip from storage without merging two matches', () => {
    const initial = readGripQuest(null)
    expect(finishGripMatch(initial, ['left', 'right'])).toBe(initial)
    let quest = reload(acceptOrEquip(initial))
    expect(quest).toEqual({ status: 'active', corners: [] })
    quest = reload(finishGripMatch(quest, ['left']))
    expect(quest).toEqual({ status: 'active', corners: ['left'] })
    quest = reload(finishGripMatch(quest, ['right']))
    expect(quest).toEqual({ status: 'active', corners: ['right'] })
    quest = reload(finishGripMatch(quest, ['right', 'left']))
    expect(quest).toEqual({ status: 'ready', corners: ['left', 'right'] })
    quest = reload(acceptOrEquip(quest))
    expect(quest).toEqual({ status: 'equipped', corners: ['left', 'right'] })
    expect(finishGripMatch(quest, [])).toBe(quest)
    expect(readGripQuest('{"status":"equipped","corners":[]}')).toEqual(initial)
  })
})
