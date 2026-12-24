import { describe, expect, it } from 'vitest'
import {
  computeConcertStageGain, concertPlaylist, concertStageMaxRadius, concertStageNearRadius,
  nextConcertTrackIndex,
} from './concertPlaylist'

describe('concert playlist', () => {
  it('plays the bundled tracks in the defined order and stays easy to extend', () => {
    expect(concertPlaylist.map(track => track.id)).toEqual(['hong-nhan', 'bac-phan', 'song-gio', 'thien-ly-oi'])
    const first = concertPlaylist[0]!
    expect(first.id).toBe('hong-nhan')
    expect(first.title).toBe('Hồng Nhan')
    expect(first.artist).toBe('J97')
    expect(first.url).toContain('hong-nhan.mp3')
    expect(concertPlaylist[1]!.url).toContain('bac-phan.mp3')
    expect(concertPlaylist[2]!.url).toContain('song-gio.mp3')
    expect(concertPlaylist[3]!.url).toContain('thien-ly-oi-j97.mp3')
    expect(new Set(concertPlaylist.map(track => track.url)).size).toBe(concertPlaylist.length)
    expect(Object.isFrozen(concertPlaylist)).toBe(true)
    for (const track of concertPlaylist) expect(Object.isFrozen(track)).toBe(true)
  })
})

describe('nextConcertTrackIndex', () => {
  it('advances and wraps', () => {
    expect(nextConcertTrackIndex(0, 3)).toBe(1)
    expect(nextConcertTrackIndex(1, 3)).toBe(2)
    expect(nextConcertTrackIndex(2, 3)).toBe(0)
    expect(nextConcertTrackIndex(-1, 3)).toBe(0)
    expect(nextConcertTrackIndex(7, 3)).toBe(2)
  })
  it('loops track 0 for a single track', () => {
    expect(nextConcertTrackIndex(0, 1)).toBe(0)
    expect(nextConcertTrackIndex(5, 1)).toBe(0)
  })
  it('returns 0 for empty or invalid input', () => {
    expect(nextConcertTrackIndex(0, 0)).toBe(0)
    expect(nextConcertTrackIndex(0, -2)).toBe(0)
    expect(nextConcertTrackIndex(Number.NaN, 3)).toBe(1)
    expect(nextConcertTrackIndex(0, Number.NaN)).toBe(0)
  })
})

describe('computeConcertStageGain', () => {
  it('plays at 100% across the whole stage and across the road', () => {
    expect(computeConcertStageGain(0)).toBe(1)
    expect(computeConcertStageGain(6)).toBe(1)
    expect(computeConcertStageGain(13.4)).toBe(1)
    expect(computeConcertStageGain(concertStageNearRadius)).toBe(1)
    expect(computeConcertStageGain(-3)).toBe(1)
  })
  it('fades smoothly to silence at the outer radius', () => {
    const middle = (concertStageNearRadius + concertStageMaxRadius) / 2
    expect(computeConcertStageGain(middle)).toBeCloseTo(Math.pow(0.5, 1.6), 6)
    expect(computeConcertStageGain(concertStageMaxRadius - 0.001)).toBeGreaterThan(0)
    expect(computeConcertStageGain(concertStageMaxRadius)).toBe(0)
    expect(computeConcertStageGain(80)).toBe(0)
  })
  it('decreases monotonically with distance', () => {
    let previous = Infinity
    for (let distance = 0; distance <= 60; distance += 2) {
      const gain = computeConcertStageGain(distance)
      expect(gain).toBeLessThanOrEqual(previous)
      expect(gain).toBeGreaterThanOrEqual(0)
      expect(gain).toBeLessThanOrEqual(1)
      previous = gain
    }
  })
  it('treats invalid distances and radii as silent', () => {
    expect(computeConcertStageGain(Number.NaN)).toBe(0)
    expect(computeConcertStageGain(Number.POSITIVE_INFINITY)).toBe(0)
    expect(computeConcertStageGain(10, Number.NaN)).toBe(0)
    expect(computeConcertStageGain(10, 20, 10)).toBe(1)
    expect(computeConcertStageGain(25, 20, 10)).toBe(0)
  })
  it('honours custom radii', () => {
    expect(computeConcertStageGain(5, 5, 25)).toBe(1)
    expect(computeConcertStageGain(15, 5, 25)).toBeCloseTo(Math.pow(0.5, 1.6), 6)
    expect(computeConcertStageGain(25, 5, 25)).toBe(0)
  })
})
