export type PvpVenue = 'ship' | 'stadium'
export type PlayerRole = 'host' | 'guest'
export type Side = 'left' | 'right'
export type RoomPhase = 'waiting' | 'ready' | 'playing' | 'finished'
export type ShotQuality = 'perfect' | 'good' | 'early' | 'late' | 'miss'
export type MatchEndReason = 'miss' | 'disconnect'

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const ROOM_CODE_LENGTH = 4

export type NextShot = {
  shotId: number
  targetPlayer: PlayerRole
  side: Side // Host court coordinates
  from?: { x: number; y: number; z: number } // Host court coordinates
  perfectWindowMs?: number // Effective server window, including network compensation
  launchedAt: number
  contactAt: number
  deadlineAt: number
}

export type RoomPlayerInfo = {
  role: PlayerRole
  connected: boolean
  ready: boolean
  rematch: boolean
}

export type ClientMessage =
  | { type: 'create_room'; venue?: PvpVenue; reconnectToken?: string }
  | { type: 'join_room'; roomCode: string; reconnectToken?: string }
  | { type: 'ready'; ready?: boolean }
  | { type: 'swing'; shotId: number; side: Side; clientAt: number }
  | { type: 'ping'; clientAt: number }
  | { type: 'rematch' }
  | { type: 'leave' }

export type ServerMessage =
  | { type: 'room_created'; roomCode: string; role: 'host'; reconnectToken: string }
  | { type: 'room_joined'; roomCode: string; role: PlayerRole; reconnectToken: string }
  | { type: 'room_state'; venue?: PvpVenue; roomCode: string; state: RoomPhase; players: RoomPlayerInfo[]; streak: number; currentShot: NextShot | null }
  | { type: 'match_start'; venue?: PvpVenue; roomCode: string; seed: number; serverStartAt: number; firstTurn: PlayerRole; firstShot: NextShot }
  | { type: 'shot_result'; shotId: number; hitter: PlayerRole; side: Side; quality: ShotQuality; nextShot: NextShot | null; streak: number }
  | { type: 'match_end'; winner: PlayerRole; reason: MatchEndReason; streak: number }
  | { type: 'pong'; clientAt: number; serverAt: number }
  | { type: 'error'; code: string; message: string; reason?: string }

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isSide(value: unknown): value is Side {
  return value === 'left' || value === 'right'
}

function isOptionalVenue(value: unknown): value is PvpVenue | undefined {
  return value === undefined || value === 'ship' || value === 'stadium'
}

function isRole(value: unknown): value is PlayerRole {
  return value === 'host' || value === 'guest'
}

function isRoomPhase(value: unknown): value is RoomPhase {
  return value === 'waiting' || value === 'ready' || value === 'playing' || value === 'finished'
}

function isShotQuality(value: unknown): value is ShotQuality {
  return value === 'perfect' || value === 'good' || value === 'early' || value === 'late' || value === 'miss'
}

function isMatchEndReason(value: unknown): value is MatchEndReason {
  return value === 'miss' || value === 'disconnect'
}

function isOptionalToken(value: unknown): value is string | undefined {
  return value === undefined || (typeof value === 'string' && value.length >= 4 && value.length <= 64)
}

export function normalizeRoomCode4(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, ROOM_CODE_LENGTH)
}

export function isValidRoomCode4(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false
  for (let i = 0; i < code.length; i += 1) {
    if (!ROOM_CODE_ALPHABET.includes(code[i])) return false
  }
  return true
}

function parseJsonInput(raw: unknown): ParseResult<Record<string, unknown>> {
  let data: unknown = raw
  if (typeof raw === 'string') {
    if (raw.length > 4096) return { ok: false, error: 'Message is too large' }
    try {
      data = JSON.parse(raw)
    } catch {
      return { ok: false, error: 'Invalid JSON' }
    }
  }
  if (!isRecord(data)) return { ok: false, error: 'Message must be an object' }
  return { ok: true, value: data }
}

function isNextShot(value: unknown): value is NextShot {
  if (!isRecord(value)) return false
  return (
    isNonNegativeInt(value.shotId) &&
    isRole(value.targetPlayer) &&
    isSide(value.side) &&
    (value.from === undefined || (isRecord(value.from) &&
      isFiniteNumber(value.from.x) && isFiniteNumber(value.from.y) && isFiniteNumber(value.from.z))) &&
    (value.perfectWindowMs === undefined || isNonNegativeInt(value.perfectWindowMs)) &&
    isFiniteNumber(value.launchedAt) &&
    isFiniteNumber(value.contactAt) &&
    isFiniteNumber(value.deadlineAt)
  )
}

function isRoomPlayerInfo(value: unknown): value is RoomPlayerInfo {
  if (!isRecord(value)) return false
  return (
    isRole(value.role) &&
    typeof value.connected === 'boolean' &&
    typeof value.ready === 'boolean' &&
    typeof value.rematch === 'boolean'
  )
}

export function parseClientMessage(raw: unknown): ParseResult<ClientMessage> {
  const parsed = parseJsonInput(raw)
  if (!parsed.ok) return parsed
  const msg = parsed.value

  switch (msg.type) {
    case 'create_room':
      if (!isOptionalVenue(msg.venue)) return { ok: false, error: 'Invalid court' }
      if (!isOptionalToken(msg.reconnectToken)) {
        return { ok: false, error: 'Invalid reconnect token' }
      }
      return { ok: true, value: { type: 'create_room', ...(msg.venue === undefined ? {} : { venue: msg.venue }), reconnectToken: msg.reconnectToken } }

    case 'join_room': {
      if (typeof msg.roomCode !== 'string') {
        return { ok: false, error: 'Missing room code' }
      }
      const roomCode = normalizeRoomCode4(msg.roomCode.trim())
      if (!isValidRoomCode4(roomCode)) {
        return { ok: false, error: 'Room codes must contain four valid characters' }
      }
      if (!isOptionalToken(msg.reconnectToken)) {
        return { ok: false, error: 'Invalid reconnect token' }
      }
      return { ok: true, value: { type: 'join_room', roomCode, reconnectToken: msg.reconnectToken } }
    }

    case 'ready':
      if (msg.ready !== undefined && typeof msg.ready !== 'boolean') {
        return { ok: false, error: 'Ready must be true or false' }
      }
      return { ok: true, value: { type: 'ready', ready: msg.ready } }

    case 'swing':
      if (!isNonNegativeInt(msg.shotId) || !isSide(msg.side) || !isFiniteNumber(msg.clientAt)) {
        return { ok: false, error: 'Invalid swing message' }
      }
      return { ok: true, value: { type: 'swing', shotId: msg.shotId, side: msg.side, clientAt: msg.clientAt } }

    case 'ping':
      if (!isFiniteNumber(msg.clientAt)) {
        return { ok: false, error: 'Invalid ping message' }
      }
      return { ok: true, value: { type: 'ping', clientAt: msg.clientAt } }

    case 'rematch':
      return { ok: true, value: { type: 'rematch' } }

    case 'leave':
      return { ok: true, value: { type: 'leave' } }

    default:
      return { ok: false, error: 'Unsupported client message type' }
  }
}

export function parseServerMessage(raw: unknown): ParseResult<ServerMessage> {
  const parsed = parseJsonInput(raw)
  if (!parsed.ok) return parsed
  const msg = parsed.value

  switch (msg.type) {
    case 'room_created':
      if (typeof msg.roomCode !== 'string' || msg.role !== 'host' || typeof msg.reconnectToken !== 'string') {
        return { ok: false, error: 'Invalid room_created message' }
      }
      return { ok: true, value: { type: 'room_created', roomCode: msg.roomCode, role: 'host', reconnectToken: msg.reconnectToken } }

    case 'room_joined':
      if (typeof msg.roomCode !== 'string' || !isRole(msg.role) || typeof msg.reconnectToken !== 'string') {
        return { ok: false, error: 'Invalid room_joined message' }
      }
      return { ok: true, value: { type: 'room_joined', roomCode: msg.roomCode, role: msg.role, reconnectToken: msg.reconnectToken } }

    case 'room_state':
      if (
        !isOptionalVenue(msg.venue) ||
        typeof msg.roomCode !== 'string' ||
        !isRoomPhase(msg.state) ||
        !Array.isArray(msg.players) ||
        !msg.players.every(isRoomPlayerInfo) ||
        !isNonNegativeInt(msg.streak) ||
        !(msg.currentShot === null || isNextShot(msg.currentShot))
      ) {
        return { ok: false, error: 'Invalid room_state message' }
      }
      return {
        ok: true,
        value: {
          type: 'room_state',
          ...(msg.venue === undefined ? {} : { venue: msg.venue }),
          roomCode: msg.roomCode,
          state: msg.state,
          players: msg.players,
          streak: msg.streak,
          currentShot: msg.currentShot,
        },
      }

    case 'match_start':
      if (
        !isOptionalVenue(msg.venue) ||
        typeof msg.roomCode !== 'string' ||
        !isNonNegativeInt(msg.seed) ||
        !isFiniteNumber(msg.serverStartAt) ||
        !isRole(msg.firstTurn) ||
        !isNextShot(msg.firstShot)
      ) {
        return { ok: false, error: 'Invalid match_start message' }
      }
      return {
        ok: true,
        value: {
          type: 'match_start',
          ...(msg.venue === undefined ? {} : { venue: msg.venue }),
          roomCode: msg.roomCode,
          seed: msg.seed,
          serverStartAt: msg.serverStartAt,
          firstTurn: msg.firstTurn,
          firstShot: msg.firstShot,
        },
      }

    case 'shot_result':
      if (
        !isNonNegativeInt(msg.shotId) ||
        !isRole(msg.hitter) ||
        !isSide(msg.side) ||
        !isShotQuality(msg.quality) ||
        !(msg.nextShot === null || isNextShot(msg.nextShot)) ||
        !isNonNegativeInt(msg.streak)
      ) {
        return { ok: false, error: 'Invalid shot_result message' }
      }
      return {
        ok: true,
        value: {
          type: 'shot_result',
          shotId: msg.shotId,
          hitter: msg.hitter,
          side: msg.side,
          quality: msg.quality,
          nextShot: msg.nextShot,
          streak: msg.streak,
        },
      }

    case 'match_end':
      if (!isRole(msg.winner) || !isMatchEndReason(msg.reason) || !isNonNegativeInt(msg.streak)) {
        return { ok: false, error: 'Invalid match_end message' }
      }
      return {
        ok: true,
        value: {
          type: 'match_end',
          winner: msg.winner,
          reason: msg.reason,
          streak: msg.streak,
        },
      }

    case 'pong':
      if (!isFiniteNumber(msg.clientAt) || !isFiniteNumber(msg.serverAt)) {
        return { ok: false, error: 'Invalid pong message' }
      }
      return { ok: true, value: { type: 'pong', clientAt: msg.clientAt, serverAt: msg.serverAt } }

    case 'error':
      if (typeof msg.code !== 'string' || typeof msg.message !== 'string' ||
          (msg.reason !== undefined && typeof msg.reason !== 'string')) {
        return { ok: false, error: 'Invalid error message' }
      }
      return {
        ok: true,
        value: { type: 'error', code: msg.code, message: msg.message, ...(msg.reason === undefined ? {} : { reason: msg.reason }) },
      }

    default:
      return { ok: false, error: 'Unsupported server message type' }
  }
}
