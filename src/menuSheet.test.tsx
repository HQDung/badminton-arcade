// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MenuSheet, type MenuSheetProps, type MenuTab } from './MenuSheet'
import { BadmintonResultSheet } from './games/badminton/ui/BadmintonResult'
import { BadmintonPlayOverlay } from './games/badminton/ui/BadmintonHud'
import { copyFor } from './i18n'
import { newQuest } from './cityGame'
import { placeKind, places } from './cityPlaces'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const text = copyFor.vi
let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

const city: NonNullable<MenuSheetProps['city']> = {
  player: () => ({ x: 0, z: 0 }), quest: newQuest('2026-12-27'), onGo: vi.fn(), onCourt: vi.fn(), onShip: vi.fn(), onFish: vi.fn(),
  onBoard: vi.fn(), onCasilo: vi.fn(), stamps: { collected: [], rewarded: false } as never, onStamps: vi.fn(),
  friends: { have: 3, onOpen: vi.fn() },
}
const settings = {
  onlineNote: false, movement: 'swipe', muted: false, reduced: false, systemReduced: false, softFrights: true,
  fullscreen: 'off', fullscreenBlocked: false, fullscreenLabel: '', fullscreenMessage: '', locale: 'vi', localeName: 'Tiếng Việt',
  keys: { City: {}, Badminton: {} }, hidden: false, onStudio: vi.fn(),
} as unknown as NonNullable<MenuSheetProps['settings']>
const perform = vi.fn()
const arcade = { view: { page: '', perform }, onOpen: vi.fn() } as unknown as MenuSheetProps['arcade']

const show = (tab: MenuTab) => act(async () => root.render(
  <MenuSheet open tabs tab={tab} xu={20} onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city} settings={settings} arcade={arcade} />,
))
const click = (selector: string) => act(async () => host.querySelector<HTMLElement>(selector)!.click())
const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent!.includes(label))

it('has four tabs: map, play, book and me', async () => {
  await show('city')
  expect([...host.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual(['Bản đồ', 'Chơi', 'Sổ', 'Tôi'])
})

it('keeps only the map and today on the map tab', async () => {
  await show('city')
  expect(host.querySelector('.city-day-card')).not.toBeNull()
  expect(host.querySelector('.city-map-pins')).toBeNull()
  expect(host.querySelector('.casilo-map-entry, .city-stamps-entry')).toBeNull()
})

it('has the friends, the stamps and the notice board in the book', async () => {
  await show('book')
  await click('[data-friends-entry]')
  await click('[data-entry="stamps"]')
  await click('[data-entry="board"]')
  expect(city.friends!.onOpen).toHaveBeenCalledTimes(1)
  expect(city.onStamps).toHaveBeenCalledTimes(1)
  expect(city.onBoard).toHaveBeenCalledTimes(1)
})

it('lists every game that has a place on the map', async () => {
  await show('play')
  const games = places.filter(({ id }) => placeKind[id] === 'game').map(({ id }) => id)
  expect([...host.querySelectorAll('[data-game]')].map((tile) => tile.getAttribute('data-game')).sort()).toEqual(games.sort())
  expect(games).toEqual(expect.arrayContaining(['rap-xiec', 'gate']))
  await click('[data-game="casilo"] .menu-game-main')
  expect(city.onCasilo).toHaveBeenCalledTimes(1)
  await click('[data-game="rap-xiec"] .menu-game-main')
  expect(city.onGo).toHaveBeenCalledWith('rap-xiec')
})

it('has one quick play on the court page', async () => {
  await act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city}
    court={{ step: 'mode', place: 'far', pvp: { active: false, players: [] }, onQuickPlay: vi.fn(), onPvp: vi.fn() } as unknown as MenuSheetProps['court']} />))
  await click('[data-game="court"] .menu-game-main')
  expect(host.querySelectorAll('[data-action="quick"]')).toHaveLength(1)
})

it('keeps the other games one tap down', async () => {
  await show('play')
  await click('[data-open="friends"]')
  expect(button(text.arcade.sharedCity)).toBeDefined()
  expect(host.querySelector('[data-game]')).toBeNull()
  await click('.sheet-back')
  await click('[data-open="mini"]')
  expect(button(text.arcade.games.board)).toBeDefined()
})

it('has six rows on the me tab, with everything under them', async () => {
  await show('me')
  expect(host.querySelectorAll('.setting-list > button')).toHaveLength(6)
  const holds = async (group: string, label: string) => {
    await click(`[data-open="${group}"]`)
    expect(button(label)).toBeDefined()
    await click('.sheet-back')
  }
  await holds('character', text.settings.characterStudio)
  await holds('audio', text.settings.sound)
  await holds('display', text.settings.frights)
  await holds('controls', text.settings.resetCamera)
  await click('[data-open="gestures"]')
  expect(button(text.arcade.hideRudeLabel)).toBeDefined()
  await click('.arcade-gestures button')
  expect(perform).toHaveBeenCalledTimes(1)
  expect(host.querySelector('.arcade-gestures')!.textContent).not.toContain('·')
})


it('routes each direct activity and keeps pins usable when direct play is disabled', async () => {
  const onPlay = vi.fn()
  const showDirect = (enabled: boolean) => act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city} directPlay={{ lastActivity: 'race', enabled, onPlay }} />))
  await showDirect(true)
  expect(host.querySelectorAll('[data-game]')).toHaveLength(12)
  expect(host.querySelector('h3')?.textContent).toContain('(12)')
  await click('[data-game="fish"] .menu-game-main')
  await click('.menu-hero')
  expect(onPlay.mock.calls.map(call => call[0])).toEqual(['fishing', 'race'])
  await showDirect(false)
  expect(host.querySelector<HTMLButtonElement>('[data-game="race"] .menu-game-main')?.disabled).toBe(true)
  expect(host.querySelector<HTMLButtonElement>('[data-game="fish"] .menu-game-main')?.disabled).toBe(true)
  await click('[data-game="race"] .menu-game-location')
  await click('[data-game="fish"] .menu-game-location')
  await click('[data-game="court"] .menu-game-location')
  expect(city.onGo).toHaveBeenCalledWith('race')
  expect(city.onFish).toHaveBeenCalled()
  expect(city.onCourt).toHaveBeenCalled()
  expect(host.querySelector('button button')).toBeNull()
})

it('aligns footer actions at the bottom across dual, route-only, and casilo tiles in EN/VI', async () => {
  for (const locale of ['en', 'vi'] as const) {
    const loc = copyFor[locale]
    await act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={loc} city={city} directPlay={{ lastActivity: null, enabled: true, onPlay: vi.fn() }} />))
    const tiles = [...host.querySelectorAll('[data-game]')]
    expect(tiles).toHaveLength(12)
    expect(host.querySelector('.menu-pin-key')).toBeNull()
    expect(host.querySelector('button button')).toBeNull()
    for (const tile of tiles) {
      const id = tile.getAttribute('data-game')!
      const isDual = id === 'court' || id === 'race' || id === 'fish'
      expect(tile.querySelector('.menu-game-body img')).not.toBeNull()
      expect(tile.querySelector('.menu-game-copy strong')?.textContent).toBe(loc.menu.games[id as keyof typeof loc.menu.games])
      if (isDual) {
        expect(tile.querySelectorAll('button')).toHaveLength(2)
        expect(tile.querySelector('.menu-game-copy small')?.textContent).toBe(id === 'court' ? loc.menu.modes : loc.menu.play)
        expect(tile.querySelector('.menu-game-location')?.textContent).toContain(loc.menu.goToLocation)
        expect(tile.querySelector('.menu-game-footer')).toBeNull()
      } else {
        expect(tile.querySelectorAll('button')).toHaveLength(1)
        const footer = tile.querySelector('.menu-game-footer')
        expect(footer).not.toBeNull()
        expect(footer?.textContent).toContain(id === 'casilo' ? loc.menu.open : loc.menu.goToLocation)
        expect(footer?.textContent?.includes('⌖')).toBe(id !== 'casilo')
        expect(tile.querySelector('.menu-game-copy small')).toBeNull()
      }
    }
  }
})

it('shares the sound control with settings across tabs', async () => {
  const onAudio = vi.fn()
  const render = (tab: MenuTab, muted: boolean) => act(async () => root.render(<MenuSheet open tabs tab={tab} xu={20} onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city} settings={{ ...settings, muted, onAudio }} />))
  await render('play', false)
  expect(host.querySelector('.menu-mute')?.getAttribute('aria-pressed')).toBe('true')
  await click('.menu-mute')
  expect(onAudio).toHaveBeenCalledTimes(1)
  await render('book', true)
  expect(host.querySelector('.menu-mute')?.getAttribute('aria-pressed')).toBe('false')
  await render('me', true)
  await click('[data-open="audio"]')
  expect(host.querySelector('[data-row="sound"]')?.getAttribute('aria-pressed')).toBe('false')
})

it('moves challenge to the stadium gate, excludes ship from Play games, and returns to club on result', async () => {
  const renderCourt = (place: 'gate' | 'far', locale: 'en' | 'vi' = 'vi') => act(async () => root.render(
    <MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={copyFor[locale]} city={city}
      court={{ step: 'mode', place, pvp: { active: false, players: [] }, onQuickPlay: vi.fn(), onChallenge: vi.fn(), onBruno: vi.fn(), onPvp: vi.fn() } as unknown as MenuSheetProps['court']} />,
  ))
  await renderCourt('far')
  expect(host.querySelector('[data-game="ship"]')).toBeNull()
  await click('[data-game="court"] .menu-game-main')
  expect(host.querySelector('[data-action="challenge"]')).toBeNull()
  await renderCourt('gate', 'en')
  expect(host.querySelector('[data-action="challenge"]')).not.toBeNull()

  for (const locale of ['en', 'vi'] as const) {
    const locText = copyFor[locale]
    await act(async () => root.render(
      <BadmintonResultSheet
        text={locText}
        phase="finished"
        pvp={{ active: false, role: null, players: [], lastResult: null, matchEnd: null }}
        rally={{
          rally: 5, best: 5, target: 4, over: true, winner: 'player', reason: 'miss',
          points: 5, bonus: 0, opponent: 'kiki', strokes: [], miss: null,
        } as never}
        review={undefined}
        bestScore={5}
        newScoreRecord={false}
        runHighlight={undefined}
        newStreakRecord={false}
        quickTarget={null}
        quickProgress={0}
        quickPlayBest={null}
        challenge={undefined}
        newBruno={false}
        breakReason={undefined}
        missed={undefined}
        resultButton={{ current: null }}
        onReturnToHall={vi.fn()}
        onRematch={vi.fn()}
        onRetrySolo={vi.fn()}
      />,
    ))
    expect(host.querySelector('.mode-back')?.textContent).toBe(locText.result.backToClub)
  }
})

it('retries solo only once from the explicit button, never from result content', async () => {
  const retry = vi.fn()
  await act(async () => root.render(<BadmintonResultSheet
    text={copyFor.en} phase="finished"
    pvp={{ active: false, role: null, players: [], lastResult: null, matchEnd: null }}
    rally={{ points: 5 } as never} review={{ points: 5, bestStreak: 2, returns: 3, perfectCount: 1, openCornerCount: 1, fireSmashCount: 0 } as never}
    bestScore={5} newScoreRecord={false} runHighlight={undefined} newStreakRecord={false}
    quickTarget={6} quickProgress={2} quickPlayBest={0} challenge={undefined} newBruno={false}
    breakReason={undefined} missed={undefined} resultButton={{ current: null }}
    onReturnToHall={vi.fn()} onRematch={vi.fn()} onRetrySolo={retry} />))
  for (const selector of ['.result-body', '.run-goals li', '.solo-result-stats']) {
    await act(async () => host.querySelector(selector)!.dispatchEvent(new Event('pointerup', { bubbles: true })))
  }
  expect(retry).not.toHaveBeenCalled()
  expect(host.querySelector('.run-goals')?.textContent).toContain('2/6')
  await click('.sheet-foot .primary')
  await click('.sheet-foot .primary')
  expect(retry).toHaveBeenCalledTimes(1)
})

it('allows one retry for each of two successive completed runs', async () => {
  const retry = vi.fn()
  const result = () => <BadmintonResultSheet
    text={copyFor.en} phase="finished"
    pvp={{ active: false, role: null, players: [], lastResult: null, matchEnd: null }}
    rally={{ points: 1 } as never} review={undefined} bestScore={1} newScoreRecord={false}
    runHighlight={undefined} newStreakRecord={false} quickTarget={null} quickProgress={0}
    quickPlayBest={null} challenge={undefined} newBruno={false} breakReason="early" missed={undefined}
    resultButton={{ current: null }} onReturnToHall={vi.fn()} onRematch={vi.fn()} onRetrySolo={retry} />
  for (let run = 1; run <= 2; run++) {
    await act(async () => root.render(result()))
    expect(host.querySelector('.miss-reason')?.textContent).toContain(copyFor.en.review.reason.early)
    await click('.sheet-foot .primary')
    await click('.sheet-foot .primary')
    expect(retry).toHaveBeenCalledTimes(run)
    await act(async () => root.render(null))
  }
})


it('shows the first movement lesson without relying on animation, in both languages', async () => {
  for (const locale of ['en', 'vi'] as const) {
    const text = copyFor[locale]
    const overlay = (showGesture: boolean) => <BadmintonPlayOverlay text={text} playing canSwing pvpActive={false}
      playCue={undefined} timingWindow={false} timingCue="closed" swingMiss={undefined} rally={undefined}
      cueDir="left" hitAccent={undefined} reduced soloAccent={undefined} shownStreak={0}
      showGesture={showGesture} movement="swipe" guide={{ inPosition: false, positionLesson: 'move' }}
      leftButton={{ current: null }} onPointerDown={vi.fn()} onPointerMove={vi.fn()} onPointerUp={vi.fn()}
      onPointerCancel={vi.fn()} onKeyboardSwing={vi.fn()} />
    await act(async () => root.render(overlay(true)))
    expect(host.querySelector('.receive-lesson')?.textContent).toContain(text.hud.swipeLesson)
    expect(host.querySelector('.receive-gesture')?.getAttribute('data-visible')).toBe('true')
    await act(async () => root.render(overlay(false)))
    expect(host.querySelector('.receive-lesson')).toBeNull()
  }
})

it('offers the two AI matches with Bruno locked until unlocked in both locales', async () => {
  const kiki = vi.fn(), bruno = vi.fn()
  for (const locale of ['en', 'vi'] as const) {
    const render = (brunoOpen: boolean) => act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={copyFor[locale]} city={city}
      court={{ step: 'mode', place: 'gate', pvp: { active: false, players: [] }, brunoOpen, bestScore: 0, bestStreak: 0, onMatchKiki: kiki, onMatchBruno: bruno } as unknown as MenuSheetProps['court']} />))
    await render(false)
    if (host.querySelector('[data-game="court"]')) await click('[data-game="court"] .menu-game-main')
    expect(host.querySelector('[data-action="match-kiki"]')?.textContent).toBe(copyFor[locale].menu.matchKiki)
    expect(host.querySelector<HTMLButtonElement>('[data-action="match-bruno"]')?.disabled).toBe(true)
    await click('[data-action="match-kiki"]')
    await render(true)
    expect(host.querySelector<HTMLButtonElement>('[data-action="match-bruno"]')?.disabled).toBe(false)
    await click('[data-action="match-bruno"]')
  }
  expect(kiki).toHaveBeenCalledTimes(2)
  expect(bruno).toHaveBeenCalledTimes(2)
  await act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city}
    court={{ step: 'mode', place: 'gate', pvp: { active: true, roomState: 'playing', players: [] }, brunoOpen: true, bestScore: 0, bestStreak: 0, onMatchKiki: kiki, onMatchBruno: bruno } as unknown as MenuSheetProps['court']} />))
  expect(host.querySelector<HTMLButtonElement>('[data-action="match-kiki"]')?.disabled).toBe(true)
  expect(host.querySelector<HTMLButtonElement>('[data-action="match-bruno"]')?.disabled).toBe(true)
})

it('shows match score and retries only from the explicit rematch button', async () => {
  const retry = vi.fn()
  const { makeSoloMatch } = await import('./games/badminton/gameplay/soloMatch')
  const snapshot = makeSoloMatch(2).state
  const result = { ...snapshot, phase: 'finished' as const, winner: 'player' as const, score: { player: 5, opponent: 4 } }
  for (const locale of ['en', 'vi'] as const) {
    await act(async () => root.render(<BadmintonResultSheet text={copyFor[locale]} phase="finished"
      pvp={{ active: false, role: null, players: [], lastResult: null, matchEnd: null }}
      rally={snapshot.rally} review={undefined} soloMatch={result} bestScore={0} newScoreRecord={false}
      runHighlight={undefined} newStreakRecord={false} quickTarget={null} quickProgress={0} quickPlayBest={null}
      challenge={undefined} newBruno={false} breakReason={undefined} missed={undefined} resultButton={{ current: null }}
      onReturnToHall={vi.fn()} onRematch={vi.fn()} onRetrySolo={retry} />))
    expect(host.textContent).toContain(copyFor[locale].menu.matchScore(5, 4))
    expect(host.textContent).toContain(copyFor[locale].result.win)
    await click('.result-summary')
    expect(retry).not.toHaveBeenCalled()
  }
  await click('.result-sheet .primary')
  await click('.result-sheet .primary')
  expect(retry).toHaveBeenCalledTimes(1)
})
