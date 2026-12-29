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
  | { state: 'waiting'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[]; reconnectToken?: string; matchId?: string | null }
  | { state: 'reconnecting'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[]; reconnectToken?: string }
  | { state: 'seated'; code: string; seat: 0 | 1; role: XiDachRole; players: CasiloSeatInfo[]; matchId: string; view: CasiloView; reconnectToken?: string }

export type CasiloFailure = { code?: CasiloErrorCode; message?: string }

export type CasiloSeatView = {
  code: string
  matchId: string
  view: CasiloView
  players: CasiloSeatInfo[]
  serverSeq: number
  /** Server marks a replacement's old terminal as observational only. */
  inheritedHand?: true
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
  /** A terminal result was reconciled and persisted (or no bet was owned). */
  acknowledgeSettlement: (handNumber: number) => boolean
  rematch: () => boolean
  /** Acknowledged leave allows navigation; a refusal keeps the session alive. */
  leave: (complete?: (left: boolean) => void) => void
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
  let hasJoined = false
  let settlementAck = ''
  let pendingLeave: ((left: boolean) => void) | undefined

  const statusOf = (state: 'waiting' | 'reconnecting' | 'seated'): CasiloStatus => {
    const identity = { code, seat, role, players, reconnectToken: token }
    return state === 'seated' && view
      ? { ...identity, state, matchId, view }
      : { ...identity, state: state === 'seated' ? 'waiting' : state, matchId: matchId || null }
  }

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
    if (message.type === 'casilo_left') {
      const complete = pendingLeave
      pendingLeave = undefined
      closedByUs = true
      clearTimers()
      const old = socket
      socket = undefined
      complete?.(true)
      try { old?.close() } catch { /* already closed */ }
      return
    }
    if (message.type === 'casilo_error') {
      // A refused command on a live seat never tears the session down; an
      // error before we hold a seat token or after the room closed does.
      if (!token || !hasJoined || message.reason === 'closed') {
        fail({ code: message.code, message: message.message })
        return
      }
      events.error({ code: message.code, message: message.message })
      if (message.code === 'round_active' || message.code === 'settlement_pending') {
        const complete = pendingLeave
        pendingLeave = undefined
        complete?.(false)
      }
      return
    }
    if (message.type === 'casilo_joined') {
      const refresh = hasJoined
      hasJoined = true
      // A replayed terminal after a dropped ACK must be ACKed again.
      settlementAck = ''
      clearTimeout(deadline)
      deadline = undefined
      code = message.code
      seat = message.seat
      role = message.role
      token = message.reconnectToken
      players = message.players
      // A same-socket refresh is not a new connection: keep its next sequence.
      // A genuinely detached socket clears hasJoined before reconnecting.
      if (!refresh) seq = 0
      lastServerSeq = message.serverSeq
      if (message.matchId && message.view) {
        matchId = message.matchId
        view = message.view
        events.status(statusOf('seated'))
        events.view({ code, matchId, view: message.view, players, serverSeq: message.serverSeq, inheritedHand: message.inheritedHand })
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
    events.view({ code, matchId, view: message.view, players, serverSeq: message.serverSeq, inheritedHand: message.inheritedHand })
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
        // A saved token may already have outlived its room: recovery must not
        // stay locked forever while this socket has never joined a seat.
        if (!deadline) deadline = setTimeout(() => fail({ code: 'room_expired' }), CASILO_RECONNECT_GRACE_MS)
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
      hasJoined = false
      const complete = pendingLeave
      pendingLeave = undefined
      complete?.(false)
      if (!token || !code) {
        fail()
        return
      }
      // A live seat reconnects inside the server's grace window.
      events.status({ state: 'reconnecting', code, seat, role, players, reconnectToken: token })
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
      // A command refused by the settlement gate was never accepted and must
      // not consume the sequence of the legal retry after the final ACK.
      if (!send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_action', matchId, seq: seq + 1, action })) return false
      seq += 1
      return true
    },
    acknowledgeSettlement(handNumber: number) {
      // ACK replays are idempotent on the server, but needlessly repeating one
      // for every rebroadcast can rate-limit an otherwise ordinary quick game.
      // Forfeit changes a terminal snapshot even though its hand number stays
      // the same. Every distinct accepted terminal must be acknowledged.
      const key = `${matchId}:${handNumber}:${view?.phase}:${view?.winner ?? ''}:${view?.matchEndReason ?? ''}:${view?.result ? 'result' : ''}`
      if (!matchId || settlementAck === key) return true
      if (!send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_result_ack', matchId, handNumber })) return false
      settlementAck = key
      return true
    },
    rematch() {
      if (!token || !matchId) return false
      // An early rematch is not accepted either; its sequence stays available.
      if (!send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_rematch', matchId, seq: seq + 1 })) return false
      seq += 1
      return true
    },
    leave(complete) {
      // Requested navigation waits for the server. It may already have accepted
      // the opponent's next hand even though our view has not arrived yet.
      if (complete && token && hasJoined) {
        if (!send({ v: CASILO_PROTOCOL_VERSION, type: 'casilo_leave' })) { complete(false); return }
        pendingLeave?.(false)
        pendingLeave = complete
        return
      }
      complete?.(false)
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
