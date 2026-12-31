// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { newQuest } from './cityGame'
import { onSheet } from './cityPlaces'
import { gateArrival } from './gateLayout'
import { copyFor, loadCopy } from './i18n'
import { MenuSheet } from './MenuSheet'
import { OverAtlas, type HouseSpots } from './OverAtlas'
import { overPlaces } from './overMap'
import { overScenery } from './overScenery'
import { areas, otherX } from './otherSide'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const onGo = vi.fn()
beforeEach(async () => { await loadCopy('vi'); vi.clearAllMocks(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const quiet: HouseSpots = { phase: 'calm', dark: [], friends: [{ id: 'ot', x: otherX + 3, z: -44, asleep: false }], foes: [] }
const fight: HouseSpots = { phase: 'wave', dark: [1], friends: quiet.friends, foes: [{ index: 0, x: otherX, z: -60 }, { index: 3, x: otherX - 20, z: -46 }] }
const me = { x: otherX, z: -5 }
const show = (spots: HouseSpots) => act(async () => root.render(<OverAtlas player={me} spots={spots} onGo={onGo} text={copyFor.vi} />))
const click = (query: string) => act(async () => { host.querySelector(query)!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })

it('shows each zombie by its head, on a plain ground', async () => {
  await act(async () => root.render(<OverAtlas player={{ x: otherX, z: -20 }} spots={fight} onGo={vi.fn()} text={copyFor.vi} />))
  expect(host.querySelectorAll('.over-atlas-foe .over-atlas-head')).toHaveLength(2)
  // Walls, ways and water; the benches, beds, lamps and furniture would only hide who is about.
  expect(overScenery(1).match(/<(rect|circle|path|polyline|ellipse)\b/g)!.length).toBeLessThan(120)
})

it('draws on the ground only the ways a level comes by, and marks only the places it holds', async () => {
  for (const map of [1, 2, 3, 9] as const) {
    expect(overScenery(map, []).length, `${map}`).toBeLessThan(overScenery(map, [0]).length)
    expect(overScenery(map, [0]).length, `${map}`).toBeLessThan(overScenery(map, [0, 1, 2]).length)
    expect(overScenery(map)).toBe(overScenery(map, [0, 1, 2]))
  }
  await show({ ...quiet, ways: [0], places: [0] })
  expect([...host.querySelectorAll('.city-atlas-place')].map((place) => place.getAttribute('data-place'))).toEqual(['gate', areas[0].id])
})

it('shows every place and where one is, names only the one picked, and walks there', async () => {
  await show(quiet)
  expect(host.querySelectorAll('.city-atlas-place')).toHaveLength(overPlaces().length)
  expect(host.querySelectorAll('.city-atlas-me')).toHaveLength(1)
  for (const place of host.querySelectorAll('.city-atlas-place')) expect(place.getAttribute('aria-label')).toBeTruthy()
  // Quiet: nothing calls, one is shown the nearest place, the gate one stands by.
  expect(host.querySelector('.city-atlas-name')!.textContent).toBe('Cổng')
  expect(host.querySelector('.city-atlas-quest')).toBeNull()
  await click('[data-place="hall"]')
  expect(host.querySelectorAll('.city-atlas-name')).toHaveLength(1)
  expect(host.querySelector('.city-atlas-info strong')!.textContent).toBe('Làn giữa')
  await click('.city-atlas-go')
  expect(onGo).toHaveBeenCalledWith(overPlaces().find(({ id }) => id === 'hall')!.to, undefined)
})

it('shows who stands guard, who is coming and which places were taken', async () => {
  await show(fight)
  expect(host.querySelectorAll('.over-atlas-friend')).toHaveLength(1)
  expect(host.querySelectorAll('.over-atlas-foe')).toHaveLength(2)
  expect([...host.querySelectorAll('.city-atlas-place[data-dark]')].map((place) => place.getAttribute('data-place'))).toEqual(['left'])
  expect(host.querySelector('[data-place="left"]')!.getAttribute('aria-label')).toBe('Làn trái, đã bị chiếm')
  // It opens on the place to win back, and no star calls elsewhere.
  expect(host.querySelector('.city-atlas-name')!.textContent).toBe('Làn trái')
  expect(host.querySelector('.city-atlas-quest')).toBeNull()
})

it('lets a zombie be picked, to run after it', async () => {
  await show(fight)
  await click('[data-foe="3"]')
  expect(host.querySelector('.city-atlas-info strong')!.textContent).toBe('Zombie')
  expect(host.querySelector('.city-atlas-name')).toBeNull()
  await click('.city-atlas-go')
  expect(onGo).toHaveBeenCalledWith({ x: otherX - 20, z: -46 }, 3)
  // A place is picked again as before.
  await click('[data-place="hall"]')
  expect(host.querySelector('.city-atlas-info strong')!.textContent).toBe('Làn giữa')
})

it('is the page of the menu over there, with the city map one tap away', async () => {
  const city = { player: () => me, quest: newQuest('2026-12-26'), onGo: vi.fn(), onCourt: vi.fn(), onShip: vi.fn(), onFish: vi.fn(), onBoard: vi.fn(), onCasilo: vi.fn(), stamps: { collected: [], rewarded: false } as never, onStamps: vi.fn() }
  const over = { light: 450, spots: () => quiet, onGo, onLevels: vi.fn(), onFriends: vi.fn() }
  const menu = (there?: typeof over) => act(async () => root.render(<MenuSheet open tabs xu={20} tab="city" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={copyFor.vi} city={{ ...city, over: there }} />))
  await menu(over)
  expect(host.querySelector('[data-place="hall"]')).not.toBeNull()
  expect(host.querySelector('.city-day-card')).toBeNull()
  // The light, not the Xu: nothing over there is bought with Xu.
  expect(document.body.querySelector('.sheet-coins')!.textContent).toBe('450')
  await click('[data-pin="levels"]')
  expect(over.onLevels).toHaveBeenCalledTimes(1)
  await click('[data-pin="friends"]')
  expect(over.onFriends).toHaveBeenCalledTimes(1)
  await click('[data-pin="city"]')
  expect(host.querySelector('[data-place="park"]')).not.toBeNull()
  // From over there every way in the city starts at the gate.
  const { x, y } = onSheet(gateArrival)
  expect(host.querySelector('.city-atlas-me')!.getAttribute('transform')).toContain(`translate(${x.toFixed(1)} ${y.toFixed(1)})`)
  await click('[data-pin="house"]')
  expect(host.querySelector('[data-place="hall"]')).not.toBeNull()
  await act(async () => root.render(<></>))
  await menu()
  expect(host.querySelector('[data-place="hall"]')).toBeNull()
  expect(host.querySelector('[data-pin="house"]')).toBeNull()
})

it('has the levels only while it is quiet, as the table in the house does', async () => {
  const over = { light: 0, spots: () => fight, onGo, onLevels: vi.fn(), onFriends: vi.fn() }
  await act(async () => root.render(<MenuSheet open tabs tab="city" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={copyFor.vi} city={{ player: () => ({ x: otherX, z: -30 }), quest: newQuest('2026-12-26'), onGo: vi.fn(), onCourt: vi.fn(), onShip: vi.fn(), onFish: vi.fn(), onBoard: vi.fn(), onCasilo: vi.fn(), stamps: { collected: [], rewarded: false } as never, onStamps: vi.fn(), over }} />))
  expect(host.querySelector<HTMLButtonElement>('[data-pin="levels"]')!.disabled).toBe(true)
})
