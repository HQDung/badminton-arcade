import { afterEach, expect, it, vi } from 'vitest'
import { computeLoopOffsetSec } from '../musicMath'
import { ClubMusic } from './clubMusic'
import type { ClubPlayerSnapshot } from './clubProtocol'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function setup(ios = false) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
  const players = new Map<string, FakePlayer>()
  class FakePlayer {
    events: { onReady(): void; onAutoplayBlocked(): void; onStateChange(event: { data: number }): void }
    constructor(_: unknown, options: { videoId: string; events: FakePlayer['events'] }) {
      players.set(options.videoId, this)
      this.events = options.events
      this.events.onReady()
    }
    getDuration = () => 200
    getCurrentTime = vi.fn(() => 75)
    getPlayerState = vi.fn(() => 1)
    seekTo = vi.fn()
    playVideo = vi.fn()
    pauseVideo = vi.fn()
    setVolume = vi.fn()
    mute = vi.fn()
    unMute = vi.fn()
    destroy = vi.fn()
  }
  vi.stubGlobal('navigator', { userAgent: ios ? 'iPhone' : 'Desktop' })
  vi.stubGlobal('location', { origin: 'https://example.test' })
  vi.stubGlobal('window', { YT: { Player: FakePlayer } })
  vi.stubGlobal('document', {
    querySelector: vi.fn(),
    createElement: () => ({ style: {}, querySelector: vi.fn(), setAttribute: vi.fn(), append: vi.fn(), remove: vi.fn() }),
  })
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ title: 'Local Song' }) })))
  const self = { x: 0, z: 0 }
  const remotes = new Map<string, { x: number; z: number }>()
  function dj(playerId: string, x: number): ClubPlayerSnapshot {
    remotes.set(playerId, { x, z: 0 })
    return { playerId, x, z: 0, name: playerId, yaw: 0, action: 'idle', moving: false,
      music: { videoId: playerId, title: 'Loop', startSec: 70, endSec: 80, volume: 100,
        playing: true, startedAtMs: Date.now() - 3000 } }
  }
  const blocked = vi.fn()
  const audio = new ClubMusic({ container: () => document.createElement('div'),
    positions: () => ({ self, remotes }), blocked, error: vi.fn() })
  return { audio, self, players, dj, blocked }
}

it('plays the two nearest DJs, keeps them when muted, and releases them on departure', async () => {
  const { audio, self, players, dj, blocked } = setup()
  audio.room([dj('far', 14), dj('near', 1), dj('mid', 10)])
  await vi.advanceTimersByTimeAsync(100)
  expect([...players.keys()]).toEqual(['near', 'mid'])
  const near = players.get('near')!
  expect(near.setVolume).toHaveBeenCalledWith(100)
  expect(near.unMute).toHaveBeenCalledBefore(near.setVolume)
  expect(near.seekTo).toHaveBeenCalledBefore(near.playVideo)
  near.events.onAutoplayBlocked()
  expect(blocked).toHaveBeenCalledWith(true)
  audio.unlock()
  expect(near.playVideo).toHaveBeenCalledTimes(2)
  self.x = 15
  await vi.advanceTimersByTimeAsync(200)
  expect(near.destroy).toHaveBeenCalledOnce()
  expect(players.get('far')!.setVolume).toHaveBeenCalledWith(100)
  audio.setMuted(false, true)
  const far = players.get('far')!
  expect(far.destroy).not.toHaveBeenCalled()
  expect(far.mute).toHaveBeenCalled()
  audio.setMuted(false, false)
  expect(far.unMute).toHaveBeenCalledTimes(2)
  audio.room([])
  expect(far.destroy).toHaveBeenCalledOnce()
  expect(players.get('mid')!.destroy).toHaveBeenCalledOnce()
  expect(vi.getTimerCount()).toBe(0)
  audio.dispose()
})

it('keeps both remote players and local playback alive at the same time', async () => {
  const { audio, players, dj } = setup()
  audio.room([dj('far', 14), dj('near', 1), dj('mid', 10)])
  await vi.advanceTimersByTimeAsync(100)
  const localPromise = audio.fetchSong('localvid')
  await vi.advanceTimersByTimeAsync(100)
  const local = await localPromise
  audio.local({ videoId: local.videoId, title: local.title, startSec: 70, endSec: 80,
    volume: 100, playing: true, startedAtMs: Date.now() })
  await vi.advanceTimersByTimeAsync(100)
  expect(new Set(players.keys())).toEqual(new Set(['near', 'mid', 'localvid']))
  const mid = players.get('mid')!
  const localPlayer = players.get('localvid')!
  expect(localPlayer.playVideo).toHaveBeenCalledOnce()
  audio.local(null)
  await vi.advanceTimersByTimeAsync(100)
  expect(mid.destroy).not.toHaveBeenCalled()
  expect(localPlayer.pauseVideo).toHaveBeenCalledOnce()
  audio.dispose()
})

it('recomputes the synced offset after returning from a hidden lobby', async () => {
  const { audio, players, dj } = setup()
  const remote = dj('dj', 0)
  const startedAt = remote.music!.startedAtMs
  audio.room([remote])
  await vi.advanceTimersByTimeAsync(100)
  const player = players.get('dj')!
  audio.setVisible(false)
  expect(player.pauseVideo).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(5000)
  audio.setVisible(true)
  const expected = computeLoopOffsetSec(70, 80, startedAt, Date.now())
  expect(player.seekTo.mock.lastCall?.[0]).toBeCloseTo(expected, 3)
  expect(player.playVideo).toHaveBeenCalledTimes(2)
  audio.dispose()
})

it('lets early keyframes and clock drift play through and debounces clip-end and ended seeks', async () => {
  const { audio, players, dj } = setup()
  audio.room([dj('dj', 1)])
  await vi.advanceTimersByTimeAsync(100)
  const player = players.get('dj')!
  player.getCurrentTime.mockReturnValue(68)
  await vi.advanceTimersByTimeAsync(1500)
  player.getCurrentTime.mockReturnValue(71)
  await vi.advanceTimersByTimeAsync(1500)
  expect(player.seekTo).toHaveBeenCalledTimes(1)
  player.getCurrentTime.mockReturnValue(79.9)
  await vi.advanceTimersByTimeAsync(150)
  expect(player.seekTo).toHaveBeenLastCalledWith(70, true)
  player.getPlayerState.mockReturnValue(0)
  await vi.advanceTimersByTimeAsync(500)
  expect(player.seekTo).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(250)
  expect(player.seekTo).toHaveBeenCalledTimes(3)
  expect(player.seekTo).toHaveBeenLastCalledWith(70, true)
  audio.dispose()
})

it('runs one player through the smooth rolloff and back without seeking or restarting', async () => {
  const { audio, players, dj, self } = setup()
  audio.room([dj('dj', 0)])
  await vi.advanceTimersByTimeAsync(100)
  const player = players.get('dj')!
  player.events.onStateChange({ data: 1 })
  expect(player.unMute).toHaveBeenCalledTimes(2)
  for (const x of [2, 3.3, 2.9, 5, 8, 12, 17, 18.2, 25, 14.8, 15.1, 12, 8, 5, 2]) {
    self.x = x
    await vi.advanceTimersByTimeAsync(100)
  }
  expect(player.setVolume.mock.calls.length).toBeGreaterThan(5)
  expect(player.mute).toHaveBeenCalled()
  expect(player.destroy).not.toHaveBeenCalled()
  expect(player.seekTo).toHaveBeenCalledOnce()
  expect(player.playVideo).toHaveBeenCalledOnce()
  expect(player.pauseVideo).not.toHaveBeenCalled()
  audio.dispose()
})

it('does not load distant players until audible and switches video only when needed', async () => {
  const { audio, players, dj, self } = setup()
  const remote = dj('dj', 19)
  audio.room([remote])
  await vi.advanceTimersByTimeAsync(300)
  expect(players.size).toBe(0)
  self.x = 10
  await vi.advanceTimersByTimeAsync(100)
  const first = players.get('dj')!
  audio.room([{ ...remote, music: { ...remote.music!, volume: 40 } }])
  await vi.advanceTimersByTimeAsync(100)
  expect(first.setVolume).toHaveBeenLastCalledWith(16)
  expect(first.seekTo).toHaveBeenCalledOnce()
  audio.room([{ ...remote, music: { ...remote.music!, videoId: 'other' } }])
  await vi.advanceTimersByTimeAsync(100)
  expect(first.destroy).toHaveBeenCalledOnce()
  expect(players.get('other')!.playVideo).toHaveBeenCalledOnce()
  audio.dispose()
})

it('uses a device-volume mute boundary at 13.5 m on iOS', async () => {
  const { audio, self, players, dj } = setup(true)
  self.x = 14
  audio.room([dj('dj', 0)])
  await vi.advanceTimersByTimeAsync(100)
  const player = players.get('dj')!
  expect(player.mute).toHaveBeenCalled()
  expect(player.setVolume).not.toHaveBeenCalled()
  self.x = 13
  await vi.advanceTimersByTimeAsync(100)
  expect(player.unMute).toHaveBeenCalled()
  audio.setMuted(false, true)
  expect(player.mute).toHaveBeenCalledTimes(2)
  audio.setMuted(false, false)
  expect(player.unMute).toHaveBeenCalledTimes(2)
  expect(player.destroy).not.toHaveBeenCalled()
  audio.dispose()
  expect(vi.getTimerCount()).toBe(0)
})
