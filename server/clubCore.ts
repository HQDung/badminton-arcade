import { ROOM_CODE_ALPHABET } from '../src/multiplayer/protocol.ts'
import {
  CLUB_GRACE_MS, CLUB_MAX_PLAYERS, clubErrors, isValidClubCode, isValidPlayerName,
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
  code: string
  player: ClubPlayerSnapshot
  token: string
  socket?: PvpSocket
  expiry?: ReturnType<typeof setTimeout>
}

function send(socket: PvpSocket | undefined, message: ClubServerMessage) {
  if (socket?.isOpen()) socket.send(JSON.stringify(message))
}

function error(socket: PvpSocket, code: keyof typeof clubErrors) {
  send(socket, { type: 'club_error', code, message: clubErrors[code] })
}

export class ClubRoomEngine {
  private rooms = new Map<string, Set<Member>>()
  private connections = new Map<PvpSocket, Member>()
  private rates = new WeakMap<PvpSocket, { start: number; count: number }>()

  private newCode() {
    let code: string
    do {
      code = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length]).join('')
    } while (this.rooms.has(code))
    return code
  }

  private broadcast(sender: Member, message: ClubServerMessage) {
    for (const member of this.rooms.get(sender.code)!) {
      if (member !== sender) send(member.socket, message)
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
    const room = this.rooms.get(member.code)!
    if (member.socket) this.connections.delete(member.socket)
    room.delete(member)
    this.broadcast(member, { type: 'club_player_left', playerId: member.player.playerId })
    if (!room.size) this.rooms.delete(member.code)
  }

  handleRawMessage(socket: PvpSocket, raw: string) {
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
    const msg = parseClubClientMessage(raw)
    if (!msg) return
    const current = this.connections.get(socket)
    if (current) {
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
    if (msg.type !== 'club_create' && msg.type !== 'club_join') return
    const name = msg.name
    if (!isValidPlayerName(name)) return error(socket, 'INVALID_NAME')
    const code = msg.type === 'club_create' ? this.newCode() : msg.code
    if (!isValidClubCode(code)) return error(socket, 'INVALID_CODE')
    if (msg.type === 'club_create') this.rooms.set(code, new Set())
    const room = this.rooms.get(code)
    if (!room) return error(socket, 'ROOM_NOT_FOUND')
    const existing = [...room].find(m => m.player.name.toLowerCase() === name.toLowerCase())
    let member: Member
    if (msg.type === 'club_join' && msg.reconnectToken !== undefined) {
      if (!existing || existing.token !== msg.reconnectToken) return error(socket, 'ROOM_NOT_FOUND')
      member = existing
      clearTimeout(member.expiry)
      if (member.socket) {
        this.connections.delete(member.socket)
        member.socket.close(1000, 'Reconnected')
      }
    } else {
      if (existing) return error(socket, 'NAME_TAKEN')
      if (room.size >= CLUB_MAX_PLAYERS) return error(socket, 'ROOM_FULL')
      member = {
        code, token: crypto.randomUUID(),
        player: { playerId: crypto.randomUUID(), name, ...arrival(room), yaw: 0, moving: false, action: 'idle', music: null },
      }
      room.add(member)
      this.broadcast(member, { type: 'club_player_joined', player: member.player })
    }
    member.socket = socket
    this.connections.set(socket, member)
    send(socket, { type: 'club_joined', code, selfId: member.player.playerId, serverNow: now,
      reconnectToken: member.token, players: [...room].map(m => m.player) })
  }

  handleClose(socket: PvpSocket) {
    const member = this.connections.get(socket)
    if (!member) return
    this.connections.delete(socket)
    member.socket = undefined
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
  }
}
