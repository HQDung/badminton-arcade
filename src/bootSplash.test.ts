import { describe, expect, it } from 'vitest'
import { copyFor, locales } from './i18n'
import { splashSlideFor, splashSlideIndex, splashSlideMs, splashSlides, splashTipIndex, splashTipMs } from './bootSplash'

describe('boot splash schedule', () => {
  it('shows the first poster before any time has passed', () => {
    expect(splashSlideIndex(0)).toBe(0)
    expect(splashSlideIndex(-1)).toBe(0)
    expect(splashSlideIndex(Number.NaN)).toBe(0)
    expect(splashSlideIndex(Number.POSITIVE_INFINITY)).toBe(0)
    expect(splashSlideFor(0)).toBe('plaza')
  })

  it('changes poster exactly on the boundary and wraps after the last one', () => {
    expect(splashSlideIndex(splashSlideMs - 1)).toBe(0)
    expect(splashSlideIndex(splashSlideMs)).toBe(1)
    expect(splashSlideIndex(splashSlideMs * 2)).toBe(2)
    expect(splashSlideIndex(splashSlideMs * 4)).toBe(0)
    expect(splashSlideIndex(splashSlideMs * 9 + 12)).toBe(1)
    expect(splashSlides.map((_, index) => splashSlideFor(index * splashSlideMs))).toEqual([...splashSlides])
  })

  it('cycles the tips and copes with a locale that ships none', () => {
    expect(splashTipIndex(0, 4)).toBe(0)
    expect(splashTipIndex(splashTipMs - 1, 4)).toBe(0)
    expect(splashTipIndex(splashTipMs, 4)).toBe(1)
    expect(splashTipIndex(splashTipMs * 4, 4)).toBe(0)
    expect(splashTipIndex(splashTipMs * 9, 4)).toBe(1)
    expect(splashTipIndex(splashTipMs * 2, 0)).toBe(0)
    expect(splashTipIndex(splashTipMs * 2, -3)).toBe(0)
    expect(splashTipIndex(splashTipMs * 2, Number.NaN)).toBe(0)
    expect(splashTipIndex(-5, 4)).toBe(0)
    expect(splashTipIndex(Number.NaN, 4)).toBe(0)
    expect(splashTipIndex(splashTipMs * 3, 1)).toBe(0)
  })

  it('keeps every index inside its own list for a long wait', () => {
    for (let at = 0; at < 120_000; at += 137) {
      const index = splashSlideIndex(at)
      expect(Number.isInteger(index), String(at)).toBe(true)
      expect(index, String(at)).toBeGreaterThanOrEqual(0)
      expect(index, String(at)).toBeLessThan(splashSlides.length)
      expect(splashTipIndex(at, 4), String(at)).toBeLessThan(4)
    }
  })
})

describe('boot splash copy', () => {
  it('captions every poster and keeps a tip to show, in every locale', () => {
    for (const locale of locales) {
      const copy = copyFor[locale]
      for (const slide of splashSlides) {
        expect(copy.splash.slides[slide].kicker, `${locale}/${slide}`).not.toBe('')
        expect(copy.splash.slides[slide].title, `${locale}/${slide}`).not.toBe('')
      }
      expect(copy.splash.hints.length, locale).toBeGreaterThan(0)
      for (const hint of copy.splash.hints) expect(hint, locale).not.toBe('')
    }
  })
})
