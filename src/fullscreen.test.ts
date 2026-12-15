import { describe, expect, it } from 'vitest'
import { fullscreenLabel, fullscreenMessage, fullscreenState } from './fullscreen'
import { copyFor } from './i18n'

const en = copyFor.en
const vi = copyFor.vi

describe('fullscreen', () => {
  const root = { name: 'game-root' }
  const video = { name: 'video' }

  it('reports browsers without the Fullscreen API', () => {
    expect(fullscreenState({}, root)).toBe('unsupported')
    expect(fullscreenState({ fullscreenEnabled: false }, root)).toBe('unsupported')
    expect(fullscreenState({ webkitFullscreenEnabled: false }, root)).toBe('unsupported')
  })

  it('follows the real fullscreen element, including another one', () => {
    expect(fullscreenState({ fullscreenEnabled: true }, root)).toBe('off')
    expect(fullscreenState({ fullscreenEnabled: true, fullscreenElement: root }, root)).toBe('on')
    expect(fullscreenState({ fullscreenEnabled: true, fullscreenElement: video }, root)).toBe('other')
    expect(fullscreenState({ webkitFullscreenEnabled: true, webkitFullscreenElement: root }, root)).toBe('on')
  })

  it('labels the toggle and explains failures plainly in both locales', () => {
    expect(fullscreenLabel('off', en)).toBe('Enter Fullscreen')
    expect(fullscreenLabel('other', en)).toBe('Enter Fullscreen')
    expect(fullscreenLabel('on', en)).toBe('Exit Fullscreen')
    expect(fullscreenLabel('unsupported', en)).toBe('Fullscreen unavailable')

    expect(fullscreenMessage('off', false, en)).toBe('')
    expect(fullscreenMessage('on', false, en)).toBe('')
    expect(fullscreenMessage('unsupported', false, en)).toContain('not available')
    expect(fullscreenMessage('off', true, en)).toContain('blocked')
    expect(fullscreenMessage('unsupported', true, en)).toContain('not available')

    expect(fullscreenLabel('off', vi)).toBe(vi.settings.enterFullscreen)
    expect(fullscreenLabel('on', vi)).toBe(vi.settings.exitFullscreen)
    expect(fullscreenLabel('unsupported', vi)).toBe(vi.settings.fullscreenUnavailable)
    expect(fullscreenLabel('off', vi)).not.toBe(fullscreenLabel('off', en))
    expect(fullscreenMessage('unsupported', false, vi)).toBe(vi.settings.fullscreenUnavailableMessage)
    expect(fullscreenMessage('off', true, vi)).toBe(vi.settings.fullscreenBlockedMessage)
    expect(fullscreenMessage('off', false, vi)).toBe('')
  })
})
