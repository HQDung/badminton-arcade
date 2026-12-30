import { parkSocketUrl, type ParkCommand, type ParkEvent } from './park/protocol'
import {
  CLUB_GRACE_MS, parseClubServerMessage, type ClubClientMessage, type ClubPlayerSnapshot, type ClubPose,
  type ClubMusicState, type MusicClip,
} from './clubProtocol'

type Request = Extract<ClubClientMessage, { type: 'park_enter' }>
export type ClubStatus = { count: number; reconnecting: boolean }
export type ClubFailure = { code?: string; message?: string }
export type ParkPresenceEvents = {
  park?: (event: ParkEvent) => void
  pose: () => ClubPose | undefined
  arrive: (spot: ClubPose) => void
  sync: (players: ClubPlayerSnapshot[]) => void
  tracks?: (players: ClubPlayerSnapshot[]) => void
  ownMusic?: (music: ClubMusicState | null) => void
  status: (status: ClubStatus) => void
  error: (failure: ClubFailure) => void
}

export function connectClub(request: Request, events: ParkPresenceEvents, endpoint = parkSocketUrl('/ws/park')) {
  let socket: WebSocket | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let deadline: ReturnType<typeof setTimeout> | undefined
  let tick: ReturnType<typeof setInterval> | undefined
  let session: ClubStatus | undefined
  let players: ClubPlayerSnapshot[] = []
  let selfId = ''
  let clockOffset = 0

  function music(track: MusicClip | null) {
    if (!session || session.reconnecting || socket?.readyState !== 1) return
    socket.send(JSON.stringify(track ? { ...track, type: 'club_music_set' } : { type: 'club_music_stop' }))
  }

  function localTime(track: ClubMusicState | null) {
    return track && { ...track, startedAtMs: track.startedAtMs + clockOffset }
  }

  function leave() {
    clearInterval(tick)
    clearTimeout(retry)
    clearTimeout(deadline)
    if (socket?.readyState === 1) socket.send(JSON.stringify({ type: 'club_leave' }))
    socket?.close()
    socket = undefined
    if (session) events.sync([])
    events.tracks?.([])
    session = undefined
  }

  function fail(failure: ClubFailure = {}) {
    leave()
    events.error(failure)
  }

  function open() {
    let ws: WebSocket
    try { ws = new WebSocket(endpoint) } catch { fail(); return }
    socket = ws
    let sentAt = 0
    ws.onopen = () => {
      sentAt = Date.now()
      if (socket === ws) ws.send(JSON.stringify(request))
    }
    ws.onclose = event => {
      if (socket !== ws) return
      clearInterval(tick)
      if (!session || event.code === 4001) return fail()
      if (!session.reconnecting) {
        events.tracks?.([])
        events.sync([])
        session = { ...session, reconnecting: true }
        events.status(session)
        deadline = setTimeout(fail, CLUB_GRACE_MS)
      }
      retry = setTimeout(open, 800)
    }
    ws.onmessage = event => {
      if (socket !== ws) return
      if (request.park && typeof event.data === 'string' && event.data.includes('"park_event"')) {
        try {
          const park = JSON.parse(event.data) as ParkEvent
          if (park.type === 'park_event') events.park?.(park)
        } catch { /* Ignore invalid events. */ }
        return
      }
      const m = parseClubServerMessage(event.data)
      if (!m) return
      if (m.type === 'club_error') return fail({ code: m.code, message: m.message })
      if (m.type === 'club_joined') {
        clearTimeout(deadline)
        // Apply the assignment before publishing; reconnects keep the live local pose.
        if (!session) events.arrive(m.players.find(p => p.playerId === m.selfId)!)
        request = { ...request, reconnectToken: m.reconnectToken }
        session = { count: m.players.length, reconnecting: false }
        selfId = m.selfId
        clockOffset = Math.round((sentAt + Date.now()) / 2) - (m.serverNow ?? Date.now())
        players = m.players.filter(p => p.playerId !== selfId).map(p => ({ ...p, music: localTime(p.music) }))
        let last: ClubPose | undefined
        function publish() {
          const p = events.pose()
          if (!p || ws.readyState !== 1 || ws.bufferedAmount > 4096) return
          const sameGoku = last?.goku?.form === p.goku?.form &&
            last?.goku?.transformSeq === p.goku?.transformSeq &&
            last?.goku?.kamehamehaSeq === p.goku?.kamehamehaSeq
          if (last && last.x === p.x && last.z === p.z && last.yaw === p.yaw &&
              last.moving === p.moving && last.action === p.action && last.sipSeq === p.sipSeq &&
              last.look === p.look && last.land === p.land && sameGoku) return
          ws.send(JSON.stringify({ type: 'club_state', ...p, look: last?.look === p.look ? undefined : p.look }))
          last = p
        }
        publish()
        tick = setInterval(publish, 83)
      } else if (!session) return
      else if (m.type === 'club_player_music') {
        const track = localTime(m.music)
        if (m.playerId === selfId) return events.ownMusic?.(track)
        players = players.map(p => p.playerId === m.playerId ? { ...p, music: track } : p)
        events.sync(players)
        events.tracks?.(players)
        return
      } else if (m.type === 'club_player_state') {
        const index = players.findIndex(p => p.playerId === m.playerId)
        if (index < 0) return
        const { type, ...state } = m
        players[index] = { ...players[index], ...state }
        events.sync(players)
        return
      } else if (m.type === 'park_player_name') {
        players = players.map(player => player.playerId === m.playerId ? { ...player, name: m.name } : player)
      } else if (m.type === 'club_player_joined') {
        if (!players.some(player => player.playerId === m.player.playerId)) players.push(m.player)
      }
      else players = players.filter(p => p.playerId !== m.playerId)
      events.sync(players)
      events.tracks?.(players)
      session = { ...session, count: players.length + 1 }
      events.status(session)
    }
  }
  deadline = setTimeout(fail, 8000)
  open()
  function park(message: ParkCommand) {
    if (message.type === 'park_meet') request = { ...request, park: { ...request.park, meet: message.meet } }
    if (session && !session.reconnecting && socket?.readyState === 1) socket.send(JSON.stringify(message))
  }
  function rename(value: string) {
    request = { ...request, name: value }
    if (session && !session.reconnecting && socket?.readyState === 1)
      socket.send(JSON.stringify({ type: 'park_name', name: value }))
  }
  return Object.assign(leave, { music, park, rename })
}
