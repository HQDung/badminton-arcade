// The things of the circus acts, from the shapes in src/games/circus/rendering/props.ts: node scripts/soft/circus.mjs [name ...]
// Every surface is named "<group> <colour>", and the groups stand modelSpread apart along x, as the safari's do.
import '../game-modules.mjs'
import { pack, rgb } from './pack.mjs'

const { propGroups, propNames, propShapes } = await import('../../src/games/circus/rendering/props.ts')
const { modelSpread } = await import('../../src/safariParts.ts')

for (const name of process.argv.length > 2 ? process.argv.slice(2) : propNames) {
  const materials = {}, surfaces = propGroups[name].flatMap((group, place) => propShapes[name][group].map(({ hex, shape }) => {
    const label = `${group} ${hex}`, indices = shape.indices.slice()
    materials[label] ??= { pbrMetallicRoughness: { baseColorFactor: [...rgb(hex), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    // glTF winds the other way round from Babylon.
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    return { material: label, positions: shape.positions.map((v, i) => i % 3 ? v : v + place * modelSpread), normals: shape.normals, indices }
  }))
  pack(`circus/soft/${name}.glb`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/circus.mjs')
}
