// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { HouseHandlers } from '../app/houseClient'
import type { HouseCommand, HouseRoomEvent } from '../gameplay/houseProtocol'
import { copyFor, loadCopy } from '../../../i18n'
import { backKey, roomLeftOpen } from './houseRoomNow'

let on: HouseHandlers, entry: { type: string; code?: string; resume?: string }
const sent: HouseCommand[] = [], leave = vi.fn()
vi.mock('../../../rowStage', () => ({ mountRow: () => ({ show: vi.fn(), dispose: vi.fn() }) }))
vi.mock('../app/houseClient', () => ({ keptFor: 15_000, connectHouse: (first: typeof entry, handlers: HouseHandlers) => { entry = first; on = handlers; return { send: (command: HouseCommand) => sent.push(command), leave } } }))
vi.mock('../../../cloudSave/client', () => ({ readMeta: () => ({ token: 'a'.repeat(64), profile: 'p' }), synchronize: async () => {} }))
import HouseRoomPanel from './HouseRoomPanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: Root
const calls = { onHide: vi.fn(), onRoom: vi.fn(), onLaid: vi.fn(), onState: vi.fn(), onLost: vi.fn(), onClose: vi.fn() }
const show = (more: object = {}) => act(async () => root.render(<HouseRoomPanel text={copyFor.vi} mates={[]} open={2} shown {...calls} {...more} />))
const one = (selector: string) => host.querySelector<HTMLButtonElement>(selector)!
const click = (selector: string) => act(async () => one(selector).click())
const hear = (event: Parameters<HouseHandlers['heard']>[0]) => act(async () => on.heard(event))
const seat = (id: string, more = {}) => ({ id, name: id, ready: false, start: false, here: true, ...more })
const room = (more: Partial<HouseRoomEvent> = {}): HouseRoomEvent => ({ type: 'house_room', phase: 'lobby', round: 0, level: 1, open: 2, reserved: 0, seats: [seat('me'), seat('mai')], ...more })
beforeEach(async () => {
  await loadCopy('vi')
  vi.clearAllMocks()
  sent.length = 0
  sessionStorage.clear()
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

it('makes a room, waits for a second one, and lets only the host pick a level open to them', async () => {
  await show()
  await click('[data-create]')
  expect(entry.type).toBe('house_create')
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear(room({ seats: [seat('me')] }))
  expect(host.textContent).toContain('ABC234')
  // Nobody starts alone.
  expect(one('[data-ready], footer .primary, .sheet-footer .primary')).toBeNull()
  await hear(room())
  expect([...host.querySelectorAll('.house-seats li')]).toHaveLength(4)
  // What is not open to the host is not there to pick.
  expect([...host.querySelectorAll<HTMLElement>('[data-level]')].map(({ dataset }) => dataset.level)).toEqual(['1', '2'])
  await click('[data-level="2"]')
  expect(sent).toEqual([{ type: 'house_level', level: 2 }])
  await hear(room({ seats: [seat('mai'), seat('me')] }))
  expect(host.querySelector('[data-level]')).toBeNull()
  expect(host.textContent).toContain(copyFor.vi.houseRoom.hostPicks)
})

it('goes out of sight once a level is on, hands everything on, and comes back when asked for', async () => {
  await show({ invite: { code: 'ABC234' } })
  expect(entry).toMatchObject({ type: 'house_join', code: 'ABC234' })
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear({ type: 'house_laid', round: 1, level: 1, seed: 5, people: [{ seat: 'me', mates: [] }, { seat: 'x', mates: [] }] })
  // Whoever has no name is called by their seat.
  expect(calls.onLaid.mock.calls[0][0].people[1].name).toBe(copyFor.vi.houseRoom.guest(2))
  await hear(room({ phase: 'play', round: 1 }))
  await show({ shown: false })
  expect(host.querySelector('dialog')).toBeNull()
  await hear({ type: 'house_lost', round: 1, level: 1, seed: 77 })
  expect(calls.onLost).toHaveBeenCalledWith(1, 77)
  await show({ shown: true })
  await click('[data-leave]')
  expect(calls.onClose).toHaveBeenCalledWith(false)
})

it('says why it could not come in, and tells when the room is gone in the middle of a level', async () => {
  await show({ invite: { code: 'ABC234' } })
  await hear({ type: 'house_error', code: 'full' })
  await act(async () => on.closed(false))
  expect(one('[role="alert"]').textContent).toBe(copyFor.vi.houseRoom.errors.full)
  expect(calls.onClose).not.toHaveBeenCalled()
  await click('[data-create]')
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear(room({ phase: 'play' }))
  await act(async () => on.closed(false))
  expect(calls.onClose).toHaveBeenCalledWith(true)
})

it('remembers the seat for a page loaded anew, once and not for long', async () => {
  await show({ invite: { code: 'ABC234' } })
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  window.dispatchEvent(new Event('pagehide'))
  expect(roomLeftOpen(Date.now() + 20_000)).toBeNull()
  window.dispatchEvent(new Event('pagehide'))
  expect(sessionStorage.getItem(backKey)).toBeTruthy()
  expect(roomLeftOpen()).toEqual({ code: 'ABC234', resume: 'me' })
  expect(roomLeftOpen()).toBeNull()
})

it('opens a room at once for the level one is stuck at, and asks for it only once', async () => {
  await show({ level: 12, open: 12 })
  expect(entry.type).toBe('house_create')
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  expect(sent).toEqual([{ type: 'house_level', level: 12 }])
  await hear(room({ level: 12, open: 12 }))
  expect(host.querySelectorAll('[data-level]')).toHaveLength(12)
  expect(host.textContent).toContain(copyFor.vi.door.maps[3])
})

it('keeps everybody in sight with a word until the map stands, and offers the way out', async () => {
  await show({ invite: { code: 'ABC234' } })
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear(room({ phase: 'play', level: 5 }))
  expect(calls.onRoom).toHaveBeenLastCalledWith(expect.objectContaining({ phase: 'play', level: 5 }))
  await show({ invite: { code: 'ABC234' }, arriving: true })
  expect(host.textContent).toContain(copyFor.vi.houseRoom.arriving)
  expect(host.querySelectorAll('.house-seats li')).toHaveLength(4)
  await click('[data-leave]')
  expect(calls.onClose).toHaveBeenCalledWith(false)
})

it('has a second row of seats once the first is full', async () => {
  await show({ invite: { code: 'ABC234' } })
  await hear({ type: 'house_joined', code: 'ABC234', seat: 'me' })
  await hear(room({ seats: ['me', 'a', 'b'].map((id) => seat(id)) }))
  expect(host.querySelectorAll('.house-seats li')).toHaveLength(4)
  await hear(room({ seats: ['me', 'a', 'b', 'c'].map((id) => seat(id)) }))
  expect([host.querySelectorAll('.house-seats li').length, host.querySelector<HTMLElement>('.house-stage')!.dataset.rows]).toEqual([8, '2'])
})
