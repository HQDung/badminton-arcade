// The plants, fruit, zombies, sling and door of the zombie city, from the shapes in src/doorShapes.ts: node scripts/soft/door.mjs [name ...]
// Every surface is named "<group> <colour>", and the groups stand modelSpread apart along x, as the safari's do.
import '../game-modules.mjs'
import { pack, rgb } from './pack.mjs'

const { doorGroups, doorModelNames, doorShapes } = await import('../../src/doorShapes.ts')
const { modelSpread } = await import('../../src/safariParts.ts')

for (const name of process.argv.length > 2 ? process.argv.slice(2) : doorModelNames) {
  const materials = {}, surfaces = doorGroups[name].flatMap((group, place) => doorShapes[name][group].map(({ hex, shape }) => {
    const label = `${group} ${hex}`, indices = shape.indices.slice()
    materials[label] ??= { pbrMetallicRoughness: { baseColorFactor: [...rgb(hex), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    // glTF winds the other way round from Babylon.
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    return { material: label, positions: shape.positions.map((v, i) => i % 3 ? v : v + place * modelSpread), normals: shape.normals, indices }
  }))
  pack(`door/soft/${name}.glb`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/door.mjs')
}
