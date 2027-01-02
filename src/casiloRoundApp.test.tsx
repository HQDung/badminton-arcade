// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { applyXiDach, newXiDachState, shuffledXiDachDeck, type XiDachState } from './casiloXiDach'
import { copyFor } from './i18n'
import { startsWithXu } from './cityGame'
import { readCasiloRoundRecovery, saveCasiloLocalRound } from './casiloResume'

// Run the real App, sheets, table and wallet; only replace the costly 3D world.
vi.mock('./bgmPlayer', () => ({
  createBgmPlayer: () => new Proxy({}, { get: () => () => {} }),
}))
vi.mock('./court', () => ({
  mountCourt: () => new Proxy({ ready: Promise.resolve(), getPlayerPosition: () => ({ x: 0, z: 32 }), club: { getLocalPlayerPose: () => ({ x: 0, z: 32, yaw: 0 }) }, social: { receive: () => {}, perform: () => {}, pose: () => ({}), target: () => '' } }, {
    get: (target, key) => key in target ? target[key as 'ready'] : () => {},
  }),
}))
// Keep the real floor directory and nested card table; only its Babylon preview
// is replaced. This exercises the same lazy recovery path as production.
vi.mock('./casiloPreview', () => ({
  mountCasiloPreview: () => ({ show: () => {}, dispose: () => {}, rotate: () => {}, zoom: () => {}, resetView: () => {} }),
}))

const liveHand = (): XiDachState => {
  const dealt = applyXiDach(newXiDachState(), 'player', { type: 'bet', stake: 8, deck: shuffledXiDachDeck(520) })
  if (!dealt.ok) throw new Error('The test must deal an actual hand')
  return dealt.state
}
const flush = async () => {
  // Suspense retries must get their own act() turn; awaiting inside act blocks
  // those retries in React's test scheduler and can never reveal a lazy table.
  // The table can win its lazy import before the floor directory beneath it.
  // Recovery opens both, so wait for both before inspecting their controls.
  for (let attempt = 0; attempt < 800; attempt++) {
    if (document.querySelector('.casilo-table-sheet') && document.querySelector('.casilo-viewer')) return
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })
  }
  expect(document.querySelector('.casilo-table-sheet'), document.body.textContent).not.toBeNull()
  expect(document.querySelector('.casilo-viewer'), document.body.textContent).not.toBeNull()
}
const button = (label: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].filter((item) => item.textContent === label || item.getAttribute('aria-label') === label)
  expect(found.length, `Button ${label} in ${document.body.textContent}`).toBeGreaterThan(0)
  return found.at(-1)!
}
const balance = () => JSON.parse(localStorage.getItem('badminton-arcade.xu') || String(startsWithXu)) as number

describe('Casilô recovery at the application shell', () => {
  let host: HTMLDivElement
  let root: Root
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
    sessionStorage.clear()
    localStorage.clear()
    localStorage.setItem('badminton-arcade.onboarded', '1')
    // The reserve was paid before the previous document went away; this App
    // must restore its position, not charge that stake once again.
    localStorage.setItem('badminton-arcade.xu', String(startsWithXu - 8))
    saveCasiloLocalRound('xi-dach', liveHand(), { hand: 1, held: 8, participating: true })
    expect(readCasiloRoundRecovery('xi-dach'), JSON.stringify(liveHand())).not.toBeNull()
  })
  afterEach(async () => {
    await act(async () => { root.unmount() })
    host.remove()
    vi.useRealTimers()
  })

  it('reopens the committed hand and blocks table, viewer, and Menu exits', async () => {
    await act(async () => { root.render(<App />) })
    await flush()
    expect(button(copyFor.en.casilo.xiDach.close).disabled).toBe(true)
    expect(button(copyFor.en.casilo.close).disabled).toBe(true)
    expect(document.body.textContent).toContain(copyFor.en.casilo.finishRoundHint)

    const before = new Event('beforeunload', { cancelable: true })
    await act(async () => { window.dispatchEvent(before) })
    expect(before.defaultPrevented).toBe(true)
    await act(async () => { button(copyFor.en.casilo.close).click() })
    await act(async () => { button(copyFor.en.casilo.xiDach.close).click() })
    expect(document.querySelectorAll('.casilo-table-sheet')).toHaveLength(1)
    await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true })) })
    expect(document.querySelectorAll('.casilo-table-sheet')).toHaveLength(1)

    const menu = document.querySelector<HTMLButtonElement>('.game-menu-button')
    expect(menu).not.toBeNull()
    await act(async () => { menu!.click() })
    expect(document.querySelector('.menu-sheet')).toBeNull()
  })

  it('warns from the stored hand before the lazy table has mounted', async () => {
    // The world can still be loading; recovery must already own the browser warning.
    await act(async () => { root.render(<App fishingReady={new Promise<void>(() => {})} />) })
    const before = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(before)
    expect(before.defaultPrevented).toBe(true)
    await flush()
    expect(button(copyFor.en.casilo.xiDach.close).disabled).toBe(true)
  })

  it('restores exactly once on a second App and unlocks after the hand finishes', async () => {
    await act(async () => { root.render(<App />) })
    await flush()
    expect(balance()).toBe(startsWithXu - 8)
    const before = readCasiloRoundRecovery('xi-dach')
    expect(before?.mode === 'local' && before.state).toEqual(liveHand())

    await act(async () => { root.unmount() })
    root = createRoot(host)
    await act(async () => { root.render(<App />) })
    await flush()
    expect(balance()).toBe(startsWithXu - 8)
    expect(button(copyFor.en.casilo.xiDach.close).disabled).toBe(true)

    await act(async () => { button(copyFor.en.casilo.xiDach.stand).click() })
    // The dealer plays on timers of its own: wait for the end of the hand, not for a guess of how long it takes.
    for (let i = 0; i < 1000 && readCasiloRoundRecovery('xi-dach'); i++) await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)) })
    expect(readCasiloRoundRecovery('xi-dach')).toBeNull()
    expect(button(copyFor.en.casilo.xiDach.close).disabled).toBe(false)
    const final = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(final)
    expect(final.defaultPrevented).toBe(false)
    await act(async () => { button(copyFor.en.casilo.close).click() })
    expect(document.querySelector('.casilo-table-sheet')).toBeNull()
  })
})
