// Browser side of the Casilô session protocol: one socket, one seat, one
// room. It forwards the server's redacted views and never invents game state;
// reconnects reuse the seat token inside the server's grace window.
import { resolveWsUrl } from './client'
import {
  CASILO_PROTOCOL_VERSION, parseCasiloServerMessage,
  type CasiloErrorCode, type CasiloGame, type CasiloSeatInfo, type CasiloServerMessage, type CasiloView,
} from './casiloProtocol'
import type { XiDachCommand, XiDachRole } from '../casiloXiDach'
import type { HoldemCommand } from '../casiloHoldem'
import type { TienLenCommand } from '../casiloTienLen'
import type { BowlingCommand } from '../casiloBowling'
import type { XiangqiCommand } from '../casiloXiangqi'
import type { ChessCommand } from '../casiloChess'

export type CasiloRequest =
  | { type: 'create'; /** Defaults to Xì dách when omitted. */ game?: CasiloGame }
  | { type: 'join'; code: string; reconnectToken?: string; game?: CasiloGame }

export type CasiloStatus =
  | { state: 'connecting' }
  | { state: 'waiting'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[] }
  | { state: 'reconnecting'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[] }
  | { state: 'seated'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[]; matchId: string; view: CasiloView }

export type CasiloFailure = { code?: CasiloErrorCode; message?: string }

export type CasiloSeatView = {
  code: string
  matchId: string
  view: CasiloView
  players: CasiloSeatInfo[]
  serverSeq: number
}

export type CasiloEvents = {
  view: (seat: CasiloSeatView) => void
  status: (status: CasiloStatus) => void
  /** A refused command or a rate warning on a live seat; the session stays open. */
  error: (failure: CasiloFailure) => void
  /** The session ended: create/join refused, the room closed, or reconnect ran out. */
  closed: (failure: CasiloFailure) => void
}

export type CasiloConnection = {
  /** Send a game command; false when the socket is not ready (it is dropped). */
  act: (action: XiDachCommand | HoldemCommand | TienLenCommand | BowlingCommand | XiangqiCommand | ChessCommand) => boolean
  rematch: () => boolean
  leave: () => void
}

export const CASILO_RECONNECT_GRACE_MS = 15000
const RETRY_MS = 700

export function connectCasilo(request: CasiloRequest, events: CasiloEvents, endpoint = resolveWsUrl()): CasiloConnection {
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  let closedByUs = false
  let code = request.type === 'join' ? request.code : ''
  let seat: 0 | 1 = 0
  let role: XiDachRole = 'player'
  let token = request.type === 'join' ? (request.reconnectToken ?? '') : ''
  let matchId = ''
  let players: CasiloSeatInfo[] = []
  let lastServerSeq = -1
  let seq = 0
  let view: CasiloView | null = null

  const statusOf = (state: 'waiting' | 'reconnecting' | 'seated'): CasiloStatus => (
    state === 'seated' && view
      ? { state, code, seat, role, players, matchId, view }
      : { state: state === 'seated' ? 'waiting' : state, code, seat, role, players }
  )

  function clearTimers() {
    clearTimeout(retry)
    clearTimeout(deadline)
    retry = undefined
    deadline = undefined
  }

  function fail(failure: CasiloFailure = {}) {
    clearTimers()
    const old = socket
    socket = undefined
    token = ''
    matchId = ''
    closedByUs = true
    try { old?.close() } catch { /* already closed */ }
    events.closed(failure)
  }

  function send(message: object): boolean {
    if (socket?.readyState !== 1) return false
    socket.send(JSON.stringify(message))
    return true
  }

  function onMessage(message: CasiloServerMessage) {
    if (message.type === 'casilo_error') {
      // A refused command on a live seat never tears the session down; an
      // error before we hold a seat token or after the room closed does.
      if (!token || message.reason === 'closed') {
        fail({ code: message.code, message: message.message })
        return
      }
      events.error({ code: message.code, message: message.message })
      return
    }
    if (message.type === 'casilo_joined') {
      clearTimeout(deadline)
      deadline = undefined
      code = message.code
      seat = message.seat
      role = message.role
      token = message.reconnectToken
      players = message.players
      seq = 0 // the server restarts a reattached seat's sequence at 1
      lastServerSeq = message.serverSeq
      if (message.matchId && message.view) {
        matchId = message.matchId
        view = message.view
        events.status(statusOf('seated'))
        events.view({ code, matchId, view: message.view, players, serverSeq: message.serverSeq })
      } else {
        matchId = ''
        view = null
        events.status(statusOf('waiting'))
      }
      return
    }
    // casilo_view
    if (message.serverSeq <= lastServerSeq) return
    lastServerSeq = message.serverSeq
    matchId = message.matchId
    players = message.players
    view = message.view
    role = message.view.you
    events.status(statusOf('seated'))
    events.view({ code, matchId, view: message.view, players, serverSeq: message.serverSeq })
  }

  function open() {
    let ws: WebSocket
    try {
      const url = new URL(endpoint)
      url.pathname = '/ws/casilo'
      ws = new WebSocket(url)
    } catch { fail(); return }
    socket = ws
    ws.onopen = () => {
      if (socket !== ws) return
      const game = request.game ?? 'xi-dach'
      if (token && code) {
        send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_join', game, code, reconnectToken: token })
      } else if (request.type === 'create') {
        send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_create', game })
      } else {
        send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_join', game, code })
      }
    }
    ws.onmessage = (event) => {
      if (socket !== ws) return
      const parsed = parseCasiloServerMessage(event.data)
      if (!parsed.ok) return
      onMessage(parsed.value)
    }
    ws.onclose = () => {
      if (socket !== ws || closedByUs) return
      socket = undefined
      if (!token || !code) {
        fail()
        return
      }
      // A live seat reconnects inside the server's grace window.
      events.status({ state: 'reconnecting', code, seat, role, players })
      if (!deadline) {
        deadline = setTimeout(() => fail({ code: 'room_expired' }), CASILO_RECONNECT_GRACE_MS)
      }
      retry = setTimeout(open, RETRY_MS)
    }
    ws.onerror = () => { /* onclose follows */ }
  }

  events.status({ state: 'connecting' })
  open()

  return {
    act(action) {
      if (!token || !matchId) return false
      seq += 1
      return send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_action', matchId, seq, action })
    },
    rematch() {
      if (!token || !matchId) return false
      seq += 1
      return send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_rematch', matchId, seq })
    },
    leave() {
      closedByUs = true
      clearTimers()
      if (socket?.readyState === 1) {
        try { socket.send(JSON.stringify({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_leave' })) } catch { /* closing */ }
      }
      const old = socket
      socket = undefined
      try { old?.close() } catch { /* already closed */ }
    },
  }
}
