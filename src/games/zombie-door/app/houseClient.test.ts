import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { connectHouse } from './houseClient'

class Line extends EventTarget {
  static OPEN = 1
  static all: Line[] = []
  readyState = 1
  said: string[] = []
  constructor(readonly url: string) { super(); Line.all.push(this) }
  send(text: string) { this.said.push(text) }
  close() { this.readyState = 3 }
  open() { this.dispatchEvent(new Event('open')) }
  hear(event: object) { this.dispatchEvent(Object.assign(new Event('message'), { data: JSON.stringify(event) })) }
  cut(code = 1006) { this.readyState = 3; this.dispatchEvent(Object.assign(new Event('close'), { code })) }
}
beforeEach(() => { vi.useFakeTimers(); Line.all = []; vi.stubGlobal('WebSocket', Line); vi.stubGlobal('location', { protocol: 'https:', host: 'play.test' }) })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const guest = { token: 'a'.repeat(64), mates: [], open: 1 }
function begin() {
  const on = { heard: vi.fn(), waiting: vi.fn(), closed: vi.fn() }, client = connectHouse({ type: 'house_create', ...guest }, on), [line] = Line.all
  line.open()
  line.hear({ type: 'house_joined', code: 'ABC123', seat: 'seat' })
  return { on, client, line }
}
it('comes back to its seat after a cut line', () => {
  const { on, line } = begin()
  expect(line.url).toBe('wss://play.test/ws/house')
  line.cut()
  expect(on.waiting).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1000)
  Line.all[1].open()
  expect(JSON.parse(Line.all[1].said[0])).toMatchObject({ type: 'house_join', code: 'ABC123', resume: 'seat' })
  expect(on.closed).not.toHaveBeenCalled()
})
it('gives up once the seat is gone, and says so once', () => {
  const { on, line } = begin()
  line.cut()
  for (let i = 0; i < 20; i++) { vi.advanceTimersByTime(1000); Line.all.at(-1)!.cut() }
  expect(on.closed).toHaveBeenCalledTimes(1)
  expect(Line.all.length).toBeLessThan(17)
})
it('does not fight over the seat with another page of the same person, nor come back once left', () => {
  const first = begin()
  first.line.cut(4001)
  expect(first.on.closed).toHaveBeenCalledWith(true)
  Line.all = []
  const second = begin()
  second.client.leave()
  second.line.cut()
  vi.advanceTimersByTime(5000)
  expect(Line.all).toHaveLength(1)
  expect(second.on.closed).not.toHaveBeenCalled()
})
it('ends when it is refused at the door', () => {
  const on = { heard: vi.fn(), waiting: vi.fn(), closed: vi.fn() }
  connectHouse({ type: 'house_join', code: 'ABC123', ...guest }, on)
  Line.all[0].open()
  Line.all[0].hear({ type: 'house_error', code: 'full' })
  expect(on.heard).toHaveBeenCalledWith({ type: 'house_error', code: 'full' })
  expect(on.closed).toHaveBeenCalledTimes(1)
})
