import { expect, it } from 'vitest'
import { reconcileMusicAck } from './musicAck'
import type { ClubMusicState } from './multiplayer/clubProtocol'

const play: ClubMusicState = {
  videoId: 'abcdefghijk', title: 'Song', startSec: 10, endSec: 20,
  volume: 70, playing: true, startedAtMs: 1000,
}

it('ignores a delayed Stop echo while a newer Play is pending', () => {
  // Stop was sent, then Play before the stop acknowledgment arrived.
  expect(reconcileMusicAck(play, play, null, 'playing')).toBeUndefined()
  const ack = { ...play, startedAtMs: 2500 }
  expect(reconcileMusicAck(null, play, ack, 'playing')).toMatchObject({
    videoId: play.videoId, startSec: 10, endSec: 20, volume: 70, startedAtMs: 2500,
  })
  expect(reconcileMusicAck(play, play, ack, 'playing')).toMatchObject({
    videoId: play.videoId, startedAtMs: 2500, volume: 70,
  })
})

it('clears local playback on a real disconnect reset', () => {
  expect(reconcileMusicAck(play, play, null, 'stopped')).toBeNull()
  expect(reconcileMusicAck(null, null, null, 'stopped')).toBeNull()
})
