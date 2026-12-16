import { afterEach, expect, it, vi } from 'vitest'
import { createFishingStore, saveKey, webStorage, youtubeStorage } from './fishingSave'

afterEach(() => { vi.unstubAllGlobals() })

it('migrates all six fields once and preserves original photos', async () => {
  const fishing = {
    best: 800, festival: { motor: true, album: 1 }, records: { minnow: 11 },
    photos: { grouper: 'data:image/jpeg;base64,AAAA' }, curios: 3, setup: { spot: 'pond', rod: 'motor' },
  }
  const values = new Map(Object.entries(fishing).map(([k, v]) => ['badminton-arcade.fishing-' + k, JSON.stringify(v)]))
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: values.set.bind(values) })
  const store = createFishingStore()
  await store.init(webStorage)
  expect(JSON.parse(values.get(saveKey)!)).toEqual({ version: 2, fishing })
  store.update({ best: 900 })
  const restored = createFishingStore()
  await restored.init(webStorage)
  expect(restored.read()).toEqual({ ...fishing, best: 900 })
})

it.each(['{', '{"version":3,"fishing":{}}'])('protects unreadable cloud saves', async raw => {
  const saveData = vi.fn()
  const store = createFishingStore()
  await expect(store.init(youtubeStorage({ loadData: async () => raw, saveData }))).rejects.toThrow()
  store.update({ best: 10 })
  expect(saveData).not.toHaveBeenCalled()
})

it('serializes cloud writes and includes all changes made during a pending save', async () => {
  let finish!: () => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  const saveData = vi.fn((_data: string) => pending)
  const store = createFishingStore()
  await store.init(youtubeStorage({ loadData: async () => '', saveData }))
  store.update({ best: 500 })
  store.update({ curios: 3 })
  store.update({ best: 800 })
  expect(saveData).toHaveBeenCalledTimes(1)
  finish()
  await pending
  expect(JSON.parse(saveData.mock.calls[1][0]).fishing).toMatchObject({ best: 800, curios: 3 })
})
