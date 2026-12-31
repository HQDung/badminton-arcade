// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest'
import { acceptDevice, finishIncoming, finishRestore, pendingDevice, previewDevice, readyForPair, requestDevice, synchronize, type CloudState } from './client'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

it('retains pending local progress offline and sends it at the matching revision after reconnect', async () => {
  const metaKey = 'badminton-arcade.arcade-cloud.v1'
  const park = { group: 'park', revision: 3, values: { xu: '20' } }
  localStorage.setItem(metaKey, JSON.stringify({ token: 'a'.repeat(64), profile: 'profile', synced: { park } }))
  localStorage.setItem('badminton-arcade.xu', '21')
  const response = vi.fn(async (path: string, options: RequestInit) => {
    if (path.endsWith('/state')) return Response.json({ writable: true, epoch: 6, saves: [park] })
    expect(JSON.parse(String(options.body))).toEqual({ group: 'park', values: { xu: '21' }, epoch: 6, revision: 3 })
    return Response.json({ revision: 4 })
  })
  vi.stubGlobal('fetch', response)
  const setOnline = (onLine: boolean) => vi.stubGlobal('navigator', { onLine })
  setOnline(false)
  expect((await synchronize()).status).toBe('offline')
  expect(localStorage.getItem('badminton-arcade.xu')).toBe('21')
  expect(response).not.toHaveBeenCalled()
  setOnline(true)
  expect((await synchronize()).status).toBe('synced')
  expect(response).toHaveBeenCalledTimes(2)
  expect(JSON.parse(localStorage.getItem(metaKey)!).synced.park.revision).toBe(4)
})

const prefix = 'badminton-arcade.'
const metaKey = prefix + 'arcade-cloud.v1'
const restoreKey = prefix + 'arcade-cloud-restore.v1'
const base = { group: 'park' as const, revision: 2, values: { xu: '150' } }
const remote = { ...base, revision: 3, values: { xu: '220' } }
const meta = { token: 'a'.repeat(64), profile: 'original', synced: { park: base } }
const state: CloudState = { profile: 'original', writable: false, epoch: 2, saves: [remote] }

it.each(['150', '151'])('pauses without changing data when a previously synced group is missing or regresses (local %s), then recovers', async local => {
  const baseline = { ...base, revision: 3 }
  const savedMeta = { ...meta, synced: { park: baseline } }
  localStorage.setItem(metaKey, JSON.stringify(savedMeta))
  localStorage.setItem(prefix + 'xu', local)
  vi.stubGlobal('navigator', { onLine: true })
  let saves: CloudState['saves'] = []
  const fetchMock = vi.fn(async (path: string) => path.endsWith('/state')
    ? Response.json({ ...state, writable: true, saves }) : Response.json({ revision: 4 }))
  vi.stubGlobal('fetch', fetchMock)
  for (const invalid of [[], [{ ...baseline, revision: 2, values: { xu: '100' } }]]) {
    saves = invalid as CloudState['saves']
    const view = await synchronize()
    expect(view.status).toBe('paused')
    expect(readyForPair(view)).toBe(false)
    expect(localStorage.getItem(prefix + 'xu')).toBe(local)
    expect(JSON.parse(localStorage.getItem(metaKey)!)).toEqual(savedMeta)
  }
  expect(fetchMock.mock.calls.every(([path]) => path.endsWith('/state'))).toBe(true)
  saves = [baseline]
  expect((await synchronize()).status).toBe('synced')
  expect(JSON.parse(localStorage.getItem(metaKey)!).synced.park.revision).toBe(local === '150' ? 3 : 4)
})

it('uploads a completely new group when the cloud has no previous revision', async () => {
  localStorage.setItem(metaKey, JSON.stringify({ ...meta, synced: {} }))
  localStorage.setItem(prefix + 'xu', '21')
  vi.stubGlobal('navigator', { onLine: true })
  const fetchMock = vi.fn(async (path: string) => path.endsWith('/state')
    ? Response.json({ ...state, writable: true, saves: [] }) : Response.json({ revision: 1 }))
  vi.stubGlobal('fetch', fetchMock)
  expect((await synchronize()).status).toBe('synced')
  expect(JSON.parse(localStorage.getItem(metaKey)!).synced.park).toMatchObject({ revision: 1, values: { xu: '21' } })
})

it('queues clean downloads without modifying a running game, then applies before next launch', async () => {
  localStorage.setItem(metaKey, JSON.stringify(meta))
  localStorage.setItem(prefix + 'xu', '150')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(state)))
  vi.stubGlobal('navigator', { onLine: true })
  expect(await synchronize()).toMatchObject({ status: 'incoming', incoming: [remote], conflicts: [] })
  expect(localStorage.getItem(prefix + 'xu')).toBe('150')
  finishIncoming()
  expect(localStorage.getItem(prefix + 'xu')).toBe('220')
  expect(JSON.parse(localStorage.getItem(metaKey)!).synced.park).toEqual(remote)
})

it('distinguishes revoked, paused and ready, and refuses pairing after an unsaved change', async () => {
  localStorage.setItem(metaKey, JSON.stringify(meta))
  localStorage.setItem(prefix + 'xu', '150')
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 401 })))
  expect((await synchronize()).status).toBe('revoked')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...state, saves: [base] })))
  expect((await synchronize()).status).toBe('paused')
  const synced = { status: 'synced' as const, state: { ...state, writable: true }, conflicts: [] }
  expect(readyForPair(synced)).toBe(true)
  localStorage.setItem(prefix + 'xu', '151')
  expect(readyForPair(synced)).toBe(false)
})

it('previews an absent cloud group and refuses restore if the device changed after review', async () => {
  localStorage.setItem(prefix + 'circus', '{}')
  const incoming = { ...state, profile: 'incoming' }
  const preview = previewDevice(incoming)
  expect(preview).toContainEqual({ group: 'circus', local: { circus: '{}' }, remote: { group: 'circus', revision: 0, values: {} } })
  localStorage.setItem(prefix + 'circus', '{"progress":1}')
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(incoming)))
  await expect(acceptDevice('b'.repeat(64), incoming, preview)).rejects.toMatchObject({ status: 409 })
  expect(localStorage.getItem(restoreKey)).toBeNull()
})

it('rolls back quota failure halfway through a restore and retries from a clean state', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    removeItem: (key: string) => data.delete(key),
    setItem: vi.fn((key: string, value: string) => {
      if (key === prefix + 'circus' && value === '{"new":1}' && fail) throw new DOMException('Full', 'QuotaExceededError')
      data.set(key, value)
    }),
  }
  let fail = true
  vi.stubGlobal('localStorage', storage)
  const circus = { group: 'circus', revision: 1, values: { circus: '{"new":1}' } }
  const journal = { applying: 0, oldMeta: meta, meta: { ...meta, profile: 'another' }, saves: [remote, circus], previous: [
    { group: 'park', local: base.values }, { group: 'circus', local: { circus: '{}' } },
  ] }
  storage.setItem(metaKey, JSON.stringify(meta))
  storage.setItem(prefix + 'xu', '150')
  storage.setItem(prefix + 'circus', '{}')
  storage.setItem(restoreKey, JSON.stringify(journal))
  expect(() => finishRestore()).toThrow('Full')
  expect(storage.getItem(prefix + 'xu')).toBe('150')
  expect(storage.getItem(prefix + 'circus')).toBe('{}')
  expect(storage.getItem(metaKey)).toBe(JSON.stringify(meta))
  expect(storage.getItem(restoreKey)).toBeNull()
  storage.setItem(restoreKey, JSON.stringify({ ...journal, applying: 1 }))
  storage.setItem(prefix + 'xu', '220')
  expect(() => finishRestore()).toThrow('Interrupted')
  expect(storage.getItem(prefix + 'xu')).toBe('150')
  fail = false
  storage.setItem(restoreKey, JSON.stringify(journal))
  finishRestore()
  expect(storage.getItem(prefix + 'xu')).toBe('220')
  expect(storage.getItem(prefix + 'circus')).toBe('{"new":1}')
})

it('only retains a recovery key when that same credential was used to recover', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true })))
  const recovery = 'c'.repeat(64)
  await requestDevice(recovery, true)
  expect(pendingDevice()?.recovery).toBe(recovery)
  await requestDevice('123456', false)
  expect(pendingDevice()?.recovery).toBeUndefined()
})
