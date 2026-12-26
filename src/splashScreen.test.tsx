// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { splashSlideMs, splashSlides, splashTipMs, type SplashStage } from './bootSplash'
import { copyFor, locales } from './i18n'
import { SplashScreen } from './SplashScreen'

// The screen polls a clock instead of trusting each tick to arrive on time, so
// the tests drive that same clock: `clock` is what performance.now() answers and
// one timer step is one poll. Nothing here waits in real time.
let clock = 0
let container: HTMLDivElement
let root: Root | null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  clock = 0
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  container = document.createElement('div')
  document.body.append(container)
})

afterEach(async () => {
  const mounted = root
  root = null
  if (mounted) await act(async () => { mounted.unmount() })
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

async function mount(stage: SplashStage = 'chunk', locale: 'en' | 'vi' = 'en', reduced = false, load = true) {
  if (root) await act(async () => { root!.unmount() })
  container.remove()
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root!.render(<SplashScreen text={copyFor[locale]} stage={stage} reduced={reduced} />)
  })
  if (load && !reduced) await poll(splashSlideMs / 2)
  if (load) await act(async () => {
    container.querySelectorAll('img').forEach(img => img.dispatchEvent(new Event('load')))
  })
}

// One poll of the screen's interval, with the clock already moved on.
async function poll(elapsedMs: number) {
  clock += elapsedMs
  await act(async () => { vi.advanceTimersByTime(500) })
}

function shownPoster(): string {
  const art = [...container.querySelectorAll('.splash-art')]
  expect(art).toHaveLength(splashSlides.length)
  const active = art.filter((node) => node.getAttribute('data-active') === 'true')
  expect(active).toHaveLength(1)
  return splashSlides[art.indexOf(active[0])]
}

function shownTip(): string {
  return container.querySelector('.splash-tip')?.textContent ?? ''
}

function shownStage(): string {
  return container.querySelector('.splash-stage')?.textContent ?? ''
}

describe('boot splash screen', () => {
  it('names the step that is running, in both locales, while showing a poster', async () => {
    for (const locale of locales) {
      for (const stage of ['chunk', 'warm'] as SplashStage[]) {
        await mount(stage, locale)
        const copy = copyFor[locale]
        expect(container.querySelector('.splash-label')?.textContent).toBe(copy.splash.loadingLabel)
        expect(shownStage()).toBe(copy.splash.stage[stage])
        expect(container.querySelector('.splash-brand-name')?.textContent).toBe(copy.brand.name)
        expect(shownPoster()).toBe(splashSlides[0])
        // Nothing is worth announcing to a screen reader yet beyond the step.
        expect(container.querySelector('[role="status"]')?.textContent).toContain(copy.splash.stage[stage])
      }
    }
  })

  it('keeps the last ready artwork and caption while a poster stalls or fails', async () => {
    await mount('warm', 'en', false, false)
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelector('img')?.getAttribute('src')).toBe('/splash/plaza.webp')
    await poll(splashSlideMs / 2)
    const [plaza, pier, court] = container.querySelectorAll('img')
    await act(async () => {
      plaza.dispatchEvent(new Event('load'))
      court.dispatchEvent(new Event('load'))
    })
    await poll(splashSlideMs)
    expect(shownPoster()).toBe('plaza')
    await act(async () => { pier.dispatchEvent(new Event('error')) })
    expect(container.contains(pier)).toBe(false)
    expect(shownPoster()).toBe('plaza')
    expect(container.querySelector('.splash-title')?.textContent).toBe(copyFor.en.splash.slides.plaza.title)
    await poll(splashSlideMs)
    expect(shownPoster()).toBe('court')
  })

  it.each([true, false])('keeps loading status when all posters fail (reduced %s)', async reduced => {
    await mount('warm', 'en', reduced, false)
    if (!reduced) await poll(splashSlideMs / 2)
    await act(async () => {
      container.querySelectorAll('img').forEach(img => img.dispatchEvent(new Event('error')))
    })
    expect(container.querySelector('img')).toBeNull()
    expect(shownStage()).toBe(copyFor.en.splash.stage.warm)
  })

  it('moves the poster on its own clock, so a late frame cannot skip one', async () => {
    await mount()
    expect(shownPoster()).toBe('plaza')
    for (let index = 1; index <= splashSlides.length; index += 1) {
      await poll(splashSlideMs)
      expect(shownPoster(), `after ${index} posters`).toBe(splashSlides[index % splashSlides.length])
    }
  })

  it('shows the caption of the poster on screen, never a stale one', async () => {
    await mount()
    for (let step = 0; step < splashSlides.length * 2; step += 1) {
      const slide = shownPoster()
      expect(container.querySelector('.splash-art[data-active="true"] img')?.getAttribute('src'))
        .toBe(`/splash/${slide}.webp`)
      expect(container.querySelector('.splash-kicker')?.textContent, slide).toBe(copyFor.en.splash.slides[slide as 'plaza'].kicker)
      expect(container.querySelector('.splash-title')?.textContent, slide).toBe(copyFor.en.splash.slides[slide as 'plaza'].title)
      await poll(splashSlideMs)
    }
  })

  it('walks the tip list of the locale it was given and never runs off the end', async () => {
    for (const locale of locales) {
      const hints = copyFor[locale].splash.hints
      const seen: string[] = []
      await mount('chunk', locale)
      for (let step = 0; step < hints.length; step += 1) {
        seen.push(shownTip())
        await poll(splashTipMs)
      }
      expect(seen).toEqual(hints.map((hint) => `${copyFor[locale].splash.tipLabel}${hint}`))
      // Two more full laps: the list wraps instead of emptying the line.
      for (let step = 0; step < hints.length * 2; step += 1) {
        expect(hints.some((hint) => shownTip().endsWith(hint))).toBe(true)
        await poll(splashTipMs)
      }
    }
  })

  it('enters the boot the way the dialog it replaced did: named, modal and focused', async () => {
    await mount()
    const splash = container.querySelector('.gta-splash')!
    expect(splash.getAttribute('role')).toBe('dialog')
    expect(splash.getAttribute('aria-modal')).toBe('true')
    const nameId = splash.getAttribute('aria-labelledby')!
    // Both brand lines, so the boot is named the way the product is.
    expect(container.querySelector(`#${nameId}`)?.textContent)
      .toBe(`${copyFor.en.brand.name}${copyFor.en.brand.subtitle}`)
    // A covered page with nothing tabbable must still hand the reader a target.
    expect(document.activeElement).toBe(splash)
    expect(splash.getAttribute('tabindex')).toBe('-1')
  })

  it('clears its poll when the screen unmounts, so a finished boot leaves no timer', async () => {
    await mount()
    expect(vi.getTimerCount()).toBe(1)
    await act(async () => { root!.unmount() })
    root = null
    expect(vi.getTimerCount()).toBe(0)
  })

  it('holds one poster and one tip, and starts no timer, when motion is reduced', async () => {
    await mount('warm', 'en', true)
    expect(vi.getTimerCount()).toBe(0)
    const tip = shownTip()
    for (let step = 0; step < 4; step += 1) await poll(splashTipMs)
    expect(shownPoster()).toBe(splashSlides[0])
    expect(shownTip()).toBe(tip)
    expect(shownStage()).toBe(copyFor.en.splash.stage.warm)
    expect(vi.getTimerCount()).toBe(0)
  })
})
