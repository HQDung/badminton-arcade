import { RaceRoomEngine } from './raceRoom.ts'
import { raceRoomPath } from '../src/games/wheelchair-race/gameplay/raceRoomProtocol.ts'
import { BoxingRoomEngine } from './boxingRoom.ts'
import { boxingRoomPath } from '../src/games/boxing/gameplay/boxingRoomProtocol.ts'
import { HouseRoomEngine } from './houseRoom.ts'
import { houseRoomPath } from '../src/games/zombie-door/gameplay/houseProtocol.ts'
import { serveParkCloud } from './park/cloudBridge.ts'
import { parkPersistence } from './park/persistence.ts'
import type { D1Database } from '../worker/fishingCloud.ts'
import { ParkSocial } from './park/social.ts'
import type { ParkStore } from './park/relationships.ts'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore.ts'
import { ClubRoomEngine } from './clubCore.ts'
import { PvpRoomEngine, type PvpRoomEngineOptions, type PvpSocket } from './roomCore.ts'

export type PvpServerOptions = PvpRoomEngineOptions & {
  port?: number
  host?: string
  parkStore?: ParkStore
  parkDatabase?: D1Database
  /** Casilô's card rooms run their own engine on /ws/casilo. */
  casilo?: CasiloRoomEngineOptions
}

export type PvpServerHandle = {
  httpServer: Server
  wss: WebSocketServer
  port: number
  url: string
  getRoomCount: () => number
  close: () => Promise<void>
}

function wrapWsSocket(socket: WebSocket): PvpSocket {
  return {
    isOpen: () => socket.readyState === WebSocket.OPEN,
    send: (data: string) => socket.send(data),
    close: (code?: number, reason?: string) => socket.close(code, reason),
  }
}

export async function createPvpServer(options: PvpServerOptions = {}): Promise<PvpServerHandle> {
  const port = options.port ?? Number(process.env.PORT ?? 8787)
  const host = options.host ?? '0.0.0.0'
  const engine = new PvpRoomEngine(options)
  const storage = options.parkStore ?? (options.parkDatabase && parkPersistence(options.parkDatabase))
  const race = new RaceRoomEngine(storage || undefined)
  const boxing = new BoxingRoomEngine()
  const house = new HouseRoomEngine(storage || undefined)
  const park = storage && new ClubRoomEngine(new ParkSocial(storage, { badminton: () => engine.reserveParkMatch(), race: profiles => race.reserveParkMatch(profiles), house: profiles => house.reserveParkMatch(profiles) },
    { race: (code, host, guest) => race.canInvite(code, host, guest), house: (code, host, guest) => house.canInvite(code, host, guest) }))
  const casilo = new CasiloRoomEngine(options.casilo)

  const httpServer = createServer((req: IncomingMessage, res: ServerResponse) => {
    const urlPath = req.url?.split('?')[0] ?? '/'
    if (options.parkDatabase && urlPath.startsWith('/api/arcade/cloud/')) {
      void serveParkCloud(req, res, options.parkDatabase)
      return
    }
    if (req.method === 'GET' && urlPath === '/health') {
      const body = JSON.stringify({
        ok: true,
        rooms: engine.getRoomCount(),
        casiloRooms: casilo.getRoomCount(),
        uptimeMs: engine.getUptimeMs(),
      })
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(body)
      return
    }
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ ok: false, error: 'Not Found' }))
  })

  const wss = new WebSocketServer({ server: httpServer })

  wss.on('connection', (socket: WebSocket, request) => {
    const path = request.url?.split('?')[0]
    if (path === '/ws/club') { socket.close(1008, 'Unsupported route'); return }
    if (path === '/ws/park' && !park) { socket.close(1013, 'Park storage unavailable'); return }
    const rooms = path === '/ws/park' ? park! : path === '/ws/casilo' ? casilo : path === raceRoomPath ? race : path === boxingRoomPath ? boxing : path === houseRoomPath ? house : engine
    const wrapped = wrapWsSocket(socket)
    socket.on('error', () => socket.terminate())
    socket.on('message', (raw) => {
      const text = typeof raw === 'string' ? raw : raw.toString('utf8')
      rooms.handleRawMessage(wrapped, text)
    })
    socket.on('close', () => {
      rooms.handleClose(wrapped)
    })
  })

  await new Promise<void>((resolve, reject) => {
    httpServer.once('error', reject)
    httpServer.listen(port, host, () => {
      httpServer.off('error', reject)
      resolve()
    })
  })

  const address = httpServer.address()
  const actualPort = typeof address === 'object' && address ? address.port : port

  return {
    httpServer,
    wss,
    port: actualPort,
    url: `ws://127.0.0.1:${actualPort}`,
    getRoomCount: () => engine.getRoomCount(),
    close: async () => {
      engine.dispose()
      park?.dispose()
      race.dispose()
      house.dispose()
      casilo.dispose()
      for (const client of wss.clients) {
        client.terminate()
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()))
      await new Promise<void>((resolve) => httpServer.close(() => resolve()))
    },
  }
}
