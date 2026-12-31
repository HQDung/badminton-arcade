// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { copyFor } from './i18n'
import { careerStorageKey } from './games/badminton/app/career'
import { type SoloMatchSnapshot } from './games/badminton/gameplay/soloMatch'
import { makeRallyMatch, type MatchReview } from './games/badminton/gameplay/rally'
import { badmintonDailyKey, dailySeed } from './games/badminton/app/daily'
import { localDay } from './cityGame'
import type { RallyState } from './games/badminton/gameplay/rally'

const world = vi.hoisted(() => ({
  callbacks: undefined as undefined | { onSoloFinish: (state: SoloMatchSnapshot) => void; onSoloMatch: (state: SoloMatchSnapshot) => void; onRally: (state: RallyState) => void; onFinish: (review: MatchReview) => void; onEntered: () => void },
  starts: [] as unknown[][],
}))
vi.mock('./bgmPlayer', () => ({ createBgmPlayer: () => new Proxy({}, { get: () => () => {} }) }))
vi.mock('./court', () => ({
  mountCourt: (_canvas: unknown, callbacks: typeof world.callbacks) => {
    world.callbacks = callbacks
    return new Proxy({
      ready: Promise.resolve(),
      start: (...args: unknown[]) => { world.starts.push(args) },
      getPlayerPosition: () => ({ x: 0, z: 32 }),
      club: { getLocalPlayerPose: () => ({ x: 0, z: 32, yaw: 0 }) },
      social: { receive: () => {}, perform: () => {}, pose: () => ({}), target: () => '' },
    }, { get: (target, key) => key in target ? target[key as 'ready'] : () => {} })
  },
}))

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem('badminton-arcade.onboarded', '1')
  world.callbacks = undefined
  world.starts = []
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

async function until(selector: string) {
  for (let i = 0; i < 800 && !document.querySelector(selector); i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  }
  const found = document.querySelector<HTMLElement>(selector)
  expect(found, `Missing ${selector}`).not.toBeNull()
  return found!
}

it('starts a seeded daily, records once, retries and leaves other records alone', async () => {
  await act(async () => root.render(<App />))
  const menu = await until('.game-menu-button')
  for (let i = 0; i < 800 && !world.callbacks; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  await act(async () => menu.click())
  const tab = await until('[role="tab"]:nth-child(2)')
  await act(async () => tab.click())
  const court = await until('[data-game="court"] .menu-game-main')
  await act(async () => court.click())
  expect((await until('[data-action="daily"]')).textContent).toContain(copyFor.en.menu.daily(localDay(), 0, false))
  const daily = await until('[data-action="daily"]')
  await act(async () => daily.click())
  expect(world.starts[0][3]).toBe(dailySeed(localDay()))
  expect(world.starts[0][2]).toBe(false)
  const match = makeRallyMatch('kiki', { quickPlaySeed: dailySeed(localDay()) })
  const review = { ...match.review, bestStreak: 6 }
  await act(async () => { world.callbacks!.onRally(match.state); world.callbacks!.onFinish(review); world.callbacks!.onFinish(review) })
  expect(JSON.parse(localStorage.getItem(badmintonDailyKey)!)[localDay()]).toEqual({ best: 6, completed: true })
  expect(localStorage.getItem(careerStorageKey)).toBeNull()
  expect(document.body.textContent).toContain(copyFor.en.result.dailyLine(localDay(), 6, true))
  const retry = await until('.result-sheet .primary')
  await act(async () => retry.click())
  expect(world.starts[1][3]).toBe(world.starts[0][3])
  await act(async () => { world.callbacks!.onRally(match.state); world.callbacks!.onFinish({ ...review, bestStreak: 2 }) })
  expect(JSON.parse(localStorage.getItem(badmintonDailyKey)!)[localDay()].best).toBe(6)
})

it('unlocks old milestones, persists selection and applies it to the solo score; selection can be removed', async () => {
  localStorage.setItem(careerStorageKey, JSON.stringify({ kiki: { matches: 1, wins: 1 }, bruno: { matches: 1, wins: 1 } }))
  localStorage.setItem(badmintonDailyKey, JSON.stringify({ '2026-12-30': { best: 5 } }))
  await act(async () => root.render(<App />))
  const menu = await until('.game-menu-button')
  for (let i = 0; i < 800 && !world.callbacks; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  await act(async () => menu.click())
  const tab = await until('[role="tab"]:nth-child(2)')
  await act(async () => tab.click())
  const court = await until('[data-game="court"] .menu-game-main')
  await act(async () => court.click())
  expect(document.body.textContent).toContain(copyFor.en.mastery.summary(3))
  const select = await until('.mastery-choice[data-style="daily"]')
  await act(async () => select.click())
  expect(localStorage.getItem('badminton-arcade.mastery-style-v1')).toBe('daily')
  await act(async () => root.unmount())
  root = createRoot(host)
  await act(async () => root.render(<App />))
  const menu2 = await until('.game-menu-button')
  await act(async () => menu2.click())
  const tab2 = await until('[role="tab"]:nth-child(2)')
  await act(async () => tab2.click())
  const court2 = await until('[data-game="court"] .menu-game-main')
  await act(async () => court2.click())
  const selected = await until('.mastery-choice[data-style="daily"]')
  expect(selected.getAttribute('aria-pressed')).toBe('true')
  await act(async () => selected.click())
  expect(localStorage.getItem('badminton-arcade.mastery-style-v1')).toBeNull()
  await act(async () => selected.click())
  const daily = await until('[data-action="daily"]')
  await act(async () => daily.click())
  await act(async () => world.callbacks!.onEntered())
  expect((await until('.solo-score')).getAttribute('data-mastery')).toBe('daily')
})
