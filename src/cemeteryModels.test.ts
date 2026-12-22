import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@babylonjs/core/Loading/sceneLoader', () => ({
  LoadAssetContainerAsync: vi.fn(async () => { throw new Error('GLB missing') }),
}))

import { ghostModels } from './cemeteryGhostParts'
import { ghostIds } from './cemeteryGhosts'
import { cemeteryModelNames, cemeteryModelUrls, loadCemeteryModel } from './cemeteryModels'

const assets = fileURLToPath(new URL('./assets/cemetery/', import.meta.url))

function glbJson(path: string) {
  const bytes = readFileSync(path)
  expect(bytes.toString('ascii', 0, 4)).toBe('glTF')
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
}

describe('cemetery ghost models', () => {
  it('ships an editable source, a model spec and an exported GLB for every ghost', () => {
    expect(cemeteryModelNames).toEqual(ghostIds)
    expect(Object.keys(ghostModels)).toEqual([...ghostIds])
    for (const name of cemeteryModelNames) {
      for (const file of [`forma/${name}.forma`, `${name}.json`, `${name}.glb`]) {
        expect(existsSync(join(assets, file)), `${name}: ${file}`).toBe(true)
      }
      expect(cemeteryModelUrls[name]).toContain(`${name}.glb`)
    }
  })

  it('names every GLB material after the moving group and colour of the layout', () => {
    for (const name of cemeteryModelNames) {
      const layout = [...new Set(ghostModels[name].parts.map((part) => `${part[0]} ${part[1]}`))].sort()
      const model = glbJson(join(assets, `${name}.glb`))
      expect(model.materials.map((m: { name: string }) => m.name).sort(), name).toEqual(layout)
      for (const part of ghostModels[name].parts) expect(ghostModels[name].colors[part[1]], `${name} ${part[1]}`).toMatch(/^#/)
    }
  })

  it('resolves to null when a GLB cannot load, so the block stand-in stays', async () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    await expect(loadCemeteryModel(scene, 'phong')).resolves.toBeNull()
    engine.dispose()
  })
})
