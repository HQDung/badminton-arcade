import { resolveWsUrl } from './client'
import {
  CLUB_GRACE_MS, parseClubServerMessage, type ClubClientMessage, type ClubPlayerSnapshot, type ClubPose,
} from './clubProtocol'

type Request = Extract<ClubClientMessage, { type: 'club_create' | 'club_join' }>
export type ClubStatus = { code: string; count: number; reconnecting: boolean }
export type ClubFailure = { code?: string; message?: string }
type Events = {
  pose: () => ClubPose | undefined
  arrive: (spot: ClubPose) => void
  sync: (players: ClubPlayerSnapshot[]) => void
  status: (status: ClubStatus) => void
  error: (failure: ClubFailure) => void
}

export function connectClub(request: Request, events: Events, endpoint = resolveWsUrl()) {
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  let tick: ReturnType<typeof setInterval> | undefined
  let session: ClubStatus | undefined
  let players: ClubPlayerSnapshot[] = []

  function leave() {
    clearInterval(tick)
    clearTimeout(retry)
    clearTimeout(deadline)
    if (socket?.readyState === 1) socket.send(JSON.stringify({ type: 'club_leave' }))
    socket?.close()
    socket = undefined
    if (session) events.sync([])
    session = undefined
  }

  function fail(failure: ClubFailure = {}) {
    leave()
    events.error(failure)
  }

  function open() {
    let ws: WebSocket
    try {
      const url = new URL(endpoint)
      url.pathname = '/ws/club'
      ws = new WebSocket(url)
    } catch { fail(); return }
    socket = ws
    ws.onopen = () => {
      if (socket === ws) ws.send(JSON.stringify(request))
    }
    ws.onclose = () => {
      if (socket !== ws) return
      clearInterval(tick)
      if (!session) return fail()
      if (!session.reconnecting) {
        session = { ...session, reconnecting: true }
        events.status(session)
        deadline = setTimeout(fail, CLUB_GRACE_MS)
      }
      retry = setTimeout(open, 800)
    }
    ws.onmessage = event => {
      if (socket !== ws) return
      const m = parseClubServerMessage(event.data)
      if (!m) return
      if (m.type === 'club_error') return fail({ code: m.code, message: m.message })
      if (m.type === 'club_joined') {
        clearTimeout(deadline)
        // Apply the assignment before publishing; reconnects keep the live local pose.
        if (!session) events.arrive(m.players.find(p => p.playerId === m.selfId)!)
        request = { type: 'club_join', code: m.code, name: request.name, reconnectToken: m.reconnectToken }
        session = { code: m.code, count: m.players.length, reconnecting: false }
        players = m.players.filter(p => p.playerId !== m.selfId)
        let last: ClubPose | undefined
        function publish() {
          const p = events.pose()
          if (!p || ws.readyState !== 1 || ws.bufferedAmount > 4096) return
          if (last && last.x === p.x && last.z === p.z && last.yaw === p.yaw &&
              last.moving === p.moving && last.action === p.action && last.sipSeq === p.sipSeq && last.look === p.look) return
          ws.send(JSON.stringify({ type: 'club_state', ...p, look: last?.look === p.look ? undefined : p.look }))
          last = p
        }
        publish()
        tick = setInterval(publish, 83)
      } else if (!session) return
      else if (m.type === 'club_player_state') {
        const index = players.findIndex(p => p.playerId === m.playerId)
        if (index < 0) return
        const { type, ...state } = m
        players[index] = { ...players[index], ...state }
        events.sync(players)
        return
      } else if (m.type === 'club_player_joined') players.push(m.player)
      else players = players.filter(p => p.playerId !== m.playerId)
      events.sync(players)
      session = { ...session, count: players.length + 1 }
      events.status(session)
    }
  }
  deadline = setTimeout(fail, 8000)
  open()
  return leave
}
