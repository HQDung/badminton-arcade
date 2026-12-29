// The bird and the ring of the ring flight, from src/games/ring-flight/rendering/shapes.ts: node scripts/soft/flight.mjs
// Every surface is named "<group> <colour>", and the groups stand modelSpread apart along x, as the safari's do.
import '../game-modules.mjs'
import { pack, rgb } from './pack.mjs'

const { groupsOf, modelNames, piecesOf } = await import('../../src/games/ring-flight/rendering/shapes.ts')
const { modelSpread } = await import('../../src/safariParts.ts')

for (const name of modelNames) {
  const materials = {}, surfaces = groupsOf(name).flatMap((group, place) => piecesOf(name, group).map(({ hex, shape }) => {
    const label = `${group} ${hex}`, indices = shape.indices.slice()
    materials[label] ??= { pbrMetallicRoughness: { baseColorFactor: [...rgb(hex), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    // glTF winds the other way round from Babylon.
    for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    return { material: label, positions: shape.positions.map((v, i) => i % 3 ? v : v + place * modelSpread), normals: shape.normals, indices }
  }))
  pack(`ring-flight/soft/${name}.glb`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/flight.mjs')
}
