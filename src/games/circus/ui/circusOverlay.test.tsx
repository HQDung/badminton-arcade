// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readAppearance } from '../../../characterAppearance'
import { copyFor } from '../../../i18n'
import type { CircusOptions, CircusView, Seen } from '../rendering/circus'
import type { CircusSave } from '../save/circusSave'
import CircusOverlay, { type CircusOverlayProps } from './CircusOverlay'

let host: HTMLDivElement, root: Root, told: CircusOptions
const view = { ready: Promise.resolve(), spots: vi.fn(() => (['juggling', 'plates', 'chairs'] as const).map((id, i) => ({ id, x: i * 100, y: 200, width: 100, height: 180 }))), choose: vi.fn(), turn: vi.fn(), again: vi.fn(), home: vi.fn(), next: vi.fn(), input: vi.fn(), pause: vi.fn(), resume: vi.fn(), setMuted: vi.fn(), setSave: vi.fn(), resize: vi.fn(), step: vi.fn(), render: vi.fn(), show: null, dispose: vi.fn() }
const text = copyFor.vi, copy = text.circus
const props = (): CircusOverlayProps => ({ text, look: readAppearance(null), reduced: false, muted: false, save: { levels: {} }, onToggleAudio: vi.fn(), onPassed: vi.fn(), onClose: vi.fn(), mount: (_canvas, options) => { told = options; return view as unknown as CircusView } })
const see = (seen: Partial<Seen>) => act(async () => told.onSeen({ place: 'wings', act: null, level: null, card: false, over: false, next: false, lesson: null, spot: null, count: 0, night: 0, open: 1, recall: null, ...seen }))
const button = (name: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!
const key = (code: string, type = 'keydown', more = {}) => act(async () => { window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...more })) })
async function show(p: CircusOverlayProps) { await act(async () => root.render(<CircusOverlay {...p} />)) }

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.clearAllMocks()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('has a real button on each costume, named with its stars, and gives nothing away of what is not open', async () => {
  const p = { ...props(), save: { levels: { juggling: 2 } } as CircusSave }
  await show(p); await see({})
  expect(host.querySelectorAll('.circus-costume')).toHaveLength(3)
  button(`${copy.acts.juggling}, ${copy.stars(2)}`).click()
  button(copy.acts.plates).click()
  expect(button(copy.closed).disabled).toBe(true)
  button(copy.closed).click()
  expect(host.innerHTML).not.toContain(copy.acts.chairs)
  expect(view.choose.mock.calls).toEqual([['juggling'], ['plates']])
})

it('says whether to look or to do it, and counts the pattern out', async () => {
  await show(props()); await see({ place: 'ring', act: 'hoops', recall: { doing: false, total: 3, done: 1 } })
  const badge = () => host.querySelector('.circus-recall')!
  expect(badge().getAttribute('aria-label')).toBe(copy.watch)
  expect([...badge().querySelectorAll('b')].map((b) => [b.textContent, b.hasAttribute('data-on')])).toEqual([['1', true], ['2', false], ['3', false]])
  await see({ place: 'ring', act: 'hoops', recall: { doing: true, total: 3, done: 0 } })
  expect(badge().getAttribute('aria-label')).toBe(copy.yourTurn)
  await see({ place: 'ring', act: 'juggling' })
  expect(badge()).toBeNull()
})

it('goes back one step at a time: from the ring to the room, from the room to the street', async () => {
  const p = props()
  await show(p); await see({ place: 'ring', act: 'juggling' })
  await key('Escape')
  expect(view.home).toHaveBeenCalledTimes(1)
  expect(p.onClose).not.toHaveBeenCalled()
  await see({ place: 'between' }); await key('Escape')
  expect(p.onClose).not.toHaveBeenCalled()
  await see({ place: 'wings' }); await key('Escape')
  expect(p.onClose).toHaveBeenCalledTimes(1)
})

it('plays with keys: arrows for the hands, and held arrows for the unicycle', async () => {
  await show(props()); await see({ place: 'ring', act: 'juggling' })
  await key('ArrowLeft'); await key('ArrowLeft', 'keydown', { repeat: true }); await key('ArrowLeft', 'keyup'); await key('ArrowRight')
  expect(view.input.mock.calls).toEqual([[{ kind: 'down', x: -1 }], [{ kind: 'down', x: 1 }]])
  await key('ArrowRight', 'keyup')
  view.input.mockClear()
  await see({ place: 'ring', act: 'plates' })
  await key('KeyD'); await key('KeyD', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'move', x: 1 }], [{ kind: 'move', x: 0 }]])
})

it('pays once for a passed act and shows what it paid', async () => {
  const p = props()
  await show(p); await see({ place: 'ring', act: 'chairs' })
  await act(async () => told.onPassed('chairs', 3))
  expect(p.onPassed).toHaveBeenCalledExactlyOnceWith({ levels: { chairs: 3 } }, 20)
  expect(host.querySelector('.circus-end')).toBeNull()
  await see({ place: 'ring', act: 'chairs', level: null, card: false, over: true })
  expect(host.querySelector('.circus-xu')!.getAttribute('aria-label')).toBe(copy.earned(20))
  button(copy.goOn).click()
  expect(view.home).toHaveBeenCalledTimes(1)
  // A second time in the same visit is a replay.
  await act(async () => told.onPassed('chairs', 1))
  expect(p.onPassed).toHaveBeenLastCalledWith({ levels: { chairs: 3 } }, 5)
})

it('rests when the page is left and counts in when it is back', async () => {
  await show(props())
  window.dispatchEvent(new Event('blur'))
  expect(view.pause).toHaveBeenCalledTimes(1)
  vi.spyOn(document, 'hasFocus').mockReturnValue(true)
  window.dispatchEvent(new Event('focus'))
  expect(view.resume).toHaveBeenCalledTimes(1)
})

it('goes on at a touch when the page never heard that it was back', async () => {
  await show(props()); await see({ place: 'ring', act: 'chairs' })
  window.dispatchEvent(new Event('blur'))
  const canvas = host.querySelector('canvas')!
  await act(async () => { canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, clientX: 10 })) })
  expect(view.resume).toHaveBeenCalledTimes(1)
})

it('can always be left, even when the picture cannot be drawn', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const p = { ...props(), mount: () => { throw new Error('no WebGL') } }
  await show(p)
  expect(host.querySelector('[role=alert]')!.textContent).toBe(copy.failed)
  button(copy.leave).click()
  expect(p.onClose).toHaveBeenCalledTimes(1)
})

it('turns from rack to rack with the arrows, the arrow keys or a swipe, once there is more than one to see', async () => {
  await show(props()); await see({ night: 0, open: 1 })
  expect([button(copy.before), button(copy.after)]).toEqual([null, null])
  await see({ night: 0, open: 2 })
  button(copy.after).click()
  expect(view.turn.mock.calls).toEqual([[1]])
  await see({ night: 1, open: 2 })
  expect(button(copy.after)).toBeNull()
  await key('ArrowLeft')
  expect(view.turn).toHaveBeenLastCalledWith(-1)
  const canvas = host.querySelector('canvas')!
  canvas.getBoundingClientRect = () => ({ left: 0, width: 400 }) as DOMRect
  const point = (type: string, clientX: number) => act(async () => { canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX })) })
  await point('pointerdown', 300); await point('pointermove', 200); await point('pointerup', 200)
  expect(view.turn).toHaveBeenLastCalledWith(1)
  expect(view.turn).toHaveBeenCalledTimes(3)
})

it('levels the pole when a finger or a key lets go, and points at the hats with keys', async () => {
  await show(props()); await see({ place: 'ring', act: 'rope' })
  const canvas = host.querySelector('canvas')!
  canvas.getBoundingClientRect = () => ({ left: 0, width: 400 }) as DOMRect
  await act(async () => { for (const type of ['pointerdown', 'pointerup']) canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX: 300 })) })
  expect(view.input.mock.calls).toEqual([[{ kind: 'down', x: 0.5 }], [{ kind: 'up', x: 0.5 }]])
  view.input.mockClear()
  await key('ArrowRight'); await key('ArrowRight', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'move', x: 0.4 }], [{ kind: 'move', x: 0 }]])
  view.input.mockClear()
  await see({ place: 'ring', act: 'hats' })
  await key('ArrowLeft'); await key('Space')
  expect(view.input.mock.calls).toEqual([[{ kind: 'key', x: -1 }], [{ kind: 'key', x: 0 }]])
  view.input.mockClear()
  await see({ place: 'ring', act: 'spinning' })
  await key('ArrowRight'); await key('Space')
  expect(view.input.mock.calls).toEqual([[{ kind: 'key', x: 1 }], [{ kind: 'key', x: 0 }]])
})

it('lays the hand on the thing it points at', async () => {
  await show(props()); await see({ place: 'ring', act: 'spinning', lesson: 'here', spot: { x: 0.25, y: 0.5 } })
  const hand = host.querySelector<SVGElement>('.circus-hand')!
  expect([hand.dataset.how, hand.style.left, hand.style.top]).toEqual(['here', '25%', '50%'])
})

it('forgets a held key and levels the pole when the window is left', async () => {
  await show(props()); await see({ place: 'ring', act: 'rope' })
  await key('ArrowLeft')
  await act(async () => { window.dispatchEvent(new Event('blur')) })
  expect(view.input).toHaveBeenLastCalledWith({ kind: 'up', x: 0 })
  await key('ArrowRight')
  expect(view.input).toHaveBeenLastCalledWith({ kind: 'move', x: 0.4 })
})

it('swings and lets go on the trapeze, and never lets go by itself when the touch is taken away', async () => {
  await show(props()); await see({ place: 'ring', act: 'trapeze' })
  await key('Space'); await key('Space', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'down', x: 0 }], [{ kind: 'up', x: 0 }]])
  const canvas = host.querySelector('canvas')!
  canvas.getBoundingClientRect = () => ({ left: 0, width: 400 }) as DOMRect
  await act(async () => { for (const type of ['pointerdown', 'pointercancel']) canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX: 300 })) })
  expect(view.input).toHaveBeenLastCalledWith({ kind: 'cancel', x: 0.5 })
  await act(async () => { window.dispatchEvent(new Event('blur')) })
  expect(view.input).toHaveBeenLastCalledWith({ kind: 'cancel', x: 0 })
})

it('draws along the silks and swipes on the seesaw in all four ways, with a finger and with keys', async () => {
  await show(props()); await see({ place: 'ring', act: 'silks' })
  const canvas = host.querySelector('canvas')!
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 400, height: 800 }) as DOMRect
  await act(async () => { canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, clientX: 300, clientY: 200 })) })
  expect(view.input.mock.calls).toEqual([[{ kind: 'down', x: 0.5, y: 0.5 }]])
  view.input.mockClear()
  await key('ArrowUp'); await key('ArrowRight'); await key('ArrowUp', 'keyup'); await key('ArrowRight', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'key', x: 0, y: 1 }], [{ kind: 'key', x: 1, y: 1 }], [{ kind: 'key', x: 1, y: 0 }], [{ kind: 'key', x: 0, y: 0 }]])
  view.input.mockClear()
  await see({ place: 'ring', act: 'seesaw' })
  await key('ArrowDown'); await key('ArrowDown', 'keyup'); await key('KeyA')
  expect(view.input.mock.calls).toEqual([[{ kind: 'key', x: 0, y: -1 }], [{ kind: 'key', x: -1, y: 0 }]])
})

it('lifts the lady while something is held, and leads the water with a finger and with keys', async () => {
  await show(props()); await see({ place: 'ring', act: 'lady' })
  await key('Space'); await key('Space', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'down', x: 0 }], [{ kind: 'up', x: 0 }]])
  view.input.mockClear()
  await see({ place: 'ring', act: 'elephant' })
  await key('ArrowLeft'); await key('ArrowLeft', 'keyup')
  expect(view.input.mock.calls).toEqual([[{ kind: 'key', x: -1, y: 0 }], [{ kind: 'key', x: 0, y: 0 }]])
  await key('ArrowRight')
  await act(async () => { window.dispatchEvent(new Event('blur')) })
  expect(view.input).toHaveBeenLastCalledWith({ kind: 'key', x: 0, y: 0 })
})

it('lets go of a held way on the silks when the window is left', async () => {
  await show(props()); await see({ place: 'ring', act: 'silks' })
  await key('ArrowUp')
  await act(async () => { window.dispatchEvent(new Event('blur')) })
  expect(view.input.mock.calls).toContainEqual([{ kind: 'key', x: 0, y: 0 }])
})

it('hangs the velvet until the room behind it is ready, never a dark screen', async () => {
  let open!: () => void
  const before = view.ready
  view.ready = new Promise<void>((done) => { open = done })
  try {
    await show(props())
    const curtain = () => host.querySelector('.circus-curtain')!
    expect(curtain()).not.toBeNull()
    expect(curtain().hasAttribute('data-open')).toBe(false)
    await act(async () => open())
    expect(curtain().hasAttribute('data-open')).toBe(true)
  } finally { view.ready = before }
})

it('has a button for the next act only while it is offered', async () => {
  await show(props()); await see({ place: 'ring', act: 'juggling', level: 1 })
  expect(button(copy.next)).toBeNull()
  await see({ place: 'ring', act: 'juggling', level: 1, next: true })
  button(copy.next).click()
  expect(view.next).toHaveBeenCalledTimes(1)
})

it('keeps the next button beside again and home on the end screen', async () => {
  await show(props())
  await see({ place: 'ring', act: 'juggling', level: null, over: true, next: true })
  expect(button(copy.next)).not.toBeNull()
  button(copy.next).click()
  expect(view.next).toHaveBeenCalledTimes(1)
})
