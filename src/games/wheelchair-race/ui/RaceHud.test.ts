import { describe, expect, it } from 'vitest'
import { resolveRaceControlHint, type RaceHudState } from './RaceHud'

function makeHud(overrides: Partial<RaceHudState> = {}): RaceHudState {
  return {
    place: 1,
    total: 6,
    lap: 1,
    laps: 3,
    sector: 0,
    elapsedSec: 0,
    countdown: 0,
    flyover: false,
    podium: false,
    boost: false,
    carveLevel: 0,
    carveSign: 0,
    wobble: false,
    speed: 0,
    gliding: false,
    xuCount: 0,
    progress: [],
    item: null,
    itemCharges: 0,
    itemSpinning: false,
    guide: '',
    underwater: false,
    rock: false,
    edge: false,
    finalStretch: false,
    trickOpen: false,
    drafting: false,
    callout: '',
    incomingThreat: false,
    pushOffOpen: false,
    glideCue: 'none',
    glideSpeedPct: 0,
    ...overrides,
  }
}

describe('resolveRaceControlHint', () => {
  it('hides hints when disabled, missing hud, flyover, or podium', () => {
    expect(resolveRaceControlHint({ hud: null, hint: true, elapsedSec: 0, hasUsedItem: false })).toBe('none')
    expect(resolveRaceControlHint({ hud: makeHud(), hint: false, elapsedSec: 0, hasUsedItem: false })).toBe('none')
    expect(resolveRaceControlHint({ hud: makeHud({ flyover: true }), hint: true, elapsedSec: 0, hasUsedItem: false })).toBe('none')
    expect(resolveRaceControlHint({ hud: makeHud({ podium: true }), hint: true, elapsedSec: 0, hasUsedItem: false })).toBe('none')
  })

  it('shows start hint during countdown and first 4 seconds', () => {
    expect(resolveRaceControlHint({ hud: makeHud({ countdown: 3 }), hint: true, elapsedSec: 0, hasUsedItem: false })).toBe('start')
    expect(resolveRaceControlHint({ hud: makeHud(), hint: true, elapsedSec: 3.5, hasUsedItem: false })).toBe('start')
  })

  it('prioritizes item hint when holding a ready unused item', () => {
    expect(resolveRaceControlHint({ hud: makeHud({ item: 'shuttlecock' }), hint: true, elapsedSec: 12, hasUsedItem: false })).toBe('item')
    expect(resolveRaceControlHint({ hud: makeHud({ item: 'shuttlecock', itemSpinning: true }), hint: true, elapsedSec: 12, hasUsedItem: false })).toBe('none')
    expect(resolveRaceControlHint({ hud: makeHud({ item: 'shuttlecock' }), hint: true, elapsedSec: 12, hasUsedItem: true })).toBe('none')
  })

  it('shows glide hint when glideCue is active', () => {
    expect(resolveRaceControlHint({ hud: makeHud({ glideCue: 'ready' }), hint: true, elapsedSec: 15, hasUsedItem: false })).toBe('glide')
    expect(resolveRaceControlHint({ hud: makeHud({ glideCue: 'low' }), hint: true, elapsedSec: 15, hasUsedItem: false })).toBe('glide')
  })

  it('shows steer hint from 4s to 9s and auto-hides afterwards', () => {
    expect(resolveRaceControlHint({ hud: makeHud(), hint: true, elapsedSec: 5, hasUsedItem: false })).toBe('steer')
    expect(resolveRaceControlHint({ hud: makeHud(), hint: true, elapsedSec: 9.1, hasUsedItem: false })).toBe('none')
  })
})
