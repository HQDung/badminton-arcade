import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { copyFor } from '../../../i18n'
import { vi } from '../../../i18n.vi'
import { RaceHud, resolveRaceControlHint, type RaceHudState } from './RaceHud'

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


describe('RaceHud effective xu', () => {
  function render(hud: RaceHudState, text = copyFor.en) {
    const noop = () => {}
    return renderToStaticMarkup(createElement(RaceHud, {
      text, hud, xu: 42, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
  }

  it('keeps the capped count separate from temporary boost and updates after losing xu', () => {
    const boosted = render(makeHud({ xuCount: 11, boost: true }))
    expect(boosted).toContain('10/10')
    expect(boosted).toContain('gta-race-boost-cue')
    expect(boosted).toContain('+1% top speed per coin')

    const afterRock = render(makeHud({ xuCount: 8, boost: true, rock: true }), vi)
    expect(afterRock).toContain('8/10')
    expect(afterRock).toContain('gta-race-boost-cue')
    expect(afterRock).toContain('Va đá có thể mất 2 xu')
  })

  it('omits the count when the authoritative value is unavailable', () => {
    expect(render(makeHud({ xuCount: undefined }))).not.toContain('gta-race-xu')
  })
})

describe('RaceHud phase 1B cues', () => {
  function render(overrides: Partial<RaceHudState>, desktop: boolean, first: boolean, text = copyFor.en, boostKey = 'KeyW') {
    const noop = () => {}
    return renderToStaticMarkup(createElement(RaceHud, {
      text, hud: makeHud(overrides), desktop, coinTipFirstTime: first, boostKey, xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
  }

  it('uses the relevant trick input and a short coin hint after the first race', () => {
    for (const text of [copyFor.en, vi]) {
      expect(render({ trickOpen: true }, true, true, text)).toContain(text.race.trickPromptKeyboard('W'))
      expect(render({ trickOpen: true }, true, true, text, 'KeyQ')).toContain(text.race.trickPromptKeyboard('Q'))
      for (const [key, label] of [['ArrowUp', text.race.arrowUp], ['ArrowDown', text.race.arrowDown], ['ArrowLeft', text.race.arrowLeft], ['ArrowRight', text.race.arrowRight]] as const) {
        expect(render({ trickOpen: true }, true, true, text, key)).toContain(text.race.trickPromptKeyboard(label))
      }
      expect(render({ trickOpen: true }, false, false, text)).toContain(text.race.trickPrompt)
      expect(render({}, false, false, text)).toContain(text.race.xuTipShort)
      expect(render({}, false, false, text)).not.toContain(text.race.xuTip + '</span>')
    }
  })

  it('labels the actual start attempt and does not praise an absent attempt', () => {
    for (const text of [copyFor.en, vi]) {
      expect(render({ callout: 'pushOffEarly' }, false, true, text)).toContain(text.race.pushOffEarly)
      expect(render({ callout: 'pushOffLate' }, false, true, text)).toContain(text.race.pushOffLate)
      expect(render({ callout: 'pushOff' }, false, true, text)).toContain(text.race.pushOffGo)
      expect(render({ callout: '' }, false, true, text)).not.toContain(text.race.pushOffGo)
    }
  })
})


describe('first corner drift coaching', () => {
  it('uses the remapped keys and current charge tier in both languages', () => {
    const noop = () => {}
    const render = (overrides: Partial<RaceHudState>, desktop: boolean, text = copyFor.en) => renderToStaticMarkup(createElement(RaceHud, {
      text, hud: makeHud({ driftGuide: true, ...overrides }), desktop, leftKey: 'KeyJ', rightKey: 'ArrowRight', xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
    expect(render({}, true)).toContain('Hold J/Right arrow to charge')
    expect(render({}, false, vi)).toContain('Giữ trái/phải để tích')
    for (const level of [1, 2, 3] as const) {
      const html = render({ carveLevel: level, carveSign: 1 }, true)
      expect(html).toContain(`Drift ${level}/3 · release for boost`)
      expect(html).toContain(`data-tier="${level}"`)
    }
    expect(render({ driftGuide: false }, true)).not.toContain('to charge · release')
  })
})

it('shows drift tiers outside coaching and translates event cues', () => {
  const noop = () => {}
  for (const text of [copyFor.en, vi]) {
    const render = (overrides: Partial<RaceHudState>) => renderToStaticMarkup(createElement(RaceHud, {
      text, hud: makeHud(overrides), xu: 0, delta: null,
      onPause: noop, onUseItem: noop, onSkipFlyover: noop, onRearView: noop,
    }))
    for (const level of [1, 2, 3] as const) {
      const html = render({ carveLevel: level, driftGuide: false })
      expect(html).toContain(text.race.driftLevel(level))
      expect(html).toContain(`data-tier="${level}"`)
      expect(render({ callout: `driftBoost${level}` })).toContain(text.race.driftBoost(level))
    }
    for (const cue of ['itemUsed', 'itemHit', 'itemStruck'] as const) {
      expect(render({ callout: cue })).toContain(text.race[cue])
    }
  }
})
