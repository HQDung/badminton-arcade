// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { MenuSheet, type MenuSheetProps, type MenuTab } from './MenuSheet'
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
  await click('[data-game="casilo"]')
  expect(city.onCasilo).toHaveBeenCalledTimes(1)
  await click('[data-game="rap-xiec"]')
  expect(city.onGo).toHaveBeenCalledWith('rap-xiec')
})

it('has one quick play on the court page', async () => {
  await act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city}
    court={{ step: 'mode', place: 'far', pvp: { active: false, players: [] }, onQuickPlay: vi.fn(), onPvp: vi.fn() } as unknown as MenuSheetProps['court']} />))
  await click('[data-game="court"]')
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


it('offers direct activities and the last activity, respecting the guard', async () => {
  const onPlay = vi.fn()
  const showDirect = (enabled: boolean) => act(async () => root.render(<MenuSheet open tabs tab="play" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={text} city={city} directPlay={{ lastActivity: 'race', enabled, onPlay }} />))
  await showDirect(true)
  const direct = [...host.querySelectorAll('button')].filter(b => b.textContent?.includes(text.gta.playNow))
  expect(direct).toHaveLength(3)
  await act(async () => direct[2].click())
  expect(onPlay).toHaveBeenCalledWith('fishing')
  await act(async () => button(text.gta.continuePlaying(text.gta.slices.race.label))!.click())
  expect(onPlay).toHaveBeenCalledWith('race')
  await showDirect(false)
  expect([...host.querySelectorAll('button')].filter(b => b.textContent?.includes(text.gta.playNow)).every(b => b.disabled)).toBe(true)
})
