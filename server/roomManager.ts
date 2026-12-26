import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { WebSocket, WebSocketServer } from 'ws'
import { CasiloRoomEngine, type CasiloRoomEngineOptions } from './casiloCore.ts'
import { ClubRoomEngine } from './clubCore.ts'
import { PvpRoomEngine, type PvpRoomEngineOptions, type PvpSocket } from './roomCore.ts'

export type PvpServerOptions = PvpRoomEngineOptions & {
  port?: number
  host?: string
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
  const club = new ClubRoomEngine()
  const casilo = new CasiloRoomEngine(options.casilo)

  const httpServer = createServer((req: IncomingMessage, res: ServerResponse) => {
    const urlPath = req.url?.split('?')[0] ?? '/'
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
    const rooms = path === '/ws/club' ? club : path === '/ws/casilo' ? casilo : engine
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
      club.dispose()
      casilo.dispose()
      for (const client of wss.clients) {
        client.terminate()
      }
      await new Promise<void>((resolve) => wss.close(() => resolve()))
      await new Promise<void>((resolve) => httpServer.close(() => resolve()))
    },
  }
}
