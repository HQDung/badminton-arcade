import { singlesGate, type Point } from './walkmap'

export type CourtMenuStep = 'closed' | 'mode' | 'pvp'
export type PvpStatus = 'idle' | 'creating' | 'joining'

export type CourtMenuState = {
  step: CourtMenuStep
  roomCode: string
  pvpStatus: PvpStatus
  pvpMessage: string
}

export const gateApproachRadius = 1.15

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 8)
}

export function isValidRoomCode(code: string): boolean {
  return code.length >= 3 && code.length <= 8
}

export function parseRoomParam(search: string): string | undefined {
  const params = new URLSearchParams(search)
  const raw = params.get('room')
  if (!raw) return undefined
  const normalized = normalizeRoomCode(raw.trim())
  return isValidRoomCode(normalized) ? normalized : undefined
}

export function initialCourtMenu(search: string): CourtMenuState {
  const room = parseRoomParam(search)
  if (room) {
    return {
      step: 'pvp',
      roomCode: room,
      pvpStatus: 'idle',
      pvpMessage: `Room code ${room} is filled in. Select Join Room to connect.`,
    }
  }
  return {
    step: 'closed',
    roomCode: '',
    pvpStatus: 'idle',
    pvpMessage: '',
  }
}

export function nearSinglesGate(point: Point): boolean {
  return Math.hypot(point.x - singlesGate.x, point.z - singlesGate.z) <= gateApproachRadius
}
