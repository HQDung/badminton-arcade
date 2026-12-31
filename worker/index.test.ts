import { expect, it, vi } from 'vitest'
import worker, { PvpLobbyDO } from './index'

it('forwards every upgrade to the lobby and dispatches park, PvP, Casilô, race and house separately', async () => {
  const fakeDb = {
    prepare: () => ({
      bind: () => ({ first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) }),
      first: async () => null, all: async () => ({ results: [] }), run: async () => ({}),
    }),
  }
  const lobby = new PvpLobbyDO(undefined, { ASSETS: { fetch: vi.fn() }, PVP_LOBBY: {} as never, FISHING_DB: fakeDb as never })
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
    for (const path of ['/ws/park', '/ws', '/ws/casilo', '/ws/race', '/ws/house']) {
      const response = await worker.fetch(new Request(`https://example.test${path}`, {
        headers: { Upgrade: 'websocket' },
      }), env)
      expect(response.status).toBe(101)
    }
    const [park, pvp, casilo, race, house] = sockets
    park.dispatchEvent(new MessageEvent('message', {
      data: JSON.stringify({ type: 'park_enter', name: 'Alex', park: { token: 'a'.repeat(64), meet: false } }),
    }))
    pvp.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'create_room' }) }))
    casilo.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ v: 1, type: 'casilo_create', game: 'xi-dach' }) }))
    race.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'race_create', token: 'a'.repeat(64) }) }))
    house.dispatchEvent(new MessageEvent('message', { data: JSON.stringify({ type: 'house_create', token: 'a'.repeat(64), mates: [], open: 1 }) }))
    await vi.waitFor(() => expect(house.send).toHaveBeenCalled())
    expect(JSON.parse(house.send.mock.calls[0][0])).toEqual({ type: 'house_error', code: 'unauthorized' })
    await vi.waitFor(() => expect(race.send).toHaveBeenCalled())
    expect(JSON.parse(race.send.mock.calls[0][0])).toEqual({ type: 'race_error', code: 'unauthorized' })
    await vi.waitFor(() => expect(park.send).toHaveBeenCalled())
    expect(JSON.parse(park.send.mock.calls[0][0]).type).toBe('club_error')
    expect(JSON.parse(pvp.send.mock.calls[0][0]).type).toBe('room_created')
    expect(JSON.parse(casilo.send.mock.calls[0][0])).toMatchObject({ v: 1, type: 'casilo_joined', seat: 0, role: 'player' })
    expect(env.ASSETS.fetch).not.toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    lobby['parkEngine']?.dispose()
    lobby['engine'].dispose()
    lobby['casiloEngine'].dispose()
    lobby['raceEngine'].dispose()
    lobby['houseEngine'].dispose()
  }
})

it('says that a file of an earlier build is gone, and never sends the page in its place to be kept', async () => {
  const page = () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=31556952, immutable' } })
  const script = new Response('export {}', { headers: { 'Content-Type': 'text/javascript' } })
  const ask = (path: string, answer: Response) => worker.fetch(new Request(`https://arcade.test${path}`), { ASSETS: { fetch: async () => answer }, PVP_LOBBY: {} as never })
  const gone = await ask('/assets/MenuSheet-old.js', page())
  expect(gone.status).toBe(404)
  expect(gone.headers.get('Cache-Control')).toBe('no-store')
  expect(await ask('/assets/MenuSheet-new.js', script)).toBe(script)
  expect((await ask('/some/place', page())).status).toBe(200)
})
