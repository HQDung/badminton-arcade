// WebSocket protocol for online multiplayer "Đấm vào mồm" (Jawbreaker Ring).
// Shared by the client, local Node WS server, and Cloudflare Durable Object. No DOM or Babylon.
import { normalizePresenceLook } from '../../../characterAppearance.ts'
import { isValidPlayerName, normalizePlayerName } from '../../../multiplayer/clubProtocol.ts'
import { BOXING_MAX_FIGHTERS, BOXING_MIN_FIGHTERS } from './boxingRules.ts'

export const boxingRoomPath = '/ws/boxing'
export const boxingRoomCapacity = BOXING_MAX_FIGHTERS

export type BoxingRoomCommand =
  | { type: 'boxing_create'; name?: string; look?: string | null; maxFighters?: number; fillBots?: boolean }
  | { type: 'boxing_join'; code: string; name?: string; look?: string | null }
  | { type: 'boxing_ready'; ready: boolean }
  | { type: 'boxing_start' }
  | { type: 'boxing_input'; moveX: number; moveZ: number; punchHeld: boolean; dash: boolean }
  | { type: 'boxing_rematch' }
  | { type: 'boxing_leave' }

export type BoxingRoomError = 'invalid' | 'not_found' | 'full' | 'in_progress' | 'need_players'

export type BoxingSeatView = {
  id: string
  name: string
  color: string
  look?: string | null
  ready: boolean
  connected: boolean
  host: boolean
}

export type BoxingFighterNet = {
  id: string
  name: string
  color: string
  look?: string | null
  bot: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  yaw: number
  daze: number
  alive: boolean
  stunSec: number
  punchActiveSec: number
  chargeSec: number
  kos: number
}

export type BoxingRoomEvent =
  | { type: 'boxing_joined'; code: string; seat: string; host: boolean }
  | { type: 'boxing_error'; code: BoxingRoomError }
  | {
    type: 'boxing_state'
    code: string
    phase: 'lobby' | 'countdown' | 'fighting' | 'finished'
    countdownSec: number
    elapsedSec: number
    suddenDeath: boolean
    winnerIndex: number
    lastKoVictim: number
    lastKoAttacker: number
    lastHitPower: number
    maxFighters: number
    fillBots: boolean
    seats: BoxingSeatView[]
    fighters: BoxingFighterNet[]
  }

function clampAxis(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0
  return Math.max(-1, Math.min(1, v))
}

export function parseBoxingRoomCommand(raw: string): BoxingRoomCommand | null {
  if (raw.length > 2048) return null
  let value: Record<string, unknown>
  try { value = JSON.parse(raw) } catch { return null }
  if (!value || typeof value !== 'object') return null

  const { type } = value
  switch (type) {
    case 'boxing_create': {
      const name = typeof value.name === 'string' ? normalizePlayerName(value.name) : ''
      const maxRaw = typeof value.maxFighters === 'number' && Number.isSafeInteger(value.maxFighters) ? value.maxFighters : undefined
      const maxFighters = maxRaw !== undefined ? Math.max(BOXING_MIN_FIGHTERS, Math.min(BOXING_MAX_FIGHTERS, maxRaw)) : undefined
      return {
        type,
        name: isValidPlayerName(name) ? name : undefined,
        look: normalizePresenceLook(value.look),
        maxFighters,
        fillBots: typeof value.fillBots === 'boolean' ? value.fillBots : true,
      }
    }
    case 'boxing_join': {
      if (typeof value.code !== 'string' || !/^[A-Z0-9]{6}$/i.test(value.code)) return null
      const name = typeof value.name === 'string' ? normalizePlayerName(value.name) : ''
      return {
        type,
        code: value.code.toUpperCase(),
        name: isValidPlayerName(name) ? name : undefined,
        look: normalizePresenceLook(value.look),
      }
    }
    case 'boxing_ready':
      return typeof value.ready === 'boolean' ? { type, ready: value.ready } : null
    case 'boxing_start':
      return { type }
    case 'boxing_input':
      return {
        type,
        moveX: clampAxis(value.moveX),
        moveZ: clampAxis(value.moveZ),
        punchHeld: Boolean(value.punchHeld),
        dash: Boolean(value.dash),
      }
    case 'boxing_rematch':
    case 'boxing_leave':
      return { type }
    default:
      return null
  }
}

export function boxingSocketUrl(locationObj?: { protocol: string; host: string }): string {
  const loc = locationObj ?? (typeof window !== 'undefined' ? window.location : { protocol: 'http:', host: 'localhost:8787' })
  const proto = loc.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${loc.host}${boxingRoomPath}`
}
