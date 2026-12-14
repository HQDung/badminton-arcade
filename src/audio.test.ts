import { afterEach, expect, it, vi } from 'vitest'
import { makeCourtAudio } from './audio'

afterEach(() => { vi.unstubAllGlobals() })

function setup(userAgent: string, audioSession?: { type: string }) {
  const opened = vi.fn()
  vi.stubGlobal('navigator', { userAgent, audioSession })
  vi.stubGlobal('AudioContext', class {
    constructor() { opened(audioSession?.type) }
    state = 'running'
    sampleRate = 100
    createBuffer() { return { numberOfChannels: 1, getChannelData: () => new Float32Array(100) } }
    createGain() { return { gain: { setTargetAtTime: vi.fn() }, connect: vi.fn() } }
    createConvolver() { return { connect: (node: unknown) => node } }
    async close() {}
  })
  return { audio: makeCourtAudio(), opened }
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
