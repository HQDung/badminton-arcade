import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { expect, it, vi } from 'vitest'
import { birdRadius } from '../gameplay/flight'
import { loadModels } from './models'
import { mountFlight, type Seen } from './scene'
import { groupsOf, modelNames, piecesOf } from './shapes'

const file = (path: string) => readFileSync(new URL(`../../../assets/flappy-bird/${path}`, import.meta.url))
const noFiles: typeof loadModels = async (scene) => {
  const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const models = await loadModels(scene, async () => { throw new Error('gone') })
  quiet.mockRestore()
  return models
}
async function open() {
  const seen: Seen[] = []
  const view = mountFlight({} as HTMLCanvasElement, { calm: false, onSeen: (next) => seen.push(next), seed: () => 3, makeEngine: () => new NullEngine(), load: noFiles })
  view.pause()
  await view.ready
  return { view, seen }
}
const on = (view: Awaited<ReturnType<typeof open>>['view'], name: string) => view.scene.meshes.filter((mesh) => mesh.name === name && mesh.isEnabled())

it.each(modelNames)('%s has its Forma source, its model and the smooth one, with the same parts', (name) => {
  const names = (path: string) => {
    const bytes = file(path)
    return (JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12))).materials as { name: string }[]).map((material) => material.name).sort()
  }
  const wanted = [...new Set(groupsOf(name).flatMap((group) => piecesOf(name, group).map(({ hex }) => `${group} ${hex}`)))].sort()
  expect(names(`${name}.glb`)).toEqual(wanted)
  expect(names(`soft/${name}.glb`)).toEqual(wanted)
  expect(file(`forma/${name}.forma`).toString()).toContain('model =')
})

it('puts a ring at every place ahead and moves on with the score', async () => {
  const { view, seen } = await open()
  const places = () => on(view, 'ring').map((mesh) => mesh.getAbsolutePosition().z).sort((a, b) => a - b)
  view.scene.render()
  expect(places()).toHaveLength(view.flight.rings.length)
  for (let n = 0; n < 5; n++) {
    const ring = view.flight.rings[n]
    view.flap()
    Object.assign(view.flight, { x: ring.x - Math.sin(ring.yaw), y: ring.y, z: ring.z - Math.cos(ring.yaw), heading: ring.yaw, vy: 1 })
    view.step(0.2)
  }
  expect(seen.at(-1)).toEqual({ state: 'flying', score: 5, coins: 1, cause: null })
  view.scene.render()
  for (const { z } of view.flight.rings.slice(5)) expect(places().some((at) => Math.abs(at - z) < 1e-3)).toBe(true)
  view.dispose()
})

it('keeps a ring that was flown through solid until the eye is past it', async () => {
  const { view } = await open(), ring = view.flight.rings[0]
  view.flap()
  Object.assign(view.flight, { x: ring.x, y: ring.y, z: ring.z - 0.05, vy: 1 }); view.step(0.05)
  expect(view.flight.next).toBe(1)
  const behind = on(view, 'ring').find((mesh) => Math.abs((mesh.parent as TransformNode).position.z - ring.z) < 1e-3)
  expect(behind?.visibility).toBe(1)
  view.dispose()
})

it('turns only the ring that was hit red, and clears it for the next round', async () => {
  const { view, seen } = await open(), ring = view.flight.rings[0], many = on(view, 'ring').length
  view.flap()
  Object.assign(view.flight, { z: ring.z - 1, y: ring.y + 2.4, vy: 0 })
  view.step(0.2)
  expect(seen.at(-1)).toEqual({ state: 'over', score: 0, coins: 0, cause: 'rim' })
  expect(on(view, 'hit ring')).toHaveLength(1)
  expect(on(view, 'ring')).toHaveLength(many - 1)
  view.again()
  expect(on(view, 'hit ring')).toHaveLength(0)
  expect(on(view, 'ring')).toHaveLength(many)
  expect(seen.at(-1)).toEqual({ state: 'ready', score: 0, coins: 0, cause: null })
  view.dispose()
  expect(view.scene.isDisposed).toBe(true)
})

it('keeps the sun where every shadow can fall, however far the bird has flown', async () => {
  const { view } = await open(), sun = view.scene.lights.find((light) => light.name === 'sun') as DirectionalLight
  Object.assign(view.flight, { x: 900, z: -700 })
  view.step(0.01)
  const { x, y, z } = view.scene.getTransformNodeByName('bird')!.position, { direction, position } = sun
  const deep = (x - position.x) * direction.x + (y - position.y) * direction.y + (z - position.z) * direction.z
  expect(deep).toBeGreaterThan(sun.shadowMinZ! + 40); expect(deep).toBeLessThan(sun.shadowMaxZ! - 40)
  view.dispose()
})

it('leans into a turn and rights itself', async () => {
  const { view } = await open(), bird = view.scene.getTransformNodeByName('bird')!
  view.flap(); view.flight.y = 60; view.flight.heading -= 0.35; view.step(1 / 60)
  const lean = bird.rotation.z
  expect(lean).toBeGreaterThan(0.3)
  for (let i = 0; i < 50; i++) { view.flight.y = 60; view.step(1 / 60) }
  expect(Math.abs(bird.rotation.z)).toBeLessThan(lean * 0.5)
  view.dispose()
})

it('has the sun in the sky, its light on the sea where the eye sees it mirrored, and a shadow under the bird', async () => {
  const { view } = await open()
  view.flap(); view.step(0.3)
  const { scene } = view, eye = scene.activeCamera!.position, sun = scene.lights.find((light) => light.name === 'sun') as DirectionalLight
  const disc = scene.getMeshByName('sun')!.position, glint = scene.getMeshByName('sun on the sea')!.position
  expect(disc.y).toBeGreaterThan(50)
  const up = disc.subtract(eye).normalize(), down = glint.subtract(eye).normalize()
  expect(down.y).toBeCloseTo(-up.y, 1); expect(down.x).toBeCloseTo(up.x, 1); expect(down.z).toBeCloseTo(up.z, 1)
  const casters = sun.getShadowGenerator()!.getShadowMap()!.renderList!.map(({ name }) => name)
  for (const name of ['bird body', 'left wing', 'right wing', 'ring', 'post']) expect(casters).toContain(name)
  view.dispose()
})

it('lets the sea take shadows even when it was drawn before the models were there', async () => {
  let there = () => {}
  const waiting = new Promise<void>((done) => { there = done })
  const view = mountFlight({} as HTMLCanvasElement, {
    calm: false, seed: () => 3, onSeen() {}, makeEngine: () => new NullEngine(),
    load: async (scene) => { await waiting; return noFiles(scene) },
  })
  view.pause()
  view.scene.render()
  const sea = view.scene.getMeshByName('sea')!
  const takes = () => (sea.subMeshes[0].materialDefines as unknown as Record<string, unknown>).SHADOW0
  expect(takes()).toBeFalsy()
  there(); await view.ready
  view.scene.render()
  expect(takes()).toBe(true)
  view.dispose()
})

it('has the shadow of the bird within the picture at the start', async () => {
  const { view } = await open()
  view.flap(); view.step(0.1); view.scene.render()
  const { scene, flight } = view, { direction } = scene.lights.find((light) => light.name === 'sun') as DirectionalLight
  const down = flight.y / -direction.y, camera = scene.activeCamera!
  const seen = Vector3.TransformCoordinates(new Vector3(flight.x + direction.x * down, 0, flight.z + direction.z * down), camera.getViewMatrix().multiply(camera.getProjectionMatrix()))
  expect(Math.abs(seen.x)).toBeLessThan(0.95); expect(Math.abs(seen.y)).toBeLessThan(0.95)
  view.dispose()
})

it('draws the body of the bird as big as it is in the rules', async () => {
  const { view } = await open()
  view.scene.render()
  const body = view.scene.getMeshByName('bird body')!
  body.computeWorldMatrix(true)
  const { minimumWorld, maximumWorld } = body.getBoundingInfo().boundingBox
  expect((maximumWorld.x - minimumWorld.x) / 2).toBeCloseTo(birdRadius, 2)
  view.dispose()
})

it('hangs a coin in the rings that have one, and takes it down behind the bird', async () => {
  const { view, seen } = await open()
  const where = () => on(view, 'coin').map((mesh) => view.flight.rings.findIndex(({ z }) => Math.abs(z - (mesh.parent as TransformNode).position.z) < 1e-3)).sort((a, b) => a - b)
  expect(where()).toEqual([2, 5])
  const ring = view.flight.rings[2]
  view.flap(); Object.assign(view.flight, { next: 2, x: ring.x - Math.sin(ring.yaw) * 0.1, y: ring.y, z: ring.z - Math.cos(ring.yaw) * 0.1, heading: ring.yaw, vy: 1 })
  view.step(0.1)
  expect(seen.at(-1)).toMatchObject({ coins: 1 }); expect(where()).not.toContain(2); expect(where()).toContain(5)
  view.dispose()
})
