import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { cityFolk } from './cityFolk'
import { makeFolkStage, throwReach } from './folkStage'
import { makeGeometry } from './geometry'
import { farGate } from './gateLayout'

function city() {
  const scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  const geometry = makeGeometry(scene), kept: Record<string, TransformNode> = {}
  for (const one of cityFolk.filter((f) => f.kept)) {
    const root = kept[one.id] = new TransformNode(one.id, scene)
    root.position.set(one.x, 0, one.z)
    geometry.figure('resident part', [['#ffcc88', 0, 1, 0, 0.4, 1, 0.3]], geometry.paint('kept', '#ffffff')).parent = root
  }
  const on = { cured: vi.fn(), near: vi.fn(), sound: vi.fn() }
  const stage = makeFolkStage(scene, geometry, kept, on)
  const run = (seconds: number, x = 0, z = 0) => { for (let t = 0; t < seconds; t += 0.05) stage.step(0.05, x, z) }
  return { scene, stage, on, run, kept }
}

it('turns only the bitten into zombies, and back', () => {
  const { scene, stage } = city()
  expect(stage.zombies()).toEqual([])
  stage.show(['cho-vang', 'che', 'vit-1'])
  const meshes = scene.meshes.length
  expect(stage.zombies().sort()).toEqual(['che', 'cho-vang', 'vit-1'])
  stage.show(['che'])
  expect(stage.zombies()).toEqual(['che'])
  stage.show([])
  expect(stage.zombies()).toEqual([])
  stage.show(['cho-vang', 'che', 'vit-1'])
  expect(scene.meshes.length).toBe(meshes)
})

it('plays the flood by itself: out of the door first, then a look at every bitten place', () => {
  const { stage, run } = city(), done = vi.fn()
  stage.show(['hoc-tro'])
  const who = ['di-cho', 'cho-vang', 'chay-bo', 'cho-dom', 'vit-2']
  stage.play(who, done)
  expect(stage.movie.on).toBe(true)
  // Whoever was bitten before is well again when it starts.
  expect(stage.zombies()).toEqual([])
  run(1)
  expect(Math.hypot(stage.movie.look[0] - farGate.x, stage.movie.look[2] - farGate.z)).toBeLessThan(8)
  expect(stage.zombies()).toEqual([])
  const seen = new Set<string>()
  let last = 0
  for (let t = 0; t < 20 && stage.movie.on; t += 0.05) {
    stage.step(0.05, 0, 0)
    for (const v of [...stage.movie.eye, ...stage.movie.look]) expect(Number.isFinite(v)).toBe(true)
    const count = stage.zombies().length
    expect(count).toBeGreaterThanOrEqual(last)
    last = count
    for (const area of ['street', 'park', 'plaza']) if (cityFolk.some((f) => f.area === area && who.includes(f.id) && Math.hypot(f.x - stage.movie.look[0], f.z - stage.movie.look[2]) < 14)) seen.add(area)
  }
  expect(stage.movie.on).toBe(false)
  expect(done).toHaveBeenCalledTimes(1)
  expect(stage.zombies().sort()).toEqual([...who].sort())
  expect([...seen].sort()).toEqual(['park', 'plaza', 'street'])
})

it('can be skipped at any moment, with the same people bitten', () => {
  const { stage, run } = city(), done = vi.fn()
  stage.play(['di-cho', 'ga-ri'], done)
  run(0.5)
  stage.skip()
  stage.skip()
  run(1)
  expect(stage.movie.on).toBe(false)
  expect(done).toHaveBeenCalledTimes(1)
  expect(stage.zombies().sort()).toEqual(['di-cho', 'ga-ri'])
})

it('cures whoever the fruit hits, one throw at a time and only from close by', () => {
  const { stage, on, run } = city()
  stage.show(['hoc-tro', 'meo-xam'])
  const { x, z } = cityFolk.find((f) => f.id === 'hoc-tro')!
  run(0.2, x + throwReach + 6, z + 30)
  expect(stage.throwFruit()).toBe(false)
  run(0.2, x + 2, z)
  expect(on.near).toHaveBeenLastCalledWith(true)
  expect(stage.throwFruit()).toBe(true)
  expect(stage.throwFruit()).toBe(false)
  expect(stage.zombies()).toHaveLength(2)
  run(1.5, x + 2, z)
  expect(on.cured).toHaveBeenCalledTimes(1)
  expect(on.cured).toHaveBeenCalledWith('hoc-tro')
  expect(stage.zombies()).toEqual(['meo-xam'])
  run(0.2, 100, 100)
  expect(on.near).toHaveBeenLastCalledWith(false)
})

it('draws nobody the camera is far from, and looks from the film while it runs', () => {
  const { scene, stage } = city()
  stage.show(['di-cho', 'che'])
  const camera = new FreeCamera('eye', new Vector3(400, 3, 400), scene)
  scene.activeCamera = camera
  const seen = () => scene.meshes.filter((mesh) => /^(folk|bitten|help)/.test(mesh.name) && mesh.isEnabled()).length
  stage.step(0.05, 400, 400)
  expect(seen()).toBe(0)
  const near = cityFolk.find((one) => one.id === 'di-cho')!
  camera.position.set(near.x, 3, near.z + 6)
  stage.step(0.05, near.x, near.z)
  expect(seen()).toBeGreaterThan(0)
  camera.position.set(400, 3, 400)
  stage.play(['di-cho'], () => {})
  for (let t = 0; t < 5; t += 0.05) stage.step(0.05, 400, 400)
  expect(stage.movie.on).toBe(true)
  expect(seen()).toBeGreaterThan(0)
})

it('keeps the bitten of another level through the film', () => {
  const { stage, run } = city()
  stage.show(['hoc-tro'])
  stage.play(['di-cho'], () => {}, ['hoc-tro'])
  expect(stage.zombies()).toEqual(['hoc-tro'])
  run(12)
  expect(stage.zombies().sort()).toEqual(['di-cho', 'hoc-tro'])
})

it('builds whoever looks the same only once, and one is cured without the others', () => {
  const { scene, stage, run } = city()
  const alike = ['nu-sinh', 'cho-ban', 'di-choi']
  const own = (kind: string) => scene.meshes.filter((mesh) => alike.some((id) => mesh.name.startsWith(`${kind} ${id}`)) && !('sourceMesh' in mesh)).length
  expect(own('folk')).toBeLessThanOrEqual(3)
  stage.show(alike)
  expect(own('bitten')).toBeLessThanOrEqual(3)
  stage.show(alike.slice(1))
  run(0.1)
  expect(stage.zombies().sort()).toEqual(alike.slice(1).sort())
})

it('hops whoever a blow reaches in front of one, hurts nobody and leaves them where they stood', () => {
  const { stage, run, scene, on } = city(), apart = (a: (typeof cityFolk)[number], far: number) => cityFolk.every((b) => a === b || Math.hypot(a.x - b.x, a.z - b.z) > far)
  const one = cityFolk.find((f) => !f.kept && !f.speed && !f.beast && apart(f, 3))!
  const root = scene.getTransformNodeByName(`folk ${one.id}`)!
  // Yaw 0 looks towards smaller z.
  expect(stage.strike(one.x, one.z - 1, 0, 1.6)).toBe(0)
  expect(stage.strike(one.x, one.z + 1, 0, 1.6)).toBe(1)
  expect(on.sound).toHaveBeenCalledWith('bonk')
  run(0.2, one.x, one.z)
  expect(root.position.y).toBeGreaterThan(0.1)
  run(1, one.x, one.z)
  expect(root.position.y).toBeCloseTo(0)
  expect(stage.zombies()).toEqual([])
  // Whoever is nearest, all round, is found for the blow to turn to; nobody out of reach or behind a wall.
  expect(stage.nearest(one.x, one.z - 1, 1.6)).toEqual({ x: one.x, z: one.z })
  expect(stage.nearest(one.x, one.z + 1, 1.6)).toEqual({ x: one.x, z: one.z })
  expect(stage.nearest(one.x, one.z + 2, 1.6)).toBeNull()
  expect(stage.nearest(one.x, one.z + 1, 1.6, () => false)).toBeNull()
  // The beam goes far, but only along its line.
  stage.strike(one.x + 2, one.z + 8, 0, 10, 0.9)
  run(0.1, one.x, one.z)
  expect(root.position.y).toBeCloseTo(0)
  stage.strike(one.x, one.z + 8, 0, 10, 0.9)
  run(0.1, one.x, one.z)
  expect(root.position.y).toBeGreaterThan(0)
})
