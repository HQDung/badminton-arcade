import { expect, it, vi } from 'vitest'
import { createPvpServer } from '../../server/roomManager'
import { encodeAppearance, randomAppearance } from '../characterAppearance'
import { connectClub } from './clubClient'
import type { ClubPlayerSnapshot, ClubPose } from './clubProtocol'

it('shares an existing DJ on join, keeps music through pose changes, and removes stopped or departed DJs', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1' })
  const status = vi.fn()
  const error = vi.fn()
  const ownMusic = vi.fn()
  const events = { arrive: vi.fn(), pose: () => undefined, sync: vi.fn(), status, error }
  let pose: ClubPose | undefined
  const host = connectClub({ type: 'club_create', name: 'Alex' }, { ...events, pose: () => pose, ownMusic }, server.url)
  let guest: ReturnType<typeof connectClub> | undefined
  try {
    await vi.waitFor(() => expect(status).toHaveBeenCalledOnce())
    const track = { videoId: 'abcdefghijk', startSec: 70, endSec: 80, title: 'Song', volume: 50, playing: true }
    host.music(track)
    await vi.waitFor(() => expect(ownMusic).toHaveBeenCalledWith(expect.objectContaining(track)))
    const code = status.mock.calls[0][0].code
    let peers: ClubPlayerSnapshot[] = []
    guest = connectClub({ type: 'club_join', name: 'Linh', code },
      { ...events, sync: players => { peers = players } }, server.url)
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

it('joins through /ws/club, mirrors movement and juice once per change, and reconnects', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1' })
  const paths: string[] = []
  server.wss.on('connection', (_, request) => paths.push(request.url!))
  const error = vi.fn()
  const status = vi.fn()
  let pose: ClubPose = { x: 1, z: 3, yaw: 0, moving: false, action: 'idle' }
  const leave = connectClub({ type: 'club_create', name: 'Alex' },
    { status, error, arrive: vi.fn(), sync: vi.fn(), pose: () => pose }, server.url)
  let leaveGuest: (() => void) | undefined
  try {
    await vi.waitFor(() => expect(status).toHaveBeenCalledOnce())
    const code = status.mock.calls[0][0].code
    const host = [...server.wss.clients][0]
    const received: ClubPlayerSnapshot[] = []
    leaveGuest = connectClub({ type: 'club_join', name: 'Linh', code },
      { status: vi.fn(), error, arrive: vi.fn(), sync: players => received.push(...players), pose: () => undefined }, server.url)
    await vi.waitFor(() => expect(received[0]).toMatchObject({ name: 'Alex', x: 1 }))
    pose = { x: 4, z: 1, yaw: -1, moving: true, action: 'sipJuice', sipSeq: 1 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject(pose))
    pose = { ...pose, sipSeq: 2 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject(pose))
    await new Promise(resolve => setTimeout(resolve, 220))
    expect(received).toHaveLength(3)
    host.terminate()
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith({ code, count: 2, reconnecting: true }))
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ ...pose, playerId: received[0].playerId }),
      { timeout: 3000 })
    expect(paths).toEqual(['/ws/club', '/ws/club', '/ws/club'])
    expect(error).not.toHaveBeenCalled()

    const look = encodeAppearance(randomAppearance(() => .6))
    pose = { ...pose, look }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ look }))
    pose = { ...pose, x: 5 }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ x: 5, look }))
    pose = { ...pose, look: null }
    await vi.waitFor(() => expect(received.at(-1)).toMatchObject({ x: 5, look: null }))
  } finally {
    leaveGuest?.()
    leave()
    await server.close()
  }
})

it('applies three distinct stationary arrivals before the first pose publication', async () => {
  const server = await createPvpServer({ port: 0, host: '127.0.0.1' })
  const leave: Array<() => void> = []
  const poses: ClubPose[] = []
  let code = ''
  let peers: ClubPlayerSnapshot[] = []
  try {
    for (const name of ['Alex', 'Linh', 'Kai']) {
      let pose: ClubPose = { x: 0, z: 32, yaw: 0, moving: false, action: 'idle' }
      const joined = vi.fn()
      leave.push(connectClub(code ? { type: 'club_join', code, name } : { type: 'club_create', name }, {
        arrive: spot => {
          pose = { ...pose, x: spot.x, z: spot.z }
          poses.push(pose)
        },
        pose: () => pose,
        sync: players => { if (name === 'Alex') peers = players },
        status: status => { code = status.code; joined() },
        error: failure => { throw new Error(failure.message ?? failure.code ?? 'club error') },
      }, server.url))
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
