// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { defaults as defaultKeys } from './controls'
import FiveBoard from './FiveBoard'
import { copyFor } from './i18n'
import { countPlay, emptyFriends, openHearts, plantStep, shakePlant, waterPlant } from './friends'
import { playedEvent } from './plays'
import SkylineRound from './SkylineRound'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const played = vi.fn()
beforeEach(() => { localStorage.clear(); played.mockClear(); window.addEventListener(playedEvent, played); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove(); window.removeEventListener(playedEvent, played); vi.useRealTimers() })
const buttons = () => [...host.querySelectorAll('button')]

it('tells once when a tower is finished, not on every drop', async () => {
  vi.useFakeTimers({ now: 1_000_000 })
  await act(async () => root.render(<SkylineRound pair={null} seat={0} send={() => {}} clock={Date.now} keys={defaultKeys} />))
  const over = () => buttons().some((b) => b.textContent === copyFor.en.arcade.skyline.replay)
  for (let i = 0; i < 400 && !over(); i++) {
    await act(async () => { vi.advanceTimersByTime(263); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true })) })
    if (!over()) expect(played).not.toHaveBeenCalled()
  }
  expect(over()).toBe(true)
  expect(played).toHaveBeenCalledTimes(1)
})

it('tells once when five are in a row, and nothing when the board is left', async () => {
  const moves = [0, 15, 1, 16, 2, 17, 3, 18]
  localStorage.setItem('badminton-arcade.five.v1', JSON.stringify(moves))
  await act(async () => root.render(<FiveBoard keys={defaultKeys} />))
  await act(async () => buttons().find((b) => b.textContent === copyFor.en.arcade.five.resume)!.click())
  expect(played).not.toHaveBeenCalled()
  // The mark stands on the last stone, 18; up and right of it the row is filled.
  for (const code of ['ArrowUp', 'ArrowRight', 'Enter']) await act(async () => { host.querySelector('.five-grid')!.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true })) })
  expect(played).toHaveBeenCalledTimes(1)
})

it('tells of a finished match, race, catch and kite, never of the door', () => {
  const app = readFileSync('src/App.tsx', 'utf8'), after = (mark: string, long: number) => app.slice(app.indexOf(mark)).slice(0, long)
  expect(after('onFinish: (result) => {', 400)).toContain('tellPlayed()')
  expect(after("if (msg.type === 'match_end')", 600)).toContain('tellPlayed()')
  expect(after('if (result.aborted || result.seconds <= 0) {', 400)).toMatch(/return\s+\}\s+const autoFinish[\s\S]*?if \(!session\.modified && !shortTrial && !autoFinish\) tellPlayed\(\)/)
  expect(readFileSync('src/games/sunset-catch/ui/fishingRunEffects.ts', 'utf8')).toContain('tellPlayed()')
  expect(readFileSync('src/cityUi.tsx', 'utf8')).toMatch(/setKite\(true\); tellPlayed\(\)/)
})

it('lets a watered plant ask for what it likes after one game, and counts nothing before the first win', () => {
  const save = waterPlant(shakePlant({ ...openHearts(emptyFriends()), chapter: 2 }, 'ot'), 'ot')
  expect(plantStep(save, 'ot')).toBe('wait')
  expect(plantStep(countPlay(save), 'ot')).toBe('please')
  expect(countPlay(emptyFriends()).plays).toBe(0)
})
