import { describe, expect, it, vi } from 'vitest'
import { PvpRoomEngine } from '../server/roomCore'
import { boardFor, choose, validHistory, winning } from './five'
import { land, newTower, verdict, type Pair } from './skyline'
import { defaults, mapped } from './controls'
import { readFileSync } from 'node:fs'
import spec from './assets/skyline/harbor.json'

describe('Five in a Row', () => {
  it('accepts overlines in all four directions and never wraps at the edge', () => {
    for (const step of [1, 15, 14, 16]) {
      const board = new Uint8Array(225)
      for (let i = 0; i < 6; i++) board[7 + i * step] = 1
      expect(winning(board, 7 + step * 3)).toHaveLength(6)
    }
    expect(winning(boardFor([13, 40, 14, 42, 15, 44, 16, 46, 17]), 17)).toEqual([])
  })
  it('rejects duplicate points, corrupt saves and moves after a win', () => {
    expect(validHistory([2, 3, 2])).toBe(false)
    expect(validHistory([225])).toBe(false)
    expect(validHistory([0, 15, 1, 16, 2, 17, 3, 18, 4, 19])).toBe(false)
    expect(validHistory([0, 15, 1, 16, 2, 17, 3, 18, 4])).toBe(true)
  })
  it('blocks a forced loss and takes a win first at all difficulties', () => {
    for (const difficulty of ['Easy', 'Normal', 'Hard']) {
      expect(choose([0, 61, 1, 99, 2, 35, 3], difficulty)).toBe(4)
      expect(choose([0, 15, 1, 16, 2, 17, 3, 18], difficulty)).toBe(4)
    }
  })
})
describe('skyline', () => {
  it('scores boundaries, streaks, misses and tiebreaks', () => {
    const base = newTower(),
      first = land(base, 5),
      second = land(first, 10)
    expect(second.score).toBe(42)
    expect(land(second, 60).score).toBe(52)
    expect(land(second, 60.01).lives).toBe(2)
    expect(land(second, null).combo).toBe(0)
    expect(verdict(first, land(land(base, 8), 16))).toBe('Host wins')
    expect(verdict(base, base)).toBe('Draw')
  })
  it('maps the harbor facade to the packed Forma geometry', () => {
    const data = readFileSync(new URL('./assets/skyline/harbor.glb', import.meta.url))
    const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    expect(doc.materials.map((m: { name: string }) => m.name).sort()).toEqual(
      spec.materials.map((m) => m.name).sort(),
    )
  })
  it('scopes remaps to a single activity', () => {
    const keys = { ...defaults, Skyline: { Drop: 'KeyJ' } }
    expect(mapped(keys, 'City', 'KeyJ')).toBe('KeyJ')
    expect(mapped(keys, 'Skyline', 'KeyJ')).toBe('Space')
    expect(mapped(keys, 'Skyline', 'Space')).toBe('')
  })
})
function client(engine: PvpRoomEngine) {
  const data: { state?: Pair; token?: string; pose?: { action: string }; end?: string }[] = []
  const socket = { isOpen: () => true, send: (msg: string) => data.push(JSON.parse(msg)), close: () => {} }
  return {
    socket,
    send: (m: object) => engine.handleRawMessage(socket, 'pair1:' + JSON.stringify(m)),
    data,
    current: () => data.at(-1)!.state!,
  }
}
it('relays gestures, accepts a challenge, ignores duplicate drops, resumes and finishes all 20 rounds', () => {
  vi.useFakeTimers()
  const engine = new PvpRoomEngine()
  try {
    const a = client(engine),
      b = client(engine),
      c = client(engine)
    a.send({ op: 'create', kind: 'city' })
    const code = a.current().code
    b.send({ op: 'join', code, kind: 'city' })
    a.send({ op: 'pose', x: 0, y: 0, z: 0, yaw: 0, seq: 1, action: 'Dance' })
    expect(b.data.at(-1)?.pose?.action).toBe('Dance')
    a.send({ op: 'ready' })
    b.send({ op: 'ready' })
    const start = a.current().start
    vi.advanceTimersByTime(4500)
    const move = { op: 'drop', round: 0, start, at: 1500 }
    a.send(move)
    const score = a.current().towers[0]
    a.send(move)
    expect(a.current().towers[0]).toEqual(score)
    engine.handleClose(b.socket)
    vi.advanceTimersByTime(4000)
    expect(a.current().paused).toBe(true)
    c.send({ op: 'join', code, kind: 'city', token: b.data[0].token })
    expect(c.current().round).toBe(1)
    expect(c.current().paused).toBe(false)
    vi.advanceTimersByTime(100000)
    expect(c.current().phase).toBe('result')
    expect(a.current()).toEqual(c.current())
    a.send({ op: 'city' })
    expect(c.current().phase).toBe('city')
    c.send({ op: 'leave' })
    expect(engine.getRoomCount()).toBe(0)
  } finally {
    engine.dispose()
    vi.useRealTimers()
  }
})
