import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { makeGeometry } from './geometry'
import { habitats, hitLand, groundY, safariGateX, safariLand, safariMiddleZ, setSafariOpen } from './safariLand'
import { animalIds, animalKinds, carIds, cars } from './safariKinds'
import { giveRide, stepIn } from './safariSim'
import { buildSafariStage, raiseSafariStage, type SafariStage } from './safariStage'

let engine: NullEngine
let scene: Scene
let stage: SafariStage
const eye = new Vector3()
const cityFog = Color3.FromHexString('#e59a6a')
const stand = (x: number, z: number, frames = 1, dt = 1 / 30, night = 0) => {
  const y = groundY(x, z)
  const { visitor } = stage.safari
  Object.assign(visitor, { x, y, z })
  eye.set(x, y + 4, z + 7)
  for (let i = 0; i < frames; i++) stage.step(x, y, z, eye, night, dt)
}

beforeAll(() => {
  engine = new NullEngine()
  scene = new Scene(engine)
  scene.useRightHandedSystem = true
  new FreeCamera('camera', Vector3.Zero(), scene)
  scene.fogColor.copyFrom(cityFog)
  scene.fogDensity = 0.0044
  stage = buildSafariStage(scene, makeGeometry(scene).paint, undefined, () => {})
}, 30000)
afterAll(() => { setSafariOpen(false); scene.dispose(); engine.dispose() })

it('winds the ground and road so that they face up', () => {
  for (const mesh of scene.meshes.filter(({ name }) => /ground|road|tracks/.test(name)) as Mesh[]) {
    const at = mesh.getVerticesData(VertexBuffer.PositionKind)
    const indices = mesh.getIndices()
    if (!at || !indices || !mesh.name.startsWith('safari')) continue
    let up = 0
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3]
      const turn = (at[b + 2] - at[a + 2]) * (at[c] - at[a]) - (at[b] - at[a]) * (at[c + 2] - at[a + 2])
      if (turn < 0) up++
    }
    expect(up / (indices.length / 3), mesh.name).toBeGreaterThan(0.97)
  }
})

it('gives each habitat its own air and puts the city back when leaving', () => {
  const skies = habitats.map(({ x, z }) => {
    stand(x, z, 3, 5)
    return Array.from(stage.airNow).map((n) => n.toFixed(3)).join()
  })
  expect(new Set(skies).size).toBe(habitats.length)
  expect(stage.on).toBe(1)
  expect(scene.fogColor.equals(cityFog)).toBe(false)
  stand(-60, safariMiddleZ)
  expect(stage.on).toBe(0)
  expect(scene.fogColor.equals(cityFog)).toBe(true)
  expect(scene.fogDensity).toBeCloseTo(0.0044, 6)
})

it('blends from one sky to the next without a jump', () => {
  const [a, b] = habitats
  stand(a.x, a.z, 3, 5)
  let last = Array.from(stage.airNow)
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    stand(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)
    const now = Array.from(stage.airNow)
    now.slice(0, 9).forEach((n, k) => expect(Math.abs(n - last[k])).toBeLessThan(0.08))
    last = now
  }
})

it('draws animals, only near ones, and hides the island from the far side of the city', () => {
  const home = habitats[0]
  stand(home.x, home.z, 3)
  const drawn = stage.herds.reduce((sum, { body }) => sum + body.thinInstanceCount, 0)
  const all = animalIds.reduce((sum, id) => sum + animalKinds[id].count, 0)
  expect(drawn).toBeGreaterThan(10)
  expect(drawn).toBeLessThan(all)
  stand(0, 30)
  expect(stage.root.isEnabled()).toBe(false)
})

it('shows every car with four wheels and takes sold ones away', () => {
  const { safari } = stage
  setSafariOpen(true)
  for (const id of carIds) {
    giveRide(safari, id)
    stand(-181, safariMiddleZ, 2)
    expect(safari.own?.id).toBe(id)
    expect(stepIn(safari, safari.own!)).toBe(true)
    const bodies = scene.meshes.filter(({ name, parent }) => name === 'safari wheel' && parent?.isEnabled())
    expect(bodies.length).toBe(safari.cars.length * 4)
    expect(cars[id].speed).toBeGreaterThan(0)
  }
  giveRide(safari, 'foot')
  expect(safari.visitor.car).toBeNull()
})

it('drives the bought car over the bridge by itself', () => {
  const { safari } = stage
  giveRide(safari, 'jeep')
  stepIn(safari, safari.own!)
  for (let i = 0; i < 40 * 30 && safari.visitor.x > safariGateX - 20; i++) {
    const { x, y, z } = safari.visitor
    eye.set(x + 8, y + 5, z)
    stage.step(x, y, z, eye, 0, 1 / 30)
  }
  expect(safari.visitor.x).toBeLessThan(safariGateX - 19)
  giveRide(safari, 'foot')
})

it('finds where a tap meets the hills', () => {
  const { road } = safariLand()
  const spot = road[Math.floor(road.length / 3)]
  const y = groundY(spot.x, spot.z)
  const long = Math.hypot(3, 12, 4)
  const hit = hitLand(spot.x + 3, y + 12, spot.z + 4, -3 / long, -12 / long, -4 / long)
  expect(hit).toBeTruthy()
  expect(Math.hypot(hit!.x - spot.x, hit!.z - spot.z)).toBeLessThan(1)
  expect(hitLand(spot.x, y + 12, spot.z, 0, 1, 0)).toBeFalsy()
})

it('raises the same island a little at a time, out of sight until it is needed', async () => {
  let pauses = 0
  const other = await raiseSafariStage([scene, makeGeometry(scene).paint, undefined, () => {}], async () => { pauses++; return 0 })
  expect(pauses).toBeGreaterThan(200)
  expect(other!.herds.length).toBe(stage.herds.length)
  expect(other!.root.getChildMeshes().length).toBeGreaterThan(200)
  expect(other!.root.isEnabled()).toBe(false)
  other!.root.dispose()
  expect(await raiseSafariStage([scene, makeGeometry(scene).paint, undefined, () => {}], async () => null)).toBeNull()
})

it('draws the animals ahead of the camera and leaves out those behind it', () => {
  const [lions] = stage.herds.filter((_, i) => animalIds[i] === 'sutu')
  const pride = stage.safari.animals.filter(({ id }) => id === 'sutu')
  const { x, z } = habitats[0]
  const seen = (yaw: number) => {
    pride.forEach((a, i) => Object.assign(a, { x: x + i, z: z - 40, mode: 'idle', cool: 99 }))
    eye.set(x, groundY(x, z) + 4, z + 7)
    stage.step(x, groundY(x, z), z, eye, 0, 1 / 60, yaw, 0.5)
    return lions.body.isEnabled(false) ? lions.body.thinInstanceCount : 0
  }
  // At yaw 0 the camera looks north, towards smaller z.
  expect(seen(0)).toBe(pride.length)
  expect(seen(Math.PI)).toBe(0)
  expect(seen(Math.PI / 2)).toBe(0)
})

// Gold hearts hung over every plant that could be befriended, whether one wanted to or not (owner, 2027-01-02).
it('hangs a heart over nobody but whoever is looked for', () => {
  const hearts = () => scene.meshes.filter((mesh) => mesh.material?.name === 'safari sign' && mesh.isEnabled()).map(({ name }) => name)
  expect(hearts()).toEqual([])
  stage.setSign({ x: -300, z: 20 }, 3, 4, new Vector3(-290, 5, 20))
  expect(hearts()).toEqual(['safari sign heart', 'safari sign ring'])
  stage.setSign(null, 0, 0, new Vector3())
  expect(hearts()).toEqual([])
})
