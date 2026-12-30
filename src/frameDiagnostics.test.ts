/** @vitest-environment happy-dom */
import { expect, it } from 'vitest'
import { createFrameDiagnostics } from './frameDiagnostics'
it('counts rendered frames by activity and snapshots copies', () => {
  const d = createFrameDiagnostics()
  d.draw('race'); d.draw('fishing'); d.draw('fishing')
  const before = d.snapshot()
  expect(before.frames).toEqual({ lobby: 0, badminton: 0, race: 1, fishing: 2 })
  d.reset()
  expect(d.snapshot().frames.fishing).toBe(0)
  expect(before.frames.fishing).toBe(2)
  expect(before.scenes).toBeGreaterThanOrEqual(0)
})

it('counts live Babylon resources and releases them after dispose', async () => {
  const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine')
  const { Scene } = await import('@babylonjs/core/scene')
  const { Mesh } = await import('@babylonjs/core/Meshes/mesh')
  const d = createFrameDiagnostics()
  const before = d.snapshot()
  const engine = new NullEngine()
  const scene = new Scene(engine)
  new Mesh('test', scene)
  expect(d.snapshot().scenes).toBe(before.scenes + 1)
  expect(d.snapshot().meshes).toBe(before.meshes + 1)
  engine.dispose()
  expect(d.snapshot().scenes).toBe(before.scenes)
  expect(d.snapshot().meshes).toBe(before.meshes)
})
