import { expect, it, vi } from 'vitest'
import { createPvpServer } from '../../server/roomManager'
import { openParkDatabase } from '../../server/park/nodeDatabase'
import { encodeAppearance, randomAppearance } from '../characterAppearance'
import { connectClub } from './clubClient'
import type { ClubPlayerSnapshot, ClubPose } from './clubProtocol'

async function registerUser(httpOrigin: string, index: number) {
  const token = index.toString(16).padStart(64, '0')
  const res = await fetch(httpOrigin + '/api/arcade/cloud/register', {
    method: 'POST',
    headers: { Origin: httpOrigin, 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ recovery: (index + 64).toString(16).padStart(64, '0') }),
  })
  expect(res.status).toBe(200)
  return token
}

it('shares an existing DJ on join, keeps music through pose changes, and removes stopped or departed DJs', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1', parkDatabase: openParkDatabase(':memory:') })
  const origin = server.url.replace('ws:', 'http:')
  const [tokenA, tokenB] = await Promise.all([registerUser(origin, 1), registerUser(origin, 2)])
  const status = vi.fn()
  const error = vi.fn()
  const ownMusic = vi.fn()
  const events = { arrive: vi.fn(), pose: () => undefined, sync: vi.fn(), status, error }
  let pose: ClubPose | undefined
  const host = connectClub({ type: 'park_enter', name: 'Alex', park: { token: tokenA, meet: false } },
    { ...events, pose: () => pose, ownMusic }, server.url + '/ws/park')
  let guest: ReturnType<typeof connectClub> | undefined
  try {
    await vi.waitFor(() => expect(status).toHaveBeenCalledOnce())
    const track = { videoId: 'abcdefghijk', startSec: 70, endSec: 80, title: 'Song', volume: 50, playing: true }
    host.music(track)
    await vi.waitFor(() => expect(ownMusic).toHaveBeenCalledWith(expect.objectContaining(track)))
    let peers: ClubPlayerSnapshot[] = []
    guest = connectClub({ type: 'park_enter', name: 'Linh', park: { token: tokenB, meet: false } },
      { ...events, sync: players => { peers = players } }, server.url + '/ws/park')
    await vi.waitFor(() => expect(peers[0]?.music).toMatchObject(track))
    guest.music({ ...track, title: 'Second DJ' })
    await vi.waitFor(() => expect(events.sync.mock.lastCall?.[0][0]?.music?.title).toBe('Second DJ'))
    pose = { x: 6, z: 32, moving: true, yaw: 0, action: 'idle' }
    await vi.waitFor(() => expect(peers[0]).toMatchObject({ x: 6, music: track }))
    host.music(null)
    await vi.waitFor(() => expect(peers[0].music).toBeNull())
    guest()
    await vi.waitFor(() => expect(events.sync.mock.lastCall?.[0]).toEqual([]))
    expect(error).not.toHaveBeenCalled()
  } finally {
    guest?.()
    host()
    await server.close()
  }
})

it('joins through /ws/park, mirrors movement, look and name updates, and reconnects', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1', parkDatabase: openParkDatabase(':memory:') })
  const origin = server.url.replace('ws:', 'http:')
  const [tokenA, tokenB] = await Promise.all([registerUser(origin, 3), registerUser(origin, 4)])
  const paths: string[] = []
  server.wss.on('connection', (_, request) => paths.push(request.url!))
  const error = vi.fn()
  const status = vi.fn()
  let pose: ClubPose = { x: 1, z: 3, yaw: 0, moving: false, action: 'idle' }
  const leave = connectClub({ type: 'park_enter', name: 'Alex', park: { token: tokenA, meet: false } },
    { status, error, arrive: vi.fn(), sync: vi.fn(), pose: () => pose }, server.url + '/ws/park')
  let leaveGuest: (() => void) | undefined
  try {
    await vi.waitFor(() => expect(status).toHaveBeenCalledOnce())
    const host = [...server.wss.clients][0]
    const received: ClubPlayerSnapshot[] = []
    leaveGuest = connectClub({ type: 'park_enter', name: 'Linh', park: { token: tokenB, meet: false } },
      { status: vi.fn(), error, arrive: vi.fn(), sync: players => received.push(...players), pose: () => undefined }, server.url + '/ws/park')
    await vi.waitFor(() => expect(received[0]).toMatchObject({ name: 'Alex', x: 1 }))
    pose = { x: 4, z: 1, yaw: -1, moving: true, action: 'sipJuice', sipSeq: 1 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject(pose))
    pose = { ...pose, sipSeq: 2 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject(pose))
    await new Promise(resolve => setTimeout(resolve, 220))
    expect(received).toHaveLength(3)
    host.terminate()
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith({ count: 2, reconnecting: true }))
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ ...pose, playerId: received[0].playerId }),
      { timeout: 3000 })
    expect(paths).toEqual(['/ws/park', '/ws/park', '/ws/park'])
    expect(error).not.toHaveBeenCalled()

    leave.rename('Alex Two')
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ name: 'Alex Two' }))

    const look = encodeAppearance(randomAppearance(() => .6))
    pose = { ...pose, look }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ look }))
    pose = { ...pose, x: 5 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ x: 5, look }))
    pose = { ...pose, look: null }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ x: 5, look: null }))

    const goku = { form: 'base' as const, transformSeq: 1, kamehamehaSeq: 0 }
    const beforeGoku = received.length
    pose = { ...pose, goku }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ goku }))
    await new Promise(resolve => setTimeout(resolve, 200))
    expect(received).toHaveLength(beforeGoku + 1)
    const cast = { form: 'gold' as const, transformSeq: 1, kamehamehaSeq: 2 }
    pose = { ...pose, goku: cast }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ goku: cast }))
  } finally {
    leaveGuest?.()
    leave()
    await server.close()
  }
})

it('applies three distinct stationary arrivals before the first pose publication', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1', parkDatabase: openParkDatabase(':memory:') })
  const origin = server.url.replace('ws:', 'http:')
  const tokens = await Promise.all([10, 11, 12].map(i => registerUser(origin, i)))
  const leave: Array<() => void> = []
  const poses: ClubPose[] = []
  let peers: ClubPlayerSnapshot[] = []
  try {
    for (const [i, name] of ['Alex', 'Linh', 'Kai'].entries()) {
      let pose: ClubPose = { x: 0, z: 32, yaw: 0, moving: false, action: 'idle' }
      const joined = vi.fn()
      leave.push(connectClub({ type: 'park_enter', name, park: { token: tokens[i], meet: false } }, {
        arrive: spot => {
          pose = { ...pose, x: spot.x, z: spot.z }
          poses.push(pose)
        },
        pose: () => pose,
        sync: players => { if (name === 'Alex') peers = players },
        status: () => joined(),
        error: failure => { throw new Error(failure.message ?? failure.code ?? 'park error') },
      }, server.url + '/ws/park'))
      await vi.waitFor(() => expect(joined).toHaveBeenCalled())
    }
    await vi.waitFor(() => expect(peers).toHaveLength(2))
    expect(new Set([poses[0], ...peers].map(p => `${p.x},${p.z}`)).size).toBe(3)
    expect(peers).toMatchObject(poses.slice(1))
  } finally {
    for (const close of leave) close()
    await server.close()
  }
})
