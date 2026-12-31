// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { copyFor } from '../../../i18n'
import { playedEvent } from '../../../plays'
import type { FlightOptions, FlightView, Seen } from '../rendering/scene'
import { readBest } from '../save/flightSave'
import FlightOverlay, { type FlightOverlayProps } from './FlightOverlay'

let host: HTMLDivElement, root: Root, told: FlightOptions
const view = { ready: Promise.resolve(), flap: vi.fn(), again: vi.fn(), pause: vi.fn(), resume: vi.fn(), resize: vi.fn(), step: vi.fn(), dispose: vi.fn() }
const sound = { unlock: vi.fn(), dispose: vi.fn(), setMuted: vi.fn(), flap: vi.fn(), score: vi.fn(), coin: vi.fn(), end: vi.fn() }
const copy = copyFor.en.flight
const props = (best = 0): FlightOverlayProps => ({ text: copyFor.en, reduced: false, muted: false, makeSound: () => sound, best, onBest: vi.fn(), onEarnXu: vi.fn(), onClose: vi.fn(), mount: (_canvas, options) => { told = options; return view as unknown as FlightView } })
const see = (seen: Partial<Seen>) => act(async () => told.onSeen({ state: 'flying', score: 0, coins: 0, cause: null, ...seen }))
const show = (p: FlightOverlayProps) => act(async () => root.render(<FlightOverlay {...p} />))
const point = (type: string, more: PointerEventInit = {}) => act(async () => { host.querySelector('canvas')!.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse', ...more })) })
const key = (code: string, type = 'keydown') => act(async () => { window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true })) })

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('reads whatever was kept as a score, or as none', () => {
  for (const raw of [null, undefined, '', 'x', '-3', '1.5']) expect(readBest(raw)).toBe(0)
  expect(readBest('51')).toBe(51)
})

it('flaps on a press, a touch and the space bar, and asks for nothing else', async () => {
  await show(props())
  await point('pointerdown'); expect(view.flap).toHaveBeenCalledTimes(1)
  await point('pointerdown', { pointerType: 'touch', pointerId: 2 }); expect(view.flap).toHaveBeenCalledTimes(2)
  await key('Space'); expect(view.flap).toHaveBeenCalledTimes(3)
  await point('pointermove', { movementX: 40 }); await key('ArrowRight'); expect(view.flap).toHaveBeenCalledTimes(3)
  for (const { flight } of Object.values(copyFor)) expect(flight.start + flight.how).not.toMatch(/turn|drag|mouse|vuốt|hướng|rê/i)
})

it('waits when the window is left, and goes on with the next press', async () => {
  await show(props()); await see({})
  await act(async () => { window.dispatchEvent(new Event('blur')) })
  expect(view.pause).toHaveBeenCalledTimes(1)
  expect(host.textContent).toContain(copy.goOn)
  await point('pointerdown')
  expect(view.resume).toHaveBeenCalledTimes(1); expect(view.flap).toHaveBeenCalledTimes(1)
  expect(host.textContent).not.toContain(copy.goOn)
})

it('says how the round ended, keeps a better score, and counts it as played once', async () => {
  const p = props(4), played = vi.fn()
  window.addEventListener(playedEvent, played)
  await show(p); await see({ score: 5 }); await see({ state: 'over', score: 5, cause: 'rim' })
  window.removeEventListener(playedEvent, played)
  for (const words of [copy.over, copy.causes.rim, copy.best(5)]) expect(host.textContent).toContain(words)
  expect(p.onBest).toHaveBeenCalledExactlyOnceWith(5)
  expect(played).toHaveBeenCalledTimes(1)
})

it('starts again without a flap, and leaves a lower score alone', async () => {
  const p = props(9)
  await show(p); await see({ state: 'over', score: 2, cause: 'sea' })
  await act(async () => host.querySelector<HTMLButtonElement>('.flight-again')!.click())
  expect(view.again).toHaveBeenCalledTimes(1); expect(view.flap).not.toHaveBeenCalled(); expect(p.onBest).not.toHaveBeenCalled()
})

it('leaves by Escape and by both buttons', async () => {
  const p = props()
  await show(p); await key('Escape')
  await act(async () => host.querySelector<HTMLButtonElement>('.flight-close')!.click())
  await see({ state: 'over', cause: 'sea' })
  await act(async () => host.querySelector<HTMLButtonElement>('.flight-exit')!.click())
  expect(p.onClose).toHaveBeenCalledTimes(3)
})

it('is heard: each flap, each ring once, the end once, and not when sound is off', async () => {
  const p = props()
  await show(p)
  await point('pointerdown'); expect(sound.unlock).toHaveBeenCalled(); expect(sound.flap).toHaveBeenCalledTimes(1)
  await see({}); expect(sound.score).not.toHaveBeenCalled()
  await see({ score: 1 }); await see({ score: 1 }); expect(sound.score).toHaveBeenCalledExactlyOnceWith(1)
  await see({ state: 'over', score: 1, cause: 'rim' }); expect(sound.end).toHaveBeenCalledExactlyOnceWith('rim')
  await key('Space'); expect(sound.flap).toHaveBeenCalledTimes(1)
  await show({ ...p, muted: true }); expect(sound.setMuted).toHaveBeenLastCalledWith(true)
})

it('pays each coin at once and once, and a new best at the end', async () => {
  const p = props(4), paid = () => vi.mocked(p.onEarnXu).mock.calls.map(([xu]) => xu)
  await show(p); await see({ score: 2 }); expect(paid()).toEqual([])
  await see({ score: 3, coins: 1 }); await see({ score: 4, coins: 1 }); expect(paid()).toEqual([1]); expect(sound.coin).toHaveBeenCalledTimes(1)
  await see({ score: 12, coins: 5 }); expect(paid()).toEqual([1, 4])
  await see({ state: 'over', score: 12, coins: 5, cause: 'sea' }); expect(paid()).toEqual([1, 4, 5])
  expect(host.textContent).toContain(copy.xu(10)); expect(host.textContent).toContain(copy.record(5))
  await see({ state: 'ready' }); await see({ score: 3, coins: 1 }); expect(paid()).toEqual([1, 4, 5, 1])
  await see({ state: 'over', score: 3, coins: 1, cause: 'sea' }); expect(paid()).toEqual([1, 4, 5, 1]); expect(host.textContent).not.toContain(copy.record(5))
})
