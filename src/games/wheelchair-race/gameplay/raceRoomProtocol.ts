import { normalizePresenceLook } from '../../../characterAppearance.ts'
import { isValidPlayerName, normalizePlayerName } from '../../../multiplayer/clubProtocol.ts'
import type { PaceClass } from './raceRules.ts'
import type { RaceTrackId } from '../track/tracks.ts'

import type { RaceHazard, RaceItemSnapshot } from './raceSimulationItems.ts'

export const raceRoomPath = '/ws/race'
export const raceRoomCapacity = 6

export type RaceEmoteId = 'wave' | 'fire' | 'trophy' | 'gg'
export const RACE_EMOTES: readonly RaceEmoteId[] = ['wave', 'fire', 'trophy', 'gg']

type RacerIdentity = { name?: string; look?: string | null }

export type RaceRoomCommand =
  | ({ type: 'race_create'; token: string } & RacerIdentity)
  | ({ type: 'race_quick_match'; token: string } & RacerIdentity)
  | ({ type: 'race_join'; token: string; code: string; ticket?: string; resume?: string } & RacerIdentity)
  | { type: 'race_car'; pace: PaceClass }
  | { type: 'race_config'; pace?: PaceClass; trackId?: RaceTrackId; laps?: number }
  | { type: 'race_ready'; ready: boolean }
  | { type: 'race_push_off' }
  | { type: 'race_emote'; emote: RaceEmoteId }
  | { type: 'race_input'; round: number; seq: number; steer: number; throttle?: number; brake?: number; drift?: boolean; driftCancel?: boolean }
  | { type: 'race_item'; round: number }
  | { type: 'race_trick'; round: number }
  | { type: 'race_rematch' | 'race_leave' }

export type RaceRoomError = 'invalid' | 'unavailable' | 'unauthorized' | 'full' | 'in_progress'

export type RaceRoomEvent =
  | { type: 'race_joined'; code: string; seat: string }
  | { type: 'race_error'; code: RaceRoomError }
  | {
    type: 'race_state'
    phase: 'lobby' | 'countdown' | 'running' | 'finished'
    round: number
    countdownMs: number
    tick: number
    trackId?: RaceTrackId
    laps?: number
    pace?: PaceClass
    reservedSeats?: number
    result?: { id: string; rewards: Record<string, number> }
    seats: (RacerIdentity & { id: string; pace: PaceClass; ready: boolean; connected: boolean; emote?: RaceEmoteId })[]
    items?: { lanterns: number[]; hazards: RaceHazard[] }
    cars: (Partial<RaceItemSnapshot> & { id: string; total: number; lat: number; speed: number; heading?: number; velS?: number; velLat?: number; lap: number; finishTick: number | null; bot: boolean; fallSec?: number; boost?: boolean; kite?: boolean; wobble?: boolean; carve?: boolean; carveLevel?: 0 | 1 | 2 | 3; carveSign?: number; driftHop?: number; turboLevel?: 0 | 1 | 2; driftReleaseTick?: number; driftReleaseLevel?: 0 | 1 | 2 | 3; trickUntil?: number; jump?: { active: boolean; gap: boolean; elapsed: number; trickAt: number }; xuCount?: number; coinMask?: number; coinsCollected?: number; pickupSeq?: number; drafting?: boolean })[]
    order: string[]
  }

export function parseRaceRoomCommand(raw: string): RaceRoomCommand | null {
  if (raw.length > 2048) return null
  let value: Record<string, unknown>
  try { value = JSON.parse(raw) } catch { return null }
  if (!value || typeof value !== 'object' || 'seat' in value || 'playerId' in value) return null
  const { type, token, code, ticket, pace, ready, round, seq, steer, resume } = value
  switch (type) {
    case 'race_create':
    case 'race_quick_match':
    case 'race_join': {
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null
      const name = typeof value.name === 'string' ? normalizePlayerName(value.name) : ''
      const identity = { name: isValidPlayerName(name) ? name : undefined, look: normalizePresenceLook(value.look) }
      if (type === 'race_create' || type === 'race_quick_match') return { type, token, ...identity }
      if (typeof code === 'string' && /^[A-Z0-9]{6}$/i.test(code) &&
        (ticket === undefined || (typeof ticket === 'string' && ticket.length === 36)) &&
        (resume === undefined || (typeof resume === 'string' && resume.length === 36)))
        return { type, token, code: code.toUpperCase(), ticket, resume, ...identity }
      return null
    }
    case 'race_push_off': return { type }
    case 'race_emote':
      return value.emote === 'wave' || value.emote === 'fire' || value.emote === 'trophy' || value.emote === 'gg'
        ? { type, emote: value.emote } : null
    case 'race_car':
      return pace === 'stroll' || pace === 'brisk' || pace === 'express' ? { type, pace } : null
    case 'race_config': {
      const next: Extract<RaceRoomCommand, { type: 'race_config' }> = { type }
      if (pace !== undefined) {
        if (pace !== 'stroll' && pace !== 'brisk' && pace !== 'express') return null
        next.pace = pace
      }
      if (value.trackId !== undefined) {
        if (value.trackId !== 'city' && value.trackId !== 'skySerpent') return null
        next.trackId = value.trackId
      }
      if (value.laps !== undefined) {
        if (typeof value.laps !== 'number' || !Number.isInteger(value.laps) || value.laps < 1 || value.laps > 3) return null
        next.laps = value.laps
      }
      return next
    }
    case 'race_ready': return typeof ready === 'boolean' ? { type, ready } : null
    case 'race_input': {
      if (typeof round !== 'number' || !Number.isSafeInteger(round) || typeof seq !== 'number' ||
        !Number.isSafeInteger(seq) || seq < 0 || typeof steer !== 'number' || !Number.isFinite(steer) || Math.abs(steer) > 1) return null
      const throttle = value.throttle
      const brake = value.brake
      const drift = value.drift
      const driftCancel = value.driftCancel
      if (throttle !== undefined && (typeof throttle !== 'number' || !Number.isFinite(throttle) || throttle < 0 || throttle > 1)) return null
      if (brake !== undefined && (typeof brake !== 'number' || !Number.isFinite(brake) || brake < 0 || brake > 1)) return null
      if (drift !== undefined && typeof drift !== 'boolean') return null
      if (driftCancel !== undefined && typeof driftCancel !== 'boolean') return null
      return { type, round, seq, steer, ...(throttle !== undefined ? { throttle } : {}), ...(brake !== undefined ? { brake } : {}), ...(drift !== undefined ? { drift } : {}), ...(driftCancel !== undefined ? { driftCancel } : {}) }
    }
    case 'race_item':
    case 'race_trick': return typeof round === 'number' && Number.isSafeInteger(round) ? { type, round } : null
    case 'race_rematch':
    case 'race_leave': return { type }
    default: return null
  }
}
