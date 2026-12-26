// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyFriends, plantFriend, type FriendsSave, type ParkPlantId } from '../../../friends'
import { copyFor, loadCopy, type Locale } from '../../../i18n'
import type { Battle } from '../gameplay/battle'
import type { DoorSave } from '../save/doorSave'
import type { BattleView } from '../rendering/battleScene'
import DoorOverlay, { type DoorOverlayProps } from './DoorOverlay'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLElement, root: Root, battle: Battle | null, frames: FrameRequestCallback[], now: number, view: BattleView
const spies = () => ({ onDoor: vi.fn(), onBook: vi.fn(), onPark: vi.fn(), onClose: vi.fn(), onSound: vi.fn(), onLost: vi.fn() })
let on: ReturnType<typeof spies>
const having = (...ids: ParkPlantId[]): FriendsSave => ({ ...emptyFriends(), open: true, hearts: Object.fromEntries(ids.map((id) => [plantFriend(id), 1])) })

beforeAll(() => loadCopy('vi'))
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  battle = null
  frames = []
  now = 0
  on = spies()
  view = {
    ready: Promise.resolve(), show: (b) => { battle = b }, aim: vi.fn(), offer: vi.fn(),
    spotAt: (x, y) => y < 0.7 ? { x: x * 6 - 3, z: y * 10 - 5 } : null, spotPoint: () => ({ x: 0.2, y: 0.5 }), place: vi.fn(), dropAt: () => -1, dropPoint: () => ({ x: 0, y: 0 }), slingPoint: () => ({ x: 0.5, y: 0.75 }),
    setReduced: vi.fn(), resize: vi.fn(), dispose: vi.fn(),
  }
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => frames.push(run))
  vi.stubGlobal('cancelAnimationFrame', () => { frames = [] })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 390, height: 844 } as DOMRect)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function open(friends = emptyFriends(), door: DoorSave = { stars: [] }, more: Partial<DoorOverlayProps> & { locale?: Locale } = {}) {
  const locale = more.locale ?? 'en'
  await act(async () => root.render(<DoorOverlay text={copyFor[locale]} locale={locale} reduced={false} friends={friends} door={door} {...on} mount={() => view} {...more} />))
}
const run = (count = 1) => act(async () => {
  for (let i = 0; i < count; i++) {
    now += 50
    const due = frames
    frames = []
    due.forEach((f) => f(now))
  }
})
const get = (selector: string) => host.querySelector<HTMLButtonElement>(selector)
const click = (selector: string) => act(async () => get(selector)!.click())
const point = (type: string, x: number, y: number) => act(async () => {
  get('canvas')!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y }))
})
async function win(lamps = 3) {
  await run(3)
  Object.assign(battle!, { phase: 'won', lamps })
  await run(2)
}

describe('the screens behind the door', () => {
  it('takes a newcomer straight to level 1 with the lent melon', async () => {
    await open()
    expect(get('[data-screen="team"]')).toBeNull()
    expect(battle!.level.id).toBe(1)
    expect(battle!.team).toEqual([{ id: 'duaHau', hearts: 1 }])
  })

  it('opens only the levels that may be played', async () => {
    await open(having('ot'), { stars: [2] })
    const state = Array.from({ length: 20 }, (_, i) => !get(`[data-level="${i + 1}"]`)!.disabled)
    expect(state.map((free, i) => free ? i + 1 : 0).filter(Boolean)).toEqual([1, 2])
    await open(having('ot'), { stars: [2, 1, 3] })
    expect(get('[data-level="3"]')!.disabled).toBe(false)
    expect(get('[data-level="4"]')!.disabled).toBe(true)
  })

  it('takes only plants with a heart, and four at most', async () => {
    await open(having('ot', 'chuoi', 'sen', 'duaHau', 'sauRieng'), { stars: [1] })
    await click('[data-level="2"]')
    expect(get('[data-pick="chomChom"]')).toBeNull()
    expect(host.querySelectorAll('[data-pick][aria-pressed="true"]')).toHaveLength(4)
    const left = get('[data-pick][aria-pressed="false"]')!.dataset.pick!
    await click(`[data-pick="${left}"]`)
    expect(get(`[data-pick="${left}"]`)!.getAttribute('aria-pressed')).toBe('false')
    await click('[data-pick="ot"]')
    await click(`[data-pick="${left}"]`)
    await click('[data-go]')
    expect(battle!.team.map((t) => t.id)).toContain(left)
    expect(battle!.team.map((t) => t.id)).not.toContain('ot')
    expect(battle!.team).toHaveLength(4)
  })

  it('shoots on release and not on a cancelled or tiny pull', async () => {
    await open()
    await run(2)
    const before = [...battle!.sling]
    await point('pointerdown', 195, 640)
    await point('pointermove', 195, 740)
    await point('pointercancel', 195, 740)
    await point('pointerup', 195, 740)
    await point('pointerdown', 195, 640)
    await point('pointerup', 195, 650)
    expect(battle!.sling).toEqual(before)
    expect(battle!.shots.some((s) => s.on)).toBe(false)
    await point('pointerdown', 195, 640)
    await point('pointermove', 195, 740)
    await point('pointerup', 195, 740)
    expect(battle!.shots.filter((s) => s.on)).toHaveLength(1)
  })

  it('lets the picked seed follow the finger and plants it where it is let go', async () => {
    await open()
    await run(2)
    await click('[data-seed="duaHau"]')
    expect(view.offer).toHaveBeenLastCalledWith('duaHau')
    await point('pointerdown', 80, 420)
    expect(battle!.beds[0].on).toBe(false)
    await point('pointermove', 195, 422)
    expect(view.place).toHaveBeenLastCalledWith({ x: 0, z: 0 })
    await point('pointerup', 195, 422)
    expect(battle!.beds[0]).toMatchObject({ on: true, id: 'duaHau', x: 0, z: 0 })
    expect(view.offer).toHaveBeenLastCalledWith(null)
    expect(view.place).toHaveBeenLastCalledWith(null)
  })

  it('keeps the seed when the finger is taken away or lands on another plant', async () => {
    await open()
    await run(2)
    battle!.light = 500
    await click('[data-seed="duaHau"]')
    await point('pointerdown', 195, 422)
    await point('pointercancel', 195, 422)
    expect(battle!.beds.some((p) => p.on)).toBe(false)
    await point('pointerdown', 195, 422)
    await point('pointerup', 195, 422)
    await run(4)
    await click('[data-seed="duaHau"]')
    await point('pointerdown', 200, 424)
    await point('pointerup', 200, 424)
    expect(battle!.beds.filter((p) => p.on)).toHaveLength(1)
    expect(get('[data-seed="duaHau"]')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('stands still while the page is hidden or paused', async () => {
    await open()
    await run(4)
    let hidden = true
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    const at = battle!.time
    expect(at).toBeGreaterThan(0)
    await run(20)
    expect(battle!.time).toBe(at)
    hidden = false
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    await run(5)
    expect(battle!.time).toBe(at)
    await click('[data-resume]')
    await run(3)
    expect(battle!.time).toBeGreaterThan(at)
    expect(battle!.time).toBeLessThan(at + 0.3)
  })

  it('reports a win once', async () => {
    await open(having('ot'), { stars: [2] })
    await click('[data-level="2"]')
    await click('[data-go]')
    await win(2)
    await run(5)
    await act(async () => { get('[data-go]')!.click(); get('[data-go]')?.click() })
    expect(on.onDoor).toHaveBeenCalledTimes(1)
    expect(on.onDoor).toHaveBeenCalledWith({ stars: [2, 2] }, 15, 2)
    expect(on.onSound).toHaveBeenCalledWith('pass')
  })

  it('sends the first winner to the park', async () => {
    await open()
    await win()
    expect(get('[data-go]')!.textContent).toBe(copyFor.en.door.park)
    await click('[data-go]')
    expect(on.onPark).toHaveBeenCalledTimes(1)
  })

  it('takes nothing for a loss and tells the city, which shows what follows', async () => {
    await open()
    await run(3)
    battle!.phase = 'lost'
    await run(2)
    expect(on.onDoor).not.toHaveBeenCalled()
    expect(on.onSound).toHaveBeenCalledWith('fail')
    expect(on.onLost).toHaveBeenCalledTimes(1)
    expect(on.onLost).toHaveBeenCalledWith(1)
    expect(get('[data-screen="end"]')).toBeNull()
  })

  it('starts the lost level over when it is opened again for that', async () => {
    await open(emptyFriends(), { stars: [3, 2] }, { again: 2 })
    await run(1)
    expect(battle!.phase).toBe('play')
    expect(battle!.level.id).toBe(2)
  })

  it('says so when the scene cannot be drawn, and lets the player out', async () => {
    await open(emptyFriends(), { stars: [] }, { mount: () => { throw new Error('WebGL unavailable') } })
    expect(get('[role="alert"]')!.textContent).toContain(copyFor.en.chunk.failed)
    await click('[role="alert"] button')
    expect(on.onClose).toHaveBeenCalled()
  })

  it('lets go of the scene when it closes', async () => {
    await open()
    await act(async () => root.render(null))
    expect(view.dispose).toHaveBeenCalledTimes(1)
  })

  it('has a name for every button in both languages', async () => {
    const named = () => host.querySelectorAll('button').forEach((b) => expect((b.getAttribute('aria-label') ?? b.textContent ?? '').trim(), b.outerHTML).not.toBe(''))
    for (const locale of ['en', 'vi'] as const) {
      await act(async () => root.render(null))
      await open(having('ot', 'sen'), { stars: [1] }, { locale })
      named()
      await click('[data-level="1"]')
      named()
      expect(get('[data-go]')!.textContent).toBe(locale === 'vi' ? 'Giữ cửa' : 'Hold the door')
      await click('[data-go]')
      await run(3)
      named()
      await click('[data-pause]')
      named()
      await click('[data-resume]')
      await win()
      named()
    }
  })
})
