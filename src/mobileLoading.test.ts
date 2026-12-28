import { afterEach, expect, it, vi } from 'vitest'
import { fetchAgain } from './loadGlb'
import { noteWalking, waitForQuiet } from './seeThrough'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const settled = (promise: Promise<unknown>) => {
  const state = { done: false }
  void promise.then(() => { state.done = true })
  return state
}

it('asks for a model again after a dropped request, but not for a missing one', async () => {
  vi.useFakeTimers()
  const fetch = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce({ status: 503 }).mockResolvedValue({ status: 200 })
  vi.stubGlobal('fetch', fetch)
  const got = fetchAgain('/a.glb')
  await vi.advanceTimersByTimeAsync(3000)
  expect((await got).status).toBe(200)
  expect(fetch).toHaveBeenCalledTimes(3)
  fetch.mockClear().mockResolvedValue({ status: 404 })
  expect((await fetchAgain('/b.glb')).status).toBe(404)
  expect(fetch).toHaveBeenCalledTimes(1)
})

it('spaces out shader building while the walker moves, only where it halts the game', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] })
  noteWalking(performance.now())
  const beside = settled(waitForQuiet(true))
  const halting = settled(waitForQuiet(false))
  await vi.advanceTimersByTimeAsync(0)
  expect(beside.done).toBe(true)
  expect(halting.done).toBe(false)
  await vi.advanceTimersByTimeAsync(400)
  expect(halting.done).toBe(true)
  // Walking on and on holds one back a second at most.
  const onward = settled(waitForQuiet(false))
  for (let i = 0; i < 12; i++) { noteWalking(performance.now()); await vi.advanceTimersByTimeAsync(100) }
  expect(onward.done).toBe(true)
})
