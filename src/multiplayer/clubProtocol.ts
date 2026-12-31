import { parseParkAccess, type ParkAccess } from './park/protocol.ts'
import { normalizePresenceLook } from '../characterAppearance.ts'
import { maxMusicDuration, validateTrimRange, videoIdPattern } from '../musicMath.ts'

export const CLUB_MAX_PLAYERS = 8
export const CLUB_NAME_MIN = 2
export const CLUB_NAME_MAX = 16
export const CLUB_GRACE_MS = 15000
export const clubErrors = {
  INVALID_NAME: 'Enter a display name with 2 to 16 characters.',
  UNAVAILABLE: 'Online park is unavailable.',
  RATE_LIMITED: 'Too many requests. Try again shortly.',
}
export const CLUB_SEQUENCE_MAX = 2_147_483_647
export type ClubGoku = { form: 'base' | 'gold'; transformSeq: number; kamehamehaSeq: number }
export type ClubPose = {
  x: number; z: number; yaw: number; moving: boolean; action: 'idle' | 'sipJuice'; sipSeq?: number; look?: string | null; goku?: ClubGoku
  /** Beyond the old gate: which map they are on. Everybody has a world of their own there, so only those on the same one see each other. */
  land?: number
}
export type MusicClip = {
  videoId: string; title: string; startSec: number; endSec: number; volume: number; playing: boolean
}
export type ClubMusicState = MusicClip & { startedAtMs: number }
export type ClubPlayerSnapshot = ClubPose & { playerId: string; name: string; music: ClubMusicState | null }
export type ClubClientMessage =
  | { type: 'park_enter'; name: string; park: ParkAccess; reconnectToken?: string }
  | { type: 'park_name'; name: string }
  | { type: 'club_leave' }
  | ({ type: 'club_music_set' } & MusicClip)
  | { type: 'club_music_stop' }
  | ({ type: 'club_state' } & ClubPose)
export type ClubServerMessage =
  | { type: 'club_joined'; selfId: string; reconnectToken: string; players: ClubPlayerSnapshot[]; serverNow?: number }
  | { type: 'club_player_music'; playerId: string; music: ClubMusicState | null }
  | { type: 'club_player_joined'; player: ClubPlayerSnapshot }
  | { type: 'park_player_name'; playerId: string; name: string }
  | { type: 'club_player_left'; playerId: string }
  | ({ type: 'club_player_state'; playerId: string } & ClubPose)
  | { type: 'club_error'; code: string; message: string }

export function normalizePlayerName(raw: string) { return raw.trim().normalize('NFC') }
export function isValidPlayerName(name: string) {
  const length = [...name].length
  return length >= CLUB_NAME_MIN && length <= CLUB_NAME_MAX && !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(name) &&
    /[^\s\p{Default_Ignorable_Code_Point}]/u.test(name)
}

function decode(raw: string): Record<string, unknown> {
  try { return JSON.parse(raw) ?? {} } catch { return {} }
}
function gokuState(value: unknown): ClubGoku | undefined {
  if (!value || typeof value !== 'object') return undefined
  const m = value as Record<string, unknown>
  const validSeq = (seq: unknown) => typeof seq === 'number' && Number.isSafeInteger(seq) && seq >= 0 && seq <= CLUB_SEQUENCE_MAX
  if ((m.form !== 'base' && m.form !== 'gold') || !validSeq(m.transformSeq) || !validSeq(m.kamehamehaSeq)) return undefined
  return { form: m.form, transformSeq: m.transformSeq as number, kamehamehaSeq: m.kamehamehaSeq as number }
}
function pose(m: Record<string, unknown>): ClubPose | null {
  const { x, z, yaw, moving, action = 'idle', sipSeq, land } = m
  if (land !== undefined && (typeof land !== 'number' || !Number.isInteger(land) || land < 0 || land > 99)) return null
  if (sipSeq !== undefined && (typeof sipSeq !== 'number' || !Number.isSafeInteger(sipSeq) || sipSeq < 0)) return null
  if (typeof x !== 'number' || typeof z !== 'number' || typeof yaw !== 'number' ||
      !(Math.abs(x) <= 1000 && Math.abs(z) <= 1000 && Math.abs(yaw) <= 1e6) ||
      typeof moving !== 'boolean' || (action !== 'idle' && action !== 'sipJuice')) return null
  const look = normalizePresenceLook(m.look)
  const goku = gokuState(m.goku)
  return { x, z, yaw, moving, action, sipSeq, land, ...(look !== undefined && { look }), ...(goku && { goku }) }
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

// The engine returns a localized error for invalid names.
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
  const park = parseParkAccess(m.park)
  if (type === 'park_name') return { type, name }
  if (type === 'park_enter' && park && m.code === undefined
    && (reconnectToken === undefined || typeof reconnectToken === 'string')) {
    return { type, name, park, reconnectToken }
  }
  return null
}

export function parseClubServerMessage(raw: string): ClubServerMessage | null {
  const m = decode(raw)
  const { type, code, players, playerId, reconnectToken, selfId } = m
  if (type === 'club_joined' &&
      typeof selfId === 'string' && typeof reconnectToken === 'string' && Array.isArray(players) &&
      players.length <= CLUB_MAX_PLAYERS) {
    if (m.serverNow !== undefined && (typeof m.serverNow !== 'number' || !Number.isSafeInteger(m.serverNow))) return null
    const snapshots = players.map(player)
    if (snapshots.every(snapshot => snapshot !== null) && snapshots.some(p => p.playerId === selfId))
      return { type, players: snapshots, reconnectToken, selfId,
        ...(typeof m.serverNow === 'number' && { serverNow: m.serverNow }) }
  }
  if (type === 'club_player_music' && typeof playerId === 'string' && validMusic(m.music))
    return { type, playerId, music: m.music }
  const joined = type === 'club_player_joined' ? player(m.player) : null
  if (joined) return { type: 'club_player_joined', player: joined }
  if (type === 'park_player_name' && typeof playerId === 'string'
    && typeof m.name === 'string' && isValidPlayerName(m.name)) return { type, playerId, name: m.name }
  if (type === 'club_player_left' && typeof playerId === 'string') return { type, playerId }
  if (type === 'club_player_state' && typeof playerId === 'string') {
    const state = pose(m)
    return state && { type, playerId, ...state }
  }
  if (type === 'club_error' && typeof code === 'string' && code.length > 0 &&
      typeof m.message === 'string') return { type, code, message: m.message }
  return null
}
