import { afterEach, describe, expect, it, vi } from 'vitest'
import { PvpRoomEngine } from '../server/roomCore'
import { ClubRoomEngine } from '../server/clubCore'
import {
  arcadeEndText, arcadeStatusText, clubErrorText, copyFor, pvpServerErrorText,
  type ArcadeStatus, type PvpServerError,
} from './i18n'
import { pvpMessageText, type PvpMessage } from './games/badminton/app/courtMenu'
import { parseServerMessage, type ServerMessage } from './multiplayer/protocol'
import { clubErrors, parseClubServerMessage } from './multiplayer/clubProtocol'

type ErrorMessage = Extract<ServerMessage, { type: 'error' }>
type WireMessage = Record<string, any>

function fakeSocket() {
  const sent: WireMessage[] = []
  const state = { open: true }
  return {
    sent,
    state,
    sock: {
      isOpen: () => state.open,
      send(raw: string) { sent.push(JSON.parse(raw)) },
      close() { state.open = false },
    },
  }
}

function expectPvpMessage(error: PvpServerError, en: string, vi: string) {
  const message: PvpMessage = { kind: 'server', error }
  expect(pvpMessageText(message, copyFor.en)).toBe(en)
  expect(pvpMessageText(message, copyFor.vi)).toBe(vi)
}

function lastPvpError(client: ReturnType<typeof fakeSocket>): ErrorMessage {
  const raw = [...client.sent].reverse().find(m => m.type === 'error')
  if (!raw) throw new Error('No PvP error sent')
  const parsed = parseServerMessage(JSON.stringify(raw))
  if (!parsed.ok || parsed.value.type !== 'error') throw new Error('Invalid PvP error')
  return parsed.value
}

afterEach(() => { vi.useRealTimers() })

describe('localized server messages — PvP room server', () => {
  it('renders every room error from the real engine in both locales and rewords the stored message', () => {
    vi.useFakeTimers()
    const engine = new PvpRoomEngine({ now: () => 1000, countdownMs: 0, firstShotFlightMs: 1000, baseShotFlightMs: 1000 })
    try {
      const send = (client: ReturnType<typeof fakeSocket>, data: unknown) =>
        engine.handleRawMessage(client.sock, JSON.stringify(data))
      const host = fakeSocket(), guest = fakeSocket(), intruder = fakeSocket(), stranger = fakeSocket()

      send(host, { type: 'create_room' })
      const code = host.sent.find(m => m.type === 'room_created')!.roomCode
      expect(typeof code).toBe('string')
      send(guest, { type: 'join_room', roomCode: code })
      send(intruder, { type: 'join_room', roomCode: code })
      const full = lastPvpError(intruder)
      expect(full).toMatchObject({ code: 'room_full', message: `Room ${code} is full.` })
      expectPvpMessage(full, `Room ${code} is full.`, `Phòng ${code} đã đầy.`)

      send(stranger, { type: 'ready', ready: true })
      const notInRoom = lastPvpError(stranger)
      expect(notInRoom).toMatchObject({ code: 'not_in_room', message: 'You are not in a room.' })
      expectPvpMessage(notInRoom, 'You are not in a room.', 'Bạn chưa ở trong phòng nào.')

      send(host, { type: 'join_room', roomCode: code })
      const alreadyInRoom = lastPvpError(host)
      expect(alreadyInRoom).toMatchObject({ code: 'already_in_room', message: 'You are already in this room.' })
      expectPvpMessage(alreadyInRoom, 'You are already in this room.', 'Bạn đã ở trong phòng này.')

      send(host, { type: 'rematch' })
      const rematch = lastPvpError(host)
      expect(rematch).toMatchObject({ code: 'invalid_state', reason: 'rematch', message: 'You can request a rematch once the match ends.' })
      expectPvpMessage(rematch, 'You can request a rematch once the match ends.', 'Bạn có thể xin đấu lại sau khi trận đấu kết thúc.')

      send(host, { type: 'ready', ready: true })
      send(guest, { type: 'ready', ready: true })
      send(host, { type: 'ready', ready: true })
      const notReady = lastPvpError(host)
      expect(notReady).toMatchObject({ code: 'invalid_state', reason: 'not_ready', message: 'The room is not ready.' })
      expectPvpMessage(notReady, 'The room is not ready.', 'Phòng chưa sẵn sàng.')

      send(stranger, { type: 'join_room', roomCode: 'AB23' })
      const missing = lastPvpError(stranger)
      expect(missing).toMatchObject({ code: 'room_not_found', message: 'Room AB23 was not found.' })
      expectPvpMessage(missing, 'Room AB23 was not found.', 'Không tìm thấy phòng AB23.')

      const bad = fakeSocket()
      engine.handleRawMessage(bad.sock, '{')
      const payload = lastPvpError(bad)
      expect(payload.code).toBe('invalid_payload')
      expectPvpMessage(payload, payload.message, payload.message)
    } finally {
      engine.dispose()
    }
  })

  it('separates both rate limits, keeps older reason-less errors localized, and falls back for unknown codes', () => {
    vi.useFakeTimers()
    const engine = new PvpRoomEngine({ maxMessagesPerSecond: 1 })
    try {
      const noisy = fakeSocket()
      const ping = JSON.stringify({ type: 'ping', clientAt: 1 })
      engine.handleRawMessage(noisy.sock, ping)
      engine.handleRawMessage(noisy.sock, ping)
      const warn = lastPvpError(noisy)
      expect(warn).toMatchObject({ code: 'rate_limited', reason: 'retry', message: 'Too many requests. Try again in a moment.' })
      expectPvpMessage(warn, 'Too many requests. Try again in a moment.', 'Quá nhiều yêu cầu. Thử lại sau giây lát.')

      engine.handleRawMessage(noisy.sock, ping)
      const kick = lastPvpError(noisy)
      expect(kick).toMatchObject({ code: 'rate_limited', reason: 'closed', message: 'Too many requests. Connection closed.' })
      expect(noisy.state.open).toBe(false)
      expectPvpMessage(kick, 'Too many requests. Connection closed.', 'Quá nhiều yêu cầu. Đã ngắt kết nối.')
    } finally {
      engine.dispose()
    }

    // An older server sends no reason; its English sentence still picks the right variant.
    expectPvpMessage(
      { code: 'rate_limited', message: 'Too many requests. Connection closed.' },
      'Too many requests. Connection closed.',
      'Quá nhiều yêu cầu. Đã ngắt kết nối.',
    )
    expectPvpMessage(
      { code: 'rate_limited', message: 'Too many requests. Try again in a moment.' },
      'Too many requests. Try again in a moment.',
      'Quá nhiều yêu cầu. Thử lại sau giây lát.',
    )
    expectPvpMessage(
      { code: 'invalid_state', message: 'The room is not ready.' },
      'The room is not ready.',
      'Phòng chưa sẵn sàng.',
    )
    expectPvpMessage(
      { code: 'invalid_state', message: 'You can request a rematch once the match ends.' },
      'You can request a rematch once the match ends.',
      'Bạn có thể xin đấu lại sau khi trận đấu kết thúc.',
    )

    const unknown: PvpServerError = { code: 'future_error', message: 'Server upgraded. Reload.' }
    expectPvpMessage(unknown, 'Server upgraded. Reload.', 'Server upgraded. Reload.')
    expect(pvpServerErrorText(unknown, copyFor.vi)).toBe('Server upgraded. Reload.')
  })

  it('keeps the optional reason through the server-message parser', () => {
    expect(parseServerMessage(JSON.stringify({
      type: 'error', code: 'rate_limited', reason: 'closed', message: 'Too many requests. Connection closed.',
    }))).toEqual({
      ok: true,
      value: {
        type: 'error', code: 'rate_limited', reason: 'closed', message: 'Too many requests. Connection closed.',
      },
    })
    expect(parseServerMessage(JSON.stringify({ type: 'error', code: 'x', reason: 3, message: 'Bad' })).ok).toBe(false)
  })
})

describe('localized server messages — arcade pairing', () => {
  it('renders every end line the real pair relay sends in both locales and rewrites a stored status', () => {
    vi.useFakeTimers()
    const engine = new PvpRoomEngine()
    const ends: string[] = []
    try {
      const pair = (client: ReturnType<typeof fakeSocket>, data: unknown) =>
        engine.handleRawMessage(client.sock, 'pair1:' + JSON.stringify(data))
      const lastEnd = (client: ReturnType<typeof fakeSocket>) => {
        const end = [...client.sent].reverse().find(m => typeof m.end === 'string')?.end
        if (typeof end !== 'string') throw new Error('No pair end sent')
        ends.push(end)
        return end
      }

      const solo = fakeSocket()
      pair(solo, { op: 'join', code: 'ZZZZ', kind: 'duel' })
      expect(lastEnd(solo)).toBe('Check room code and game type')

      const host = fakeSocket(), guest = fakeSocket(), third = fakeSocket()
      pair(host, { op: 'create', kind: 'city' })
      const code = host.sent.find(m => m.state?.code)!.state.code
      pair(guest, { op: 'join', code, kind: 'city' })
      pair(third, { op: 'join', code, kind: 'city' })
      expect(lastEnd(third)).toBe('Room full or expired')

      const closed = fakeSocket()
      pair(closed, { op: 'create', kind: 'duel' })
      pair(closed, { op: 'leave' })
      expect(lastEnd(closed)).toBe('Room closed')

      const hostLeft = fakeSocket(), guestLeft = fakeSocket()
      pair(hostLeft, { op: 'create', kind: 'duel' })
      const leftCode = hostLeft.sent.find(m => m.state?.code)!.state.code
      pair(guestLeft, { op: 'join', code: leftCode, kind: 'duel' })
      pair(hostLeft, { op: 'ready' })
      pair(guestLeft, { op: 'ready' })
      pair(guestLeft, { op: 'leave' })
      expect(lastEnd(hostLeft)).toBe('Opponent left · win by forfeit')

      const hostGone = fakeSocket(), guestGone = fakeSocket()
      pair(hostGone, { op: 'create', kind: 'duel' })
      const goneCode = hostGone.sent.find(m => m.state?.code)!.state.code
      pair(guestGone, { op: 'join', code: goneCode, kind: 'duel' })
      pair(hostGone, { op: 'ready' })
      pair(guestGone, { op: 'ready' })
      engine.handleClose(guestGone.sock)
      vi.advanceTimersByTime(15000)
      expect(lastEnd(hostGone)).toBe('Opponent disconnected · win by forfeit')
    } finally {
      engine.dispose()
    }

    const expected: Record<string, readonly [string, string]> = {
      'Check room code and game type': ['Check room code and game type', 'Hãy kiểm tra mã phòng và loại trò chơi'],
      'Room full or expired': ['Room full or expired', 'Phòng đã đầy hoặc đã hết hạn'],
      'Opponent left · win by forfeit': ['Opponent left · win by forfeit', 'Đối thủ đã rời phòng · bạn thắng do bỏ cuộc'],
      'Opponent disconnected · win by forfeit': ['Opponent disconnected · win by forfeit', 'Đối thủ mất kết nối · bạn thắng do bỏ cuộc'],
      'Room closed': ['Room closed', 'Phòng đã đóng'],
    }
    expect(new Set(ends)).toEqual(new Set(Object.keys(expected)))
    for (const end of ends) {
      const [en, vi] = expected[end]
      const stored: ArcadeStatus = { kind: 'end', text: end }
      expect(arcadeStatusText(stored, copyFor.en), end).toBe(en)
      expect(arcadeStatusText(stored, copyFor.vi), end).toBe(vi)
    }

    // Stored statuses render in the new language without rebuilding the status.
    const rateLimited: ArcadeStatus = {
      kind: 'error', code: 'rate_limited', reason: 'retry', message: 'Too many requests. Try again in a moment.',
    }
    expect(arcadeStatusText(rateLimited, copyFor.en)).toBe('Too many requests. Try again in a moment.')
    expect(arcadeStatusText(rateLimited, copyFor.vi)).toBe('Quá nhiều yêu cầu. Thử lại sau giây lát.')
    expect(arcadeStatusText({ kind: 'connecting' }, copyFor.en)).toBe('Connecting…')
    expect(arcadeStatusText({ kind: 'connecting' }, copyFor.vi)).toBe('Đang kết nối…')
    expect(arcadeEndText('Unknown future line', copyFor.en)).toBe('Unknown future line')
    expect(arcadeEndText('Unknown future line', copyFor.vi)).toBe('Unknown future line')
  })
})

describe('localized server messages — club room server', () => {
  it('renders every club error from the real engine in both locales, with unknown-code fallback', () => {
    const engine = new ClubRoomEngine()
    try {
      const send = (client: ReturnType<typeof fakeSocket>, data: unknown) =>
        engine.handleRawMessage(client.sock, JSON.stringify(data))
      const lastClubError = (client: ReturnType<typeof fakeSocket>) => {
        const raw = [...client.sent].reverse().find(m => m.type === 'club_error')
        if (!raw) throw new Error('No club error sent')
        const parsed = parseClubServerMessage(JSON.stringify(raw))
        if (!parsed || parsed.type !== 'club_error') throw new Error('Invalid club error')
        return parsed
      }

      const host = fakeSocket(), guest = fakeSocket()
      send(host, { type: 'club_create', name: 'Alex' })
      const code = host.sent.find(m => m.type === 'club_joined')!.code
      const errors: Record<string, string> = {}

      send(guest, { type: 'club_join', name: 'Linh', code: '123' })
      let failure = lastClubError(guest)
      errors[failure.code] = failure.message

      send(guest, { type: 'club_join', name: ' X ', code })
      failure = lastClubError(guest)
      errors[failure.code] = failure.message

      send(guest, { type: 'club_join', name: ' aLeX ', code })
      failure = lastClubError(guest)
      errors[failure.code] = failure.message

      send(guest, { type: 'club_join', name: 'Mai', code: 'ZZZZ' })
      failure = lastClubError(guest)
      errors[failure.code] = failure.message

      for (let i = 1; i < 8; i++) {
        const member = fakeSocket()
        send(member, { type: 'club_join', name: `Guest${i}`, code })
      }
      send(guest, { type: 'club_join', name: 'Extra', code })
      failure = lastClubError(guest)
      errors[failure.code] = failure.message

      const flood = fakeSocket()
      for (let i = 0; i < 26; i++) engine.handleRawMessage(flood.sock, '{}')
      failure = lastClubError(flood)
      errors[failure.code] = failure.message

      const expected: Record<keyof typeof clubErrors, readonly [string, string]> = {
        INVALID_NAME: ['Enter a display name with 2 to 16 characters.', 'Nhập tên hiển thị từ 2 đến 16 ký tự.'],
        INVALID_CODE: ['Enter a 4 to 6 character room code (no I, O, 0 or 1).', 'Nhập mã phòng từ 4 đến 6 ký tự (không dùng I, O, 0 hay 1).'],
        NAME_TAKEN: ['That name is taken. Try another.', 'Tên này đã có người dùng. Thử tên khác nhé.'],
        ROOM_FULL: ['This room is full (8/8).', 'Phòng đã đủ người (8/8).'],
        ROOM_NOT_FOUND: ['Room not found. Check the code or create a room.', 'Không tìm thấy phòng. Kiểm tra mã hoặc tạo phòng mới.'],
        RATE_LIMITED: ['Too many requests. Try again shortly.', 'Quá nhiều yêu cầu. Thử lại sau ít phút.'],
      }
      expect(new Set(Object.keys(errors))).toEqual(new Set(Object.keys(expected)))
      for (const code of Object.keys(expected) as (keyof typeof clubErrors)[]) {
        const [en, vi] = expected[code]
        expect(errors[code]).toBe(clubErrors[code])
        expect(clubErrorText(code, errors[code], copyFor.en), code).toBe(en)
        expect(clubErrorText(code, errors[code], copyFor.vi), code).toBe(vi)
      }
    } finally {
      engine.dispose()
    }

    const unknown = parseClubServerMessage(JSON.stringify({ type: 'club_error', code: 'FUTURE', message: 'New server error.' }))
    expect(unknown).toEqual({ type: 'club_error', code: 'FUTURE', message: 'New server error.' })
    if (!unknown || unknown.type !== 'club_error') throw new Error('Expected unknown club error')
    expect(clubErrorText(unknown.code, unknown.message, copyFor.en)).toBe('New server error.')
    expect(clubErrorText(unknown.code, unknown.message, copyFor.vi)).toBe('New server error.')
    expect(copyFor.en.club.connectFailed).toBe('Cannot connect to the club. Try again.')
    expect(copyFor.vi.club.connectFailed).toBe('Không kết nối được phòng câu lạc bộ. Thử lại nhé.')
  })
})
