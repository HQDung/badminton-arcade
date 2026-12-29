import { describe, expect, it } from 'vitest'
import { BoxingRoomEngine } from './boxingRoom.ts'
import type { PvpSocket } from './roomCore.ts'
import type { BoxingRoomEvent } from '../src/games/boxing/gameplay/boxingRoomProtocol.ts'

function fakeSocket(): { socket: PvpSocket; events: BoxingRoomEvent[]; close: () => void } {
  let open = true
  const events: BoxingRoomEvent[] = []
  return {
    socket: {
      isOpen: () => open,
      send: (data) => events.push(JSON.parse(data) as BoxingRoomEvent),
      close: () => { open = false },
    },
    events,
    close: () => { open = false },
  }
}

describe('BoxingRoomEngine (multiplayer /ws/boxing)', () => {
  it('creates a room, joins a second player, backfills bots, and plays to a single survivor', () => {
    const engine = new BoxingRoomEngine({ manualTicks: true })
    const host = fakeSocket()
    const guest = fakeSocket()

    engine.handleRawMessage(host.socket, JSON.stringify({ type: 'boxing_create', name: 'An', maxFighters: 4, fillBots: true }))
    const joinedHost = host.events.find((e) => e.type === 'boxing_joined')
    expect(joinedHost?.type).toBe('boxing_joined')
    const code = joinedHost && joinedHost.type === 'boxing_joined' ? joinedHost.code : ''
    expect(code).toMatch(/^[A-Z0-9]{6}$/)

    engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'boxing_join', code, name: 'Binh' }))
    expect(guest.events.some((e) => e.type === 'boxing_joined')).toBe(true)

    engine.handleRawMessage(host.socket, JSON.stringify({ type: 'boxing_start' }))
    const stateStart = [...host.events].reverse().find((e) => e.type === 'boxing_state')
    expect(stateStart && stateStart.type === 'boxing_state' && stateStart.fighters.length).toBe(4)

    // Step past 3s countdown (180 ticks), send host input, then hand off guest to bot AI on disconnect
    engine.stepRoomForTest(code, 200)
    engine.handleRawMessage(host.socket, JSON.stringify({ type: 'boxing_input', moveX: 0.5, moveZ: 0.5, punchHeld: true, dash: false }))
    engine.stepRoomForTest(code, 20)
    engine.handleRawMessage(host.socket, JSON.stringify({ type: 'boxing_input', moveX: 0.5, moveZ: 0.5, punchHeld: false, dash: false }))
    engine.handleClose(guest.socket)
    engine.stepRoomForTest(code, 60 * 140)

    const finalState = [...host.events].reverse().find((e) => e.type === 'boxing_state')
    expect(finalState && finalState.type === 'boxing_state' && finalState.phase).toBe('finished')
    expect(engine.getRoomCount()).toBe(1)

    engine.handleClose(host.socket)
    expect(engine.getRoomCount()).toBe(0)
  })
})
