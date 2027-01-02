import { emptyFriends, openHearts } from '../../../friends'
// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { copyFor, loadCopy } from '../../../i18n'
import { makeHouseStore } from '../app/houseStore'
import { acts, type GuardView } from '../app/houseGuard'
import { levels, prices } from '../gameplay/levels'
import { houseButton } from './houseKey'
import { sceneOf } from './Lesson'
import GuardHud, { type GuardHudProps } from './GuardHud'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root, store: ReturnType<typeof makeHouseStore>
const on = { onStart: vi.fn(), onSkip: vi.fn(), onTour: vi.fn(), onDemo: vi.fn(), onNext: vi.fn(), onReal: vi.fn(), onDo: vi.fn(), onUse: vi.fn(), onShoot: vi.fn(), onPick: vi.fn(), onDrop: vi.fn(), onPull: vi.fn(), onPanel: vi.fn(), onGo: vi.fn(), onLevel: vi.fn(), onPark: vi.fn() }
const calm: GuardView = {
  act: 'swing', here: null, resting: false, blow: 'racket', side: null, charging: 0, level: 1, rush: 0, phase: 'calm', standing: 3, light: 100, power: 3, down: false, carrying: null, room: false, pullable: false, placed: ['ot'], stars: 0, holes: false, opening: -1, opensIn: 0, risesIn: 0, risen: -1, washed: 0, dark: [], left: 0, struck: false, hit: -1, needs: false, spot: false, demo: 0, shut: false, yard: true, look: 0, beat: 0, toured: false, storm: false,
  mates: [{ id: 'duaHau', hearts: 2, lent: false }, { id: 'ot', hearts: 1, lent: false }, { id: 'sen', hearts: 1, lent: true }],
}
beforeEach(async () => {
  await loadCopy('vi')
  vi.clearAllMocks()
  store = makeHouseStore()
  store.set(calm)
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const show = (more: Partial<GuardHudProps> = {}) => act(async () => root.render(
  <GuardHud text={copyFor.vi} locale="vi" desktop={false} store={store} hud fresh={false} panel={null} door={{ stars: [2] }} won={null} mine={emptyFriends()} {...on} {...more} />,
))
const set = (more: Partial<GuardView>) => act(async () => store.set({ ...calm, ...more }))
const one = (selector: string) => host.querySelector<HTMLButtonElement>(selector)!
const press = (button: HTMLElement) => act(async () => {
  button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }))
  button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
})

it('the big button is always the blow, whatever one stands beside', async () => {
  await show()
  const said = new Set<string>()
  for (const blow of ['racket', 'beam', 'shots'] as const) for (const here of acts.filter((what) => !['swing', 'put', 'setLamp'].includes(what))) {
    await set({ here, blow })
    expect(one('[data-main]').getAttribute('aria-label')).toBe(copyFor.vi.house.blows[blow])
    said.add(one('[data-here]').getAttribute('aria-label')!)
    // One place for everybody, left of the blow.
    expect((one('[data-here]') as HTMLElement).dataset.arc).toBe('side')
  }
  expect(said.size).toBe(acts.length - 3)
  await press(one('[data-here]'))
  expect(on.onUse).toHaveBeenCalledTimes(1)
  expect(on.onDo).not.toHaveBeenCalled()
  await set({ here: null })
  expect(one('[data-here]')).toBeNull()
  for (const what of ['put', 'setLamp'] as const) {
    await set({ act: what })
    expect(one('[data-main]').getAttribute('aria-label')).toBe(copyFor.vi.house.acts[what])
  }
})

it('the beam goes pale in its place until it is whole again', async () => {
  await show()
  await set({ blow: 'beam', resting: true })
  expect(one('[data-main]').getAttribute('aria-disabled')).toBe('true')
  expect(one('[data-main]').getAttribute('aria-label')).toBe(copyFor.vi.house.blows.beam)
  await set({ blow: 'beam' })
  expect(one('[data-main]').hasAttribute('aria-disabled')).toBe(false)
})

it('the golden bullets charge along the edge of the big button, and single ones have a small button that never waits', async () => {
  await show()
  await set({ blow: 'shots', side: 'shot', resting: true })
  const button = one('[data-main]'), ring = () => button.querySelector('.house-charge')!.hasAttribute('data-full')
  expect([ring(), button.getAttribute('aria-disabled'), one('[data-side]').dataset.arc, one('[data-side]').hasAttribute('aria-disabled')]).toEqual([false, 'true', 'over', false])
  await press(one('[data-side]'))
  expect([vi.mocked(on.onShoot).mock.calls.length, vi.mocked(on.onDo).mock.calls.length]).toEqual([1, 0])
  await set({ blow: 'shots', side: 'shot' })
  expect([one('[data-main]') === button, ring(), button.hasAttribute('aria-disabled')]).toEqual([true, true, false])
  await set({ blow: 'racket', side: null })
  expect([button.querySelector('.house-charge'), one('[data-side]')]).toEqual([null, null])
})

it('answers the finger as it lands, once, and the keyboard too', async () => {
  await show()
  await press(one('[data-main]'))
  expect(on.onDo).toHaveBeenCalledTimes(1)
  await act(async () => one('[data-main]').click())
  expect(on.onDo).toHaveBeenCalledTimes(2)
})

it('tells a place that fell, the waves, the light and what strength is left', async () => {
  await show()
  await set({ standing: 2, rush: 1, phase: 'wave', light: 75, power: 1 })
  // Nothing counts the places all the time: one that falls is told when it happens.
  expect(host.querySelector('.house-fell')).toBeNull()
  await set({ standing: 2, rush: 1, phase: 'wave', light: 75, power: 1, struck: true })
  expect(one('.house-fell').textContent).toBe(copyFor.vi.house.fell(2))
  // One thing at a time: nothing of the rush beside it.
  expect(one('.house-stack').children).toHaveLength(1)
  await set({ standing: 2, rush: 1, phase: 'wave', light: 75, power: 1 })
  // One bar and nothing beside it, so that it stands in the middle under the gates.
  expect(one('.house-waves').children).toHaveLength(1)
  expect(host.querySelectorAll('.house-waves b')).toHaveLength(1)
  expect(one('.house-purse').textContent).toBe('75')
  expect(one(`[aria-label="${copyFor.vi.house.power(1)}"]`)).toBeTruthy()
  // Level 1 sends twelve: with three left the bar is three quarters full.
  await set({ phase: 'wave', rush: 1, left: 3 })
  expect(one('.house-waves s').style.width).toBe('75%')
  // The head goes along at the end of it.
  expect(one('.house-waves b').style.left).toBe('75%')
  expect(one('.house-waves').textContent).toBe('')
})

it('shows the levels only when their button is pressed, and not in a wave', async () => {
  await show()
  expect(host.querySelector('[data-level]')).toBeNull()
  await act(async () => one('[data-open="levels"]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('levels')
  await set({ phase: 'wave' })
  expect(one('[data-open="levels"]')).toBeNull()
  expect(one('[data-open="friends"]')).toBeTruthy()
})

it('the tray shows every friend one has, with its price', async () => {
  await show({ panel: 'friends' })
  const [melon, chilli, lotus] = ['duaHau', 'ot', 'sen'].map((id) => one(`[data-pick="${id}"]`))
  expect(melon.textContent).toContain('Dưa hấu')
  expect(melon.textContent).toContain(String(prices.duaHau))
  // One's own friends show their hearts; a lent one has none yet.
  expect(melon.querySelectorAll('[data-heart][data-on]')).toHaveLength(2)
  expect(lotus.querySelectorAll('[data-heart]')).toHaveLength(0)
  // One out there already may have a second, and a crowd is no hindrance.
  expect(chilli.disabled).toBe(false)
  await set({ placed: Array(30).fill('ot') })
  expect(one('[data-pick="ot"]').disabled).toBe(false)
  await set({ light: prices.duaHau - 1 })
  expect(one('[data-pick="duaHau"]').disabled).toBe(true)
  await set({ light: 100 })
  await act(async () => one('[data-pick="duaHau"]').click())
  expect(on.onPick).toHaveBeenCalledWith('duaHau')
  expect(on.onPanel).toHaveBeenLastCalledWith(null)
})

it('one press starts the level; from then on nothing asks to be pressed, and a rush is announced', async () => {
  await show()
  expect(one('[data-start]').textContent).toBe('Bắt đầu')
  await act(async () => one('[data-start]').click())
  expect(on.onStart).toHaveBeenCalledTimes(1)
  await set({ phase: 'wave', rush: 0, left: 12 })
  expect(one('[data-start]')).toBeNull()
  expect(one('[data-open="levels"]')).toBeNull()
  expect(one('.house-alarm').textContent).toBe(copyFor.vi.house.alarm)
  await set({ phase: 'wave', rush: 1, left: 6 })
  expect(one('.house-alarm').textContent).toBe(copyFor.vi.house.rush)
  // Whoever walked out in the middle starts again by hand.
  await set({})
  expect(one('[data-start]')).toBeTruthy()
})

it('the cross puts the friend back', async () => {
  await show()
  await set({ carrying: 'duaHau', act: 'put', room: false })
  expect(one('[data-main]').getAttribute('aria-disabled')).toBe('true')
  expect(one('[data-open="friends"]')).toBeNull()
  await act(async () => one('[data-drop]').click())
  expect(on.onDrop).toHaveBeenCalledTimes(1)
})

it('the map shows every level with its stars, and a card before one is played', async () => {
  await show({ panel: 'levels' })
  const [first, second, third] = [1, 2, 3].map((n) => one(`[data-level="${n}"]`))
  expect(first.querySelectorAll('.level-stars [data-on]')).toHaveLength(2)
  expect(first.getAttribute('aria-label')).toContain(copyFor.vi.door.stars(2))
  expect([first, second, third].map((level) => level.dataset.state)).toEqual(['done', 'now', 'shut'])
  expect([first.disabled, second.disabled, third.disabled]).toEqual([false, false, true])
  await act(async () => second.click())
  expect(on.onLevel).not.toHaveBeenCalled()
  expect(host.querySelectorAll('.level-card .primary')).toHaveLength(1)
  await act(async () => one('.level-card [data-play]').click())
  expect(on.onLevel).toHaveBeenCalledWith(2)
  expect(on.onPanel).toHaveBeenLastCalledWith(null)
})

it('clouds lie over every map that cannot be played yet', async () => {
  await show({ panel: 'levels', door: { stars: [3, 3, 3] } })
  expect([...host.querySelectorAll<HTMLElement>('.level-fog')].map((fog) => fog.dataset.map)).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', '10'])
  expect([...host.querySelectorAll<HTMLButtonElement>('.level-friend')].filter((friend) => !friend.disabled)).toHaveLength(6)
})

it('tapping a friend shows whom its map brings', async () => {
  await show({ panel: 'levels' })
  await act(async () => one('.level-friend').click())
  expect(one('.level-card').textContent).toContain(copyFor.vi.door.maps[0])
  expect(one('.level-card').textContent).toContain(copyFor.vi.door.newFriends(5))
  expect(host.querySelectorAll('.level-card img')).toHaveLength(5)
})

it('a level held for the first time leads on to the map, any other straight back', async () => {
  await show({ panel: 'won', won: { stars: 2, xu: 15, first: false, walk: 2 } })
  await act(async () => one('[data-go]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('levels')
  await show({ panel: 'won', won: { stars: 2, xu: 5, first: false, walk: null } })
  await act(async () => one('[data-go]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith(null)
})

it('a held level ends in stars and one way on; the first of all leads to the park', async () => {
  await show({ panel: 'won', won: { stars: 2, xu: 15, first: false, walk: null } })
  expect(host.querySelectorAll('.house-star[data-on]')).toHaveLength(2)
  expect(host.textContent).toContain('15')
  await act(async () => one('[data-go]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith(null)
  expect(on.onPark).not.toHaveBeenCalled()
  await show({ panel: 'won', won: { stars: 3, xu: 20, first: true, walk: 1 } })
  await act(async () => one('[data-go]').click())
  expect(on.onPark).toHaveBeenCalledTimes(1)
})

it('shows nothing in the city, and no buttons under a sheet or while one lies down', async () => {
  await show()
  await act(async () => store.set(null))
  expect(host.querySelector('button')).toBeNull()
  await set({ down: true })
  expect(host.querySelector('button')).toBeNull()
  await set({})
  await show({ hud: false })
  expect(host.querySelector('button')).toBeNull()
})

it('has no frames, and nothing too small for a thumb', () => {
  const css = readFileSync('src/games/zombie-door/ui/guardHud.css', 'utf8')
  expect(css.match(/border(-\w+)?:\s*(?!0|50%)[^;]*(solid|dashed)/g)).toBeNull()
  for (const [, size] of css.matchAll(/button(?:\[[^\]]*\])*\s*\{[^}]*?[ ;](?:min-)?height:\s*([1-9]\d*)px/g)) expect(Number(size)).toBeGreaterThanOrEqual(44)
})

it('shows only who can be put down, with the book behind a button of its own', async () => {
  const root = host.ownerDocument
  await show({ panel: 'friends', mine: { ...openHearts(emptyFriends()), hearts: {} } })
  expect(root.querySelector('[data-pick]')).not.toBeNull()
  expect(root.querySelector('[data-friend]')).toBeNull()
  await act(async () => root.querySelector<HTMLButtonElement>('[data-book]')!.click())
  expect(root.querySelector('[data-friend][data-missing]')).not.toBeNull()
  expect(root.querySelector('[data-pick]')).toBeNull()
  // Each one that is with you says in a word or two what it does.
  expect(root.querySelector('[data-friend] small')).toBeNull()
  await show({ panel: 'friends', mine: { ...openHearts(emptyFriends()), hearts: { 'plant:duaHau': 1 } } })
  expect(root.querySelector('[data-friend="plant:duaHau"] small')!.textContent!.length).toBeGreaterThan(2)
  expect(root.querySelectorAll('dialog')).toHaveLength(1)
})

// Xu buys nothing over there, so its place at the top right is the light's.
it('shows the light where the coins are in the city, apart from the lamps and waves', async () => {
  await show()
  await set({ light: 450 })
  expect(one('.house-purse').textContent).toBe('450')
  expect(one('.house-purse').getAttribute('aria-label')).toBe(copyFor.vi.door.light(450))
  expect(host.querySelector('.house-top .house-light')).toBeNull()
})

it('offers to take away whoever one stands beside, and only then', async () => {
  await show()
  await set({})
  expect(one('[data-pull]')).toBeNull()
  await set({ pullable: true, phase: 'wave' })
  await act(async () => one('[data-pull]').click())
  expect(on.onPull).toHaveBeenCalledTimes(1)
})

it('no button moves for the one that takes somebody away: it has a place of its own', async () => {
  await show()
  await set({ pullable: true })
  const acts = [...host.querySelectorAll('.house-acts > button:not([data-pull])')].map((button) => button.getAttribute('data-open') ?? button.id)
  await set({ pullable: false })
  expect([...host.querySelectorAll('.house-acts > button')].map((button) => button.getAttribute('data-open') ?? button.id)).toEqual(acts)
  // No two of them share a place on the arc (src/cornerArc.test.ts).
  await set({ pullable: true })
  const places = [...host.querySelectorAll('.house-acts > button[data-arc]')].map((button) => button.getAttribute('data-arc'))
  expect(places).toContain('slant')
  expect(new Set(places).size).toBe(places.length)
})

it('all that is said stands in one column with Start and Skip at its head', async () => {
  await show()
  for (const view of [{ level: 3 }, { level: 3, look: 1, beat: 1 }, { phase: 'wave', storm: true, opensIn: 4, washed: 2, rush: 1 }, { phase: 'wave', struck: true, rush: 1 }] as const) {
    await set(view)
    const column = one('.house-stack')
    for (const word of host.querySelectorAll('.house-say, .house-alarm, .house-note, .house-start, .house-skip')) expect(word.parentElement).toBe(column)
    const button = column.querySelector('.house-start, .house-skip')
    if (button) expect(column.firstElementChild).toBe(button)
  }
})

it('says before the last level of a map that there are no paths, on the tour as well', async () => {
  await show()
  expect(one('[data-free]')).toBeNull()
  const plain = levels.find(({ free, broken, holes, dam }) => free && !broken && !holes && !dam)!.id
  // The garden in ruins says its own.
  await set({ level: 3 })
  expect(one('[data-free]').textContent).toBe(copyFor.vi.house.broken)
  // The street full of holes says its own as well.
  await set({ level: 6 })
  expect(one('[data-free]').textContent).toBe(copyFor.vi.house.holes)
  // The burst dam says its own as well.
  await set({ level: levels.find(({ dam }) => dam)!.id })
  expect(one('[data-free]').textContent).toBe(copyFor.vi.house.dam)
  await set({ level: plain })
  expect(one('[data-free]').textContent).toBe(copyFor.vi.house.free)
  await set({ level: plain, look: 1, beat: 1 })
  expect(one('.house-say').textContent).toContain(copyFor.vi.house.free)
  expect(host.textContent).not.toContain(copyFor.vi.house.tour[0])
  await set({ level: plain, look: 0, beat: 0, phase: 'wave' })
  expect(one('[data-free]')).toBeNull()
})

/** Until the call that a rush begins has faded. */
const called = async () => { await act(async () => { vi.advanceTimersByTime(2700) }) }
it('says so while a sandstorm blows, once the rush has been called out', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await show()
  await set({ phase: 'wave', storm: true })
  expect(one('.house-stack').textContent).toBe(copyFor.vi.house.alarm)
  await called()
  expect(one('.house-stack').children).toHaveLength(1)
  expect(one('.house-storm').textContent).toBe(copyFor.vi.house.storm)
  await set({ phase: 'wave', storm: false })
  expect(one('.house-storm')).toBeNull()
  vi.useRealTimers()
})

const names = (selector: string) => [...host.querySelectorAll<HTMLElement>(selector)].map((card) => card.dataset.pick ?? card.dataset.missing)

it('puts those who suit the map first, the missing ones as black shapes, and everybody else under a note', async () => {
  await show({ panel: 'friends' })
  // Map 1. The lotus, which keeps the level's own pace, is not one of them.
  expect(names('[data-best] button')).toEqual(['duaHau', 'plant:chuoi', 'animal:cuu', 'ghost:phong'])
  expect(names('[data-further] button')).toEqual(['ot'])
  expect(names('[data-others] button')).toEqual(['sen'])
  expect(one('[data-others] p').textContent).toBe(copyFor.vi.house.othersNote)
  // Black shapes say no name, and cannot be put down.
  const missing = one('[data-missing="ghost:phong"]')
  expect(missing.textContent).toBe(`? ? ?${copyFor.vi.friends.homes.cemetery}`)
  expect(missing.getAttribute('aria-label')).toContain(copyFor.vi.friends.unknown)
  await act(async () => one('[data-further] [data-pick="ot"]').click())
  expect(on.onPick).toHaveBeenCalledWith('ot')
})

it('follows the map of the level, and leaves the note out with nobody to speak of', async () => {
  await show({ panel: 'friends' })
  await set({ level: 4, mates: [{ id: 'ot', hearts: 1, lent: false }, { id: 'duaHau', hearts: 1, lent: false }] })
  expect(names('[data-best] button')).toEqual(['ot', 'plant:chomChom', 'animal:trau', 'animal:cay', 'ghost:nhai'])
  expect(names('[data-others] button')).toEqual(['duaHau'])
  await set({ level: 4, mates: [{ id: 'ot', hearts: 1, lent: false }] })
  expect(one('[data-others]')).toBeNull()
  // In the desert the sandstorm is told too.
  await set({ level: 25, mates: [{ id: 'ot', hearts: 1, lent: false }] })
  expect(names('[data-best] button')).toEqual(['plant:xrong', 'plant:bui', 'animal:lacda', 'animal:dadieu', 'ghost:chui'])
  expect(one('[data-others] p').textContent).toContain(copyFor.vi.house.othersStorm)
})

it('lists those from later maps between, each with how much faster it is, but nobody on loan', async () => {
  await show({ panel: 'friends' })
  await set({ level: 3, mates: [{ id: 'duaHau', hearts: 1, lent: false }, { id: 'plant:lau', hearts: 1, lent: false }, { id: 'ot', hearts: 1, lent: false }, { id: 'sen', hearts: 1, lent: false }] })
  expect(names('[data-further] button')).toEqual(['plant:lau', 'ot'])
  expect(names('[data-others] button')).toEqual(['sen'])
  expect([...host.querySelectorAll('[data-ahead]')].map((tag) => tag.textContent)).toEqual([copyFor.vi.house.stronger(10), copyFor.vi.house.stronger(5)])
  expect(one('[data-further] p').textContent).toBe(copyFor.vi.house.furtherNote(5))
  await set({ level: 1, mates: [{ id: 'ot', hearts: 1, lent: true }] })
  expect(one('[data-further]')).toBeNull()
  expect(names('[data-others] button')).toEqual(['ot'])
})

it('a black shape tells where to find the friend and runs there; Back returns to the tray', async () => {
  await show({ panel: 'friends', mine: openHearts(emptyFriends()) })
  for (const [id, place] of [['ghost:phong', 'nghia-trang'], ['animal:cuu', 'safari'], ['plant:chuoi', 'park']]) {
    await act(async () => one(`[data-missing="${id}"]`).click())
    await act(async () => one('[data-way]').click())
    expect(on.onGo).toHaveBeenLastCalledWith(place, id)
    await act(async () => one('.sheet-back').click())
    expect(one('[data-best]')).toBeTruthy()
  }
  expect(on.onPick).not.toHaveBeenCalled()
})

it('asks for a friend before it offers Start', async () => {
  await show()
  await set({ needs: true, placed: [] })
  expect(one('[data-start]')).toBeNull()
  // The button that always opens the friends glows; nothing else has to be learned.
  expect(names('[data-focus]')).toHaveLength(1)
  await act(async () => one('[data-open="friends"][data-focus]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('friends')
  await set({ needs: true, placed: [], carrying: 'ot', act: 'put' })
  expect(one('[data-focus]')).toBeNull()
  // Where to put them is up to the player: not a word, not a glow.
  expect(host.querySelector('.house-say, .house-tip')).toBeNull()
  await set({ needs: true, placed: [], carrying: 'ot', act: 'put', room: true })
  expect(one('[data-focus]')).toBeNull()
  await set({})
  expect(one('[data-focus]')).toBeNull()
  expect(one('[data-start]')).toBeTruthy()
})

it('reddens the edge as a place is bitten, more once one falls', async () => {
  await show()
  expect(one('.house-struck')).toBeNull()
  await set({ phase: 'wave', hit: 1 })
  expect(one('.house-struck').hasAttribute('data-through')).toBe(false)
  await set({ phase: 'wave', struck: true })
  expect(one('.house-struck').hasAttribute('data-through')).toBe(true)
})

it('tours a map in three short lines, with a way to skip it', async () => {
  await show()
  for (const beat of [1, 2, 3] as const) {
    await set({ look: 1, beat, needs: true, placed: [] })
    expect(one('.house-say').textContent).toBe(beat === 2 ? copyFor.vi.house.hold(3) : copyFor.vi.house.tour[beat === 1 ? 0 : 1])
  }
  expect(host.querySelectorAll('button')).toHaveLength(1)
  await act(async () => one('[data-skip]').click())
  expect(on.onSkip).toHaveBeenCalledTimes(1)
  // So has the film of a loss, until it has been told.
  await set({ look: 2, phase: 'wave' })
  expect(host.querySelectorAll('button')).toHaveLength(1)
  await act(async () => one('[data-skip]').click())
  expect(on.onSkip).toHaveBeenCalledTimes(2)
  await set({ look: 2, phase: 'lost' })
  expect(host.querySelector('button')).toBeNull()
})

it('leads through the first level one thing at a time, and is quiet once a level has been held', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const fresh = { stars: [] }
  await show({ door: fresh })
  expect(one('[data-start]').hasAttribute('data-focus')).toBe(true)
  await set({ phase: 'wave' })
  expect(one('[data-main]').hasAttribute('data-focus')).toBe(true)
  await called()
  expect(one('.house-say').textContent).toBe(copyFor.vi.house.fight)
  await set({ phase: 'wave', rush: 1, hit: 0 })
  expect(one('.house-say').textContent).toBe(copyFor.vi.house.rescue)
  await set({ needs: true, placed: [], mates: [{ id: 'sen', hearts: 1, lent: true }, ...calm.mates] })
  await show({ door: fresh, panel: 'friends' })
  // Whom to take is up to the player.
  expect(names('[data-pick][data-focus]')).toEqual([])
  await show()
  await set({ phase: 'wave', hit: 0 })
  expect(one('[data-focus]')).toBeNull()
  expect(one('.house-say')).toBeNull()
  vi.useRealTimers()
})

it('explains every sign and button on one page, and shows the map again when all is calm', async () => {
  await show()
  await act(async () => one('[data-help]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('help')
  await show({ panel: 'help' })
  const { steps, rings, does } = copyFor.vi.house.help
  expect([...host.querySelectorAll('.house-help li')].map((line) => line.textContent)).toEqual([...steps, ...rings, ...does])
  expect(host.querySelectorAll('.house-help svg')).toHaveLength(steps.length + rings.length + does.length)
  await act(async () => one('[data-tour]').click())
  expect(on.onTour).toHaveBeenCalledTimes(1)
  await act(async () => one('[data-demo]').click())
  expect(on.onDemo).toHaveBeenCalledTimes(1)
  await set({ phase: 'wave' })
  expect(host.querySelector('[data-tour], [data-demo]')).toBeNull()
})

it('leads to more light: the number can be pressed, no sign ever hangs under it, and the page tells every way', async () => {
  const { more } = copyFor.vi.house
  await show()
  expect(one('.house-purse').hasAttribute('data-focus')).toBe(false)
  await act(async () => one('.house-purse').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('light')
  // Nor when nothing is left.
  await set({ phase: 'wave', light: 0 })
  expect(one('.house-purse').hasAttribute('data-focus')).toBe(false)
  expect(one('.house-purse').nextElementSibling?.tagName).not.toBe('P')
  await show({ panel: 'friends' })
  await act(async () => one('[data-more]').click())
  expect(on.onPanel).toHaveBeenLastCalledWith('light')
  await show({ panel: 'light', mine: openHearts(emptyFriends()) })
  expect([...host.querySelectorAll('.house-help li')].map((line) => line.textContent)).toEqual([more.beaten(25), more.lotus, more.held(10), more.pull])
  // Whoever has a lotus is not sent to look for one.
  expect(one('[data-book]')).toBeNull()
  await set({ mates: [{ id: 'duaHau', hearts: 1, lent: true }] })
  await act(async () => one('[data-book]').click())
  await act(async () => one('[data-way]').click())
  expect(on.onGo).toHaveBeenLastCalledWith('park', 'plant:sen')
})

it('teaches step by step in the dark: one line, only the thing to do is lit, and a way out at any time', async () => {
  const { steps } = copyFor.vi.house.demo
  await show({ door: { stars: [] } })
  const scene = async (more: Partial<GuardView>, line: keyof typeof steps) => {
    await set({ ...more })
    expect(one('.house-say').textContent).toContain(steps[line])
    expect(steps[line].split(' ').length).toBeLessThanOrEqual(9)
    expect(host.querySelectorAll('.house-say')).toHaveLength(1)
    expect(host.querySelector('[data-start], [data-open="levels"], .house-tip, .house-alarm, .house-waves')).toBeNull()
    expect(one('[data-skip]')).toBeTruthy()
    const { lit } = sceneOf({ ...calm, ...more }, 0)
    if (lit && lit !== '.virtual-joystick') expect(host.querySelectorAll(lit), lit).toHaveLength(1)
    // One light: nothing else glows beside it, and all the rest stays shut in every step.
    expect(host.querySelector('[data-focus]')).toBeNull()
    expect(host.querySelector('.house-dark')).toBeTruthy()
    return lit
  }
  expect(await scene({ demo: 1, needs: true }, 'take')).toBe('[data-open="friends"]')
  expect(await scene({ demo: 2, needs: true, carrying: 'ot', act: 'put', room: true }, 'carry')).toBe('.virtual-joystick')
  expect(await scene({ demo: 2, needs: true, carrying: 'ot', act: 'put', room: true, spot: true }, 'put')).toBe('#house-act')
  expect(await scene({ demo: 3, phase: 'wave' }, 'watch')).toBeUndefined()
  expect(await scene({ demo: 4, phase: 'wave' }, 'more')).toBe('[data-open="friends"]')
  // One thing after another is read, and nothing of it is pressed.
  expect(await scene({ demo: 5, phase: 'wave', pullable: true }, 'light')).toBe('.house-purse')
  for (const line of ['back', 'place'] as const) {
    expect(one('.house-dark').hasAttribute('data-read')).toBe(true)
    await act(async () => one('[data-next]').click())
    expect(one('.house-say').textContent).toContain(steps[line])
  }
  // Once for the camera to go to the place, once to go on.
  expect(on.onNext).toHaveBeenCalledTimes(1)
  await act(async () => one('[data-next]').click())
  expect(on.onNext).toHaveBeenCalledTimes(2)
  expect(await scene({ demo: 6, phase: 'wave' }, 'near')).toBe('.virtual-joystick')
  expect(await scene({ demo: 6, phase: 'wave', spot: true }, 'swing')).toBe('#house-act')
  for (const [hit, line] of [[-1, 'crowd'], [0, 'bites']] as const) {
    expect(await scene({ demo: 7, phase: 'wave', look: 3, hit }, line)).toBeUndefined()
    expect(one('.house-dark').hasAttribute('data-watch')).toBe(true)
    expect(host.querySelector('#house-act')).toBeNull()
  }
  await act(async () => one('[data-skip]').click())
  expect(on.onReal).toHaveBeenCalledTimes(1)
})

it('only the friend that glows can be taken in the lesson', async () => {
  await show({ panel: 'friends', mine: openHearts(emptyFriends()) })
  await set({ demo: 1, needs: true })
  const free = [...document.querySelectorAll<HTMLButtonElement>('.house-tray button:not(:disabled)')]
  expect(free).toHaveLength(1)
  expect(free[0].hasAttribute('data-focus')).toBe(true)
  expect(document.querySelector('[data-book]')).toBeNull()
})

it('lets a newcomer walk in before anything asks for attention', async () => {
  await show({ fresh: true, door: { stars: [] } })
  await set({ needs: true })
  expect(host.querySelector('button')).toBeNull()
  expect(host.textContent).toBe(copyFor.vi.house.demo.walk)
  await set({ demo: 1, needs: true })
  expect(one('[data-skip]')).toBeTruthy()
})

it('a key does all a finger can in the lesson, even after the dark closed over a pressed button', async () => {
  await show({ desktop: true, door: { stars: [] } })
  const key = () => act(async () => houseButton()!.click()), frame = () => act(async () => { await new Promise((done) => setTimeout(done, 50)) })
  await set({ demo: 1, needs: true })
  await frame()
  await key()
  expect(on.onPanel).toHaveBeenLastCalledWith('friends')
  // Put down with the mouse: the click never comes, for the button is covered by then.
  await set({ demo: 4, phase: 'wave', carrying: 'ot', act: 'put', room: true, spot: true })
  await act(async () => { one('#house-act').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })) })
  expect(on.onDo).toHaveBeenCalledTimes(1)
  await set({ demo: 5, phase: 'wave' })
  await frame()
  await key()
  await key()
  expect(on.onNext).toHaveBeenCalledTimes(2)
  await set({ demo: 6, phase: 'wave', spot: true })
  await frame()
  await key()
  expect(on.onDo).toHaveBeenCalledTimes(2)
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true })) })
  expect(on.onDo).toHaveBeenCalledTimes(3)
})

it('says why the gate lets nobody out during the lesson', async () => {
  await show({ door: { stars: [] } })
  await set({ demo: 3, phase: 'wave', shut: true })
  expect(one('.house-say').textContent).toBe(copyFor.vi.house.demo.shut)
})

it('counts down to the hole that is about to open', async () => {
  await show()
  await set({ level: 6, phase: 'wave', holes: true, opening: 2, opensIn: 4 })
  expect(one('[data-hole]').textContent).toBe(copyFor.vi.house.opening(4))
})

it('counts down to the water, and says whom it sent home', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await show()
  const { id } = levels.find(({ dam }) => dam)!
  await set({ level: id, phase: 'wave', risen: 0, risesIn: 7 })
  expect(one('[data-flood]').textContent).toBe(copyFor.vi.house.rising(7))
  await set({ level: id, phase: 'wave', risen: 1, washed: 2 })
  await act(async () => { vi.advanceTimersByTime(2700) })
  expect(one('[data-flood]')).toBeNull()
  expect(one('[data-washed]').textContent).toBe(copyFor.vi.house.washed(2))
  vi.useRealTimers()
})

it('in a room says for whom one waits, and offers the room where the levels were', async () => {
  const seat = (id: string, start: boolean) => ({ id, name: id === 'me' ? undefined : 'Mai', ready: true, start, here: true }), onRoom = vi.fn()
  const room = (mine: boolean, theirs: boolean) => ({ phase: 'play' as const, level: 1, me: 'me', seats: [seat('me', mine), seat('you', theirs)] })
  await set({ together: true, toured: true })
  await show({ room: room(false, true), onRoom })
  expect(one('.house-note').textContent).toContain('Mai')
  expect(one('[data-open="levels"]')).toBeNull()
  await press(one('[data-open="room"]'))
  expect(onRoom).toHaveBeenCalled()
  await show({ room: room(true, false), onRoom })
  expect(one('[data-start]')).toBeNull()
  expect(one('[data-wait]').textContent).toContain('Mai')
})

it('has one button beside the question mark: into a room, and out of the one that is played in', async () => {
  const seat = (id: string) => ({ id, ready: true, start: true, here: true }), onRoom = vi.fn(), onLeaveRoom = vi.fn()
  await set({ toured: true })
  await show({ room: null, onRoom, onLeaveRoom })
  await press(one('[data-room="join"]'))
  // No level: the sheet asks whether to make a room or to type a code.
  expect(onRoom).toHaveBeenCalledExactlyOnceWith()
  await set({ toured: true, together: true, phase: 'wave' })
  await show({ room: { phase: 'play', level: 1, me: 'me', seats: [seat('me'), seat('you')] }, onRoom, onLeaveRoom })
  expect(one('[data-room="join"]')).toBeNull()
  // One press by mistake throws nobody out of a fight.
  await press(one('[data-room="leave"]'))
  expect(onLeaveRoom).not.toHaveBeenCalled()
  await press(one('[data-stay]'))
  expect(one('[data-stay]')).toBeNull()
  await press(one('[data-room="leave"]'))
  await press(one('dialog [data-leave]'))
  expect(onLeaveRoom).toHaveBeenCalledOnce()
  // Without online play there is no room at all.
  await set({ toured: true })
  await show({ room: null, onRoom: undefined, onLeaveRoom })
  expect(one('[data-room]')).toBeNull()
})

it('keeps what one fights with round the big button, and the levels up under the question mark', async () => {
  const onTransform = vi.fn(), acts = () => [...one('.house-acts').querySelectorAll('button')].map((button) => Object.keys(button.dataset).join())
  await set({ toured: true, pullable: true })
  await show({})
  const before = acts()
  expect(one('[data-open="levels"]').closest('.house-acts')).toBeNull()
  expect(one('[data-transform]')).toBeNull()
  await show({ onTransform })
  // One more button for Goku, every other where it was; no word on it.
  expect(acts().filter((name) => name !== 'arc,transform')).toEqual(before)
  expect(one('[data-transform]').textContent).toBe('')
  await press(one('[data-transform]'))
  expect(onTransform).toHaveBeenCalledOnce()
  await show({ onTransform, transforming: true })
  expect((one('[data-transform]') as HTMLButtonElement).disabled).toBe(true)
})
