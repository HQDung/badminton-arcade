import { afterEach, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import { createPvpServer, type PvpServerHandle } from '../roomManager'
import { Invitations } from './invitations'
import { openParkDatabase } from './nodeDatabase'
import { parkPersistence } from './persistence'
import { relationship } from './relationships'
import { friendshipActions, type ParkRelationship } from '../../src/multiplayer/park/relationship'

let server: PvpServerHandle | undefined
afterEach(async () => { await server?.close(); server = undefined })

it('expires invitations and permits only the recipient to answer', () => {
  let time = 0
  const invites = new Invitations(() => time, () => 'invite')
  expect(invites.offer('a', 'b')?.id).toBe('invite')
  expect(invites.offer('b', 'a')).toBeUndefined()
  expect(invites.answer('invite', 'a')).toBeUndefined()
  time = 20_001
  expect(invites.expire()).toHaveLength(1)
  expect(invites.answer('invite', 'b')).toBeUndefined()
  expect(invites.offer('b', 'a', 'race')?.activity).toBe('race')
  expect(invites.answer('invite', 'a')?.activity).toBe('race')
})

it('uses the same directional friendship rules for storage and available actions', async () => {
  const store = parkPersistence(openParkDatabase(':memory:'))
  const change = store.change
  const state = async (self: string, other: string) => relationship(await store.links(self), self, other)
  expect(await change('a', 'b', 'accept')).toBe(false)
  expect(await change('a', 'b', 'cancel')).toBe(false)
  const offered = await Promise.all([change('a', 'b', 'friend'), change('b', 'a', 'friend')])
  expect(offered.filter(Boolean)).toHaveLength(1)
  const [sender, recipient] = offered[0] ? ['a', 'b'] : ['b', 'a']
  expect(friendshipActions(await state(sender, recipient))).toEqual(['cancel'])
  expect(friendshipActions(await state(recipient, sender))).toEqual(['accept', 'decline'])
  expect(await change(sender, recipient, 'accept')).toBe(false)
  expect(await change(recipient, sender, 'cancel')).toBe(false)
  expect(await change(sender, recipient, 'cancel')).toBe(true)
  expect(await change(sender, recipient, 'cancel')).toBe(false)
  expect(await change(sender, recipient, 'friend')).toBe(true)
  expect(await change(recipient, sender, 'decline')).toBe(true)
  expect(await change(sender, recipient, 'friend')).toBe(true)
  expect((await Promise.all([
    change(recipient, sender, 'accept'), change(recipient, sender, 'accept'),
  ])).filter(Boolean)).toHaveLength(1)
  expect(friendshipActions(await state(sender, recipient))).toEqual(['unfriend'])
  expect(await change(sender, recipient, 'unfriend')).toBe(true)
  expect(await state(recipient, sender)).toBe('none')
  expect(await change(sender, recipient, 'friend')).toBe(true)
  expect(await change(recipient, sender, 'accept')).toBe(true)
  expect(await change(recipient, sender, 'unfriend')).toBe(true)
  expect(await change(sender, recipient, 'block')).toBe(true)
  expect(await change(recipient, sender, 'unfriend')).toBe(false)
  expect(await change(sender, recipient, 'block')).toBe(false)
  expect(await state(recipient, sender)).toBe('blocked')
})

type Wire = { type: string; code?: string; selfId?: string; reconnectToken?: string; players?: { playerId: string }[];
  relationships?: Record<string, ParkRelationship>; kind?: string; playerId?: string; invite?: string; ticket?: string; roomCode?: string; role?: string }
async function connect(path: string) {
  const socket = new WebSocket(server!.url + path)
  const received: Wire[] = []
  socket.on('message', raw => received.push(JSON.parse(String(raw))))
  await new Promise<void>((resolve, reject) => { socket.once('open', resolve); socket.once('error', reject) })
  return {
    socket, received, send: (data: object) => socket.send(JSON.stringify(data)),
    async take(type: string, kind?: string) {
      const find = () => received.findIndex(item => item.type === type && (!kind || item.kind === kind))
      await expect.poll(find).toBeGreaterThanOrEqual(0)
      return received.splice(find(), 1)[0]!
    },
  }
}

it('reuses presence for eight clients, resumes one identity and reserves an existing PvP match', async () => {
  server = await createPvpServer({ host: '127.0.0.1', port: 0, parkDatabase: openParkDatabase(':memory:') })
  const origin = server.url.replace('ws:', 'http:')
  async function user(index: number) {
    const token = index.toString(16).padStart(64, '0')
    const result = await fetch(origin + '/api/arcade/cloud/register', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ recovery: (index + 32).toString(16).padStart(64, '0') }),
    })
    expect(result.status).toBe(200)
    return { name: 'Player ' + index, park: { token, meet: true } }
  }
  const users = await Promise.all(Array.from({ length: 10 }, (_, i) => user(i + 1)))
  const a = await connect('/ws/park')
  a.send({ type: 'park_enter', ...users[0] })
  const first = await a.take('club_joined')
  const b = await connect('/ws/park')
  b.send({ type: 'park_enter', ...users[1] })
  const second = await b.take('club_joined')
  expect(second.players).toHaveLength(2)
  for (const user of users.slice(2, 8)) {
    const peer = await connect('/ws/park')
    peer.send({ type: 'park_enter', ...user })
    expect((await peer.take('club_joined')).players?.length).toBeLessThanOrEqual(8)
  }
  const outsider = await connect('/ws/park')
  outsider.send({ type: 'park_enter', ...users[8] })
  expect((await outsider.take('club_joined')).players).toHaveLength(1)
  outsider.send({ type: 'park_action', action: 'wave', target: first.selfId })
  await outsider.take('park_event', 'failed')
  a.send({ type: 'park_action', action: 'friend', target: second.selfId })
  await b.take('park_event', 'friend')
  expect(b.received.some(event => event.relationships?.[first.selfId!] === 'incoming')).toBe(true)
  expect(a.received.some(event => event.relationships?.[second.selfId!] === 'outgoing')).toBe(true)
  b.socket.terminate()
  const resumed = await connect('/ws/park')
  resumed.send({ type: 'park_enter', ...users[1], reconnectToken: second.reconnectToken })
  const back = await resumed.take('club_joined')
  expect(back.selfId).toBe(second.selfId)
  expect(back.players).toHaveLength(8)
  expect((await resumed.take('park_event', 'relationships')).relationships?.[first.selfId!]).toBe('incoming')
  resumed.send({ type: 'park_action', action: 'accept', target: first.selfId })
  await a.take('park_event', 'accept')
  expect(a.received.some(event => event.relationships?.[second.selfId!] === 'friends')).toBe(true)
  expect(resumed.received.some(event => event.relationships?.[first.selfId!] === 'friends')).toBe(true)
  await new Promise(resolve => setTimeout(resolve, 1250))
  a.send({ type: 'park_action', action: 'invite', target: second.selfId })
  const offered = await resumed.take('park_event', 'invite')
  resumed.send({ type: 'park_reply', invite: offered.invite, accept: true })
  const host = await a.take('park_event', 'match')
  const guest = await resumed.take('park_event', 'match')
  expect(host).toMatchObject({ activity: 'badminton' })
  expect(guest).toMatchObject({ activity: 'badminton', code: host.code })
  const intruder = await connect('/ws')
  intruder.send({ type: 'join_room', roomCode: host.code })
  expect((await intruder.take('error')).code).toBe('room_full')
  const courtA = await connect('/ws')
  const courtB = await connect('/ws')
  courtA.send({ type: 'join_room', roomCode: host.code, reconnectToken: host.ticket })
  courtB.send({ type: 'join_room', roomCode: guest.code, reconnectToken: guest.ticket })
  expect((await courtA.take('room_joined')).role).toBe('host')
  expect((await courtB.take('room_joined')).role).toBe('guest')
  courtA.send({ type: 'leave_room' })
  courtB.send({ type: 'leave_room' })
  a.send({ type: 'park_busy', busy: false })
  resumed.send({ type: 'park_busy', busy: false })
  resumed.send({ type: 'club_state', x: 2, z: 32, yaw: 0, moving: true })
  expect((await a.take('club_player_state')).playerId).toBe(second.selfId)
  await new Promise(resolve => setTimeout(resolve, 1250))
  const raceA = await connect('/ws/race')
  raceA.send({ type: 'race_create', token: users[0].park.token })
  const raceCode = (await raceA.take('race_joined')).code
  a.send({ type: 'park_busy', busy: true })
  a.send({ type: 'park_action', action: 'invite', activity: 'race', target: second.selfId, room: raceCode })
  const raceOffer = await resumed.take('park_event', 'invite')
  resumed.send({ type: 'park_reply', invite: raceOffer.invite, accept: true })
  await a.take('park_event', 'accepted')
  const raceGuest = await resumed.take('park_event', 'match')
  expect(raceGuest.code).toBe(raceCode)
  const raceB = await connect('/ws/race')
  raceB.send({ type: 'race_join', code: raceCode, ticket: raceGuest.ticket, token: users[1].park.token })
  expect((await raceB.take('race_joined')).code).toBe(raceCode)
  a.send({ type: 'park_busy', busy: false })
  resumed.send({ type: 'park_busy', busy: false })
  await new Promise(resolve => setTimeout(resolve, 1250))
  a.send({ type: 'park_action', action: 'block', target: second.selfId })
  expect((await resumed.take('club_player_left')).playerId).toBe(first.selfId)
  expect((await a.take('club_player_left')).playerId).toBe(second.selfId)
  await new Promise(resolve => setTimeout(resolve, 1250))
  a.send({ type: 'park_action', action: 'invite', activity: 'race', target: second.selfId, room: raceCode })
  await a.take('park_event', 'failed')
}, 15_000)
