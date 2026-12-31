import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import { createPvpServer, type PvpServerHandle } from '../../server/roomManager.ts'
import { PvpClient, type WebSocketConstructor } from './client.ts'
import { isValidRoomCode4, type ServerMessage } from './protocol.ts'
import { pvpShuttlePoint, pvpTimingCue } from '../games/badminton/multiplayer/pvpScene.ts'

// Sockets are real, the clock of the game is not: it only moves when a test moves it. With the real clock a
// busy machine swung too late and the shot was judged a miss.
const realSetTimeout = globalThis.setTimeout, realClearTimeout = globalThis.clearTimeout

const WsImpl = NodeWebSocket as unknown as WebSocketConstructor

function waitForMessage<T extends ServerMessage['type']>(
  client: PvpClient,
  type: T,
  predicate?: (msg: Extract<ServerMessage, { type: T }>) => boolean,
  timeoutMs = 10_000,
): Promise<Extract<ServerMessage, { type: T }>> {
  return new Promise((resolve, reject) => {
    const timer = realSetTimeout(() => {
      unsubscribe()
      reject(new Error(`Timeout waiting for ${type}`))
    }, timeoutMs)

    const unsubscribe = client.onMessage((msg) => {
      if (msg.type !== type) return
      const typed = msg as Extract<ServerMessage, { type: T }>
      if (predicate && !predicate(typed)) return
      realClearTimeout(timer)
      unsubscribe()
      resolve(typed)
    })
  })
}

const sleep = (ms: number) => new Promise((resolve) => realSetTimeout(resolve, ms))
/** Moves the clock of the game to a moment. */
const goTo = (at: number) => vi.advanceTimersByTime(Math.max(0, at - Date.now()))

describe('1vs1 WebSocket server + client integration', () => {
  const servers: PvpServerHandle[] = []
  const clients: PvpClient[] = []

  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }) })

  afterEach(async () => {
    vi.useRealTimers()
    for (const client of clients.splice(0)) {
      client.disconnect()
    }
    for (const server of servers.splice(0)) {
      await server.close()
    }
  })

  async function setup(options?: Parameters<typeof createPvpServer>[0]) {
    const server = await createPvpServer({
      port: 0,
      host: '127.0.0.1',
      countdownMs: 0,
      firstShotFlightMs: 120,
      baseShotFlightMs: 120,
      minShotFlightMs: 100,
      networkCompensationMs: 100,
      reconnectGraceMs: 250,
      ...options,
    })
    servers.push(server)

    const makeClient = async () => {
      const client = new PvpClient({
        url: server.url,
        pingIntervalMs: 0,
        WebSocketImpl: WsImpl,
      })
      clients.push(client)
      await client.connect()
      return client
    }

    return { server, makeClient }
  }

  it('serves GET /health and measures RTT via ping/pong', async () => {
    const { server, makeClient } = await setup()
    const res = await fetch(`http://127.0.0.1:${server.port}/health`)
    expect(res.status).toBe(200)
    const body = (await res.json()) as { ok: boolean; rooms: number }
    expect(body.ok).toBe(true)
    expect(body.rooms).toBe(0)

    const client = await makeClient()
    const pong = await waitForMessage(client, 'pong')
    expect(pong.serverAt).toBeGreaterThan(0)
    const metrics = client.getMetrics()
    expect(metrics.samples).toBeGreaterThanOrEqual(1)
    expect(metrics.rttMs).not.toBeNull()
  })

  it.each(['ship', 'stadium'] as const)('plays and rematches on the host’s %s court', async (venue) => {
    const { server, makeClient } = await setup()
    const host = await makeClient()
    const guest = await makeClient()
    const intruder = await makeClient()

    const createdPromise = waitForMessage(host, 'room_created')
    host.createRoom(undefined, venue)
    const created = await createdPromise
    expect(isValidRoomCode4(created.roomCode)).toBe(true)
    expect(created.role).toBe('host')
    expect(server.getRoomCount()).toBe(1)

    const joinedPromise = waitForMessage(guest, 'room_joined')
    guest.joinRoom(created.roomCode)
    const joined = await joinedPromise
    expect(joined.role).toBe('guest')

    // 3rd player is rejected
    const fullErrPromise = waitForMessage(intruder, 'error')
    intruder.joinRoom(created.roomCode)
    const fullErr = await fullErrPromise
    expect(fullErr.code).toBe('room_full')

    // Both ready -> match_start
    const hostStartPromise = waitForMessage(host, 'match_start')
    const guestStartPromise = waitForMessage(guest, 'match_start')
    host.setReady(true)
    guest.setReady(true)
    const [hostStart, guestStart] = await Promise.all([hostStartPromise, guestStartPromise])
    expect(hostStart.firstTurn).toBe('host')
    expect(guestStart.seed).toBe(hostStart.seed)
    expect([hostStart.venue, guestStart.venue]).toEqual([venue, venue])

    // Host hits shot 1 on time
    goTo(hostStart.firstShot.contactAt)
    const shot1Promise = waitForMessage(guest, 'shot_result', (m) => m.shotId === 1)
    host.sendSwing(1, 'right')
    const shot1 = await shot1Promise
    expect(shot1.quality).toBe('perfect')
    expect(shot1.streak).toBe(1)
    expect(shot1.nextShot?.targetPlayer).toBe('guest')
    expect(shot1.nextShot?.side).toBe('right')

    // Guest hits shot 2 on time
    const shot2 = shot1.nextShot!
    goTo(shot2.contactAt)
    const shot2ResultPromise = waitForMessage(host, 'shot_result', (m) => m.shotId === 2)
    guest.sendSwing(2, 'left')
    const shot2Result = await shot2ResultPromise
    expect(shot2Result.quality).toBe('perfect')
    expect(shot2Result.streak).toBe(2)
    expect(shot2Result.nextShot?.targetPlayer).toBe('host')

    // Host lets shot 3 time out -> guest wins
    const timeoutResult = waitForMessage(host, 'shot_result', (msg) => msg.shotId === 3)
    const hostEndPromise = waitForMessage(host, 'match_end')
    const guestEndPromise = waitForMessage(guest, 'match_end')
    goTo(shot2Result.nextShot!.deadlineAt + 200)
    const [hostEnd, guestEnd] = await Promise.all([hostEndPromise, guestEndPromise])
    expect((await timeoutResult).quality).toBe('miss')
    expect(hostEnd.winner).toBe('guest')
    expect(hostEnd.reason).toBe('miss')
    expect(hostEnd.streak).toBe(2)
    expect(guestEnd).toEqual(hostEnd)

    // Both request rematch -> new match starts with alternating firstTurn
    const rematchStartPromise = waitForMessage(host, 'match_start')
    host.requestRematch()
    guest.requestRematch()
    const rematchStart = await rematchStartPromise
    expect(rematchStart.firstTurn).toBe('guest')
    expect(rematchStart.firstShot.shotId).toBe(1)
    expect(rematchStart.venue).toBe(venue)
  })

  it('handles reconnect within grace period and awards win on disconnect timeout', async () => {
    const { server, makeClient } = await setup({ reconnectGraceMs: 200, firstShotFlightMs: 500 })
    const host = await makeClient()
    const guest = await makeClient()

    const createdPromise = waitForMessage(host, 'room_created')
    host.createRoom(undefined, 'ship')
    const created = await createdPromise

    const joinedPromise = waitForMessage(guest, 'room_joined')
    guest.joinRoom(created.roomCode)
    const joined = await joinedPromise

    // Guest disconnects and reconnects before grace expires
    const guestGone = waitForMessage(host, 'room_state', (msg) => msg.players.some((player) => !player.connected))
    guest.disconnect()
    await guestGone
    vi.advanceTimersByTime(150)
    const guestReconnected = await makeClient()
    const rejoinedPromise = waitForMessage(guestReconnected, 'room_joined')
    const reconnectedState = waitForMessage(guestReconnected, 'room_state')
    guestReconnected.joinRoom(created.roomCode, joined.reconnectToken)
    const rejoined = await rejoinedPromise
    expect(rejoined.role).toBe('guest')
    expect((await reconnectedState).venue).toBe('ship')

    // Start match, then guest disconnects and does not return -> host wins by disconnect
    const startPromise = waitForMessage(host, 'match_start')
    host.setReady(true)
    guestReconnected.setReady(true)
    await startPromise

    const endPromise = waitForMessage(host, 'match_end')
    const goneAgain = waitForMessage(host, 'room_state', (msg) => msg.players.some((player) => !player.connected))
    guestReconnected.disconnect()
    await goneAgain
    vi.advanceTimersByTime(200)
    const end = await endPromise
    expect(end.winner).toBe('host')
    expect(end.reason).toBe('disconnect')

    // Host leaves -> room cleaned up
    host.leaveRoom()
    await vi.waitFor(() => expect(server.getRoomCount()).toBe(0))
  })

  it('preserves countdown, mirrored direction, contact continuity and pressure timing', async () => {
    let fakeNow = 100_000
    const { makeClient } = await setup({
      countdownMs: 5000,
      firstShotFlightMs: 2300,
      baseShotFlightMs: 1500,
      minShotFlightMs: 795,
      now: () => fakeNow,
    })
    const host = await makeClient()
    const guest = await makeClient()

    const createdP = waitForMessage(host, 'room_created')
    host.createRoom()
    const created = await createdP

    const joinedP = waitForMessage(guest, 'room_joined')
    guest.joinRoom(created.roomCode)
    await joinedP

    const startP = waitForMessage(host, 'match_start')
    host.setReady(true)
    guest.setReady(true)
    const start = await startP

    // serverStartAt is 5s in the future, first shot flight is 2300ms (matching AI)
    expect(start.serverStartAt).toBe(105_000)
    expect(start.firstShot.launchedAt).toBe(105_000)
    expect(start.firstShot.contactAt - start.firstShot.launchedAt).toBe(2300)

    // Swinging during the 5s countdown is ignored (no miss / no match_end)
    let endedDuringCountdown = false
    host.onMessage((m) => {
      if (m.type === 'match_end') endedDuringCountdown = true
    })
    fakeNow = 102_000
    host.sendSwing(1, 'left')
    await sleep(40)
    expect(endedDuringCountdown).toBe(false)

    let incoming = start.firstShot
    const returns = [
      ['host', 'right', -130], ['guest', 'left', 0],
      ['host', 'left', 130], ['guest', 'right', -130],
    ] as const
    for (let volley = 0; volley < 10; volley++) {
      const [role, side, offset] = returns[volley % returns.length]
      const hitter = role === 'host' ? host : guest
      const otherRole = role === 'host' ? 'guest' : 'host'
      const other = role === 'host' ? guest : host
      expect(incoming.targetPlayer).toBe(role)
      fakeNow = incoming.contactAt + offset
      const fromHitter = waitForMessage(hitter, 'shot_result', (msg) => msg.shotId === incoming.shotId)
      const fromOther = waitForMessage(other, 'shot_result', (msg) => msg.shotId === incoming.shotId)
      hitter.sendSwing(incoming.shotId, side)
      const [result, mirror] = await Promise.all([fromHitter, fromOther])
      expect(mirror).toEqual(result)
      expect(result).toMatchObject({ hitter: role, side, quality: offset === 0 ? 'perfect' : 'good', streak: volley + 1 })
      const outgoing = result.nextShot!
      expect(outgoing).toMatchObject({ targetPlayer: otherRole, launchedAt: fakeNow })
      expect(outgoing.contactAt - outgoing.launchedAt).toBe(Math.max(795, Math.round(1500 * 0.93 ** (volley + 1))))
      const hostEnd = pvpShuttlePoint(outgoing, 'host', outgoing.contactAt)
      const from = outgoing.from!
      const netAt = fakeNow + (outgoing.contactAt - fakeNow) * (-from.z / (hostEnd.z - from.z))
      const hostNet = pvpShuttlePoint(outgoing, 'host', netAt)
      const guestNet = pvpShuttlePoint(outgoing, 'guest', netAt)
      expect(hostNet.y).toBeGreaterThan(1.65)
      expect(hostNet.z).toBeCloseTo(0)
      expect(guestNet.z).toBeCloseTo(0)
      expect(guestNet.x).toBeCloseTo(-hostNet.x)
      expect(guestNet.y).toBeCloseTo(hostNet.y)
      const sign = side === 'left' ? -1 : 1
      expect(pvpShuttlePoint(outgoing, role, outgoing.contactAt).x).toBeCloseTo(sign * 2.25)
      expect(pvpShuttlePoint(outgoing, otherRole, outgoing.contactAt).x).toBeCloseTo(-sign * 2.25)
      for (const viewer of ['host', 'guest'] as const) {
        expect(pvpShuttlePoint(outgoing, viewer, fakeNow)).toEqual(pvpShuttlePoint(incoming, viewer, fakeNow))
      }
      incoming = outgoing
    }

    // At streak 10 both windows narrow, including the compensation used to judge input.
    expect(incoming.perfectWindowMs).toBe(78)
    expect(incoming.deadlineAt - incoming.contactAt).toBe(263)
    for (const sign of [-1, 1]) {
      expect(pvpTimingCue(incoming, 'host', incoming.contactAt + sign * 78)).toBe('precise')
      expect(pvpTimingCue(incoming, 'host', incoming.contactAt + sign * 79)).toBe('open')
      expect(pvpTimingCue(incoming, 'host', incoming.contactAt + sign * 263)).toBe('open')
      expect(pvpTimingCue(incoming, 'host', incoming.contactAt + sign * 264)).toBe('closed')
    }

    // The last good millisecond still scores. A press 60 ms past the next
    // deadline loses the point as late, within the reporting grace period.
    fakeNow = incoming.deadlineAt
    const lastGood = waitForMessage(host, 'shot_result')
    host.sendSwing(incoming.shotId, 'right')
    const good = await lastGood
    expect(good.quality).toBe('good')
    const lateShot = good.nextShot!
    fakeNow = lateShot.deadlineAt + 60
    const late = waitForMessage(guest, 'shot_result', (msg) => msg.shotId === lateShot.shotId)
    guest.sendSwing(lateShot.shotId, 'left')
    expect(await late).toMatchObject({ quality: 'late', hitter: 'guest', nextShot: null, streak: 11 })
  })
})
