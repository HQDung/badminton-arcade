// @vitest-environment happy-dom
import { act, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GtaRaceRadar } from './GtaRadar'
import { GtaStingerBanner } from './GtaStingerHud'
import { GtaWheel } from './GtaWheelOverlay'
import { newQuest, newStampBook } from './cityGame'
import { dispatchWheelSlice, type WheelSliceId } from './gtaWheel'
import { copyFor } from './i18n'
import { shellChrome } from './shellUi'

const text = copyFor.en

let container: HTMLDivElement
let root: Root | null

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.append(container)
})

afterEach(async () => {
  const mounted = root
  root = null
  if (mounted) await act(async () => { mounted.unmount() })
  container.remove()
  vi.restoreAllMocks()
})

describe('GtaWheel keyboard handling', () => {
  it('ignores repeated Tab and Escape keydowns and closes only on a fresh press', async () => {
    const onClose = vi.fn()
    const onSelect = vi.fn()
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaWheel
          player={{ x: 0, z: 32 }}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          onSelect={onSelect}
          onClose={onClose}
          text={text}
        />,
      )
    })

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', repeat: true, bubbles: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', repeat: true, bubbles: true }))
    })
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', repeat: false, bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', repeat: false, bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('GtaStingerBanner keyboard discipline', () => {
  it('never intercepts Escape while a modal dialog or activity wheel is open', async () => {
    const onDone = vi.fn()
    const onWheelClose = vi.fn()
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <>
          <dialog open aria-label="Food street" />
          <GtaStingerBanner
            stinger={{ id: 1, kind: 'mission', title: 'Mission Passed', subtitle: 'Banh mi' }}
            reduced={false}
            onDone={onDone}
            text={text}
          />
        </>,
      )
    })

    const escOverDialog = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true, bubbles: true })
    await act(async () => { window.dispatchEvent(escOverDialog) })
    expect(escOverDialog.defaultPrevented).toBe(false)
    expect(onDone).not.toHaveBeenCalled()

    await act(async () => {
      root!.render(
        <>
          <GtaStingerBanner
            stinger={{ id: 1, kind: 'mission', title: 'Mission Passed', subtitle: 'Banh mi' }}
            reduced={false}
            onDone={onDone}
            text={text}
          />
          <GtaWheel
            player={{ x: 0, z: 32 }}
            quest={newQuest('2026-12-20')}
            stamps={newStampBook()}
            onSelect={vi.fn()}
            onClose={onWheelClose}
            text={text}
          />
        </>,
      )
    })

    const escOverWheel = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true, bubbles: true })
    await act(async () => { window.dispatchEvent(escOverWheel) })
    expect(onWheelClose).toHaveBeenCalledTimes(1)
    expect(onDone).not.toHaveBeenCalled()

    await act(async () => {
      root!.render(
        <GtaStingerBanner
          stinger={{ id: 1, kind: 'mission', title: 'Mission Passed', subtitle: 'Banh mi' }}
          reduced={false}
          onDone={onDone}
          text={text}
        />,
      )
    })

    const escClear = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', cancelable: true, bubbles: true })
    await act(async () => { window.dispatchEvent(escClear) })
    expect(escClear.defaultPrevented).toBe(true)
    expect(onDone).toHaveBeenCalledTimes(1)
  })
})

describe('wheel-to-fishing flow', () => {
  function Harness({
    atFishingSpot,
    onArriveReady,
  }: {
    atFishingSpot: boolean
    onArriveReady?: (arrive: () => void) => void
  }) {
    const [wheelOpen, setWheelOpen] = useState(true)
    const [menuOpen, setMenuOpen] = useState(false)
    const [fishingOpen, setFishingOpen] = useState(false)
    const chrome = shellChrome({ walking: true, wheel: wheelOpen, menu: menuOpen, fishing: fishingOpen })
    const chromeRef = useRef(chrome)
    chromeRef.current = chrome

    function pickWheelSlice(slice: WheelSliceId) {
      dispatchWheelSlice(slice, {
        closeWheel: () => setWheelOpen(false),
        getChrome: () => chromeRef.current,
        quickPlay: () => {},
        atRace: false,
        openRaceEntry: () => {},
        goToRace: () => {},
        atFishingSpot,
        openFishingNow: () => setFishingOpen(true),
        walkToFishing: (onArrive) => onArriveReady?.(() => onArrive(true)),
        openMap: () => setMenuOpen(true),
        openStudio: () => {},
        openStamps: () => {},
      })
    }

    return (
      <div>
        <span data-testid="fishing">{String(fishingOpen)}</span>
        <span data-testid="overlay">{String(chrome.overlay)}</span>
        <button type="button" data-testid="open-menu" onClick={() => setMenuOpen(true)}>Menu</button>
        {chrome.overlay === 'wheel' && (
          <GtaWheel
            player={{ x: 0, z: 32 }}
            quest={newQuest('2026-12-20')}
            stamps={newStampBook()}
            onSelect={pickWheelSlice}
            onClose={() => setWheelOpen(false)}
            text={text}
          />
        )}
      </div>
    )
  }

  it('opens fishing immediately from the wheel when already at the fishing spot', async () => {
    root = createRoot(container)
    await act(async () => {
      root!.render(<Harness atFishingSpot />)
    })

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }))
    })

    expect(container.querySelector('[data-testid="fishing"]')?.textContent).toBe('true')
    expect(container.querySelector('[data-testid="overlay"]')?.textContent).toBe('fishing')
  })

  it('opens fishing after async walk arrival and refuses to open if Menu took over mid-walk', async () => {
    let arrive: (() => void) | null = null
    root = createRoot(container)
    await act(async () => {
      root!.render(<Harness atFishingSpot={false} onArriveReady={(fn) => { arrive = fn }} />)
    })

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }))
    })
    expect(container.querySelector('[data-testid="fishing"]')?.textContent).toBe('false')
    expect(arrive).not.toBeNull()

    await act(async () => {
      arrive!()
    })
    expect(container.querySelector('[data-testid="fishing"]')?.textContent).toBe('true')

    // Second mount: opening Menu before arrival keeps fishing closed.
    let blockedArrive: (() => void) | null = null
    await act(async () => {
      root!.render(<Harness key="blocked" atFishingSpot={false} onArriveReady={(fn) => { blockedArrive = fn }} />)
    })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }))
    })
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="open-menu"]')!.click()
    })
    await act(async () => {
      blockedArrive!()
    })
    expect(container.querySelector('[data-testid="fishing"]')?.textContent).toBe('false')
    expect(container.querySelector('[data-testid="overlay"]')?.textContent).toBe('menu')
  })
})

describe('GtaRaceRadar multi-lap mapping', () => {
  it('threads laps into both player and opponent marker positions', async () => {
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaRaceRadar
          progress={[0.5, 0.25]}
          laps={2}
          total={2}
          playerColor="#cbe86b"
          boost={false}
          xuCount={0}
          text={text}
        />,
      )
    })
    const twoLapPlayer = container.querySelector('polygon[fill="#cbe86b"]')?.parentElement?.getAttribute('transform')
    const twoLapOpp = container.querySelector('circle')
    const twoLapOppPos = { cx: twoLapOpp?.getAttribute('cx'), cy: twoLapOpp?.getAttribute('cy') }

    await act(async () => {
      root!.render(
        <GtaRaceRadar
          progress={[0, 0.5]}
          laps={1}
          total={2}
          playerColor="#cbe86b"
          boost={false}
          xuCount={0}
          text={text}
        />,
      )
    })
    const oneLapPlayer = container.querySelector('polygon[fill="#cbe86b"]')?.parentElement?.getAttribute('transform')
    const oneLapOpp = container.querySelector('circle')
    const oneLapOppPos = { cx: oneLapOpp?.getAttribute('cx'), cy: oneLapOpp?.getAttribute('cy') }

    expect(twoLapPlayer).toBeTruthy()
    expect(twoLapPlayer).toBe(oneLapPlayer)
    expect(twoLapOppPos.cx).toBeTruthy()
    expect(twoLapOppPos).toEqual(oneLapOppPos)
  })
})
