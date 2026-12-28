import { afterEach, expect, it, vi } from 'vitest'
import { waitForScene } from './lobbyReady'

afterEach(() => { vi.useRealTimers() })

it('keeps a slow lobby closed until Babylon reports readiness', async () => {
  vi.useFakeTimers()
  let release!: () => void
  const ready = new Promise<void>(resolve => { release = resolve })
  const open = vi.fn()
  const result = waitForScene({
    whenReadyAsync: () => ready, isReady: () => false,
    incrementRenderId() {}, isDisposed: false,
  }).then(open)
  await vi.advanceTimersByTimeAsync(1000)
  expect(open).not.toHaveBeenCalled()
  release()
  await result
  expect(open).toHaveBeenCalledOnce()
})

it('opens between engine retries only after the scene is drawable', async () => {
  vi.useFakeTimers()
  let drawable = false
  const open = vi.fn()
  const result = waitForScene({
    whenReadyAsync: () => new Promise<void>(() => {}), isReady: () => drawable,
    incrementRenderId() {}, isDisposed: false,
  }).then(open)
  await vi.advanceTimersByTimeAsync(40)
  expect(open).not.toHaveBeenCalled()
  drawable = true
  await vi.advanceTimersByTimeAsync(40)
  await result
  expect(open).toHaveBeenCalledOnce()
})

it('stops probing after the scene is disposed while waiting', async () => {
  vi.useFakeTimers()
  const scene = {
    whenReadyAsync: () => new Promise<void>(() => {}),
    isReady: vi.fn(() => false),
    incrementRenderId() {},
    isDisposed: false,
  }
  const result = waitForScene(scene)
  await vi.advanceTimersByTimeAsync(40)
  const callsWhenDisposed = scene.isReady.mock.calls.length
  expect(callsWhenDisposed).toBeGreaterThan(0)
  scene.isDisposed = true
  await vi.advanceTimersByTimeAsync(200)
  await result
  expect(scene.isReady).toHaveBeenCalledTimes(callsWhenDisposed)
})
