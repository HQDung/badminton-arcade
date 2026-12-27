import { describe, expect, it } from 'vitest'
import { nights } from '../save/circusSave'
import { notes, tunes, voices } from './music'

describe('the music of the nights', () => {
  it('has a tune and a voice of its own for every night', () => {
    expect(tunes).toHaveLength(nights.length)
    expect(voices).toHaveLength(nights.length)
    expect(new Set(tunes.map((t) => t.lead + t.bass)).size).toBe(tunes.length)
    expect(new Set(voices.map((v) => JSON.stringify(v))).size).toBe(voices.length)
  })
  it('hands out every note once, however the time is cut, and goes round again', () => {
    for (const tune of tunes) {
      const whole = notes(tune, 0, 40)
      const cut = [] as typeof whole
      for (let t = 0; t < 40; t += 0.1) cut.push(...notes(tune, t, Math.min(40, t + 0.1)))
      expect(cut.length).toBe(whole.length)
      expect(notes(tune, 30, 40).length).toBeGreaterThan(5)
    }
  })
  it('stays under the sounds of the game', () => {
    for (const tune of tunes) for (const n of notes(tune, 0, 20)) expect(n.loud).toBeLessThanOrEqual(0.07)
    for (const voice of voices) for (const n of voice) expect(n.loud).toBeLessThanOrEqual(0.3)
  })
})
