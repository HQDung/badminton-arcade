import { afterEach, describe, expect, it } from 'vitest'
import { WebSocket as NodeWebSocket } from 'ws'
import { createPvpServer, type PvpServerHandle } from '../../server/roomManager.ts'
import { PvpClient, type WebSocketConstructor } from './client.ts'
import { isValidRoomCode4, type ServerMessage } from './protocol.ts'

const WsImpl = NodeWebSocket as unknown as WebSocketConstructor

function waitForMessage<T extends ServerMessage['type']>(
  client: PvpClient,
  type: T,
  predicate?: (msg: Extract<ServerMessage, { type: T }>) => boolean,
  timeoutMs = 3000,
): Promise<Extract<ServerMessage, { type: T }>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      unsubscribe()
      reject(new Error(`Timeout waiting for ${type}`))
    }, timeoutMs)

    const unsubscribe = client.onMessage((msg) => {
      if (msg.type !== type) return
      const typed = msg as Extract<ServerMessage, { type: T }>
      if (predicate && !predicate(typed)) return
      clearTimeout(timer)
      unsubscribe()
      resolve(typed)
    })
  })
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('1vs1 WebSocket server + client integration', () => {
  const servers: PvpServerHandle[] = []
  const clients: PvpClient[] = []

  afterEach(async () => {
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

  it('plays a full rally, ends on miss, and supports rematch', async () => {
    const { server, makeClient } = await setup()
    const host = await makeClient()
    const guest = await makeClient()
    const intruder = await makeClient()

    const createdPromise = waitForMessage(host, 'room_created')
    host.createRoom()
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

    // Host hits shot 1 on time
    await sleep(Math.max(0, hostStart.firstShot.contactAt - Date.now()))
    const shot1Promise = waitForMessage(guest, 'shot_result', (m) => m.shotId === 1)
    host.sendSwing(1, 'right')
    const shot1 = await shot1Promise
    expect(['perfect', 'good']).toContain(shot1.quality)
    expect(shot1.streak).toBe(1)
    expect(shot1.nextShot?.targetPlayer).toBe('guest')
    expect(shot1.nextShot?.side).toBe('right')

    // Guest hits shot 2 on time
    const shot2 = shot1.nextShot!
    await sleep(Math.max(0, shot2.contactAt - Date.now()))
    const shot2ResultPromise = waitForMessage(host, 'shot_result', (m) => m.shotId === 2)
    guest.sendSwing(2, 'left')
    const shot2Result = await shot2ResultPromise
    expect(['perfect', 'good']).toContain(shot2Result.quality)
    expect(shot2Result.streak).toBe(2)
    expect(shot2Result.nextShot?.targetPlayer).toBe('host')

    // Host lets shot 3 time out -> guest wins
    const hostEndPromise = waitForMessage(host, 'match_end')
    const guestEndPromise = waitForMessage(guest, 'match_end')
    const [hostEnd, guestEnd] = await Promise.all([hostEndPromise, guestEndPromise])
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
  })

  it('handles reconnect within grace period and awards win on disconnect timeout', async () => {
    const { server, makeClient } = await setup({ reconnectGraceMs: 200, firstShotFlightMs: 500 })
    const host = await makeClient()
    const guest = await makeClient()

    const createdPromise = waitForMessage(host, 'room_created')
    host.createRoom()
    const created = await createdPromise

    const joinedPromise = waitForMessage(guest, 'room_joined')
    guest.joinRoom(created.roomCode)
    const joined = await joinedPromise

    // Guest disconnects and reconnects before grace expires
    guest.disconnect()
    await sleep(50)
    const guestReconnected = await makeClient()
    const rejoinedPromise = waitForMessage(guestReconnected, 'room_joined')
    guestReconnected.joinRoom(created.roomCode, joined.reconnectToken)
    const rejoined = await rejoinedPromise
    expect(rejoined.role).toBe('guest')

    // Start match, then guest disconnects and does not return -> host wins by disconnect
    const startPromise = waitForMessage(host, 'match_start')
    host.setReady(true)
    guestReconnected.setReady(true)
    await startPromise

    const endPromise = waitForMessage(host, 'match_end')
    guestReconnected.disconnect()
    const end = await endPromise
    expect(end.winner).toBe('host')
    expect(end.reason).toBe('disconnect')

    // Host leaves -> room cleaned up
    host.leaveRoom()
    await sleep(30)
    expect(server.getRoomCount()).toBe(0)
  })

  it('enforces 5s countdown without early miss and accelerates flight time with streak like AI', async () => {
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

    // Hit shot 1 on time -> shot 2 flight = round(1500 * 0.93^1) = 1395ms
    fakeNow = start.firstShot.contactAt
    const shot1P = waitForMessage(host, 'shot_result', (m) => m.shotId === 1)
    host.sendSwing(1, 'right')
    const shot1 = await shot1P
    expect(shot1.quality).toBe('perfect')
    expect(shot1.nextShot).not.toBeNull()
    const flight2 = shot1.nextShot!.contactAt - shot1.nextShot!.launchedAt
    expect(flight2).toBe(Math.round(1500 * 0.93))

    // Hit shot 2 on time -> shot 3 flight = round(1500 * 0.93^2) = 1297ms (faster than shot 2)
    fakeNow = shot1.nextShot!.contactAt
    const shot2P = waitForMessage(host, 'shot_result', (m) => m.shotId === 2)
    guest.sendSwing(2, 'left')
    const shot2 = await shot2P
    expect(shot2.quality).toBe('perfect')
    const flight3 = shot2.nextShot!.contactAt - shot2.nextShot!.launchedAt
    expect(flight3).toBe(Math.round(1500 * 0.93 * 0.93))
    expect(flight3).toBeLessThan(flight2)
  })
})
