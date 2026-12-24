// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFor } from '../../../i18n'
import type { Classroom } from '../rules/classroom'
import type { Museum } from '../rules/museum'
import { filmSetKey } from '../rules/show'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const stage = vi.hoisted(() => ({
  step: undefined as undefined | ((deltaMs: number) => void), fail: false, dispose: vi.fn(),
  shown: [] as string[], room: undefined as unknown,
}))
vi.mock('../stage/stage', () => ({
  mountStage: () => {
    if (stage.fail) throw new Error('WebGL unavailable')
    return { show: (build: (engine: unknown) => unknown) => { build({}) }, onFrame: (step: (deltaMs: number) => void) => { stage.step = step }, dispose: stage.dispose }
  },
}))
vi.mock('../stage/classroomSet', () => ({ buildClassroomSet: (_: unknown, state: unknown) => { stage.shown.push('classroom'); stage.room = state } }))
vi.mock('../stage/museumSet', () => ({ buildMuseumSet: (_: unknown, state: unknown) => { stage.shown.push('museum'); stage.room = state } }))
vi.mock('../stage/passages', () => ({
  passageMs: { intro: 3800, pit: 2400, end: 4000 },
  buildPassage: (_: unknown, id: string) => { stage.shown.push(id) },
}))
const { default: PhimTruong } = await import('./PhimTruong')

describe('the film set screen', () => {
  let container: HTMLDivElement
  let root: Root
  const onClose = vi.fn()
  const onReward = vi.fn()
  const onSound = vi.fn()
  const open = () => act(async () => {
    root.render(<PhimTruong text={copyFor.en} reduced={false} onReward={onReward} onSound={onSound} onClose={onClose} />)
  })
  const room = () => stage.room as Classroom
  const hall = () => stage.room as Museum
  const pad = () => container.querySelector<HTMLElement>('.film-set')!
  const point = (type: string, x = 50, y = 50, id = 1) => act(async () => {
    pad().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, clientX: x, clientY: y }))
  })
  const frame = (delta = 16) => act(async () => { stage.step!(delta) })
  const run = async (ms: number) => { for (let t = 0; t < ms; t += 100) await frame(100) }
  const key = (type: string, code: string, repeat = false) => act(async () => {
    window.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true, cancelable: true }))
  })
  const toClassroom = async () => { await open(); await run(3800) }
  const win = async () => { room().status = 'won'; await run(1100) }

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    stage.fail = false
    stage.shown.length = 0
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it('plays from the wrong door to the shared loaf, then goes back to town', async () => {
    await toClassroom()
    await win()
    expect(stage.shown).toEqual(['intro', 'classroom', 'museum'])
    expect(container.textContent).toBe('13')
    await win()
    expect(stage.shown.at(-1)).toBe('end')
    expect(onClose).not.toHaveBeenCalled()
    await run(4000)
    expect(onClose).toHaveBeenCalledTimes(1)
    await run(300)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('skips a passage with a tap, but not with the tap that opened it', async () => {
    await open()
    await frame(100)
    await point('pointerdown')
    await frame(100)
    expect(stage.shown).toEqual(['intro'])
    await point('pointerup')
    await run(400)
    await point('pointerdown')
    await frame()
    expect(stage.shown).toEqual(['intro', 'classroom'])
    // That same finger does not count as sleeping.
    await frame()
    expect(room().asleep).toBe(false)
  })

  it('drops the caught in the pit, then plays the same round again in full disguise', async () => {
    await toClassroom()
    room().disguise.layers = 0
    room().status = 'caught'
    await run(1100)
    expect(stage.shown.at(-1)).toBe('pit')
    await run(2400)
    expect(stage.shown.at(-1)).toBe('classroom')
    expect(room()).toMatchObject({ status: 'playing', disguise: { layers: 3 } })
    expect(onReward).not.toHaveBeenCalled()
  })

  it('pays once for a win, at once, and less the next time', async () => {
    await toClassroom()
    room().status = 'won'
    await frame()
    expect(onReward.mock.calls).toEqual([[20]])
    expect(JSON.parse(localStorage.getItem(filmSetKey)!)).toEqual(['classroom'])
    await frame()
    await act(async () => root.render(null))
    expect(onReward).toHaveBeenCalledTimes(1)
    await toClassroom()
    room().status = 'won'
    await frame()
    expect(onReward.mock.calls).toEqual([[20], [5]])
  })

  it('sleeps while a finger is down, and wakes when a call or another tab takes it away', async () => {
    await toClassroom()
    await point('pointerdown')
    await frame()
    expect(room().asleep).toBe(true)
    await point('pointercancel')
    await frame()
    expect(room().asleep).toBe(false)
    await point('pointerdown')
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await frame()
    expect(room().asleep).toBe(false)
  })

  it('plays with the space bar, whose repeats are not new presses', async () => {
    await toClassroom()
    await key('keydown', 'Space')
    await frame()
    expect(room().asleep).toBe(true)
    await act(async () => { window.dispatchEvent(new Event('blur')) })
    await key('keydown', 'Space', true)
    await frame()
    expect(room().asleep).toBe(false)
    await key('keyup', 'Space')
    await key('keydown', 'Space')
    await frame()
    expect(room().asleep).toBe(true)
  })

  it('strikes a pose in the museum with a swipe, a flick out of a walk, or an arrow', async () => {
    await toClassroom()
    await win()
    await point('pointerdown')
    await point('pointermove', 50, 10)
    await frame()
    expect(hall()).toMatchObject({ pose: 'up', walking: false })
    await point('pointerup')
    await key('keydown', 'Space')
    await act(async () => { await new Promise((done) => setTimeout(done, 220)) })
    await frame()
    expect(hall()).toMatchObject({ pose: null, walking: true })
    await key('keydown', 'ArrowLeft')
    await frame()
    expect(hall()).toMatchObject({ pose: 'left', walking: false })
  })

  it('closes from the button and from Escape, and takes the stage down', async () => {
    await open()
    await act(async () => { container.querySelector('button')!.click() })
    expect(onClose).toHaveBeenCalledTimes(1)
    await key('keydown', 'Escape')
    expect(onClose).toHaveBeenCalledTimes(2)
    await act(async () => root.render(null))
    expect(stage.dispose).toHaveBeenCalledTimes(1)
  })

  it('lets the space bar press the close button when that has the focus', async () => {
    await toClassroom()
    const event = new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true })
    await act(async () => { container.querySelector('button')!.dispatchEvent(event) })
    await frame()
    expect(event.defaultPrevented).toBe(false)
    expect(room().asleep).toBe(false)
  })

  it('goes back to town when the phone cannot draw it', async () => {
    stage.fail = true
    await open()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('wakes the sound with the first touch, and warns aloud', async () => {
    await open()
    await point('pointerdown')
    expect(onSound).toHaveBeenCalledWith('unlock')
    await run(3800)
    room().watch.phase = 'warn'
    room().watch.left = 500
    await frame()
    expect(onSound).toHaveBeenCalledWith('chalkStop')
  })

  it('shows numbers and pictures only, and names every button', async () => {
    await open()
    expect(container.textContent).toMatch(/^\d+$/)
    for (const button of container.querySelectorAll('button')) expect(button.getAttribute('aria-label')).toBeTruthy()
    expect(pad().getAttribute('aria-label')).toBe(copyFor.en.filmSet.game)
  })

  it('shows the hand in a round until it has been understood', async () => {
    await open()
    const hint = () => container.querySelector('.film-set-hand')?.getAttribute('data-hint')
    expect(hint()).toBeUndefined()
    await run(3800)
    expect(hint()).toBe('press')
    await point('pointerdown')
    await run(800)
    await point('pointerup')
    await frame()
    expect(hint()).toBeUndefined()
    await win()
    expect(hint()).toBe('press')
    hall().watch.phase = 'warn'
    hall().watch.left = 500
    await frame()
    expect(hint()).toBe(hall().statues[0].pose)
  })
})
