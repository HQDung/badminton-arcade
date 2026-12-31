import { describe, expect, it } from 'vitest'
import {
  bgmCatalog,
  defaultBgmSelection,
  findBgmTrack,
  midiToHz,
  pickNextBgmTrack,
  readBgmSelection,
  stepBgmTrack,
  tracksForStation,
} from './bgm'

describe('background music catalog & selector', () => {
  it('ships All mix, J97, Son Tung M-TP, and New Year stations with playable sources', () => {
    const all = tracksForStation('all')
    const j97 = tracksForStation('j97')
    const mtp = tracksForStation('mtp')
    const newyear = tracksForStation('newyear')

    expect(all.length).toBe(bgmCatalog.length)
    expect(j97.length).toBe(4)
    expect(j97.every((t) => Boolean(t.url))).toBe(true)

    expect(mtp.length).toBeGreaterThanOrEqual(10)
    expect(mtp.every((t) => Boolean(t.youtubeId) && Boolean(t.synth))).toBe(true)

    expect(newyear.length).toBeGreaterThanOrEqual(8)
    expect(newyear.map((t) => t.id)).toEqual(expect.arrayContaining(['jingle-bells', 'happy-new-year']))
    expect(newyear.every((t) => Boolean(t.youtubeId) && Boolean(t.synth && t.synth.melody.length > 8))).toBe(true)

    expect(new Set(bgmCatalog.map((t) => t.id)).size).toBe(bgmCatalog.length)
  })

  it('defaults to auto-play All mix with shuffle on and never repeats the same track on shuffle', () => {
    const def = defaultBgmSelection()
    expect(def.station).toBe('all')
    expect(def.shuffle).toBe(true)

    const first = findBgmTrack('newyear', 'jingle-bells')!
    const next = stepBgmTrack('newyear', first.id, 1)!
    expect(next.id).toBe('happy-new-year')
    expect(stepBgmTrack('newyear', next.id, -1)?.id).toBe('jingle-bells')

    for (let i = 0; i < 20; i++) {
      const picked = pickNextBgmTrack('all', first.id, true, () => i / 20)
      expect(picked).toBeDefined()
      expect(picked!.id).not.toBe(first.id)
    }

    expect(defaultBgmSelection().volume).toBe(46)
    expect(readBgmSelection(JSON.stringify({ station: 'all' })).volume).toBe(46)
    expect(readBgmSelection(null)).toEqual(defaultBgmSelection())
    expect(readBgmSelection('{bad json')).toEqual(defaultBgmSelection())
    expect(readBgmSelection(JSON.stringify({ station: 'mtp', trackId: 'lac-troi', volume: 80, shuffle: false }))).toEqual({
      station: 'mtp',
      trackId: 'lac-troi',
      volume: 80,
      shuffle: false,
    })
  })

  it('converts MIDI notes to frequencies accurately', () => {
    expect(midiToHz(69)).toBeCloseTo(440, 4)
    expect(midiToHz(60)).toBeCloseTo(261.6256, 3)
    expect(midiToHz(0)).toBe(0)
  })
})
