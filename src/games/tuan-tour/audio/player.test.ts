import { describe, expect, it, vi } from 'vitest'
import { createConcertAudio, type ConcertAudioOptions } from './player'
import { computeConcertStageGain, concertPlaylist } from './playlist'

type Listener = () => void

class FakeTarget {
  visibilityState = 'visible'
  private listeners = new Map<string, (event: Event) => void>()
  addEventListener(type: string, listener: (event: Event) => void, capture = false) {
    this.listeners.set(type + capture, listener)
  }
  removeEventListener(type: string, listener: (event: Event) => void, capture = false) {
    if (this.listeners.get(type + capture) === listener) this.listeners.delete(type + capture)
  }
  listenerCount(type: string) { return Number(this.listeners.has(type + true) || this.listeners.has(type + false)) }
  dispatch(type: string, pointerType?: string, bubbles = true) {
    const event = Object.assign(new Event(type), { pointerType })
    this.listeners.get(type + true)?.(event)
    if (bubbles) this.listeners.get(type + false)?.(event)
  }
}

class FakeParam {
  value = 0
  targets: number[] = []
  setTargetAtTime(value: number) {
    this.value = value
    this.targets.push(value)
  }
}

class FakeGain {
  gain = new FakeParam()
  connect = vi.fn((target: unknown) => target)
  disconnect = vi.fn()
}

class FakeSource {
  connect = vi.fn((target: unknown) => target)
  disconnect = vi.fn()
}

class FakeAudioContext {
  state: string
  currentTime = 1
  destination = {}
  gains: FakeGain[] = []
  sources: FakeSource[] = []
  closed = false
  resumeRejects: boolean
  constructor(state = 'running', resumeRejects = false) {
    this.state = state
    this.resumeRejects = resumeRejects
  }
  createGain() { const gain = new FakeGain(); this.gains.push(gain); return gain }
  createMediaElementSource() { const source = new FakeSource(); this.sources.push(source); return source }
  async resume() {
    if (this.resumeRejects) throw new Error('gesture required')
    this.state = 'running'
  }
  async close() { this.closed = true }
}

class FakeMedia {
  src: string
  volume = 1
  muted = false
  loop = false
  preload = ''
  playCount = 0
  pauseCount = 0
  loadCount = 0
  blockPlay = false
  private listeners = new Map<string, Set<Listener>>()
  constructor(url: string) { this.src = url }
  play() {
    this.playCount++
    return this.blockPlay ? Promise.reject(new Error('blocked')) : Promise.resolve()
  }
  pause() { this.pauseCount++ }
  load() { this.loadCount++ }
  removeAttribute(name: string) { if (name === 'src') this.src = '' }
  addEventListener(type: string, listener: Listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }
  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener)
  }
  listenerCount(type: string) { return this.listeners.get(type)?.size ?? 0 }
  dispatch(type: string) { for (const listener of [...(this.listeners.get(type) ?? [])]) listener() }
}

function timerHarness() {
  let callback: (() => void) | undefined
  const cleared: number[] = []
  return {
    schedule: (fn: () => void) => { callback = fn; return 7 },
    cancel: (id: number) => { cleared.push(id) },
    fire: () => callback?.(),
    cleared,
  }
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

function setup(overrides: Partial<ConcertAudioOptions> = {}) {
  const media = new FakeMedia(concertPlaylist[0]!.url)
  const context = new FakeAudioContext()
  const target = new FakeTarget()
  const timer = timerHarness()
  let distance = 0
  const showModes: string[] = []
  const player = createConcertAudio({
    getDistanceMeters: () => distance,
    createMedia: () => media as unknown as HTMLAudioElement,
    createAudioContext: () => context as unknown as AudioContext,
    gestureTarget: target,
    visibilitySource: target,
    schedule: timer.schedule,
    cancel: timer.cancel,
    onShowMode: mode => showModes.push(mode),
    ...overrides,
  })
  return {
    player, media, context, target, timer, showModes,
    setDistance: (value: number) => { distance = value },
  }
}

describe('createConcertAudio', () => {
  it('auto-plays through the Web Audio graph and fades with distance', async () => {
    const h = setup()
    await flush()
    expect(h.media.playCount).toBe(1)
    expect(h.player.isPlaying()).toBe(true)
    expect(h.showModes).toContain('show')
    expect(h.context.gains).toHaveLength(2)
    expect(h.context.sources).toHaveLength(1)
    expect(h.context.gains[0]!.gain.targets.at(-1)).toBe(1)

    h.setDistance(31)
    h.timer.fire()
    expect(h.context.gains[0]!.gain.targets.at(-1)).toBeCloseTo(computeConcertStageGain(31), 6)

    h.setDistance(60)
    h.timer.fire()
    expect(h.context.gains[0]!.gain.targets.at(-1)).toBe(0)
  })

  it('keeps capture listeners until a mobile release starts playback', async () => {
    const h = setup()
    await flush()
    h.media.blockPlay = true
    h.player.setActive(false)
    h.player.setActive(true)
    await flush()
    expect(h.player.isPlaying()).toBe(false)
    expect(h.target.listenerCount('pointerdown')).toBe(1)
    expect(h.target.listenerCount('pointerup')).toBe(1)
    expect(h.target.listenerCount('touchend')).toBe(1)
    expect(h.target.listenerCount('click')).toBe(1)
    expect(h.target.listenerCount('keydown')).toBe(1)

    const attempts = h.media.playCount
    h.target.dispatch('pointerdown', 'touch', false)
    expect(h.media.playCount).toBe(attempts)
    h.target.dispatch('pointerup', 'touch', false)
    expect(h.media.playCount).toBe(attempts + 1)
    h.media.blockPlay = false
    h.target.dispatch('touchend', undefined, false)
    expect(h.media.playCount).toBe(attempts + 2)
    await flush()
    expect(h.player.isPlaying()).toBe(true)
    expect(h.target.listenerCount('pointerdown')).toBe(0)
    expect(h.target.listenerCount('pointerup')).toBe(0)
    expect(h.target.listenerCount('touchend')).toBe(0)
    expect(h.target.listenerCount('click')).toBe(0)
    expect(h.target.listenerCount('keydown')).toBe(0)
  })

  it('waits for a gesture while the AudioContext stays suspended', async () => {
    const context = new FakeAudioContext('suspended', true)
    const h = setup({ createAudioContext: () => context as unknown as AudioContext })
    await flush()
    expect(h.media.playCount).toBe(0)
    expect(h.target.listenerCount('pointerdown')).toBe(1)
    expect(h.target.listenerCount('touchend')).toBe(1)

    context.resumeRejects = false
    h.target.dispatch('pointerup')
    await flush()
    expect(context.state).toBe('running')
    expect(h.media.playCount).toBe(1)
    expect(h.player.isPlaying()).toBe(true)
  })

  it('falls back to the element volume when Web Audio is unavailable', async () => {
    const h = setup({ createAudioContext: () => undefined })
    await flush()
    expect(h.media.playCount).toBe(1)
    expect(h.media.volume).toBe(1)

    h.setDistance(31)
    h.timer.fire()
    expect(h.media.volume).toBeCloseTo(computeConcertStageGain(31), 6)

    h.player.setMuted(true)
    expect(h.media.muted).toBe(true)
    h.player.setMuted(false)
    expect(h.media.muted).toBe(false)
  })

  it('mutes cleanly and keeps the spatial target up to date', async () => {
    const h = setup()
    await flush()
    h.setDistance(20)
    h.timer.fire()
    h.player.setMuted(true)
    expect(h.context.gains[1]!.gain.targets.at(-1)).toBe(0)
    expect(h.context.gains[0]!.gain.targets.at(-1)).toBeCloseTo(computeConcertStageGain(20), 6)
    h.player.setMuted(false)
    expect(h.context.gains[1]!.gain.targets.at(-1)).toBe(1)
  })

  it('pauses on a court match and resumes in the outdoor lobby', async () => {
    const h = setup()
    await flush()
    h.player.setActive(false)
    expect(h.media.pauseCount).toBeGreaterThan(0)
    expect(h.player.isPlaying()).toBe(false)
    expect(h.showModes.at(-1)).toBe('idle')

    h.player.setActive(true)
    await flush()
    expect(h.media.playCount).toBeGreaterThan(1)
    expect(h.showModes.at(-1)).toBe('show')
  })

  it('pauses when the tab is hidden and resumes when visible', async () => {
    const h = setup()
    await flush()
    h.target.visibilityState = 'hidden'
    h.target.dispatch('visibilitychange')
    expect(h.player.isPlaying()).toBe(false)

    h.target.visibilityState = 'visible'
    h.target.dispatch('visibilitychange')
    await flush()
    expect(h.player.isPlaying()).toBe(true)
  })

  it('loops a single track seamlessly', async () => {
    const h = setup({ playlist: [concertPlaylist[0]!] })
    await flush()
    expect(h.media.loop).toBe(true)
  })

  it('advances to the next track when a multi-track playlist ends', async () => {
    const playlist = [
      { id: 'first', title: 'First', artist: 'Test', url: '/first.mp3' },
      { id: 'second', title: 'Second', artist: 'Test', url: '/second.mp3' },
    ]
    const h = setup({ playlist })
    await flush()
    expect(h.media.loop).toBe(false)
    h.media.dispatch('ended')
    await flush()
    expect(h.player.currentTrackIndex()).toBe(1)
    expect(h.media.src).toBe('/second.mp3')
    expect(h.player.isPlaying()).toBe(true)
    h.media.dispatch('ended')
    await flush()
    expect(h.player.currentTrackIndex()).toBe(0)
    expect(h.media.src).toBe('/first.mp3')
    expect(h.player.isPlaying()).toBe(true)
  })

  it('skips a missing or unplayable track and keeps playing the rest', async () => {
    const playlist = [
      { id: 'one', title: 'One', artist: 'Test', url: '/one.mp3' },
      { id: 'two', title: 'Two', artist: 'Test', url: '/two.mp3' },
    ]
    const h = setup({ playlist })
    await flush()
    h.media.dispatch('error')
    await flush()
    expect(h.player.currentTrackIndex()).toBe(1)
    expect(h.media.src).toBe('/two.mp3')
    expect(h.player.isPlaying()).toBe(true)
  })

  it('stays quiet when every track has failed', async () => {
    const playlist = [
      { id: 'one', title: 'One', artist: 'Test', url: '/one.mp3' },
      { id: 'two', title: 'Two', artist: 'Test', url: '/two.mp3' },
    ]
    const h = setup({ playlist })
    await flush()
    h.media.dispatch('error')
    await flush()
    expect(h.player.currentTrackIndex()).toBe(1)
    h.media.dispatch('error')
    await flush()
    expect(h.player.isPlaying()).toBe(false)
  })

  it('disposes timers, listeners, nodes and the context', async () => {
    const h = setup()
    await flush()
    h.player.dispose()
    expect(h.timer.cleared).toEqual([7])
    expect(h.media.pauseCount).toBeGreaterThan(0)
    expect(h.media.src).toBe('')
    expect(h.target.listenerCount('visibilitychange')).toBe(0)
    expect(h.media.listenerCount('ended')).toBe(0)
    expect(h.media.listenerCount('error')).toBe(0)
    expect(h.context.sources[0]!.disconnect).toHaveBeenCalled()
    expect(h.context.gains[0]!.disconnect).toHaveBeenCalled()
    expect(h.context.gains[1]!.disconnect).toHaveBeenCalled()
    expect(h.context.closed).toBe(true)
    expect(h.player.isPlaying()).toBe(false)
  })

  it('arms gesture listeners while resume() is pending and does not start if hidden or inactive', async () => {
    let releaseResume: (() => void) | undefined
    const context = new FakeAudioContext('suspended')
    context.resume = () => new Promise<void>(resolve => {
      releaseResume = () => {
        context.state = 'running'
        resolve()
      }
    })
    const h = setup({ createAudioContext: () => context as unknown as AudioContext })
    await flush()
    expect(h.media.playCount).toBe(0)
    expect(h.target.listenerCount('pointerdown')).toBe(1)

    h.player.setActive(false)
    releaseResume?.()
    await flush()
    expect(h.media.playCount).toBe(0)
    expect(h.player.isPlaying()).toBe(false)
  })

  it('disconnects nodes and falls back to element volume when graph setup throws', async () => {
    const context = new FakeAudioContext('suspended', true)
    context.createMediaElementSource = () => { throw new Error('blocked graph') }
    const h = setup({ createAudioContext: () => context as unknown as AudioContext })
    await flush()
    expect(context.gains).toHaveLength(2)
    expect(context.gains[0]!.disconnect).toHaveBeenCalled()
    expect(context.gains[1]!.disconnect).toHaveBeenCalled()
    expect(context.closed).toBe(true)
    expect(h.media.playCount).toBe(1)
    expect(h.player.isPlaying()).toBe(true)
  })
})
