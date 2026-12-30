// @vitest-environment happy-dom
import { act, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CityAtlas } from './CityAtlas'
import { GtaFeed } from './GtaFeedHud'
import { GtaCityRadar, GtaRaceRadar } from './GtaRadar'
import { CityUi } from './cityUi'
import { GtaStingerBanner, GtaStingerHost } from './GtaStingerHud'
import { GtaWheel } from './GtaWheelOverlay'
import { newQuest, newStampBook } from './cityGame'
import { activeStingerFor, type GtaStinger } from './gtaStinger'
import { dispatchWheelSlice, type WheelSliceId } from './gtaWheel'
import { copyFor } from './i18n'
import { makeHouseStore, type GuardView } from './games/zombie-door'
import { otherX } from './otherSide'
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
  it('leaves Tab for navigation and closes on Escape', async () => {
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

    const tab = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', cancelable: true, bubbles: true })
    await act(async () => { window.dispatchEvent(tab) })
    expect(tab.defaultPrevented).toBe(false)
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', repeat: false, bubbles: true }))
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('activity wheel focus', () => {
  it('wraps Tab in both directions, activates a slice once, and restores focus on Escape', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()
    const onSelect = vi.fn(), onPlayNow = vi.fn()
    function Harness() {
      const [open, setOpen] = useState(true)
      return open ? <GtaWheel player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')} stamps={newStampBook()}
        onSelect={onSelect} onPlayNow={onPlayNow} lastActivity="fishing" onClose={() => setOpen(false)} text={text} /> : null
    }
    root = createRoot(container)
    await act(async () => root!.render(<Harness />))
    const controls = () => [...container.querySelectorAll<HTMLElement | SVGElement>('button:not(:disabled), [role=button][tabindex="0"]')]
    const first = controls()[0], last = controls().at(-1)!
    first.focus()
    await act(async () => first.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(last)
    await act(async () => last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(first)
    const race = container.querySelector<SVGElement>('[aria-label^="Race ·"]')!
    race.focus()
    await act(async () => race.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
    expect(onSelect).not.toHaveBeenCalled()
    expect(container.querySelector('.gta-wheel-title')?.textContent).toBe('Race')
    const play = [...container.querySelectorAll('button')].find(button => button.textContent === 'Play now')!
    await act(async () => play.click())
    expect(onPlayNow).toHaveBeenCalledExactlyOnceWith('race')
    await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})

describe('activity wheel sequential focus', () => {
  it('keeps Fishing selected while tabbing through the real focus order and returns to it', async () => {
    const onSelect = vi.fn(), onPlayNow = vi.fn()
    root = createRoot(container)
    await act(async () => root!.render(<GtaWheel player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')} stamps={newStampBook()}
      onSelect={onSelect} onPlayNow={onPlayNow} lastActivity="fishing" onClose={() => {}} text={text} />))
    const slices = () => [...container.querySelectorAll<SVGElement>('.gta-wheel-slice')]
    const key = async (key: string, shiftKey = false) => {
      const target = document.activeElement!
      const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true })
      await act(async () => { target.dispatchEvent(event) })
      if (key === 'Tab' && !event.defaultPrevented) {
        const controls = [...container.querySelectorAll<HTMLElement | SVGElement>('button:not(:disabled), [role=button][tabindex="0"]')]
        const index = controls.indexOf(target as HTMLElement)
        await act(async () => { controls[index + (shiftKey ? -1 : 1)]?.focus() })
      }
    }
    await key('Tab')
    expect(document.activeElement).toBe(slices()[0])
    await key('ArrowRight')
    await key('ArrowRight')
    expect(document.activeElement).toBe(slices()[2])
    expect(container.querySelector('.gta-wheel-title')?.textContent).toBe('Fishing')
    expect(slices().filter(el => el.tabIndex === 0)).toHaveLength(1)
    await key(' ')
    expect(onSelect).not.toHaveBeenCalled()
    expect(container.querySelector('.gta-wheel-title')?.textContent).toBe('Fishing')
    await key('Tab')
    expect(document.activeElement).toBe(container.querySelector('.gta-wheel-hub'))
    await key('Tab')
    const play = [...container.querySelectorAll('button')].find(el => el.textContent === 'Play now')!
    expect(document.activeElement).toBe(play)
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    await act(async () => { play.dispatchEvent(enter); if (!enter.defaultPrevented) play.click() })
    expect(onPlayNow).toHaveBeenCalledExactlyOnceWith('fishing')
    await key('Tab')
    const walk = [...container.querySelectorAll('button')].find(el => el.textContent === 'Walk there')!
    expect(document.activeElement).toBe(walk)
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    await act(async () => { walk.dispatchEvent(space); if (!space.defaultPrevented) walk.click() })
    expect(onSelect).toHaveBeenCalledExactlyOnceWith('fishing')
    await key('Tab')
    expect(document.activeElement?.textContent).toContain('Continue playing')
    await key('Tab', true)
    expect(document.activeElement).toBe(walk)
    await key('Tab', true)
    await key('Tab', true)
    await key('Tab', true)
    expect(document.activeElement).toBe(slices()[2])
  })
})

describe('activity wheel direct actions', () => {
  it('selects a game then plays immediately, or walks, and continues the saved game', async () => {
    const onSelect = vi.fn(), onPlayNow = vi.fn()
    root = createRoot(container)
    await act(async () => { root!.render(<GtaWheel player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')} stamps={newStampBook()}
      onSelect={onSelect} onPlayNow={onPlayNow} lastActivity="fishing" onClose={() => {}} text={text} />) })
    await act(async () => { container.querySelector<SVGGElement>('[aria-label^="Race ·"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(onSelect).not.toHaveBeenCalled()
    const button = (name: string) => Array.from(container.querySelectorAll('button')).find(el => el.textContent?.includes(name))!
    await act(async () => { button('Play now').click() })
    expect(onPlayNow).toHaveBeenCalledWith('race')
    await act(async () => { button('Walk there').click() })
    expect(onSelect).toHaveBeenCalledWith('race')
    await act(async () => { button('Continue playing').click() })
    expect(onPlayNow).toHaveBeenLastCalledWith('fishing')
  })

  it('disables direct actions in restricted locations and preserves walking', async () => {
    root = createRoot(container)
    await act(async () => { root!.render(<GtaWheel player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')} stamps={newStampBook()}
      onSelect={() => {}} onPlayNow={() => {}} lastActivity="race" directEnabled={false} onClose={() => {}} text={text} />) })
    const buttons = Array.from(container.querySelectorAll('button'))
    expect(buttons.find(el => el.textContent === 'Play now')?.disabled).toBe(true)
    expect(buttons.find(el => el.textContent?.includes('Continue playing'))?.disabled).toBe(true)
    expect(buttons.find(el => el.textContent === 'Walk there')?.disabled).toBe(false)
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
          text={text}
        />,
      )
    })
    const twoLapPlayer = container.querySelector('circle[fill="#cbe86b"]')?.outerHTML
    const twoLapOpp = container.querySelector('circle')
    const twoLapOppPos = { cx: twoLapOpp?.getAttribute('cx'), cy: twoLapOpp?.getAttribute('cy') }

    await act(async () => {
      root!.render(
        <GtaRaceRadar
          progress={[0, 0.5]}
          laps={1}
          total={2}
          playerColor="#cbe86b"
          text={text}
        />,
      )
    })
    const oneLapPlayer = container.querySelector('circle[fill="#cbe86b"]')?.outerHTML
    const oneLapOpp = container.querySelector('circle')
    const oneLapOppPos = { cx: oneLapOpp?.getAttribute('cx'), cy: oneLapOpp?.getAttribute('cy') }

    expect(twoLapPlayer).toBeTruthy()
    expect(twoLapPlayer).toBe(oneLapPlayer)
    expect(twoLapOppPos.cx).toBeTruthy()
    expect(twoLapOppPos).toEqual(oneLapOppPos)
  })
})

describe('GtaCityRadar in the other world', () => {
  it('draws only the ways a level comes by, and only the places it holds', async () => {
    const store = makeHouseStore(), view = (ways?: number[], places?: number[]) => ({ dark: [], ways, places } as unknown as GuardView)
    store.set(view())
    root = createRoot(container)
    await act(async () => root!.render(<GtaCityRadar getPose={() => ({ x: otherX, z: -5, yaw: 0, cameraYaw: 0 })} house={store} quest={newQuest('2026-12-20')} stamps={newStampBook()} onOpenMap={() => {}} text={text} />))
    const lines = () => container.querySelectorAll('.gta-radar-world polyline').length
    expect(lines()).toBe(3)
    await act(async () => store.set(view([0], [0])))
    expect([lines(), container.querySelectorAll('[data-place]').length]).toEqual([1, 1])
    await act(async () => store.set(view([])))
    expect(lines()).toBe(0)
    expect(container.querySelectorAll('.gta-radar-world rect').length).toBeGreaterThan(10)
  })

  it('shows the three lanes to hold, and turns those that were taken dark at once', async () => {
    const store = makeHouseStore(), view = (dark: number[]) => ({ dark } as unknown as GuardView)
    store.set(view([]))
    root = createRoot(container)
    const at = (x: number) => <GtaCityRadar getPose={() => ({ x, z: -5, yaw: 0, cameraYaw: 0 })} house={store} quest={newQuest('2026-12-20')} stamps={newStampBook()} onOpenMap={() => {}} text={text} />
    await act(async () => root!.render(at(otherX)))
    const lit = () => [...container.querySelectorAll('[data-place]')].map((el) => el.getAttribute('data-lit'))
    expect(lit()).toEqual(Array(3).fill('true'))
    await act(async () => store.set(view([1])))
    expect(lit()).toEqual(['true', null, 'true'])
    // Over there nothing pulls one away, quiet or not.
    expect(container.querySelector('.gta-radar-goal')).toBeNull()
    await act(async () => store.set({ ...view([]), phase: 'calm' }))
    expect(container.querySelector('.gta-radar-goal')).toBeNull()
    // In the city there is nothing of it.
    await act(async () => root!.unmount())
    root = createRoot(container)
    await act(async () => root!.render(at(0)))
    expect(lit()).toEqual([])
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

describe('GtaStingerHost flash and Web Audio chime trigger', () => {
  it('fires onSound and flash at most once per stinger id across overlay interruptions', async () => {
    const onSound = vi.fn()
    const onDone = vi.fn()
    root = createRoot(container)
    const queue: GtaStinger[] = [
      { id: 7, kind: 'mission', title: 'Mission Passed', subtitle: 'Try street food' },
    ]
    const renderWithOverlay = async (overlay: null | 'wheel', reduced = false) => {
      const active = activeStingerFor(queue, {
        phase: 'walking',
        overlay,
        raceRunning: false,
        studioOpen: false,
      })
      await act(async () => {
        root!.render(
          <GtaStingerHost stinger={active} reduced={reduced} onDone={onDone} onSound={onSound} text={text} />,
        )
      })
    }

    await renderWithOverlay(null, false)
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(onSound).toHaveBeenCalledWith('pass')
    expect(container.querySelector('.gta-stinger-flash[data-tone="pass"]')).not.toBeNull()

    // Interrupt with Tab wheel and return: same stinger id must not replay chime or remount flash.
    await renderWithOverlay('wheel', false)
    expect(container.querySelector('.gta-stinger-band')).toBeNull()

    await renderWithOverlay(null, false)
    expect(container.querySelector('.gta-stinger-band')).not.toBeNull()
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.gta-stinger-flash')).toBeNull()

    // Second interruption still keeps sound count at 1 and flash suppressed.
    await renderWithOverlay('wheel', false)
    await renderWithOverlay(null, false)
    expect(onSound).toHaveBeenCalledTimes(1)
    expect(container.querySelector('.gta-stinger-flash')).toBeNull()

    // Advancing to a new stinger id plays its matching tone and flash.
    await act(async () => {
      root!.render(
        <GtaStingerHost
          stinger={{ id: 11, kind: 'matchOut', title: 'Out', subtitle: '0 points' }}
          reduced={false}
          onDone={onDone}
          onSound={onSound}
          text={text}
        />,
      )
    })
    expect(onSound).toHaveBeenCalledTimes(2)
    expect(onSound).toHaveBeenLastCalledWith('fail')
    expect(container.querySelector('.gta-stinger-flash[data-tone="fail"]')).not.toBeNull()

    // Reduced motion suppresses flash for a brand-new stinger id.
    await act(async () => {
      root!.render(
        <GtaStingerHost
          stinger={{ id: 12, kind: 'raceFinish', title: '1ST / 6', subtitle: '0:42.0', rewardXu: 50 }}
          reduced={true}
          onDone={onDone}
          onSound={onSound}
          text={text}
        />,
      )
    })
    expect(onSound).toHaveBeenCalledTimes(3)
    expect(onSound).toHaveBeenLastCalledWith('pass')
    expect(container.querySelector('.gta-stinger-flash')).toBeNull()
  })
})

describe('GtaFeed, CityUi bus timer, and the city atlas', () => {
  it('renders stacked feed cards cleanly and returns null when empty', async () => {
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaFeed
          items={[
            { id: 1, body: 'Bought Bánh mì · -5 Xu', tone: 'info', expiresAt: 5000 },
            { id: 2, body: 'Harvested greens · +12 Xu', tone: 'reward', expiresAt: 6000 },
          ]}
          reduced={false}
        />,
      )
    })
    const cards = container.querySelectorAll('.gta-feed-card')
    expect(cards).toHaveLength(2)
    expect(cards[0].getAttribute('data-tone')).toBe('info')
    expect(cards[1].getAttribute('data-tone')).toBe('reward')

    await act(async () => {
      root!.render(<GtaFeed items={[]} reduced={false} />)
    })
    expect(container.querySelector('.gta-feed')).toBeNull()
  })

  it('cancels the delayed bus toast when CityUi hides for race or court entry', async () => {
    vi.useFakeTimers()
    try {
      const onToast = vi.fn()
      root = createRoot(container)
      const props = {
        stop: 'bus' as const,
        wallet: { xu: 20, spent: 0 },
        owned: {},
        quest: newQuest('2026-12-20'),
        onBuy: vi.fn(),
        onPho: vi.fn(),
        onAdvance: vi.fn(),
        onWish: vi.fn(),
        onFish: vi.fn(),
        onToast,
        visible: true,
        chrome: true,
        text,
      }
      await act(async () => { root!.render(<CityUi {...props} />) })
      await act(async () => { container.querySelector<HTMLButtonElement>('#city-action-pill')!.click() })
      expect(onToast).toHaveBeenCalledTimes(1)

      // Hide CityUi (entering race) before the 3 s bus arrival fires.
      await act(async () => { root!.render(<CityUi {...props} visible={false} chrome={false} />) })
      await act(async () => { vi.advanceTimersByTime(3500) })
      expect(onToast).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('names the nearby place on the radar, including Tuấn Tour at the concert stage', async () => {
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <GtaCityRadar
          getPose={() => ({ x: 0, z: 48.05, yaw: 0, cameraYaw: 0 })}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          onOpenMap={vi.fn()}
          text={text}
        />,
      )
    })
    const label = container.querySelector('.gta-radar-place-name')
    expect(label?.textContent).toBe('Tuấn Tour')
    // Far from every place the radar stays unlabeled.
    await act(async () => {
      root!.render(
        <GtaCityRadar
          getPose={() => ({ x: 0, z: 32, yaw: 0, cameraYaw: 0 })}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          onOpenMap={vi.fn()}
          text={text}
        />,
      )
    })
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 250)) })
    expect(container.querySelector('.gta-radar-place-name')).toBeNull()
  })

  it('reuses active lobby trip waypoints on the radar without recomputing pathfinding', async () => {
    root = createRoot(container)
    const tripWaypoints = [
      { x: -12, z: 30 },
      { x: -35, z: 30 },
      { x: -41, z: 26 },
    ]
    await act(async () => {
      root!.render(
        <GtaCityRadar
          getPose={() => ({ x: 0, z: 32, yaw: 0, cameraYaw: 0 })}
          quest={newQuest('2026-12-20')}
          stamps={newStampBook()}
          gpsTarget={{ x: -41, z: 26 }}
          getTripWaypoints={() => tripWaypoints}
          onOpenMap={vi.fn()}
          text={text}
        />,
      )
    })
    const line = container.querySelector('.gta-radar-gps polyline')
    expect(line?.getAttribute('points')).toBe('0.0,32.0 -12.0,30.0 -35.0,30.0 -41.0,26.0')
  })

  it('names only the place picked on the city atlas, and walks to it', async () => {
    const onGo = vi.fn()
    const onShip = vi.fn()
    root = createRoot(container)
    await act(async () => {
      root!.render(
        <CityAtlas player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')}
          onGo={onGo} onCourt={vi.fn()} onShip={onShip} onFish={vi.fn()} text={text} />,
      )
    })
    expect(container.querySelectorAll('.city-atlas-name')).toHaveLength(1)
    for (const place of container.querySelectorAll('.city-atlas-place')) expect(place.getAttribute('aria-label')).toBeTruthy()
    // The concert stage is a named place on the atlas.
    const stage = container.querySelector('[data-place="tuan-tour"]')
    expect(stage?.getAttribute('aria-label')).toBe('Tuấn Tour')
    const tap = (selector: string) => act(async () => {
      container.querySelector(selector)!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    })
    const listed = () => container.querySelectorAll('.city-map-row').length
    expect(listed()).toBe(0)
    await tap('[data-place="grocery"]')
    expect(listed()).toBe(4)
    await tap('[data-place="bus"]')
    expect(listed()).toBe(0)
    await tap('[data-place="nursing"]')
    expect(listed()).toBe(4)
    await tap('.city-map-row')
    expect(onGo).toHaveBeenLastCalledWith('ba-sau')
    await tap('[data-place="ship"]')
    await tap('.city-atlas-go')
    expect(onShip).toHaveBeenCalledTimes(1)
    // In the menu a tap alone runs: no go button, no card, no list.
    await act(async () => root!.render(<CityAtlas quick player={{ x: 0, z: 32 }} quest={newQuest('2026-12-20')}
      onGo={onGo} onCourt={vi.fn()} onShip={onShip} onFish={vi.fn()} text={text} />))
    expect(container.querySelector('.city-atlas-go, .city-atlas-card, .city-map-row')).toBeNull()
    await tap('[data-place="ship"]')
    expect(onShip).toHaveBeenCalledTimes(2)
    await tap('[data-place="grocery"]')
    expect(onGo).toHaveBeenLastCalledWith('grocery')
    // The whole world: the places that would pile up go.
    await tap('.city-atlas-zoom button')
    expect(container.querySelectorAll('.city-atlas-animal').length).toBeGreaterThan(14)
    expect(container.querySelectorAll('.city-atlas-place').length).toBeLessThan(5)
    await tap('.city-atlas-zoom button')
    expect(container.querySelectorAll('.city-atlas-place').length).toBeGreaterThan(12)
  })
})
