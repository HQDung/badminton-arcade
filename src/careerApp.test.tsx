// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { copyFor } from './i18n'
import { careerStorageKey } from './games/badminton/app/career'
import { makeSoloMatch, type SoloMatchSnapshot } from './games/badminton/gameplay/soloMatch'
import type { RallyState } from './games/badminton/gameplay/rally'

const world = vi.hoisted(() => ({
  callbacks: undefined as undefined | { onSoloFinish: (state: SoloMatchSnapshot) => void; onSoloMatch: (state: SoloMatchSnapshot) => void; onRally: (state: RallyState) => void },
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

it('records one completed Match, counts rematch separately and restores progress on reload', async () => {
  await act(async () => root.render(<App />))
  const menu = await until('.game-menu-button')
  for (let i = 0; i < 800 && !world.callbacks; i++) await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  expect(world.callbacks).toBeDefined()
  await act(async () => menu.click())
  const playTab = await until('[role="tab"]:nth-child(2)')
  await act(async () => playTab.click())
  const court = await until('[data-game="court"] .menu-game-main')
  await act(async () => court.click())
  const match = await until('[data-action="match-kiki"]')
  expect(document.body.textContent).toContain(copyFor.en.career.nextKiki)
  await act(async () => match.click())
  expect(world.starts).toHaveLength(1)
  expect(world.starts[0][0]).toBe('kiki')
  expect(world.starts[0][4]).toEqual(expect.any(Number))
  const first = makeSoloMatch(1).state
  const win = { ...first, phase: 'finished' as const, winner: 'player' as const, score: { player: 5, opponent: 2 } }
  await act(async () => { world.callbacks!.onRally(first.rally); world.callbacks!.onSoloMatch(win) })
  expect(JSON.parse(localStorage.getItem(careerStorageKey)!).kiki).toEqual({ matches: 1, wins: 1 })
  await act(async () => { world.callbacks!.onSoloFinish(win); world.callbacks!.onSoloFinish(win) })
  expect(JSON.parse(localStorage.getItem(careerStorageKey)!)).toEqual({ kiki: { matches: 1, wins: 1 }, bruno: { matches: 0, wins: 0 } })
  expect(document.body.textContent).toContain(copyFor.en.career.record(1, 1))
  const retry = await until('.result-sheet .primary')
  await act(async () => retry.click())
  expect(world.starts).toHaveLength(2)
  const second = makeSoloMatch(2).state
  const loss = { ...second, phase: 'finished' as const, winner: 'opponent' as const, score: { player: 1, opponent: 5 } }
  await act(async () => { world.callbacks!.onRally(second.rally); world.callbacks!.onSoloFinish(loss) })
  expect(JSON.parse(localStorage.getItem(careerStorageKey)!).kiki).toEqual({ matches: 2, wins: 1 })
  await act(async () => root.unmount())
  root = createRoot(host)
  await act(async () => root.render(<App />))
  expect(JSON.parse(localStorage.getItem(careerStorageKey)!).kiki).toEqual({ matches: 2, wins: 1 })
  const reopenedMenu = await until('.game-menu-button')
  await act(async () => reopenedMenu.click())
  await act(async () => (await until('[role="tab"]:nth-child(2)')).click())
  await act(async () => (await until('[data-game="court"] .menu-game-main')).click())
  expect((await until('.career-journey')).textContent).toContain(copyFor.en.career.record(2, 1))
})
