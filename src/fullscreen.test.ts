import { describe, expect, it } from 'vitest'
import { fullscreenLabel, fullscreenMessage, fullscreenState } from './fullscreen'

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

  it('labels the toggle and explains failures plainly', () => {
    expect(fullscreenLabel('off')).toBe('Enter Fullscreen')
    expect(fullscreenLabel('other')).toBe('Enter Fullscreen')
    expect(fullscreenLabel('on')).toBe('Exit Fullscreen')
    expect(fullscreenLabel('unsupported')).toBe('Fullscreen unavailable')

    expect(fullscreenMessage('off')).toBe('')
    expect(fullscreenMessage('on')).toBe('')
    expect(fullscreenMessage('unsupported')).toContain('not available')
    expect(fullscreenMessage('off', true)).toContain('blocked')
    expect(fullscreenMessage('unsupported', true)).toContain('not available')
  })
})
