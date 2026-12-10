import { parseServerMessage, type PvpVenue, type ClientMessage, type ServerMessage, type Side } from './protocol.ts'

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected'

export type SyncMetrics = {
  rttMs: number | null
  clockOffsetMs: number
  samples: number
}

export type WebSocketLike = {
  readonly readyState: number
  send(data: string): void
  close(code?: number, reason?: string): void
  addEventListener(type: string, listener: (event: unknown) => void): void
  removeEventListener(type: string, listener: (event: unknown) => void): void
}

export type WebSocketConstructor = new (url: string) => WebSocketLike

export type PvpClientOptions = {
  url?: string
  pingIntervalMs?: number
  WebSocketImpl?: WebSocketConstructor
  now?: () => number
}

const WS_OPEN = 1

export function resolveWsUrl(override?: string): string {
  if (override) return override
  const envUrl = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_WS_URL
  if (envUrl && envUrl.trim().length > 0) return envUrl.trim()
  const loc = (globalThis as { location?: { protocol?: string; host?: string; hostname?: string } }).location
  if (loc?.host && loc.hostname && loc.hostname !== 'localhost' && loc.hostname !== '127.0.0.1') {
    const protocol = loc.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${loc.host}/ws`
  }
  return 'ws://localhost:8787'
}

export class PvpClient {
  private readonly url: string
  private readonly pingIntervalMs: number
  private readonly WebSocketImpl: WebSocketConstructor
  private readonly now: () => number

  private socket: WebSocketLike | null = null
  private status: ConnectionStatus = 'disconnected'
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private messageListeners = new Set<(message: ServerMessage) => void>()
  private statusListeners = new Set<(status: ConnectionStatus) => void>()

  private rttMs: number | null = null
  private clockOffsetMs = 0
  private samples = 0

  constructor(options: PvpClientOptions = {}) {
    this.url = resolveWsUrl(options.url)
    this.pingIntervalMs = options.pingIntervalMs ?? 5000
    this.WebSocketImpl = options.WebSocketImpl ?? (globalThis.WebSocket as unknown as WebSocketConstructor)
    this.now = options.now ?? (() => Date.now())
  }

  getStatus(): ConnectionStatus {
    return this.status
  }

  getMetrics(): SyncMetrics {
    return {
      rttMs: this.rttMs,
      clockOffsetMs: this.clockOffsetMs,
      samples: this.samples,
    }
  }

  getServerNow(): number {
    return this.now() + this.clockOffsetMs
  }

  onMessage(listener: (message: ServerMessage) => void): () => void {
    this.messageListeners.add(listener)
    return () => {
      this.messageListeners.delete(listener)
    }
  }

  onStatusChange(listener: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener)
    return () => {
      this.statusListeners.delete(listener)
    }
  }

  connect(): Promise<void> {
    if (this.socket && this.status === 'connected') {
      return Promise.resolve()
    }
    this.disconnect()
    this.setStatus('connecting')

    return new Promise((resolve, reject) => {
      const ws = new this.WebSocketImpl(this.url)
      this.socket = ws
      let settled = false

      const handleOpen = () => {
        if (this.socket !== ws) return
        settled = true
        this.setStatus('connected')
        this.ping()
        if (this.pingIntervalMs > 0) {
          this.pingTimer = setInterval(() => this.ping(), this.pingIntervalMs)
        }
        resolve()
      }

      const handleMessage = (event: unknown) => {
        const raw = typeof (event as { data?: unknown })?.data === 'string'
          ? (event as { data: string }).data
          : String((event as { data?: unknown })?.data ?? '')
        const parsed = parseServerMessage(raw)
        if (!parsed.ok) return
        if (parsed.value.type === 'pong') {
          this.recordPong(parsed.value.clientAt, parsed.value.serverAt)
        }
        for (const listener of this.messageListeners) {
          listener(parsed.value)
        }
      }

      const handleError = () => {
        if (!settled) {
          settled = true
          this.setStatus('disconnected')
          reject(new Error(`Không thể kết nối tới ${this.url}`))
        }
      }

      const handleClose = () => {
        if (this.socket === ws) {
          this.stopPingTimer()
          this.socket = null
          this.setStatus('disconnected')
        }
        if (!settled) {
          settled = true
          reject(new Error(`Kết nối tới ${this.url} đã đóng`))
        }
      }

      ws.addEventListener('open', handleOpen)
      ws.addEventListener('message', handleMessage)
      ws.addEventListener('error', handleError)
      ws.addEventListener('close', handleClose)
    })
  }

  disconnect(): void {
    this.stopPingTimer()
    const ws = this.socket
    this.socket = null
    if (ws) {
      try {
        ws.close(1000, 'client_disconnect')
      } catch {
        // Ignore close errors on already-closed sockets
      }
    }
    if (this.status !== 'disconnected') {
      this.setStatus('disconnected')
    }
  }

  send(message: ClientMessage): boolean {
    if (!this.socket || this.socket.readyState !== WS_OPEN) return false
    this.socket.send(JSON.stringify(message))
    return true
  }

  createRoom(reconnectToken?: string, venue?: PvpVenue): boolean {
    return this.send({ type: 'create_room', reconnectToken, venue })
  }

  joinRoom(roomCode: string, reconnectToken?: string): boolean {
    return this.send({ type: 'join_room', roomCode, reconnectToken })
  }

  setReady(ready = true): boolean {
    return this.send({ type: 'ready', ready })
  }

  sendSwing(shotId: number, side: Side): boolean {
    return this.send({ type: 'swing', shotId, side, clientAt: this.now() })
  }

  requestRematch(): boolean {
    return this.send({ type: 'rematch' })
  }

  leaveRoom(): boolean {
    return this.send({ type: 'leave' })
  }

  ping(): boolean {
    return this.send({ type: 'ping', clientAt: this.now() })
  }

  private recordPong(clientAt: number, serverAt: number): void {
    const receivedAt = this.now()
    const rtt = Math.max(0, receivedAt - clientAt)
    const estimatedOffset = serverAt - (clientAt + rtt / 2)
    this.samples += 1
    if (this.rttMs === null) {
      this.rttMs = rtt
      this.clockOffsetMs = estimatedOffset
    } else {
      // Smooth RTT and clock offset with EWMA to dampen jitter
      this.rttMs = Math.round(this.rttMs * 0.7 + rtt * 0.3)
      this.clockOffsetMs = Math.round(this.clockOffsetMs * 0.7 + estimatedOffset * 0.3)
    }
  }

  private stopPingTimer(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) return
    this.status = next
    for (const listener of this.statusListeners) {
      listener(next)
    }
  }
}
