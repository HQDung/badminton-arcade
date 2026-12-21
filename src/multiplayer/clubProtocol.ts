import { normalizePresenceLook } from '../characterAppearance.ts'
import { ROOM_CODE_ALPHABET } from './protocol.ts'
import { maxMusicDuration, validateTrimRange, videoIdPattern } from '../musicMath.ts'

export const CLUB_MAX_PLAYERS = 8
export const CLUB_CODE_MIN = 4
export const CLUB_CODE_MAX = 6
export const CLUB_NAME_MIN = 2
export const CLUB_NAME_MAX = 16
export const CLUB_GRACE_MS = 15000
export const clubErrors = {
  INVALID_NAME: 'Enter a display name with 2 to 16 characters.',
  INVALID_CODE: 'Enter a 4 to 6 character room code (no I, O, 0 or 1).',
  NAME_TAKEN: 'That name is taken. Try another.',
  ROOM_FULL: 'This room is full (8/8).',
  ROOM_NOT_FOUND: 'Room not found. Check the code or create a room.',
  RATE_LIMITED: 'Too many requests. Try again shortly.',
}
export type ClubPose = {
  x: number; z: number; yaw: number; moving: boolean; action: 'idle' | 'sipJuice'; sipSeq?: number; look?: string | null
}
export type MusicClip = {
  videoId: string; title: string; startSec: number; endSec: number; volume: number; playing: boolean
}
export type ClubMusicState = MusicClip & { startedAtMs: number }
export type ClubPlayerSnapshot = ClubPose & { playerId: string; name: string; music: ClubMusicState | null }
export type ClubClientMessage =
  | { type: 'club_create'; name: string }
  | { type: 'club_join'; code: string; name: string; reconnectToken?: string }
  | { type: 'club_leave' }
  | ({ type: 'club_music_set' } & MusicClip)
  | { type: 'club_music_stop' }
  | ({ type: 'club_state' } & ClubPose)
export type ClubServerMessage =
  | { type: 'club_joined'; code: string; selfId: string; reconnectToken: string; players: ClubPlayerSnapshot[]; serverNow?: number }
  | { type: 'club_player_music'; playerId: string; music: ClubMusicState | null }
  | { type: 'club_player_joined'; player: ClubPlayerSnapshot }
  | { type: 'club_player_left'; playerId: string }
  | ({ type: 'club_player_state'; playerId: string } & ClubPose)
  | { type: 'club_error'; code: string; message: string }

export function normalizeClubCode(raw: string) { return raw.trim().toUpperCase() }
export function isValidClubCode(code: string) {
  return code.length >= CLUB_CODE_MIN && code.length <= CLUB_CODE_MAX &&
    [...code].every(c => ROOM_CODE_ALPHABET.includes(c))
}
export function normalizePlayerName(raw: string) { return raw.trim().normalize('NFC') }
export function isValidPlayerName(name: string) {
  const length = [...name].length
  return length >= CLUB_NAME_MIN && length <= CLUB_NAME_MAX && !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(name) &&
    /[^\s\p{Default_Ignorable_Code_Point}]/u.test(name)
}

function decode(raw: string): Record<string, unknown> {
  try { return JSON.parse(raw) ?? {} } catch { return {} }
}
function pose(m: Record<string, unknown>): ClubPose | null {
  const { x, z, yaw, moving, action = 'idle', sipSeq } = m
  if (sipSeq !== undefined && (typeof sipSeq !== 'number' || !Number.isSafeInteger(sipSeq) || sipSeq < 0)) return null
  if (typeof x !== 'number' || typeof z !== 'number' || typeof yaw !== 'number' ||
      !(Math.abs(x) <= 1000 && Math.abs(z) <= 1000 && Math.abs(yaw) <= 1e6) ||
      typeof moving !== 'boolean' || (action !== 'idle' && action !== 'sipJuice')) return null
  const look = normalizePresenceLook(m.look)
  return { x, z, yaw, moving, action, sipSeq, ...(look !== undefined && { look }) }
}
function clip(m: Record<string, unknown>): MusicClip | null {
  const { videoId, title, startSec, endSec, volume, playing } = m
  const cleanTitle = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : ''
  if (typeof videoId !== 'string' || !videoIdPattern.test(videoId) ||
      !cleanTitle || cleanTitle.length > 160 ||
      typeof startSec !== 'number' || typeof endSec !== 'number' ||
      !validateTrimRange(startSec, endSec, maxMusicDuration) ||
      typeof volume !== 'number' || !Number.isInteger(volume) || volume < 0 || volume > 100 ||
      typeof playing !== 'boolean') return null
  return { videoId, title: cleanTitle, startSec, endSec, volume, playing }
}

function validMusic(value: unknown): value is ClubMusicState | null {
  if (value === null) return true
  if (!value || typeof value !== 'object') return false
  const m = value as Record<string, unknown>
  return Number.isSafeInteger(m.startedAtMs) && Number(m.startedAtMs) >= 0 && !!clip(m)
}

function player(value: unknown): ClubPlayerSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const m = value as Record<string, unknown>
  if (typeof m.playerId !== 'string' || typeof m.name !== 'string' || !isValidPlayerName(m.name) ||
      m.action === undefined) return null
  if (m.music !== undefined && !validMusic(m.music)) return null
  const state = pose(m)
  return state && { ...state, playerId: m.playerId, name: m.name, music: (m.music ?? null) as ClubMusicState | null }
}

// Keep invalid name/code strings for the engine to return field-specific errors.
export function parseClubClientMessage(raw: string): ClubClientMessage | null {
  const m = decode(raw)
  const { type, reconnectToken } = m
  if (type === 'club_leave') return { type }
  if (type === 'club_music_stop') return { type }
  if (type === 'club_music_set') {
    const music = clip(m)
    return music && { type, ...music }
  }
  if (type === 'club_state') {
    const state = pose(m)
    return state && { type, ...state }
  }
  const name = typeof m.name === 'string' ? normalizePlayerName(m.name) : ''
  if (type === 'club_create') return { type, name }
  if (type === 'club_join' && (reconnectToken === undefined || typeof reconnectToken === 'string')) {
    return { type, name, code: typeof m.code === 'string' ? normalizeClubCode(m.code) : '', reconnectToken }
  }
  return null
}

export function parseClubServerMessage(raw: string): ClubServerMessage | null {
  const m = decode(raw)
  const { type, code, players, playerId, reconnectToken, selfId } = m
  if (type === 'club_joined' && typeof code === 'string' && isValidClubCode(code) &&
      typeof selfId === 'string' && typeof reconnectToken === 'string' && Array.isArray(players) &&
      players.length <= CLUB_MAX_PLAYERS) {
    if (m.serverNow !== undefined && (typeof m.serverNow !== 'number' || !Number.isSafeInteger(m.serverNow))) return null
    const snapshots = players.map(player)
    if (snapshots.every(snapshot => snapshot !== null) && snapshots.some(p => p.playerId === selfId))
      return { type, code, players: snapshots, reconnectToken, selfId,
        ...(typeof m.serverNow === 'number' && { serverNow: m.serverNow }) }
  }
  if (type === 'club_player_music' && typeof playerId === 'string' && validMusic(m.music))
    return { type, playerId, music: m.music }
  const joined = type === 'club_player_joined' ? player(m.player) : null
  if (joined) return { type: 'club_player_joined', player: joined }
  if (type === 'club_player_left' && typeof playerId === 'string') return { type, playerId }
  if (type === 'club_player_state' && typeof playerId === 'string') {
    const state = pose(m)
    return state && { type, playerId, ...state }
  }
  if (type === 'club_error' && typeof code === 'string' && code.length > 0 &&
      typeof m.message === 'string') return { type, code, message: m.message }
  return null
}
