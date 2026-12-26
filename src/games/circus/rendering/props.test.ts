import { describe, expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadProps, propUrls } from './models'
import { propGroups, propNames, propShapes } from './props'

const file = (path: string) => fileURLToPath(new URL(`../../../assets/circus/${path}`, import.meta.url))
const names = (path: string) => {
  const bytes = readFileSync(file(path)), doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  return (doc.materials as { name: string }[]).map(({ name }) => name).sort()
}

describe('the things of the first night', () => {
  it.each(propNames)('%s is a real shape with whole numbers and little weight', (name) => {
    for (const group of propGroups[name]) {
      const pieces = propShapes[name][group], triangles = pieces.reduce((sum, { shape }) => sum + shape.indices.length / 3, 0)
      expect(triangles).toBeGreaterThan(100)
      expect(triangles).toBeLessThan(4000)
      for (const { shape } of pieces) {
        expect([...shape.positions, ...shape.normals].every(Number.isFinite)).toBe(true)
        for (let i = 0; i < shape.normals.length; i += 3) expect(Math.hypot(...shape.normals.slice(i, i + 3))).toBeGreaterThan(0.9)
      }
    }
  })

  it.each(propNames)('%s has its Forma source, its model and the smooth one, with the same parts', (name) => {
    const wanted = [...new Set(propGroups[name].flatMap((group) => propShapes[name][group].map(({ hex }) => `${group} ${hex}`)))].sort()
    expect(names(`soft/${name}.glb`)).toEqual(wanted)
    expect(names(`${name}.glb`)).toEqual(wanted)
    expect(readFileSync(file(`forma/${name}.forma`), 'utf8')).toContain('model =')
    expect(propUrls[name]).toContain(name)
  })

  it('falls back on the same shapes when no file can be read', async () => {
    const engine = new NullEngine(), scene = new Scene(engine), quiet = console.warn
    console.warn = () => {}
    const props = await loadProps(scene, async () => { throw new Error('gone') })
    console.warn = quiet
    for (const name of propNames) for (const group of propGroups[name]) expect(props[name][group].positions.length).toBeGreaterThan(100)
    engine.dispose()
  })
})
