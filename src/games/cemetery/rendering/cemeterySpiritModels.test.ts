import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { ghostGroups, ghostModels, ghostSpread } from './cemeteryGhostParts'
import { ghostIds } from '../gameplay/cemeteryGhosts'
import { cemeteryModelUrls } from './cemeteryModels'
import { spiritGroups, spiritModels } from './cemeterySpiritParts'
import { spiritIds } from '../gameplay/cemeterySpirits'

const assets = fileURLToPath(new URL('../../../assets/cemetery/', import.meta.url))
const size = (id: (typeof spiritIds)[number]) => {
  const reach = (axis: number) => {
    const ends = spiritModels[id].parts.flatMap((p) => [p[2 + axis] as number - (p[5 + axis] as number) / 2, p[2 + axis] as number + (p[5 + axis] as number) / 2])
    return Math.max(...ends) - Math.min(...ends)
  }
  return [reach(0), reach(1), reach(2)]
}

describe('quiet spirit models', () => {
  it('ships an editable source, a model spec and an exported GLB for each', () => {
    for (const id of spiritIds) {
      for (const file of [`forma/${id}.forma`, `${id}.json`, `${id}.glb`]) expect(existsSync(join(assets, file)), file).toBe(true)
      expect(cemeteryModelUrls[id]).toContain(`${id}.glb`)
    }
  })

  it('names every GLB material after the moving group and colour of the layout', () => {
    for (const id of spiritIds) {
      const bytes = readFileSync(join(assets, `${id}.glb`))
      const model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
      const layout = [...new Set(spiritModels[id].parts.map((part) => `${part[0]} ${part[1]}`))].sort()
      expect(model.materials.map((m: { name: string }) => m.name).sort(), id).toEqual(layout)
    }
  })

  it('keeps every part of the smooth models in a known group and colour, beside its own origin', () => {
    const all = [...spiritIds.map((id) => [id, spiritGroups, spiritModels[id].colors] as const), ...ghostIds.map((id) => [id, ghostGroups, ghostModels[id].colors] as const)]
    for (const [id, groups, colors] of all) {
      const bytes = readFileSync(join(assets, `soft/${id}.glb`)), model = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
      for (const { attributes, material } of model.meshes.flatMap((mesh: { primitives: unknown[] }) => mesh.primitives)) {
        const name: string = model.materials[material].name, [group, colour] = name.split(' '), at = (groups as readonly string[]).indexOf(group) * ghostSpread
        const { min, max } = model.accessors[attributes.POSITION]
        expect(at, `${id} ${name}`).toBeGreaterThanOrEqual(0)
        expect((colors as Record<string, string>)[colour], `${id} ${name}`).toMatch(/^#/)
        expect(Math.max(max[0] - at, at - min[0]), `${id} ${name}`).toBeLessThan(1.6)
      }
    }
  })

  it('gives no two of them the same outline', () => {
    const shapes = spiritIds.map((id) => size(id))
    shapes.forEach((a, i) => shapes.slice(i + 1).forEach((b) => {
      expect(Math.max(...a.map((v, k) => Math.abs(v - b[k])))).toBeGreaterThan(0.25)
    }))
  })
})
