import { copyFor, defaultLocale, pvpServerErrorText, type Copy, type PvpServerError } from '../../../i18n'
import { isValidRoomCode4, normalizeRoomCode4 } from '../../../multiplayer/protocol'
import { singlesGate, type Point } from '../../../walkmap'

export type CourtMenuStep = 'closed' | 'mode' | 'pvp'
export type PvpStatus = 'idle' | 'creating' | 'joining'

// The menu keeps a message *key*, not a rendered line, so switching language
// rewords the message already on screen. Server errors keep their code and
// sentence; pvpServerErrorText localizes known codes and falls back to the
// server sentence for unknown ones and free-form parser text.
export type PvpMessage =
  | ''
  | { kind: 'filledIn'; code: string }
  | { kind: 'connecting' }
  | { kind: 'connectFailed' }
  | { kind: 'invalidCode' }
  | { kind: 'joining'; code: string }
  | { kind: 'inviteLink'; url: string }
  | { kind: 'server'; error: PvpServerError }

export type CourtMenuState = {
  step: CourtMenuStep
  roomCode: string
  pvpStatus: PvpStatus
  pvpMessage: PvpMessage
}

export function pvpMessageText(message: PvpMessage, text: Copy = copyFor[defaultLocale]): string {
  if (message === '') return ''
  switch (message.kind) {
    case 'filledIn': return text.pvp.filledIn(message.code)
    case 'connecting': return text.pvp.connecting
    case 'connectFailed': return text.pvp.connectFailed
    case 'invalidCode': return text.pvp.invalidCode
    case 'joining': return text.pvp.joining(message.code)
    case 'inviteLink': return text.pvp.inviteLink(message.url)
    case 'server': return pvpServerErrorText(message.error, text)
  }
}

export const gateApproachRadius = 1.15

function normalizedRoomParam(search: string): string | undefined {
  const params = new URLSearchParams(search)
  const raw = params.get('room')
  if (!raw) return undefined
  return normalizeRoomCode4(raw.trim())
}

export function parseRoomParam(search: string): string | undefined {
  const normalized = normalizedRoomParam(search)
  if (normalized === undefined) return undefined
  return isValidRoomCode4(normalized) ? normalized : undefined
}

export function initialCourtMenu(search: string): CourtMenuState {
  const normalized = normalizedRoomParam(search)
  if (normalized === undefined) {
    return {
      step: 'closed',
      roomCode: '',
      pvpStatus: 'idle',
      pvpMessage: '',
    }
  }
  if (isValidRoomCode4(normalized)) {
    return {
      step: 'pvp',
      roomCode: normalized,
      pvpStatus: 'idle',
      pvpMessage: { kind: 'filledIn', code: normalized },
    }
  }
  // A present but unjoinable invite link still opens the 1v1 menu, with
  // the normalized code filled in and the invalid-code message shown.
  return {
    step: 'pvp',
    roomCode: normalized,
    pvpStatus: 'idle',
    pvpMessage: { kind: 'invalidCode' },
  }
}

export function nearSinglesGate(point: Point): boolean {
  return Math.hypot(point.x - singlesGate.x, point.z - singlesGate.z) <= gateApproachRadius
}
