import { colorPalettes, defaults, encodeAppearance, normalizeAppearance } from '../src/characterAppearance.ts'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RaceRoomEngine } from './raceRoom.ts'
import type { PvpSocket } from './roomCore.ts'
import type { ParkStore } from './park/relationships.ts'
import type { RaceRoomEvent } from '../src/games/wheelchair-race/gameplay/raceRoomProtocol.ts'
import { inTrickZone, trickZones } from '../src/games/wheelchair-race/gameplay/raceRules.ts'
import { grandPrixPath, trackLength } from '../src/games/wheelchair-race/track/grandPrix.ts'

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

  it('publishes held steering charge and released drift boost to both seats', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    const host = createSocket(), guest = createSocket()
    try {
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_create', token: tokenFor(1) }))
      await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_join', token: tokenFor(2), code: host.joined()!.code }))
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await vi.advanceTimersByTimeAsync(3000)
      const seat = host.joined()!.seat
      let seq = 0
      for (let i = 0; i < 240; i++) {
        const cur = host.lastState()!.cars.find(c => c.id === seat)
        const steerCenter = cur ? Math.max(-0.4, Math.min(0.4, -cur.lat * 0.35 - (cur.heading ?? 0) * 1.5)) : 0
        if (i % 4 === 0) await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: host.lastState()!.round, seq: ++seq, steer: steerCenter, throttle: 1 }))
        await vi.advanceTimersByTimeAsync(50)
        const warmed = host.lastState()!.cars.find(c => c.id === seat)!
        if (i >= 90 && warmed.speed > 6 && Math.abs(warmed.lat) < 2.4) break
      }
      const initial = host.lastState()!
      const car = initial.cars.find(c => c.id === seat)!
      expect(car.speed).toBeGreaterThan(6)
      const steer = car.lat > 0 ? -0.6 : 0.6
      for (let i = 0; i < 22; i++) {
        if (i % 4 === 0) await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: initial.round, seq: ++seq, steer, throttle: 1, drift: true }))
        await vi.advanceTimersByTimeAsync(50)
        if ((host.lastState()!.cars.find(c => c.id === seat)!.carveLevel ?? 0) > 0) break
      }
      const charged = host.lastState()!.cars.find(c => c.id === seat)!
      expect(charged.carveLevel).toBeGreaterThan(0)
      expect(charged.carveSign).toBe(Math.sign(steer))
      expect(guest.lastState()!.cars.find(c => c.id === seat)!.carveLevel).toBe(charged.carveLevel)
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: initial.round, seq: ++seq, steer: 0, throttle: 1 }))
      await vi.advanceTimersByTimeAsync(50)
      const released = host.lastState()!.cars.find(c => c.id === seat)!
      expect(released.carveLevel).toBe(0)
      expect(released.driftReleaseLevel).toBe(charged.carveLevel)
      expect(released.driftReleaseTick).toBe(host.lastState()!.tick)
      expect(released.boost).toBe(true)
      expect(guest.lastState()!.cars.find(c => c.id === seat)!.driftReleaseTick).toBe(released.driftReleaseTick)
    } finally { engine.dispose() }
  })

  it('accepts tricks only from the racing seat in the current round', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    const host = createSocket(), guest = createSocket()
    try {
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_create', token: tokenFor(1) }))
      await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_join', token: tokenFor(2), code: host.joined()!.code }))
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await engine.handleRawMessage(guest.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await vi.advanceTimersByTimeAsync(3000)
      const seat = host.joined()!.seat
      let seq = 0
      for (let i = 0; i < 1600; i++) {
        const state = host.lastState()!, car = state.cars.find(c => c.id === seat)!
        if (car.jump?.active && !car.jump.gap && car.jump.elapsed <= 0.2) break
        const steer = Math.max(-0.5, Math.min(0.5, -car.lat * 0.4 - (car.heading ?? 0) * 2))
        if (i % 3 === 0) await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: state.round, seq: ++seq, steer, throttle: 1, drift: false }))
        await vi.advanceTimersByTimeAsync(50)
      }
      const before = host.lastState()!, car = before.cars.find(c => c.id === seat)!
      expect(car.jump?.active).toBe(true)
      expect(car.jump?.gap).toBe(false)
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_trick', round: before.round }))
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: before.round + 1, seq: seq + 1, steer: 0, throttle: 1, drift: true }))
      expect(host.lastState()!.cars.find(c => c.id === seat)!.trickUntil).toBe(0)
      await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: before.round, seq: ++seq, steer: 0, throttle: 1, drift: true }))
      await vi.advanceTimersByTimeAsync(50)
      const airborne = host.lastState()!.cars.find(c => c.id === seat)!
      expect(airborne.trickUntil).toBeGreaterThan(host.lastState()!.tick * 50)
      expect(guest.lastState()!.cars.find(c => c.id === seat)!.trickUntil).toBe(airborne.trickUntil)
      for (let i = 0; i < 24 && host.lastState()!.cars.find(c => c.id === seat)!.jump?.active; i++) {
        if (i % 3 === 0) await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: before.round, seq: ++seq, steer: 0, throttle: 1, drift: true }))
        await vi.advanceTimersByTimeAsync(50)
      }
      expect(host.lastState()!.cars.find(c => c.id === seat)!.jump?.active).toBe(false)
      expect(host.lastState()!.cars.find(c => c.id === seat)!.turboLevel).toBe(1)
    } finally { engine.dispose() }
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
    expect(running.cars.every(c => c.coinMask === 0 && c.coinsCollected === 0 && c.xuCount === 0)).toBe(true)
    expect(guest.lastState()?.cars).toEqual(running.cars)

    await engine.handleRawMessage(host.socket, JSON.stringify({ type: 'race_input', round: running.round, seq: 1, steer: 0.5, throttle: 1 }))
    await vi.advanceTimersByTimeAsync(100)
    expect(host.lastState()!.tick).toBeGreaterThan(0)

    engine.handleClose(guest.socket)
    expect(host.lastState()!.cars.find(c => c.id === guest.joined()!.seat)?.bot).toBe(true)

    const guestReconnect = createSocket()
    await engine.handleRawMessage(guestReconnect.socket, JSON.stringify({ type: 'race_join', token: tokenFor(2), code }))
    expect(guestReconnect.joined()?.seat).toBe(guest.joined()!.seat)
    expect(guestReconnect.lastState()?.seats[1].name).toBe('An')
    expect(guestReconnect.lastState()?.cars.find(c => c.id === guest.joined()!.seat)?.bot).toBe(false)

    await vi.advanceTimersByTimeAsync(6000 * 55)
    expect(host.lastState()?.phase).toBe('finished')
    expect(host.lastState()?.order).toHaveLength(6)
    const result = host.lastState()!.result!
    expect(result).toBeDefined()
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

  it('holds manual drift across ticks, emits hop, releases tier 2 once, and cancels cleanly on driftCancel or disconnect', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    try {
      const p1 = createSocket()
      const p2 = createSocket()
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(1) }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(2) }))
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await vi.advanceTimersByTimeAsync(3000)

      const seat1 = p1.joined()!.seat
      const myCar = () => p1.lastState()!.cars.find(c => c.id === seat1)!
      let seq = 0
      const sendInput = (steer: number, throttle: number, drift: boolean, driftCancel?: boolean) =>
        engine.handleRawMessage(p1.socket, JSON.stringify({
          type: 'race_input', round: 1, seq: ++seq, steer, throttle, brake: 0, drift,
          ...(driftCancel ? { driftCancel: true } : {}),
        }))

      // Accelerate above minimum drift speed (5 m/s) while keeping the car in the center lane.
      const keepLane = (targetLat: number) => {
        const car = myCar()
        return Math.max(-1, Math.min(1, (targetLat - car.lat) * 0.65 - (car.heading ?? 0) * 2.2))
      }
      for (let i = 0; i < 30; i++) {
        await sendInput(keepLane(-1.2), 1, false)
        await vi.advanceTimersByTimeAsync(50)
      }
      expect(myCar().speed).toBeGreaterThan(5)

      // Start manual drift with fresh press: hop first, then charge past tier 2 (>= 1.2s after hop).
      // Counter-steer slightly once sliding so the car stays inside the road and off the rumble edge.
      let sawHop = false
      let sawTier1 = false
      let sawTier2 = false
      for (let i = 0; i < 34; i++) {
        const steer = i === 0 ? 0.75 : keepLane(1.4)
        await sendInput(steer, 1, true)
        await vi.advanceTimersByTimeAsync(50)
        const car = myCar()
        if ((car.driftHop ?? 0) > 0) sawHop = true
        if (car.carveLevel === 1) sawTier1 = true
        if (car.carveLevel === 2) sawTier2 = true
      }
      expect(sawHop).toBe(true)
      expect(sawTier1).toBe(true)
      expect(sawTier2).toBe(true)

      // Also verify opponent broadcast sees player's drift state.
      expect(p2.lastState()!.cars.find(c => c.id === seat1)!.carveLevel).toBe(2)

      // Cancel drift (blur/pause path): must NOT award mini-turbo.
      const prevReleaseTick = myCar().driftReleaseTick ?? 0
      await sendInput(0, 1, false, true)
      await vi.advanceTimersByTimeAsync(100)
      expect(myCar().carve).toBe(false)
      expect(myCar().carveLevel).toBe(0)
      expect(myCar().turboLevel ?? 0).toBe(0)
      expect(myCar().boost).toBe(false)
      expect(myCar().driftReleaseTick ?? 0).toBe(prevReleaseTick)

      // Re-drift >= 1.2s after hop, then release ONCE to receive tier 2 mini-turbo.
      for (let i = 0; i < 20; i++) {
        await sendInput(keepLane(0), 1, false)
        await vi.advanceTimersByTimeAsync(50)
      }
      for (let i = 0; i < 34; i++) {
        const steer = i === 0 ? -0.75 : keepLane(0)
        await sendInput(steer, 1, true)
        await vi.advanceTimersByTimeAsync(50)
      }
      expect(myCar().carveLevel).toBe(2)
      await sendInput(0, 1, false)
      await vi.advanceTimersByTimeAsync(50)
      const releasedTick = myCar().driftReleaseTick ?? 0
      expect(releasedTick).toBeGreaterThan(prevReleaseTick)
      expect(myCar().driftReleaseLevel).toBe(2)
      expect(myCar().turboLevel).toBe(2)
      expect(myCar().boost).toBe(true)

      // Continuing to send drift=false must not re-trigger another release.
      await sendInput(0, 1, false)
      await vi.advanceTimersByTimeAsync(100)
      expect(myCar().driftReleaseTick).toBe(releasedTick)

      // Disconnect while drifting: resets drift state without awarding a new turbo.
      await sendInput(keepLane(-1.2), 1, false)
      await vi.advanceTimersByTimeAsync(50)
      for (let i = 0; i < 12; i++) {
        const steer = i === 0 ? 0.75 : keepLane(0.5)
        await sendInput(steer, 1, true)
        await vi.advanceTimersByTimeAsync(50)
      }
      engine.handleClose(p1.socket)
      await vi.advanceTimersByTimeAsync(100)
      const botified = p2.lastState()!.cars.find(c => c.id === seat1)!
      expect(botified.driftReleaseTick).toBe(releasedTick)
      expect(botified.driftHop ?? 0).toBe(0)
    } finally {
      engine.dispose()
    }
  })

  it('cancels held drift without turbo on stale input timeout (>= 750ms) and recovers on fresh input', async () => {
    vi.useFakeTimers()
    const engine = new RaceRoomEngine(createMockStore())
    try {
      const p1 = createSocket()
      const p2 = createSocket()
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(1) }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_quick_match', token: tokenFor(2) }))
      await engine.handleRawMessage(p1.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await engine.handleRawMessage(p2.socket, JSON.stringify({ type: 'race_ready', ready: true }))
      await vi.advanceTimersByTimeAsync(3000)

      const seat1 = p1.joined()!.seat
      const myCar = () => p1.lastState()!.cars.find(c => c.id === seat1)!
      let seq = 0
      const sendInput = (steer: number, throttle: number, drift: boolean) =>
        engine.handleRawMessage(p1.socket, JSON.stringify({
          type: 'race_input', round: 1, seq: ++seq, steer, throttle, brake: 0, drift,
        }))
      const keepLane = (targetLat: number) => {
        const car = myCar()
        return Math.max(-1, Math.min(1, (targetLat - car.lat) * 0.65 - (car.heading ?? 0) * 2.2))
      }

      for (let i = 0; i < 30; i++) {
        await sendInput(keepLane(0), 1, false)
        await vi.advanceTimersByTimeAsync(50)
      }
      for (let i = 0; i < 34; i++) {
        await sendInput(i === 0 ? 0.8 : keepLane(0), 1, true)
        await vi.advanceTimersByTimeAsync(50)
      }
      expect(myCar().carveLevel).toBe(2)
      const prevReleaseTick = myCar().driftReleaseTick ?? 0

      // Stop sending input for >= 800ms -> server stale timeout must CANCEL drift, NOT award turbo.
      await vi.advanceTimersByTimeAsync(900)
      expect(myCar().carve).toBe(false)
      expect(myCar().carveLevel).toBe(0)
      expect(myCar().boost).toBe(false)
      expect(myCar().turboLevel ?? 0).toBe(0)
      expect(myCar().driftReleaseTick ?? 0).toBe(prevReleaseTick)

      // Fresh input resumes cleanly and can charge/release a new drift.
      // Steer into the clear right lane (lat=+1.6) to avoid the real rock at s≈53.75m, lat=-1.2.
      for (let i = 0; i < 40; i++) {
        await sendInput(keepLane(1.6), 1, false)
        await vi.advanceTimersByTimeAsync(50)
      }
      for (let i = 0; i < 34; i++) {
        await sendInput(i === 0 ? -0.8 : keepLane(1.2), 1, true)
        await vi.advanceTimersByTimeAsync(50)
      }
      expect(myCar().carveLevel).toBe(2)
      await sendInput(0, 1, false)
      await vi.advanceTimersByTimeAsync(50)
      expect(myCar().boost).toBe(true)
      expect(myCar().driftReleaseLevel).toBe(2)
    } finally {
      engine.dispose()
    }
  })
})
