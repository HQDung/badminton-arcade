import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@babylonjs/core/Loading/sceneLoader', () => ({
  LoadAssetContainerAsync: vi.fn(async () => { throw new Error('GLB missing') }),
}))

import { cemeteryPropNames } from './cemeteryParts'
import { cemeteryModelNames, cemeteryModelUrls, loadCemeteryModel } from './cemeteryModels'

const assets = fileURLToPath(new URL('./assets/cemetery/', import.meta.url))

function glbJson(path: string) {
  const bytes = readFileSync(path)
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF')
  const size = bytes.readUInt32LE(12)
  return JSON.parse(bytes.toString('utf8', 20, 20 + size))
}

describe('cemetery Forma models', () => {
  it('ships an editable source, a model spec and an exported GLB for every model', () => {
    expect(cemeteryModelNames).toEqual(['gravekeeper', 'restless-ghost', ...cemeteryPropNames])
    for (const name of cemeteryModelNames) {
      for (const file of [`forma/${name}.forma`, `${name}.json`, `${name}.glb`]) {
        expect(existsSync(join(assets, file)), `${name}: ${file}`).toBe(true)
      }
      expect(cemeteryModelUrls[name]).toContain(`${name}.glb`)
    }
  })

  it('keeps each GLB in step with its spec: materials, triangles, bounds and anchors', () => {
    for (const name of cemeteryModelNames) {
      const spec = JSON.parse(readFileSync(join(assets, `${name}.json`), 'utf8'))
      const model = glbJson(join(assets, `${name}.glb`))
      expect(model.materials.map((m: { name: string }) => m.name).sort(), name).toEqual(spec.materials.map((m: { name: string }) => m.name).sort())
      const triangles = model.meshes[0].primitives.reduce((sum: number, p: { indices: number }) => sum + model.accessors[p.indices].count / 3, 0)
      expect(triangles, name).toBe(spec.triangles)
      const position = model.accessors[model.meshes[0].primitives[0].attributes.POSITION]
      expect(position.min, name).toEqual(spec.bounds.min)
      expect(position.max, name).toEqual(spec.bounds.max)
      expect(Object.keys(spec.anchors).length, name).toBeGreaterThan(0)
    }
  })

  it('makes each model readable at play size: people are people, and the altar stands at hand height', () => {
    const height = (name: string) => JSON.parse(readFileSync(join(assets, `${name}.json`), 'utf8')).bounds.max[1]
    expect(height('gravekeeper')).toBeGreaterThan(1.6)
    expect(height('gravekeeper')).toBeLessThan(2.2)
    expect(height('lantern-child')).toBeLessThan(height('gravekeeper'))
    expect(height('veiled-mirror')).toBeGreaterThan(2.2)
    expect(height('drift-lantern')).toBeLessThan(0.8)
  })

  it('resolves to null instead of throwing when a GLB cannot load, so the stand-in stays', async () => {
    const scene = new Scene(new NullEngine())
    for (const name of cemeteryModelNames) expect(await loadCemeteryModel(scene, name)).toBeNull()
    scene.dispose()
  })
})
