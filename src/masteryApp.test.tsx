// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { copyFor } from './i18n'
import { careerStorageKey } from './games/badminton/app/career'
import { type SoloMatchSnapshot } from './games/badminton/gameplay/soloMatch'
import type { MatchReview } from './games/badminton/gameplay/rally'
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

it('opens the colours of old wins, persists selection and applies it to the solo score; selection can be removed', async () => {
  localStorage.setItem(careerStorageKey, JSON.stringify({ kiki: { matches: 1, wins: 1 }, bruno: { matches: 1, wins: 1 } }))
  await act(async () => root.render(<App />))
  const menu = await until('.game-menu-button')
  for (let i = 0; i < 800 && !world.callbacks; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  await act(async () => menu.click())
  const tab = await until('[role="tab"]:nth-child(2)')
  await act(async () => tab.click())
  const court = await until('[data-game="court"] .menu-game-main')
  await act(async () => court.click())
  expect(document.body.textContent).toContain(copyFor.en.mastery.summary(3))
  const select = await until('.mastery-choice[data-style="lilac"]')
  await act(async () => select.click())
  expect(localStorage.getItem('badminton-arcade.mastery-style-v1')).toBe('lilac')
  await act(async () => root.unmount())
  root = createRoot(host)
  await act(async () => root.render(<App />))
  const menu2 = await until('.game-menu-button')
  await act(async () => menu2.click())
  const tab2 = await until('[role="tab"]:nth-child(2)')
  await act(async () => tab2.click())
  const court2 = await until('[data-game="court"] .menu-game-main')
  await act(async () => court2.click())
  const selected = await until('.mastery-choice[data-style="lilac"]')
  expect(selected.getAttribute('aria-pressed')).toBe('true')
  await act(async () => selected.click())
  expect(localStorage.getItem('badminton-arcade.mastery-style-v1')).toBeNull()
  await act(async () => selected.click())
  expect(document.querySelector('[data-action="daily"]')).toBeNull()
  const quick = await until('[data-action="quick"]')
  await act(async () => quick.click())
  await act(async () => world.callbacks!.onEntered())
  expect((await until('.solo-score')).getAttribute('data-mastery')).toBe('lilac')
})
