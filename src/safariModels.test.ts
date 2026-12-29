import { existsSync, readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization'
import { afterAll, describe, expect, it } from 'vitest'
import { animalIds, carIds, goodIds, type CarId } from './safariKinds'
import { dressSafari, groupShapes, safariModelNames, safariModelUrls } from './safariModels'
import { animalParts, buildShape, carParts, floraParts, goodParts, groupParts, groupsOf, softnessOf, type Shape } from './safariParts'

const file = (name: string) => `src/assets/safari/${name}`
const box = ({ positions }: Shape) => [0, 1, 2].flatMap((axis) => {
  let low = Infinity
  let high = -Infinity
  for (let i = axis; i < positions.length; i += 3) { low = Math.min(low, positions[i]); high = Math.max(high, positions[i]) }
  return [low, high]
})
// How many faces look against their own normals; the blocks wind against them on purpose.
const inside = ({ positions: p, normals: n, indices }: Shape) => {
  let wrong = 0
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[i + k] * 3)
    const u = [0, 1, 2].map((k) => p[b + k] - p[a + k])
    const v = [0, 1, 2].map((k) => p[c + k] - p[a + k])
    const turn = (u[1] * v[2] - u[2] * v[1]) * n[a] + (u[2] * v[0] - u[0] * v[2]) * n[a + 1] + (u[0] * v[1] - u[1] * v[0]) * n[a + 2]
    if (turn > 1e-9) wrong++
  }
  return wrong
}

describe('safari shapes', () => {
  it('turns every face of every block outwards', () => {
    for (const parts of [...Object.values(animalParts), ...Object.values(carParts), ...Object.values(goodParts), ...Object.values(floraParts)]) {
      // Leaves are lit from above on both sides.
      expect(inside(buildShape(parts.filter(({ shape }) => shape !== 'leaf')))).toBe(0)
    }
  })
})

describe('safari Forma models', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  afterAll(() => { scene.dispose(); engine.dispose() })
  const load = (name: string) => LoadAssetContainerAsync(new Uint8Array(readFileSync(file(`${name}.glb`))), scene, { pluginExtension: '.glb' })

  it('has a source, a spec and a model for every animal, car and good, and no more', () => {
    expect([...safariModelNames]).toEqual([...animalIds, ...carIds, 'goods'])
    for (const name of safariModelNames) {
      for (const path of [`forma/${name}.forma`, `${name}.json`, `${name}.glb`]) expect(existsSync(file(path)), path).toBe(true)
      expect(safariModelUrls[name]).toContain(`${name}.glb`)
    }
  })

  it('keeps every part of the smooth models beside its own origin', async () => {
    for (const id of animalIds) {
      const asset = await load(`soft/${id}`)
      groupShapes(asset, groupsOf(id)).forEach((shape, i) => {
        const [low, high] = box(shape)
        expect(Math.max(-low, high), `${id} ${groupsOf(id)[i]}`).toBeLessThan(4)
      })
      asset.dispose()
    }
  })

  it('gives every model the size, colours and outward faces of its blocks', async () => {
    const same = (model: Shape, blocks: Shape, name: string) => {
      box(model).forEach((edge, i) => expect(edge, `${name} ${i}`).toBeCloseTo(box(blocks)[i], 1))
      expect(inside(model), name).toBeLessThan(model.indices.length / 3 * 0.01)
      const tints = (shape: Shape) => new Set(Array.from({ length: shape.colors.length / 4 }, (_, i) => shape.colors.slice(i * 4, i * 4 + 3).map((c) => c.toFixed(2)).join()))
      expect(tints(model).size, name).toBe(tints(blocks).size)
    }
    for (const name of animalIds) {
      const asset = await load(name)
      groupShapes(asset, groupsOf(name)).forEach((shape, i) => (
        same(shape, buildShape(groupParts(name, groupsOf(name)[i]), softnessOf(name)), `${name} ${i}`)))
      asset.dispose()
    }
    for (const name of carIds) {
      const asset = await load(name)
      same(groupShapes(asset, ['body'])[0], buildShape(carParts[name as CarId]), name)
      asset.dispose()
    }
    const asset = await load('goods')
    const sold = [...goodIds, 'shoes'] as const
    groupShapes(asset, sold).forEach((shape, i) => same(shape, buildShape(goodParts[sold[i]]), sold[i]))
    asset.dispose()
  }, 60000)

  it('shows the block stand-in of an animal only after its model failed to arrive', async () => {
    const log: string[] = []
    // No file can be fetched here, so every model fails.
    await dressSafari(scene, {
      awaitModels: () => { log.push('wait') }, showAnimal: (id) => { log.push(id) },
      dressAnimal: () => { log.push('dressed') }, dressCar: () => { log.push('dressed') }, dressGood: () => { log.push('dressed') },
    })
    expect(log[0]).toBe('wait')
    expect(log.slice(1).sort()).toEqual([...animalIds].sort())
  }, 60000)
})
