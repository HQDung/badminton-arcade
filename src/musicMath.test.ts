import { expect, it } from 'vitest'
import {
  computeLoopOffsetSec, computeSpatialVolume, extractYouTubeVideoId, formatTimestampSec,
  parseTimestampSec, selectAudibleDjs, validateTrimRange,
} from './musicMath'

it('accepts YouTube IDs and supported URL forms without accepting lookalike hosts', () => {
  const id = 'abc_def-123'
  for (const input of [id, `https://www.youtube.com/watch?t=30&v=${id}`, `youtu.be/${id}?si=1`,
    `https://m.youtube.com/shorts/${id}`, `https://youtube.com/embed/${id}`]) {
    expect(extractYouTubeVideoId(input)).toBe(id)
  }
  for (const input of ['short', `${id}!`, `https://notyoutube.com/watch?v=${id}`, `https://youtu.be/${id}/extra`]) {
    expect(extractYouTubeVideoId(input)).toBeNull()
  }
})

it('round-trips minute timestamps and enforces complete seconds', () => {
  expect(parseTimestampSec('1:10')).toBe(70)
  expect(formatTimestampSec(70)).toBe('1:10')
  for (const time of [0, 3, 59, 60, 3601]) expect(parseTimestampSec(formatTimestampSec(time))).toBe(time)
  for (const input of ['-1:02', '1:60', '1:2', 'x', '1:02x']) expect(parseTimestampSec(input)).toBeNull()
})

it('accepts a two-second clip up to the duration boundary', () => {
  expect(validateTrimRange(0, 2, 2)).toBe(true)
  for (const [a, b] of [[-1, 4], [1, 2], [7, 6], [8, 11], [0, NaN]]) {
    expect(validateTrimRange(a, b, 10)).toBe(false)
  }
})

it('uses a smooth 2 m to 18 m rolloff and combines both volume controls', () => {
  expect([0, 2, 10, 18, 25].map(d => computeSpatialVolume(d, 1, 1))).toEqual([100, 100, 33, 0, 0])
  expect(computeSpatialVolume(10.5, 1, 1)).toBeGreaterThan(computeSpatialVolume(11, 1, 1))
  expect(computeSpatialVolume(5, .7, .5)).toBe(25)
  expect(computeSpatialVolume(1, .5, .5)).toBe(25)
  expect(computeSpatialVolume(1, 10, .5)).toBe(50)
  expect(computeSpatialVolume(1, 1, -1)).toBe(0)
})

it('aligns a late listener to the current loop, including exact boundaries', () => {
  expect(computeLoopOffsetSec(70, 80, 1000, 100)).toBe(70)
  expect(computeLoopOffsetSec(70, 80, 1000, 21000)).toBe(70)
  expect(computeLoopOffsetSec(70, 80, 1000, 24250)).toBe(73.25)
})

it('selects the two closest audible sources in three dimensions by default', () => {
  const listener = { x: 0, y: 0, z: 0 }
  const djs = [19, 7, 4, 2, 1, 0].map(y => ({ ...listener, y, playing: y !== 0, volume: y === 1 ? 0 : 100 }))
  expect(selectAudibleDjs(listener, djs).map(d => d.y)).toEqual([2, 4])
  expect(selectAudibleDjs(listener, djs, 2).map(d => d.y)).toEqual([2, 4])
  expect(selectAudibleDjs(listener, djs, 8).map(d => d.y)).toEqual([2, 4, 7])
})
