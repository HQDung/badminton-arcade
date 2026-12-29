import { parseParkCommand, type ParkEvent } from '../src/multiplayer/park/protocol.ts'
import { blocked, friends } from './park/relationships.ts'
import { ParkSocial, type ParkMember, type SocialPeer } from './park/social.ts'
import {
  CLUB_GRACE_MS, CLUB_MAX_PLAYERS, clubErrors, isValidPlayerName,
  parseClubClientMessage, type ClubMusicState, type ClubPlayerSnapshot, type ClubServerMessage,
} from '../src/multiplayer/clubProtocol.ts'
import type { PvpSocket } from './roomCore.ts'

// Stagger the two rows so labels also separate in the default camera view.
const arrivals = [
  { x: 0, z: 32 }, { x: -1.8, z: 32 }, { x: 1.8, z: 32 },
  { x: -0.9, z: 29 }, { x: 0.9, z: 29 }, { x: -2.7, z: 29 },
  { x: 2.7, z: 29 }, { x: 0, z: 34.4 },
]

function arrival(room: Set<Member>) {
  let best = arrivals[0]
  let clearance = -1
  for (const spot of arrivals) {
    let nearest = Infinity
    for (const { player } of room) {
      nearest = Math.min(nearest, Math.hypot(spot.x - player.x, spot.z - player.z))
    }
    if (nearest >= 1.6) return spot
    if (nearest > clearance) {
      best = spot
      clearance = nearest
    }
  }
  return best
}

type Member = {
  room: Set<Member>
  player: ClubPlayerSnapshot
  token: string
  socket?: PvpSocket
  park: ParkMember
  expiry?: ReturnType<typeof setTimeout>
}

function send(socket: PvpSocket | undefined, message: ClubServerMessage | ParkEvent) {
  if (socket?.isOpen()) socket.send(JSON.stringify(message))
}

function error(socket: PvpSocket, code: keyof typeof clubErrors) {
  send(socket, { type: 'club_error', code, message: clubErrors[code] })
}

export class ClubRoomEngine {
  private rooms = new Set<Set<Member>>()
  private members = new Map<string, Member>()
  private connections = new Map<PvpSocket, Member>()
  private rates = new WeakMap<PvpSocket, { start: number; count: number }>()

  private readonly social: ParkSocial

  constructor(social: ParkSocial) {
    this.social = social
  }
  private readonly joining = new WeakSet<PvpSocket>()

  private visible(a: Member, b: Member) {
    return a === b || (!blocked(a.park.links, b.park.profile) && !blocked(b.park.links, a.park.profile))
  }

  private peers(room: Iterable<Member>): SocialPeer[] {
    return [...room].map(member => ({
      park: member.park, player: member.player, online: !!member.socket,
      notify: event => send(member.socket, event),
    }))
  }

  private syncRaceFriends() {
    for (const member of this.connections.values()) {
      const available = member.park.links.flatMap(link => {
        if (link.status !== 'friends') return []
        const other = this.members.get(link.source === member.park.profile ? link.target : link.source)
        if (!other?.socket || other.park.busy || !this.visible(member, other)) return []
        return [{ playerId: other.player.playerId, name: other.player.name }]
      })
      send(member.socket, { type: 'park_event', kind: 'race_friends', friends: available })
    }
  }

  private refresh(room: Set<Member>) {
    for (const a of room) for (const b of room) if (a !== b && !this.visible(a, b)) {
      send(a.socket, { type: 'club_player_left', playerId: b.player.playerId })
    }
  }

  private roomFor(park: ParkMember) {
    let best: Set<Member> | undefined
    let score = -1
    for (const room of this.rooms) {
      if (room.size >= CLUB_MAX_PLAYERS || [...room].some(member =>
        blocked(park.links, member.park.profile) || blocked(member.park.links, park.profile))) continue
      const preferred = park.access.meet && [...room].some(member =>
        member.park.access.meet && friends(park.links, member.park.profile))
      const candidate = (preferred ? CLUB_MAX_PLAYERS : 0) + room.size
      if (candidate > score) { best = room; score = candidate }
    }
    if (best) return best
    const room = new Set<Member>()
    this.rooms.add(room)
    return room
  }

  private broadcast(sender: Member, message: ClubServerMessage) {
    for (const member of sender.room) {
      if (member !== sender && this.visible(sender, member)) send(member.socket, message)
    }
  }

  private music(member: Member, music: ClubMusicState | null) {
    if (!music && !member.player.music) return
    member.player.music = music
    const update = { type: 'club_player_music', playerId: member.player.playerId, music } as const
    this.broadcast(member, update)
    send(member.socket, update)
  }

  private remove(member: Member) {
    const room = member.room
    if (member.socket) this.connections.delete(member.socket)
    this.social.leave(member.player.playerId, this.peers(this.members.values()))
    room.delete(member)
    this.members.delete(member.park.profile)
    this.broadcast(member, { type: 'club_player_left', playerId: member.player.playerId })
    if (!room.size) this.rooms.delete(room)
    this.syncRaceFriends()
  }

  async handleRawMessage(socket: PvpSocket, raw: string) {
    const now = Date.now()
    let rate = this.rates.get(socket)
    if (!rate || now - rate.start >= 1000) {
      rate = { start: now, count: 0 }
      this.rates.set(socket, rate)
    }
    if (++rate.count > 25) {
      if (rate.count === 26) error(socket, 'RATE_LIMITED')
      return
    }
    if (raw.length > 1024) return
    const current = this.connections.get(socket)
    if (current && raw.includes('"park_')) {
      let command
      try { command = parseParkCommand(JSON.parse(raw)) } catch { return }
      if (command) {
        const room = current.room
        const crossPark = command.type === 'park_reply' || command.type === 'park_busy' ||
          (command.type === 'park_action' && command.room)
        const peers = this.peers(crossPark ? this.members.values() : room)
        try { await this.social.command(peers.find(peer => peer.park === current.park)!, peers, command, () => this.refresh(room)) }
        catch { send(socket, { type: 'park_event', kind: 'failed' }) }
        if (command.type === 'park_busy' || command.type === 'park_reply' ||
          (command.type === 'park_action' && ['accept', 'block', 'unfriend'].includes(command.action))) this.syncRaceFriends()
        return
      }
    }
    const msg = parseClubClientMessage(raw)
    if (!msg) return
    if (current) {
      if (msg.type === 'park_name') {
        if (!isValidPlayerName(msg.name)) return error(socket, 'INVALID_NAME')
        current.player.name = msg.name
        this.syncRaceFriends()
        this.broadcast(current, { type: 'park_player_name', playerId: current.player.playerId, name: msg.name })
      }
      if (msg.type === 'club_leave') this.remove(current)
      if (msg.type === 'club_music_stop') this.music(current, null)
      if (msg.type === 'club_music_set') {
        const { type, ...track } = msg
        const old = current.player.music
        // A volume adjustment must not restart the loop for everyone.
        const same = old?.videoId === track.videoId && old.startSec === track.startSec && old.endSec === track.endSec
        this.music(current, track.playing ? { ...track, startedAtMs: same ? old.startedAtMs : now } : null)
      }
      if (msg.type === 'club_state') {
        const { type, ...state } = msg
        Object.assign(current.player, state)
        this.broadcast(current, { type: 'club_player_state', playerId: current.player.playerId, ...state })
      }
      return
    }
    if (msg.type !== 'park_enter') return
    const name = msg.name
    if (!isValidPlayerName(name)) return error(socket, 'INVALID_NAME')
    if (this.joining.has(socket)) return
    this.joining.add(socket)
    let park: ParkMember | undefined
    try { park = await this.social.identify(msg.park) }
    catch { /* Storage unavailable. */ }
    finally { this.joining.delete(socket) }
    if (!socket.isOpen()) return
    if (!park) return error(socket, 'UNAVAILABLE')

    let member = this.members.get(park.profile)
    if (member && msg.reconnectToken && member.token !== msg.reconnectToken)
      return error(socket, 'UNAVAILABLE')
    if (member) {
      member.park.links = park.links
      member.park.access.meet = park.access.meet
      if (member.player.name !== name) {
        member.player.name = name
        this.broadcast(member, { type: 'park_player_name', playerId: member.player.playerId, name })
      }
      clearTimeout(member.expiry)
      if (member.socket) {
        this.connections.delete(member.socket)
        member.socket.close(4001, 'Park session replaced')
      }
      if (!msg.reconnectToken) member.token = crypto.randomUUID()
    } else {
      const room = this.roomFor(park)
      member = {
        room, park, token: crypto.randomUUID(),
        player: { playerId: crypto.randomUUID(), name, ...arrival(room), yaw: 0, moving: false, action: 'idle', music: null },
      }
      this.members.set(park.profile, member)
      room.add(member)
      this.broadcast(member, { type: 'club_player_joined', player: member.player })
    }
    const room = member.room
    member.socket = socket
    this.connections.set(socket, member)
    send(socket, { type: 'club_joined', selfId: member.player.playerId, serverNow: now,
      reconnectToken: member.token, players: [...room].filter(m => this.visible(member, m)).map(m => m.player) })
    if (member.park) {
      const peers = this.peers(room)
      for (const peer of peers) this.social.sync(peer, peers)
      this.syncRaceFriends()
    }
  }

  handleClose(socket: PvpSocket) {
    const member = this.connections.get(socket)
    if (!member) return
    this.connections.delete(socket)
    member.socket = undefined
    this.social.leave(member.player.playerId, this.peers(this.members.values()))
    this.syncRaceFriends()
    this.music(member, null)
    member.player.moving = false
    member.player.action = 'idle'
    const { name, music, ...state } = member.player
    this.broadcast(member, { type: 'club_player_state', ...state })
    member.expiry = setTimeout(() => this.remove(member), CLUB_GRACE_MS)
  }

  dispose() {
    for (const room of this.rooms.values()) for (const member of room) clearTimeout(member.expiry)
    this.connections.clear()
    this.rooms.clear()
    this.members.clear()
  }
}
