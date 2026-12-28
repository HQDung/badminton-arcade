import { afterEach, expect, it, vi } from 'vitest'
import { parseClubServerMessage, type ClubServerMessage } from '../src/multiplayer/clubProtocol'
import { constrain, startOutside } from '../src/walkmap'
import { ClubRoomEngine } from './clubCore'
import { ParkSocial } from './park/social'
import type { Link, ParkStore } from './park/relationships'

function setup() {
  const links: Link[] = []
  const store: ParkStore = {
    async identify(token) { return 'profile-' + token.slice(-8) },
    async links(profile) { return links.filter(l => l.source === profile || l.target === profile) },
    async change(source, target, action) {
      if (action === 'block') { links.push({ source, target, status: 'blocked' }); return true }
      if (action === 'friend') { links.push({ source, target, status: 'pending' }); return true }
      if (action === 'accept') {
        const row = links.find(l => l.source === target && l.target === source && l.status === 'pending')
        if (row) { row.status = 'friends'; return true }
      }
      return false
    },
  }
  const engine = new ClubRoomEngine(new ParkSocial(store, { badminton: () => ({ code: 'ABCD', host: 'h', guest: 'g' }) }))
  let seq = 1
  const tokenOf = (n: number) => n.toString(16).padStart(64, '0')
  function client() {
    const messages: ClubServerMessage[] = []
    const socket = {
      isOpen: () => true, close: () => engine.handleClose(socket),
      send(raw: string) {
        if (raw.includes('"park_event"')) return
        const message = parseClubServerMessage(raw)
        if (!message) throw new Error('Invalid server response')
        messages.push(message)
      },
    }
    return {
      messages, close: socket.close,
      async send(data: object) { await engine.handleRawMessage(socket, JSON.stringify(data)) },
      last: () => messages.at(-1),
    }
  }
  async function enter(name: string, index = seq++, meet = false) {
    const c = client()
    await c.send({ type: 'park_enter', name, park: { token: tokenOf(index), meet } })
    const joined = c.last()
    if (joined?.type !== 'club_joined') throw new Error('Enter failed')
    return { c, joined, token: tokenOf(index) }
  }
  return { engine, client, enter, tokenOf, links }
}

afterEach(() => { vi.useRealTimers() })

it('stamps each DJ separately, preserves the beat on gain changes and clears disconnected music immediately', async () => {
  vi.useFakeTimers()
  const { enter } = setup()
  const { c: first, joined } = await enter('  Alex  ')
  const { c: other } = await enter('Guest')
  const track = { type: 'club_music_set', videoId: 'abcdefghijk', startSec: 2, endSec: 5,
    title: 'Music', volume: 50, playing: true, startedAtMs: 0 }
  const count = other.messages.length
  for (const invalid of [{ videoId: '../' }, { volume: 101 }, { startSec: 4 }]) await first.send({ ...track, ...invalid })
  expect(other.messages).toHaveLength(count)
  const start = Date.now()
  await first.send(track)
  expect(other.last()).toMatchObject({ type: 'club_player_music', playerId: joined.selfId, music: { startedAtMs: start } })
  vi.advanceTimersByTime(500)
  await first.send({ ...track, volume: 35 })
  expect(first.last()).toMatchObject({ music: { startedAtMs: start, volume: 35 } })
  await other.send({ ...track, videoId: 'ABCDEFGHIJK' })
  const { c: late } = await enter('Late')
  expect(late.last()).toMatchObject({ players: [
    { music: { startedAtMs: start } }, { music: { startedAtMs: start + 500 } }, { music: null },
  ] })
  first.close()
  expect(late.messages[1]).toMatchObject({ type: 'club_player_music', music: null, playerId: joined.selfId })
  await other.send({ type: 'club_music_stop' })
  expect(late.last()).toMatchObject({ type: 'club_player_music', music: null })
})

it('validates names, routes overflow past 8 to a new room, and updates names via park_name', async () => {
  const { client, enter, tokenOf } = setup()
  const { c: first } = await enter('Alex')
  const invalid = client()
  await invalid.send({ type: 'park_enter', name: ' X ', park: { token: tokenOf(99), meet: false } })
  expect(invalid.last()).toMatchObject({ code: 'INVALID_NAME' })
  for (let i = 1; i < 8; i++) await enter('Alex') // Same display name allowed for distinct profiles
  expect(first.messages).toHaveLength(8)
  const { joined: overflow } = await enter('Player 9')
  expect(overflow.players).toHaveLength(1)
  await first.send({ type: 'park_name', name: '  Linh  ' })
  expect(first.messages).toHaveLength(8)
})

it('reserves eight separated walkable arrivals and reuses a vacated spot', async () => {
  const { enter } = setup()
  const { c: first } = await enter('Alex')
  const guests = []
  for (let i = 0; i < 7; i++) guests.push(await enter(`Guest${i}`))
  const full = guests[6].joined
  expect(full.players[0]).toMatchObject(startOutside)
  for (const { x, z, playerId } of full.players) {
    expect(constrain({ x, z }, true)).toEqual({ x, z })
    for (const other of full.players) {
      if (other.playerId !== playerId) expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(1.5)
    }
  }
  await guests[2].c.send({ type: 'club_leave' })
  await enter('Replacement')
  const { x, z } = full.players[3]
  expect(first.last()).toMatchObject({ type: 'club_player_joined', player: { x, z } })
})

it('reserves identity for 15s, allows reload in grace without duplicate, and prioritizes friends while avoiding blocks', async () => {
  vi.useFakeTimers()
  const { client, enter, tokenOf, links } = setup()
  const { c: first, joined, token } = await enter('Alex', 1, true)
  await first.send({ type: 'club_state', x: 5, z: 3, yaw: 1, moving: true })
  first.close()
  const next = client()
  const resume = { type: 'park_enter', name: 'Alex', park: { token, meet: true } }
  await next.send({ ...resume, reconnectToken: 'wrong' })
  expect(next.last()).toMatchObject({ type: 'club_error' })
  vi.advanceTimersByTime(14999)
  // Reload in grace without reconnectToken reuses same profile without duplicating avatar.
  await next.send(resume)
  expect(next.last()).toMatchObject({ selfId: joined.selfId, players: [{ x: 5, moving: false }] })
  vi.advanceTimersByTime(2)
  next.close()
  vi.advanceTimersByTime(15000)
  const late = client()
  await late.send({ ...resume, reconnectToken: joined.reconnectToken })
  expect(late.last()).toMatchObject({ type: 'club_joined', players: [{ playerId: expect.any(String) }] })
  expect((late.last() as Extract<ClubServerMessage, { type: 'club_joined' }>).selfId).not.toBe(joined.selfId)

  // Block avoidance and friend priority
  links.push({ source: 'profile-' + tokenOf(10).slice(-8), target: 'profile-' + token.slice(-8), status: 'blocked' })
  const { joined: blockedRoom } = await enter('Blocked', 10, true)
  expect(blockedRoom.players).toHaveLength(1)
  links.push({ source: 'profile-' + tokenOf(11).slice(-8), target: 'profile-' + token.slice(-8), status: 'friends' })
  const { joined: friendRoom } = await enter('Friend', 11, true)
  expect(friendRoom.players).toHaveLength(2)
})

it('forwards Goku form and sequences and omits malformed optional values', async () => {
  const { enter } = setup()
  const { c: first } = await enter('Alex')
  const { c: guest } = await enter('Guest')
  const goku = { form: 'gold', transformSeq: 2, kamehamehaSeq: 4 }
  await first.send({ type: 'club_state', x: 1, z: 2, yaw: 0, moving: false, goku })
  expect(guest.last()).toMatchObject({ type: 'club_player_state', goku })
  const count = guest.messages.length
  await first.send({ type: 'club_state', x: 2, z: 2, yaw: 0, moving: false, goku: { ...goku, form: 'ultra' } })
  expect(guest.messages).toHaveLength(count + 1)
  expect(guest.last()).toMatchObject({ x: 2 })
  expect(guest.last()).not.toHaveProperty('goku')
})

it('limits each socket to 25 messages per second and recovers next window', async () => {
  vi.useFakeTimers()
  const { enter } = setup()
  const { c: first } = await enter('Alex')
  const { c: guest } = await enter('Guest')
  const pose = { type: 'club_state', x: 1, z: 2, yaw: 0, moving: false }
  for (let i = 0; i < 30; i++) await first.send(pose)
  expect(first.last()).toMatchObject({ code: 'RATE_LIMITED' })
  expect(guest.messages).toHaveLength(25)
  vi.advanceTimersByTime(1000)
  await first.send(pose)
  expect(guest.messages).toHaveLength(26)
})
