// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { copyFor } from '../../../i18n'
import type { Classroom } from '../rules/classroom'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const stage = vi.hoisted(() => ({
  step: undefined as undefined | ((deltaMs: number) => void), fail: false, dispose: vi.fn(), states: [] as unknown[],
}))
vi.mock('../stage/stage', () => ({
  mountStage: () => {
    if (stage.fail) throw new Error('WebGL unavailable')
    return { show: (build: (engine: unknown) => unknown) => { build({}) }, onFrame: (step: (deltaMs: number) => void) => { stage.step = step }, dispose: stage.dispose }
  },
}))
vi.mock('../stage/classroomSet', () => ({
  buildClassroomSet: (_: unknown, state: unknown) => { stage.states.push(state); return {} },
}))
const { default: PhimTruong } = await import('./PhimTruong')

describe('the film set screen', () => {
  let container: HTMLDivElement
  let root: Root
  const onClose = vi.fn()
  const open = () => act(async () => { root.render(<PhimTruong text={copyFor.en} reduced={false} onReward={vi.fn()} onClose={onClose} />) })
  const room = () => stage.states.at(-1) as Classroom
  const pad = () => container.querySelector<HTMLElement>('.film-set')!
  const point = (type: string, id = 1) => act(async () => {
    pad().dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, clientX: 50, clientY: 50 }))
  })
  const frame = (delta = 16) => act(async () => { stage.step!(delta) })
  const key = (type: string, code: string, repeat = false) => act(async () => {
    window.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true, cancelable: true }))
  })

  beforeEach(() => {
    vi.clearAllMocks()
    stage.fail = false
    stage.states.length = 0
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
  })

  it('sleeps while a finger is down, and wakes when a call or another tab takes it away', async () => {
    await open()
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
    await open()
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

  it('starts a new round 1.5 s after the last one, and waits for a new press', async () => {
    await open()
    await point('pointerdown')
    room().status = 'caught'
    await frame(100)
    for (let i = 0; i < 13; i++) await frame(100)
    expect(stage.states).toHaveLength(1)
    await frame(100)
    expect(stage.states).toHaveLength(2)
    await frame()
    expect(room()).toMatchObject({ status: 'playing', asleep: false })
  })

  it('closes once from the button and from Escape, and takes the stage down', async () => {
    await open()
    await act(async () => { container.querySelector('button')!.click() })
    expect(onClose).toHaveBeenCalledTimes(1)
    await key('keydown', 'Escape')
    expect(onClose).toHaveBeenCalledTimes(2)
    await act(async () => root.render(null))
    expect(stage.dispose).toHaveBeenCalledTimes(1)
  })

  it('goes back to town when the phone cannot draw it', async () => {
    stage.fail = true
    await open()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows numbers and pictures only, and names every button', async () => {
    await open()
    expect(container.textContent).toMatch(/^\d+$/)
    for (const button of container.querySelectorAll('button')) expect(button.getAttribute('aria-label')).toBeTruthy()
    expect(pad().getAttribute('aria-label')).toBe(copyFor.en.filmSet.game)
  })

  it('puts the helping hand away after one sleep and one waking in time', async () => {
    await open()
    expect(container.querySelector('.film-set-hand')).not.toBeNull()
    await point('pointerdown')
    for (let i = 0; i < 8; i++) await frame(100)
    await point('pointerup')
    await frame()
    expect(container.querySelector('.film-set-hand')).toBeNull()
  })
})
