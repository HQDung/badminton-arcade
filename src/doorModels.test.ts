import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Scene } from '@babylonjs/core/scene'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@babylonjs/core/Loading/sceneLoader', { spy: true })

import { doorModelNames, doorModelUrls, loadDoorModels } from './doorModels'
import { doorGroups, doorShapes } from './doorShapes'

const assets = fileURLToPath(new URL('./assets/door/', import.meta.url))
const glb = (path: string) => {
  const bytes = readFileSync(path)
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF')
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
}
type Model = { materials: { name: string }[]; accessors: { count: number }[]; meshes: { primitives: { indices: number }[] }[] }
const triangles = (model: Model) => model.meshes.reduce((sum, m) => sum + m.primitives.reduce((all, p) => all + model.accessors[p.indices].count / 3, 0), 0)

describe('the models beyond the door', () => {
  let scene: Scene
  beforeEach(() => { scene = new Scene(new NullEngine()); scene.useRightHandedSystem = true })

  it.each(doorModelNames)('ships a source, a spec, an export and a smooth model of %s', (name) => {
    for (const file of [`forma/${name}.forma`, `${name}.json`, `${name}.glb`, `soft/${name}.glb`]) expect(existsSync(join(assets, file)), file).toBe(true)
    expect(doorModelUrls[name]).toContain(`soft/${name}.glb`)
    const surfaces = [...new Set(doorGroups[name].flatMap((group) => doorShapes[name][group].map(({ hex }) => `${group} ${hex}`)))].sort()
    for (const file of [`${name}.glb`, `soft/${name}.glb`]) {
      expect(glb(join(assets, file)).materials.map((m: { name: string }) => m.name).sort(), file).toEqual(surfaces)
    }
    expect(triangles(glb(join(assets, `soft/${name}.glb`)))).toBeLessThan(name.startsWith('zombie') ? 20_000 : name === 'gate' ? 14_000 : 7_000)
  })

  it('gives every part of every model from its file, back at its own origin', async () => {
    const bytes = Object.fromEntries(doorModelNames.map((name) => [doorModelUrls[name], new Uint8Array(readFileSync(join(assets, `soft/${name}.glb`)))]))
    const real = await vi.importActual<typeof import('@babylonjs/core/Loading/sceneLoader')>('@babylonjs/core/Loading/sceneLoader')
    vi.mocked(LoadAssetContainerAsync).mockImplementation((url, into, options) => real.LoadAssetContainerAsync(bytes[String(url)], into, options))
    const models = await loadDoorModels(scene)
    for (const name of doorModelNames) for (const group of doorGroups[name]) {
      const shape = models[name][group], xs = shape.positions.filter((_, i) => i % 3 === 0)
      expect(shape.colors.length / 4, `${name} ${group}`).toBe(shape.positions.length / 3)
      expect(xs.every((x) => Math.abs(x) < (name === 'gate' ? 6 : 3)), `${name} ${group}`).toBe(true)
    }
    expect(vi.mocked(LoadAssetContainerAsync)).toHaveBeenCalledTimes(doorModelNames.length)
  })

  it('uses the shapes in code when a file is missing', async () => {
    const quiet = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(LoadAssetContainerAsync).mockRejectedValue(new Error('GLB missing'))
    const models = await loadDoorModels(scene)
    for (const name of doorModelNames) for (const group of doorGroups[name]) expect(models[name][group].indices.length, `${name} ${group}`).toBeGreaterThan(0)
    quiet.mockRestore()
  })
})
