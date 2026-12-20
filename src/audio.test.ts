import { afterEach, expect, it, vi } from 'vitest'
import { makeCourtAudio } from './audio'

afterEach(() => { vi.unstubAllGlobals() })

function setup(userAgent: string, audioSession?: { type: string }) {
  const opened = vi.fn()
  const oscStarts = vi.fn()
  vi.stubGlobal('navigator', { userAgent, audioSession })
  vi.stubGlobal('AudioContext', class {
    constructor() { opened(audioSession?.type) }
    state = 'running'
    sampleRate = 100
    currentTime = 1
    destination = {}
    createBuffer() { return { numberOfChannels: 1, getChannelData: () => new Float32Array(100) } }
    createGain() {
      const node = {
        gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
        connect: vi.fn(() => node),
      }
      return node
    }
    createBiquadFilter() {
      const node = {
        type: 'lowpass',
        Q: { value: 1 },
        frequency: { value: 1000, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() },
        connect: vi.fn(() => node),
      }
      return node
    }
    createOscillator() {
      const node = {
        type: 'triangle',
        frequency: { value: 440, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(() => node),
        start: oscStarts,
        stop: vi.fn(),
      }
      return node
    }
    createBufferSource() {
      const node = { buffer: null, connect: vi.fn(() => node), start: vi.fn(), stop: vi.fn() }
      return node
    }
    createConvolver() { return { buffer: null, connect: (node: unknown) => node } }
    async close() {}
  })
  return { audio: makeCourtAudio(), opened, oscStarts }
}

it('requests iPhone playback before opening audio and releases it when muted or disposed', () => {
  const session = { type: 'auto' }
  const { audio, opened } = setup('iPhone', session)
  audio.setMuted(true)
  audio.unlock()
  expect(opened).not.toHaveBeenCalled()
  audio.setMuted(false)
  audio.fishing('unlock')
  expect(opened).toHaveBeenCalledWith('playback')
  audio.setMuted(true)
  expect(session.type).toBe('auto')
  audio.setMuted(false)
  expect(session.type).toBe('playback')
  audio.dispose()
  expect(session.type).toBe('auto')
})

it('leaves Android audio routing unchanged', () => {
  const { audio, opened } = setup('Android', { type: 'auto' })
  audio.unlock()
  expect(opened).toHaveBeenCalledWith('auto')
})

it('still opens Web Audio if Safari rejects playback mode', () => {
  const { audio, opened } = setup('iPhone', Object.freeze({ type: 'auto' }))
  audio.unlock()
  expect(opened).toHaveBeenCalledWith('auto')
})

it('synthesizes pass, stamp, and fail stinger chimes only when unlocked and unmuted', () => {
  const { audio, oscStarts } = setup('Desktop')
  audio.stinger('pass')
  expect(oscStarts).not.toHaveBeenCalled()

  audio.unlock()
  audio.stinger('pass')
  const passCount = oscStarts.mock.calls.length
  expect(passCount).toBeGreaterThanOrEqual(4)

  audio.stinger('stamp')
  expect(oscStarts.mock.calls.length).toBeGreaterThan(passCount)

  const beforeFail = oscStarts.mock.calls.length
  audio.stinger('fail')
  expect(oscStarts.mock.calls.length).toBeGreaterThan(beforeFail)

  const beforeMuted = oscStarts.mock.calls.length
  audio.setMuted(true)
  audio.stinger('pass')
  audio.stinger('fail')
  expect(oscStarts.mock.calls.length).toBe(beforeMuted)
})
