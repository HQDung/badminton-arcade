import { RaceRoomEngine } from '../server/raceRoom.ts'
import { raceRoomPath } from '../src/games/wheelchair-race/gameplay/raceRoomProtocol.ts'
import { BoxingRoomEngine } from '../server/boxingRoom.ts'
import { boxingRoomPath } from '../src/games/boxing/gameplay/boxingRoomProtocol.ts'
import { HouseRoomEngine } from '../server/houseRoom.ts'
import { houseRoomPath } from '../src/games/zombie-door/gameplay/houseProtocol.ts'
import { ParkSocial } from '../server/park/social.ts'
import { parkPersistence } from '../server/park/persistence.ts'
import { handleArcadeCloud } from './arcadeCloud.ts'
import { CasiloRoomEngine } from '../server/casiloCore.ts'
import { PvpRoomEngine, type PvpSocket } from '../server/roomCore.ts'
import { ClubRoomEngine } from '../server/clubCore.ts'
import { handleFishingCloudRequest, type D1Database } from './fishingCloud.ts'

type CfWebSocket = WebSocket & {
  accept(): void
}

type CfWebSocketPair = {
  0: CfWebSocket
  1: CfWebSocket
}

type DurableObjectStub = {
  fetch(request: Request): Promise<Response>
}

type DurableObjectNamespace = {
  idFromName(name: string): unknown
  get(id: unknown): DurableObjectStub
}

type AssetFetcher = {
  fetch(request: Request): Promise<Response>
}

export type WorkerEnv = {
  ASSETS: AssetFetcher
  PVP_LOBBY: DurableObjectNamespace
  FISHING_DB?: D1Database
  ALLOWED_ORIGINS?: string
}

declare const WebSocketPair: {
  new (): CfWebSocketPair
}

function wrapCfSocket(ws: CfWebSocket): PvpSocket {
  return {
    isOpen: () => ws.readyState === 1,
    send: (data: string) => ws.send(data),
    close: (code?: number, reason?: string) => ws.close(code, reason),
  }
}

export class PvpLobbyDO {
  private readonly engine = new PvpRoomEngine()
  private readonly parkEngine: ClubRoomEngine | undefined
  private readonly raceEngine: RaceRoomEngine
  private readonly houseEngine: HouseRoomEngine
  constructor(_state?: unknown, env?: WorkerEnv) {
    const storage = env?.FISHING_DB ? parkPersistence(env.FISHING_DB) : undefined
    this.raceEngine = new RaceRoomEngine(storage)
    this.houseEngine = new HouseRoomEngine(storage)
    if (storage) this.parkEngine = new ClubRoomEngine(new ParkSocial(storage, {
      badminton: () => this.engine.reserveParkMatch(), race: profiles => this.raceEngine.reserveParkMatch(profiles),
      house: profiles => this.houseEngine.reserveParkMatch(profiles),
    }, {
      race: (code, host, guest) => this.raceEngine.canInvite(code, host, guest),
      house: (code, host, guest) => this.houseEngine.canInvite(code, host, guest),
    }))
  }
  private readonly casiloEngine = new CasiloRoomEngine()
  private readonly boxingEngine = new BoxingRoomEngine()

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({
        ok: true,
        rooms: this.engine.getRoomCount(),
        uptimeMs: this.engine.getUptimeMs(),
      })
    }

    const upgrade = request.headers.get('Upgrade')
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 })
    }

    if (url.pathname === '/ws/park' && !this.parkEngine) return new Response('Unavailable', { status: 503 })
    const pair = new WebSocketPair()
    const client = pair[0]
    const server = pair[1]
    server.accept()

    const wrapped = wrapCfSocket(server)
    const rooms = url.pathname === '/ws/park' ? this.parkEngine! : url.pathname === '/ws/casilo' ? this.casiloEngine : url.pathname === raceRoomPath ? this.raceEngine : url.pathname === boxingRoomPath ? this.boxingEngine : url.pathname === houseRoomPath ? this.houseEngine : this.engine

    server.addEventListener('message', (event) => {
      const text = typeof event.data === 'string' ? event.data : String(event.data)
      rooms.handleRawMessage(wrapped, text)
    })

    server.addEventListener('close', () => {
      rooms.handleClose(wrapped)
    })

    server.addEventListener('error', () => {
      rooms.handleClose(wrapped)
    })

    return new Response(null, {
      status: 101,
      webSocket: client,
    } as ResponseInit & { webSocket: CfWebSocket })
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/health') {
      return Response.json({ ok: true })
    }

    if (url.pathname.startsWith('/api/arcade/cloud/')) {
      try { return await handleArcadeCloud(request, env.FISHING_DB) }
      catch { return Response.json({ error: 'unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } }) }
    }

    if (url.pathname.startsWith('/api/fishing/cloud')) {
      return handleFishingCloudRequest(request, env)
    }

    if (url.pathname === '/ws' || url.pathname === '/ws/park' || url.pathname === '/ws/casilo' || url.pathname === raceRoomPath || url.pathname === boxingRoomPath || url.pathname === houseRoomPath) {
      const upgrade = request.headers.get('Upgrade')
      if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 })
      }
      const id = env.PVP_LOBBY.idFromName('global')
      const stub = env.PVP_LOBBY.get(id)
      return stub.fetch(request)
    }

    const asset = await env.ASSETS.fetch(request)
    // A file of an earlier build is gone. Without this the page itself was sent in its place, to be kept for a year,
    // and whoever had the game open through a deploy could never load that part again.
    if (url.pathname.startsWith('/assets/') && asset.headers.get('Content-Type')?.includes('text/html')) {
      return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
    }
    return asset
  },
}
