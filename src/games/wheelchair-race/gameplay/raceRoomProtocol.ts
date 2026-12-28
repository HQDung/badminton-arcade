import type { PaceClass } from './raceRules.ts'

import type { RaceHazard, RaceItemSnapshot } from './raceSimulationItems.ts'

export const raceRoomPath = '/ws/race'
export const raceRoomCapacity = 6

export type RaceRoomCommand =
  | { type: 'race_create'; token: string }
  | { type: 'race_join'; token: string; code: string; ticket?: string; resume?: string }
  | { type: 'race_car'; pace: PaceClass }
  | { type: 'race_ready'; ready: boolean }
  | { type: 'race_input'; round: number; seq: number; steer: number }
  | { type: 'race_item'; round: number }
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
    reservedSeats?: number
    result?: { id: string; rewards: Record<string, number> }
    seats: { id: string; pace: PaceClass; ready: boolean; connected: boolean }[]
    items?: { lanterns: number[]; hazards: RaceHazard[] }
    cars: (Partial<RaceItemSnapshot> & { id: string; total: number; lat: number; speed: number; lap: number; finishTick: number | null; bot: boolean; boost?: boolean; kite?: boolean; wobble?: boolean; carve?: boolean })[]
    order: string[]
  }

export function parseRaceRoomCommand(raw: string): RaceRoomCommand | null {
  if (raw.length > 512) return null
  let value: Record<string, unknown>
  try { value = JSON.parse(raw) } catch { return null }
  if (!value || typeof value !== 'object' || 'seat' in value || 'playerId' in value) return null
  const { type, token, code, ticket, pace, ready, round, seq, steer, resume } = value
  switch (type) {
    case 'race_create':
    case 'race_join':
      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null
      if (type === 'race_create') return { type, token }
      if (typeof code === 'string' && /^[A-Z0-9]{6}$/i.test(code) &&
        (ticket === undefined || (typeof ticket === 'string' && ticket.length === 36)) &&
        (resume === undefined || (typeof resume === 'string' && resume.length === 36)))
        return { type, token, code: code.toUpperCase(), ticket, resume }
      return null
    case 'race_car':
      return pace === 'stroll' || pace === 'brisk' || pace === 'express' ? { type, pace } : null
    case 'race_ready': return typeof ready === 'boolean' ? { type, ready } : null
    case 'race_input':
      if (typeof round === 'number' && Number.isSafeInteger(round) && typeof seq === 'number' &&
        Number.isSafeInteger(seq) && seq >= 0 && typeof steer === 'number' && Math.abs(steer) <= 1)
        return { type, round, seq, steer }
      return null
    case 'race_item': return typeof round === 'number' && Number.isSafeInteger(round) ? { type, round } : null
    case 'race_rematch':
    case 'race_leave': return { type }
    default: return null
  }
}
