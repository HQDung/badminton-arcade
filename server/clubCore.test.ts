import { afterEach, expect, it, vi } from 'vitest'
import { parseClubServerMessage, type ClubServerMessage } from '../src/multiplayer/clubProtocol'
import { ClubRoomEngine } from './clubCore'
import { constrain, startOutside } from '../src/walkmap'

function setup() {
  const engine = new ClubRoomEngine()
  function client() {
    const messages: ClubServerMessage[] = []
    const socket = {
      isOpen: () => true, close: () => engine.handleClose(socket),
      send(raw: string) {
        const message = parseClubServerMessage(raw)
        if (!message) throw new Error('Invalid server response')
        messages.push(message)
      },
    }
    return {
      messages, close: socket.close,
      send(data: object) { engine.handleRawMessage(socket, JSON.stringify(data)) },
      last: () => messages.at(-1),
    }
  }
  const first = client()
  first.send({ type: 'club_create', name: '  Alex  ' })
  const joined = first.last()
  if (joined?.type !== 'club_joined') throw new Error('Create failed')
  const join = { type: 'club_join', code: joined.code, name: 'Guest' }
  return { client, first, joined, join }
}

afterEach(() => { vi.useRealTimers() })

it('stamps each DJ separately, preserves the beat on gain changes and clears disconnected music immediately', () => {
  vi.useFakeTimers()
  const { client, first, join, joined } = setup()
  const other = client()
  other.send(join)
  const track = { type: 'club_music_set', videoId: 'abcdefghijk', startSec: 2, endSec: 5,
    title: 'Music', volume: 50, playing: true, startedAtMs: 0 }
  const count = other.messages.length
  for (const invalid of [{ videoId: '../' }, { volume: 101 }, { startSec: 4 }]) first.send({ ...track, ...invalid })
  expect(other.messages).toHaveLength(count)
  const start = Date.now()
  first.send(track)
  expect(other.last()).toMatchObject({ type: 'club_player_music', playerId: joined.selfId, music: { startedAtMs: start } })
  vi.advanceTimersByTime(500)
  first.send({ ...track, volume: 35 })
  expect(first.last()).toMatchObject({ music: { startedAtMs: start, volume: 35 } })
  other.send({ ...track, videoId: 'ABCDEFGHIJK' })
  const late = client()
  late.send({ ...join, name: 'Late' })
  expect(late.last()).toMatchObject({ players: [
    { music: { startedAtMs: start } }, { music: { startedAtMs: start + 500 } }, { music: null },
  ] })
  first.close()
  expect(late.messages[1]).toMatchObject({ type: 'club_player_music', music: null, playerId: joined.selfId })
  other.send({ type: 'club_music_stop' })
  expect(late.last()).toMatchObject({ type: 'club_player_music', music: null })
})

it('validates room and name, rejects case variants and caps membership at eight', () => {
  const { client, join, first } = setup()
  const guest = client()
  guest.send({ ...join, code: '123' })
  expect(guest.last()).toMatchObject({ code: 'INVALID_CODE' })
  guest.send({ ...join, name: ' X ' })
  expect(guest.last()).toMatchObject({ code: 'INVALID_NAME' })
  guest.send({ ...join, name: ' aLeX ' })
  expect(guest.last()).toMatchObject({ code: 'NAME_TAKEN' })
  for (let i = 1; i < 8; i++) client().send({ ...join, name: `Player ${i}` })
  expect(first.messages).toHaveLength(8)
  guest.send(join)
  expect(guest.last()).toMatchObject({ code: 'ROOM_FULL' })
})

it('keeps the room after its creator leaves and deletes it after the last leave', () => {
  const { client, join, first } = setup()
  const guest = client()
  guest.send(join)
  first.send({ type: 'club_leave' })
  expect(guest.last()).toMatchObject({ type: 'club_player_left' })
  first.send({ ...join, name: 'Alex' })
  expect(first.last()).toMatchObject({ type: 'club_joined' })
  first.send({ type: 'club_leave' })
  guest.send({ type: 'club_leave' })
  guest.send(join)
  expect(guest.last()).toMatchObject({ code: 'ROOM_NOT_FOUND' })
})

it('reserves eight separated walkable arrivals and reuses a vacated spot', () => {
  const { client, first, join } = setup()
  const guests = Array.from({ length: 7 }, () => client())
  guests.forEach((guest, i) => guest.send({ ...join, name: `Guest${i}` }))
  const full = guests[6].last()
  if (full?.type !== 'club_joined') throw new Error('Join failed')
  expect(full.players[0]).toMatchObject(startOutside)
  for (const { x, z, playerId } of full.players) {
    expect(constrain({ x, z }, true)).toEqual({ x, z })
    for (const other of full.players) {
      if (other.playerId !== playerId) expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(1.5)
    }
  }
  guests[2].send({ type: 'club_leave' })
  client().send(join)
  const { x, z } = full.players[3]
  expect(first.last()).toMatchObject({ type: 'club_player_joined', player: { x, z } })
})

it('reserves identity and position for 15s and cancels expiry on reconnect', () => {
  vi.useFakeTimers()
  const { client, join, first, joined } = setup()
  first.send({ type: 'club_state', x: 5, z: 3, yaw: 1, moving: true })
  first.close()
  const next = client()
  const resume = { ...join, name: 'Alex', reconnectToken: joined.reconnectToken }
  next.send({ ...resume, reconnectToken: 'wrong' })
  expect(next.last()).toMatchObject({ type: 'club_error' })
  vi.advanceTimersByTime(14999)
  next.send(resume)
  expect(next.last()).toMatchObject({ selfId: joined.selfId, players: [{ x: 5, moving: false }] })
  vi.advanceTimersByTime(2)
  next.close()
  vi.advanceTimersByTime(15000)
  const late = client()
  late.send(resume)
  expect(late.last()).toMatchObject({ code: 'ROOM_NOT_FOUND' })
})

it('limits each socket to 25 messages per second and recovers next window', () => {
  vi.useFakeTimers()
  const { client, join, first } = setup()
  const guest = client()
  guest.send(join)
  const pose = { type: 'club_state', x: 1, z: 2, yaw: 0, moving: false }
  for (let i = 0; i < 30; i++) first.send(pose)
  expect(first.last()).toMatchObject({ code: 'RATE_LIMITED' })
  expect(guest.messages).toHaveLength(25)
  vi.advanceTimersByTime(1000)
  first.send(pose)
  expect(guest.messages).toHaveLength(26)
})
