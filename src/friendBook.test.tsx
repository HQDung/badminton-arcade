// @vitest-environment happy-dom
import { existsSync, readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ChapterSheet } from './ChapterSheet'
import { FriendBook } from './FriendBook'
import { friendCopyEn } from './friendCopy.en'
import { friendCopyVi } from './friendCopy.vi'
import { emptyFriends, friends, openHearts, type FriendsSave } from './friends'
import { friendPictures } from './friendPictures'
import { copyFor, loadCopy } from './i18n'
import { MenuSheet } from './MenuSheet'
import { newQuest } from './cityGame'
import { shellChrome } from './shellUi'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const onGo = vi.fn(), onClose = vi.fn()
beforeEach(async () => { await loadCopy('vi'); vi.clearAllMocks(); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })
const show = (save: FriendsSave) => act(async () => root.render(<FriendBook save={save} locale="vi" text={copyFor.vi} onGo={onGo} onClose={onClose} />))
const click = (query: string) => act(async () => host.querySelector<HTMLElement>(query)!.click())
const one: FriendsSave = { ...openHearts(emptyFriends()), hearts: { 'plant:ot': 2 }, plays: 1, watered: { 'plant:ot': 0 } }

it('has a picture for all 77 friends', () => {
  expect(friends).toHaveLength(77)
  for (const { id } of friends) expect(existsSync(friendPictures[id].replace(/^.*\/src\//, 'src/')), id).toBe(true)
})

it('hides the name and the skill of whoever is still missing', async () => {
  await show({ ...one, chapter: 5 })
  for (const { id } of friends.filter((friend) => friend.id !== 'plant:ot')) {
    // Whoever waits in a later chặng is not even listed.
    if (!host.querySelector(`[data-friend="${id}"]`)) continue
    await click(`[data-friend="${id}"]`)
    for (const { name, skill, effect } of [friendCopyVi[id], friendCopyEn[id]]) {
      const said = host.innerHTML
      expect(said.includes(`>${name}<`) || said.includes(`"${name}"`) || said.includes(`>${skill}<`) || said.includes(effect), `${id} ${name}`).toBe(false)
    }
    expect(host.textContent).toContain('? ? ?')
    await click('.sheet-back')
  }
})

it('shows the three strengths of a friend, the reached ones lit, and what comes next', async () => {
  await show(one)
  await click('[data-friend="plant:ot"]')
  const levels = [...host.querySelectorAll<HTMLElement>('[data-level]')]
  expect(levels.map((level) => level.dataset.on ?? '')).toEqual(['true', 'true', ''])
  for (const words of [friendCopyVi['plant:ot'].name, friendCopyVi['plant:ot'].skill, ...friendCopyVi['plant:ot'].levels, copyFor.vi.friends.please.ot]) expect(host.textContent).toContain(words)
})

it('gathers the friends by map, with a lock over those still shut', async () => {
  await show(openHearts(emptyFriends()))
  expect(host.textContent).toContain('0/77')
  expect(host.querySelectorAll('[data-friend]')).toHaveLength(5)
  expect([...host.querySelectorAll<HTMLElement>('[data-locked]')].map((row) => Number(row.dataset.locked))).toEqual(Array.from({ length: 15 }, (_, i) => i + 2))
  // A map past the last level there is says so, instead of naming a level nobody can play.
  expect(host.querySelector('[data-locked="7"]')!.textContent).toContain(copyFor.vi.friends.later)
  expect(host.querySelector('[data-locked="2"]')!.textContent).toContain(copyFor.vi.friends.locked(3))
  // One made before the lock stays in the book.
  await show(one)
  expect(host.textContent).toContain('1/77')
  expect(host.querySelector('[data-friend="plant:ot"]')).not.toBeNull()
  await show({ ...one, chapter: 2 })
  expect(host.querySelectorAll('[data-friend]')).toHaveLength(10)
})

it('leads the way only to the park for now', async () => {
  await show({ ...one, chapter: 16 })
  await click('[data-friend="plant:sen"]')
  await click('[data-way]')
  expect(onGo).toHaveBeenCalledWith('park', 'sen')
  await click('.sheet-back')
  await click('[data-friend="plant:acacia"]')
  expect(host.querySelector('[data-way]')).toBeNull()
  await click('.sheet-back')
  await click('[data-friend="animal:voi"]')
  expect(host.querySelector('[data-way]')).toBeNull()
  // What cannot be collected yet says so instead.
  expect(host.textContent).toContain(copyFor.vi.friends.notYet)
})

it('carries whatever it is given above the friends, as the tray beyond the gate', async () => {
  await act(async () => root.render(<FriendBook save={one} locale="vi" text={copyFor.vi} onGo={onGo} onClose={onClose} tray={<i data-tray />} />))
  expect(host.querySelector('[data-tray]')).not.toBeNull()
  expect(host.querySelector('[data-friend="plant:ot"]')).not.toBeNull()
})

it('shows who has just opened as shadows, then where to find them on the map', async () => {
  await act(async () => root.render(<ChapterSheet chapter={2} save={{ ...openHearts(emptyFriends()), chapter: 2 }} player={{ x: 0, z: 30 }} quest={newQuest('2026-12-27')} text={copyFor.vi} onGo={onGo} onClose={onClose} />))
  expect(host.textContent).toContain(copyFor.vi.friends.opened(2))
  expect(host.querySelectorAll('[data-new]')).toHaveLength(5)
  await click('[data-see]')
  const pin = host.querySelector('[data-find="park"]')!
  expect(pin.textContent).toContain('0/2')
  expect(host.querySelector('[data-place="park"]')!.getAttribute('aria-pressed')).toBe('true')
  await click('.city-atlas-go')
  expect(onGo).toHaveBeenCalledWith('park')
})

it('is nowhere to be seen before the first win', async () => {
  const city = { player: () => ({ x: 0, z: 0 }), quest: newQuest('2026-12-26'), onGo: vi.fn(), onCourt: vi.fn(), onShip: vi.fn(), onFish: vi.fn(), onArcade: vi.fn(), onBoard: vi.fn(), onCasilo: vi.fn(), stamps: { collected: [], rewarded: false } as never, onStamps: vi.fn() }
  const menu = (friendsRow?: { have: number; onOpen: () => void }) => act(async () => root.render(<MenuSheet open tabs tab="city" onTab={() => {}} onClose={() => {}} onResume={() => {}} text={copyFor.vi} city={{ ...city, friends: friendsRow }} />))
  await menu()
  expect(host.querySelector('[data-friends-entry]')).toBeNull()
  const onOpen = vi.fn()
  await menu({ have: 3, onOpen })
  expect(host.querySelector('[data-friends-entry]')!.textContent).toContain('3/77')
  await click('[data-friends-entry]')
  expect(onOpen).toHaveBeenCalledTimes(1)
  expect(readFileSync('src/App.tsx', 'utf8')).toMatch(/friends: friends\.open \?/)
})

it('lies over the sheets of the house, which stays where it was', () => {
  const chrome = shellChrome({ walking: true, overThere: true, house: true, friends: true })
  expect(chrome.overlay).toBe('friends')
  expect(chrome.requested).toContain('house')
})

it('speaks of the house and its ways in, never of lanes, straight lines or teams, and no two skills are alike', () => {
  const word = /(^|[^\p{L}])(lanes?|làn|row of|hàng zombie|cả đội|whole team|chuyến|đường thẳng|lăn thẳng|lăn ngang|mấy con liền|straight|sideways|in a row)($|[^\p{L}])/iu
  for (const copy of [friendCopyVi, friendCopyEn]) {
    for (const [id, { skill, effect, levels }] of Object.entries(copy)) expect([skill, effect, ...levels].join(' | '), id).not.toMatch(word)
    for (const key of ['skill', 'effect'] as const) expect(new Set(Object.values(copy).map((said) => said[key])).size).toBe(77)
  }
})
