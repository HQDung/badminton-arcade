import { expect, it, vi } from 'vitest'
import worker, { PvpLobbyDO } from './index'

it('forwards every upgrade to the lobby and dispatches club, PvP and Casilô separately', async () => {
  const lobby = new PvpLobbyDO()
  const env = {
    ASSETS: { fetch: vi.fn() },
    PVP_LOBBY: { idFromName: (name: string) => name, get: () => lobby },
  }
  class Endpoint extends EventTarget {
    readyState = 1
    accept() {}
    send = vi.fn()
    close() { this.dispatchEvent(new Event('close')) }
  }
  const sockets: Endpoint[] = []
  vi.stubGlobal('WebSocketPair', class {
    0 = new Endpoint()
    1 = new Endpoint()
    constructor() { sockets.push(this[1]) }
  })
  // Node's Response rejects status 101, unlike the Workers runtime.
  vi.stubGlobal('Response', class {
    status: number
    constructor(_: unknown, init: ResponseInit) { this.status = init.status! }
  })
  try {
    for (const path of ['/ws/club', '/ws', '/ws/casilo']) {
      const response = await worker.fetch(new Request(`https://example.test${path}`, {
        headers: { Upgrade: 'websocket' },
      }), env)
      expect(response.status).toBe(101)
    }
    const [club, pvp, casilo] = sockets
    club.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'club_create', name: 'Alex' }) }))
    pvp.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'create_room' }) }))
    casilo.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ v: 1, type: 'casilo_create', game: 'xi-dach' }) }))
    expect(JSON.parse(club.send.mock.calls[0][0]).type).toBe('club_joined')
    expect(JSON.parse(pvp.send.mock.calls[0][0]).type).toBe('room_created')
    expect(JSON.parse(casilo.send.mock.calls[0][0])).toMatchObject({ v: 1, type: 'casilo_joined', seat: 0, role: 'player' })
    expect(env.ASSETS.fetch).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    lobby['clubEngine'].dispose()
    lobby['engine'].dispose()
    lobby['casiloEngine'].dispose()
  }
})
