import { colorPalettes, defaults, encodeAppearance, normalizeAppearance } from '../src/characterAppearance.ts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RaceRoomEngine } from './raceRoom.ts'
import type { PvpSocket } from './roomCore.ts'
import type { ParkStore } from './park/relationships.ts'
import type { RaceRoomEvent } from '../src/games/wheelchair-race/gameplay/raceRoomProtocol.ts'

const tokenFor = (n: number) => n.toString(16).padStart(64, '0')

function createMockStore(): ParkStore {
  return {
    identify: async token => `profile-${token.slice(-2)}`,
    links: async () => [],
    change: async () => false,
  }
}

function createSocket() {
  const events: RaceRoomEvent[] = []
  let open = true
  const socket: PvpSocket = {
    isOpen: () => open,
    send: data => { events.push(JSON.parse(data) as RaceRoomEvent) },
    close: () => { open = false },
  }
  return {
    socket,
    events,
    lastState: () => [...events].reverse().find((e): e is Extract<RaceRoomEvent, { type: 'race_state' }> => e.type === 'race_state'),
    joined: () => events.find((e): e is Extract<RaceRoomEvent, { type: 'race_joined' }> => e.type === 'race_joined'),
    errors: () => events.filter((e): e is Extract<RaceRoomEvent, { type: 'race_error' }> => e.type === 'race_error').map(e => e.code),
  }
}

describe('RaceRoomEngine', () => {
  it('binds an existing-room invitation to the host, invited profile and expiry', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    try {
      const host = createSocket()
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_create', token: tokenFor(1) }))
      const code = host.joined()!.code
      expect(engine.canInvite(code, 'profile-03', 'profile-02')).toBe(false)
      const invite = engine.reserveParkMatch({ host: 'profile-01', guest: 'profile-02', room: code })!
      expect(invite.code).toBe(code)
      expect(invite.host).toBeUndefined()
      const tryJoin = async (profile: number) => {
        const guest = createSocket()
        await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_join', code, token: tokenFor(profile), ticket: invite.guest }))
        return guest
      }
      expect((await tryJoin(3)).errors()).toEqual(['unauthorized'])
      await vi.advanceTimersByTimeAsync(30_001)
      expect((await tryJoin(2)).errors()).toEqual(['unauthorized'])
      expect(host.lastState()?.seats).toHaveLength(1)
    } finally { engine.dispose() }
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('runs a 2-player race with AI fill, seat-bound input, disconnect fallback, reconnect and rematch', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    const host = createSocket()
    const guest = createSocket()

    const hostLook = encodeAppearance(normalizeAppearance({ ...defaults, original: false, topColor: colorPalettes.topColor[1][1] }))
    await engine.handleRawMessage(host.socket, JSON.stringify({
      type: 'race_create', token: tokenFor(1), name: '  Hoà  ', look: hostLook,
    }))
    const code = host.joined()!.code
    await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_join', token: tokenFor(2), code, name: 'An' }))

    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_car', pace: 'express' }))
    await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_car', pace: 'stroll' }))
    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_config', trackId: 'skySerpent', laps: 2 }))
    await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_config', trackId: 'city', laps: 3 }))
    expect(host.lastState()?.pace).toBe('express')
    expect(host.lastState()?.seats.every(s => s.pace === 'express')).toBe(true)
    expect(host.lastState()?.trackId).toBe('skySerpent')
    expect(host.lastState()?.laps).toBe(2)
    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_ready', ready: true }))
    await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_ready', ready: true }))

    expect(host.lastState()?.phase).toBe('countdown')
    await vi.advanceTimersByTimeAsync(3000)
    const running = host.lastState()!
    expect(running.phase).toBe('running')
    expect(running.cars).toHaveLength(6)
    expect(guest.lastState()?.seats).toEqual(running.seats)
    expect(running.seats).toEqual([
      expect.objectContaining({ id: host.joined()!.seat, name: 'Hoà', look: hostLook }),
      expect.objectContaining({ id: guest.joined()!.seat, name: 'An' }),
    ])
    expect(running.cars.filter(c => !c.bot)).toHaveLength(2)

    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: running.round, seq: 1, steer: 0.5 }))
    await vi.advanceTimersByTimeAsync(100)
    expect(host.lastState()!.tick).toBeGreaterThan(0)

    engine.handleClose(guest.socket)
    expect(host.lastState()!.cars.find(c => c.id === guest.joined()!.seat)?.bot).toBe(true)

    const guestReconnect = createSocket()
    await engine.handleRawMessage(guestReconnect.socket, JSON.stringify({ type: 'race_join', token: tokenFor(2), code }))
    expect(guestReconnect.joined()?.seat).toBe(guest.joined()!.seat)
    expect(guestReconnect.lastState()?.seats[1].name).toBe('An')
    expect(guestReconnect.lastState()?.cars.find(c => c.id === guest.joined()!.seat)?.bot).toBe(false)

    await vi.advanceTimersByTimeAsync(6000 * 25)
    expect(host.lastState()?.phase).toBe('finished')
    expect(host.lastState()?.order).toHaveLength(6)
    const result = host.lastState()!.result!
    expect(result.rewards[host.joined()!.seat]).toBeGreaterThan(0)
    expect(guestReconnect.lastState()?.result).toEqual(result)
    engine.handleClose(guestReconnect.socket)
    const resultReconnect = createSocket()
    await engine.handleRawMessage(resultReconnect.socket, JSON.stringify({
      type: 'race_join', token: tokenFor(2), code, resume: guestReconnect.joined()!.seat,
    }))
    expect(resultReconnect.lastState()?.result).toEqual(result)

    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_rematch' }))
    expect(host.lastState()?.phase).toBe('lobby')
    expect(host.lastState()?.result).toBeUndefined()
    expect(host.lastState()?.seats.every(s => !s.ready)).toBe(true)

    engine.dispose()
  })

  it('supports 6 players, rejects 7th player, blocks seat spoofing and enforces Park tickets', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    const sockets = Array.from({ length: 7 }, () => createSocket())

    await engine.handleRawMessage(sockets[0].socket, JSON.stringify({ type: 'race_create', token: tokenFor(1) }))
    const code = sockets[0].joined()!.code
    for (let i = 1; i < 6; i++) {
      await engine.handleRawMessage(sockets[i].socket, JSON.stringify({ type: 'race_join', token: tokenFor(i + 1), code }))
      expect(sockets[i].joined()?.code).toBe(code)
    }

    await engine.handleRawMessage(sockets[6].socket, JSON.stringify({ type: 'race_join', token: tokenFor(7), code }))
    expect(sockets[6].errors()).toContain('full')

    await engine.handleRawMessage(sockets[0].socket, JSON.stringify({
      type: 'race_input', round: 1, seq: 1, steer: 0.5, seat: 'spoofed',
    }))
    expect(sockets[0].errors()).toContain('invalid')

    expect(engine.canInvite(code, 'profile-01', 'profile-07')).toBe(false)
    const reserved = engine.reserveParkMatch({ host: 'profile-01', guest: 'profile-02' })!
    const intruder = createSocket()
    await engine.handleRawMessage(intruder.socket, JSON.stringify({
      type: 'race_join', token: tokenFor(3), code: reserved.code, ticket: reserved.host,
    }))
    expect(intruder.errors()).toContain('unauthorized')

    const host = createSocket()
    await engine.handleRawMessage(host.socket, JSON.stringify({
      type: 'race_join', token: tokenFor(1), code: reserved.code, ticket: reserved.host,
    }))
    expect(host.joined()?.code).toBe(reserved.code)

    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_leave' }))
    engine.dispose()
  })

  it('pairs quick-match players, applies push-off boost at race start, and broadcasts emotes', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    try {
      const p1 = createSocket()
      const p2 = createSocket()
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(1), name: 'Minh' }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(2), name: 'Lan' }))
      expect(p1.joined()?.code).toBe(p2.joined()?.code)

      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_emote', emote: 'wave' }))
      expect(p2.lastState()?.seats[0].emote).toBe('wave')

      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      expect(p1.lastState()?.phase).toBe('countdown')

      // Advance into the push-off window (1350..1600 ms remaining out of 3000 ms).
      await vi.advanceTimersByTimeAsync(1500)
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_push_off' }))
      await vi.advanceTimersByTimeAsync(1500)
      expect(p1.lastState()?.phase).toBe('running')
      expect(p1.lastState()?.cars.find(c => c.id === p1.joined()!.seat)?.boost).toBe(true)
    } finally {
      engine.dispose()
    }
  })
})
