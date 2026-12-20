// @vitest-environment happy-dom
import { act, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GtaCityMap } from './GtaCityMap'
import { GtaFeed } from './GtaFeedHud'
import { GtaCityRadar, GtaRaceRadar } from './GtaRadar'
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

describe('wheel-to-activity flows', () => {
  function Harness({
    atFishingSpot = false,
    atQuickPlay = false,
    atRace = false,
    onArriveReady,
  }: {
    atFishingSpot?: boolean
    atQuickPlay?: boolean
    atRace?: boolean
    onArriveReady?: (arrive: () => void) => void
  }) {
    const [wheelOpen, setWheelOpen] = useState(true)
    const [menuOpen, setMenuOpen] = useState(false)
    const [stampsOpen, setStampsOpen] = useState(false)
    const [walletOpen, setWalletOpen] = useState(false)
    const [studioOpen, setStudioOpen] = useState(false)
    const [fishingOpen, setFishingOpen] = useState(false)
    const [raceEntryOpen, setRaceEntryOpen] = useState(false)
    const [quickStarted, setQuickStarted] = useState(false)
    const chrome = shellChrome({
      walking: !quickStarted,
      wheel: wheelOpen,
      menu: menuOpen,
      stamps: stampsOpen,
      wallet: walletOpen,
      fishing: fishingOpen,
      raceEntry: raceEntryOpen,
    })
    const chromeRef = useRef(chrome)
    chromeRef.current = chrome
    const studioRef = useRef(studioOpen)
    studioRef.current = studioOpen

    function pickWheelSlice(slice: WheelSliceId) {
      dispatchWheelSlice(slice, {
        closeWheel: () => setWheelOpen(false),
        getChrome: () => chromeRef.current,
        isStudioOpen: () => studioRef.current,
        atQuickPlay,
        startQuickPlayNow: () => setQuickStarted(true),
        walkToQuickPlay: (onArrive) => onArriveReady?.(() => onArrive(true)),
        atRace,
        openRaceEntry: () => setRaceEntryOpen(true),
        walkToRace: (onArrive) => onArriveReady?.(() => onArrive(true)),
        atFishingSpot,
        openFishingNow: () => setFishingOpen(true),
        walkToFishing: (onArrive) => onArriveReady?.(() => onArrive(true)),
        openMap: () => setMenuOpen(true),
        openStudio: () => setStudioOpen(true),
        openStamps: () => setStampsOpen(true),
      })
    }

    return (
      <div>
        <span data-testid="fishing">{String(fishingOpen)}</span>
        <span data-testid="quick">{String(quickStarted)}</span>
        <span data-testid="race">{String(raceEntryOpen)}</span>
        <span data-testid="overlay">{String(chrome.overlay)}</span>
        <button type="button" data-testid="open-menu" onClick={() => setMenuOpen(true)}>Menu</button>
        <button type="button" data-testid="open-stamps" onClick={() => setStampsOpen(true)}>Stamps</button>
        <button type="button" data-testid="open-wallet" onClick={() => setWalletOpen(true)}>Wallet</button>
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

  it('blocks Quick Play and Race walk arrivals if Stamps or Wallet took over mid-walk', async () => {
    let quickArrive: (() => void) | null = null
    root = createRoot(container)
    await act(async () => {
      root!.render(<Harness key="qp" onArriveReady={(fn) => { quickArrive = fn }} />)
    })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }))
    })
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="open-stamps"]')!.click()
    })
    await act(async () => {
      quickArrive!()
    })
    expect(container.querySelector('[data-testid="quick"]')?.textContent).toBe('false')
    expect(container.querySelector('[data-testid="overlay"]')?.textContent).toBe('stamps')

    let raceArrive: (() => void) | null = null
    await act(async () => {
      root!.render(<Harness key="race" onArriveReady={(fn) => { raceArrive = fn }} />)
    })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }))
    })
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="open-wallet"]')!.click()
    })
    await act(async () => {
      raceArrive!()
    })
    expect(container.querySelector('[data-testid="race"]')?.textContent).toBe('false')
    expect(container.querySelector('[data-testid="overlay"]')?.textContent).toBe('wallet')

    // Clear lobby arrival succeeds for both.
    let clearArrive: (() => void) | null = null
    await act(async () => {
      root!.render(<Harness key="clear-race" onArriveReady={(fn) => { clearArrive = fn }} />)
    })
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }))
    })
    await act(async () => {
      clearArrive!()
    })
    expect(container.querySelector('[data-testid="race"]')?.textContent).toBe('true')
    expect(container.querySelector('[data-testid="overlay"]')?.textContent).toBe('raceEntry')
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

describe('GtaCityRadar rotation, FOV cone, GPS route, and expand toggle', () => {
  it('rotates with cameraYaw, renders FOV cone and purple GPS polyline, and separates zoom from map click', async () => {
    const onOpenMap = vi.fn()
    const onToggleExpand = vi.fn()
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaCityRadar
          getPose={() => ({ x: 0, z: 32, yaw: 0, cameraYaw: Math.PI / 2 })}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          gpsTarget={{ x: -41, z: 26 }}
          expanded={false}
          onToggleExpand={onToggleExpand}
          onOpenMap={onOpenMap}
          text={text}
        />,
      )
    })

    const world = container.querySelector('.gta-radar-world')
    expect(world?.getAttribute('data-world-deg')).toBe('90.0')
    expect(container.querySelector('.gta-radar-fov')).not.toBeNull()
    const gpsPolylines = container.querySelectorAll('.gta-radar-gps polyline')
    expect(gpsPolylines).toHaveLength(2)
    expect((gpsPolylines[1].getAttribute('points') ?? '').split(' ').length).toBeGreaterThan(2)
    expect(container.querySelector('.gta-radar-north text')?.textContent).toBe('N')
    // No nested button inside button.
    expect(container.querySelector('button button')).toBeNull()

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.gta-radar-zoom')!.click()
    })
    expect(onToggleExpand).toHaveBeenCalledTimes(1)
    expect(onOpenMap).not.toHaveBeenCalled()

    await act(async () => {
      container.querySelector<HTMLButtonElement>('.gta-radar-map')!.click()
    })
    expect(onOpenMap).toHaveBeenCalledTimes(1)
    expect(onToggleExpand).toHaveBeenCalledTimes(1)

    await act(async () => {
      root!.render(
        <GtaCityRadar
          getPose={() => ({ x: 0, z: 32, yaw: 0, cameraYaw: Math.PI / 2 })}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          gpsTarget={{ x: -41, z: 26 }}
          expanded
          onToggleExpand={onToggleExpand}
          onOpenMap={onOpenMap}
          text={text}
        />,
      )
    })
    expect(container.querySelector('.gta-radar-city')?.getAttribute('data-expanded')).toBe('true')
    expect(container.querySelector('.gta-radar-svg')?.getAttribute('viewBox')).toBe('0 0 190 118')
  })
})

describe('GtaStingerBanner flash and Web Audio chime trigger', () => {
  it('fires onSound once per stinger id and suppresses flash overlay under reduced motion', async () => {
    const onSound = vi.fn()
    const onDone = vi.fn()
    root = createRoot(container)
    const stinger = { id: 10, kind: 'matchOut' as const, title: 'Out', subtitle: '0 points' }

    await act(async () => {
      root!.render(<GtaStingerBanner stinger={stinger} reduced={false} onDone={onDone} onSound={onSound} text={text} />)
    })
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(onSound).toHaveBeenCalledWith('fail')
    expect(container.querySelector('.gta-stinger-flash[data-tone="fail"]')).not.toBeNull()

    // Re-rendering with the same stinger id must not double-trigger the chime.
    await act(async () => {
      root!.render(<GtaStingerBanner stinger={stinger} reduced={true} onDone={onDone} onSound={onSound} text={text} />)
    })
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.gta-stinger-flash')).toBeNull()

    // Advancing to a new stinger id plays its matching tone.
    await act(async () => {
      root!.render(
        <GtaStingerBanner
          stinger={{ id: 11, kind: 'raceFinish', title: '1ST / 6', subtitle: '0:42.0', rewardXu: 50 }}
          reduced={false}
          onDone={onDone}
          onSound={onSound}
          text={text}
        />,
      )
    })
    expect(onSound).toHaveBeenCalledTimes(2)
    expect(onSound).toHaveBeenLastCalledWith('pass')
    expect(container.querySelector('.gta-stinger-flash[data-tone="pass"]')).not.toBeNull()
  })
})

describe('GtaFeed and GtaCityMap GPS route', () => {
  it('renders stacked feed cards and expires each item independently', async () => {
    vi.useFakeTimers()
    try {
      const onExpire = vi.fn()
      root = createRoot(container)
      await act(async () => {
        root!.render(
          <GtaFeed
            items={[
              { id: 1, body: 'Bought Bánh mì · -5 Xu', tone: 'info' },
              { id: 2, body: 'Harvested greens · +12 Xu', tone: 'reward' },
            ]}
            reduced={false}
            onExpire={onExpire}
          />,
        )
      })
      const cards = container.querySelectorAll('.gta-feed-card')
      expect(cards).toHaveLength(2)
      expect(cards[0].getAttribute('data-tone')).toBe('info')
      expect(cards[1].getAttribute('data-tone')).toBe('reward')

      await act(async () => { vi.advanceTimersByTime(3500) })
      expect(onExpire).toHaveBeenCalledWith(1)
      expect(onExpire).toHaveBeenCalledWith(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('draws a multi-waypoint purple GPS route polyline on the full Pause map', async () => {
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaCityMap
          player={{ x: 0, z: 32 }}
          quest={newQuest('2026-12-20')}
          onGo={vi.fn()}
          onCourt={vi.fn()}
          text={text}
        />,
      )
    })
    const gpsLines = container.querySelectorAll('.gta-map-gps')
    expect(gpsLines).toHaveLength(2)
    expect((gpsLines[1].getAttribute('points') ?? '').split(' ').length).toBeGreaterThan(2)
  })
})
