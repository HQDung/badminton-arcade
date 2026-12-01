import { describe, expect, it } from 'vitest'
import { incoming, isPerfect, judge, makeFeeds, returning, summarize } from './game'
import type { Feed, Shot, Side } from './game'
import { judgeTarget, makeTargetFeeds, targetMedal } from './targets'

const seed = 73129
const offsets = [0, -30, 44, 120, -160, 200, -210, 60, 0, 520]
const sides: Side[] = ['left', 'right', 'right', 'left', 'left', 'right', 'left', 'left', 'right', 'right']

const play = (feeds: Feed[]) => feeds.map((feed, index) => judge(feed, feed.contact + offsets[index], sides[index]))
const round = (feed: Feed) => [0, 0.25, 0.5, 1].map((t) => {
  const at = feed.start + (feed.end - feed.start) * t
  return incoming(feed, at)
})

describe('rules stay fixed for the seeded round', () => {
  const feeds = makeFeeds(seed)
  const lessons = makeTargetFeeds(feeds)

  it('keeps the seeded feed sequence', () => {
    expect(feeds).toMatchSnapshot()
    expect(lessons).toMatchSnapshot()
  })

  it('keeps timing, direction and score for scripted taps', () => {
    const shots = play(feeds)
    expect(shots).toMatchSnapshot()
    expect(shots.reduce((sum, shot) => sum + shot.points, 0)).toMatchSnapshot()
    expect(summarize(feeds, shots)).toMatchSnapshot()
    expect(feeds.map((feed, index) => isPerfect(feed, shots[index]))).toMatchSnapshot()
  })

  it('keeps target outcomes and medals', () => {
    const shots: Shot[] = play(lessons)
    expect(shots.map((shot, index) => judgeTarget(lessons[index], shot, index))).toMatchSnapshot()
    expect([0, 3, 4, 6, 7, 9, 10].map(targetMedal)).toMatchSnapshot()
  })

  it('keeps shuttle paths used for the contact point', () => {
    expect(feeds.map(round)).toMatchSnapshot()
    const shots = play(feeds)
    expect(feeds.map((feed, index) => returning(feed, shots[index], shots[index].at + 200))).toMatchSnapshot()
  })
})
