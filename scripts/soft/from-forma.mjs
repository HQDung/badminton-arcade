// Soft models straight from their Forma sources: node scripts/soft/from-forma.mjs [name ...]
// To give another model the look, add its source here, run this, and load the file from "soft/".
import { item, solids } from './forma.mjs'
import { pack } from './pack.mjs'

const stand = { round: 0.16, rim: 0.4 }
// `cell` is how far apart the items of a sheet stand, [across, down].
const models = {
  'race/kart-items': { cell: [4, 4], budget: 900, look: { flat: true, step1: stand, step2: stand, step3: stand, podium: stand } },
  'race/kart-racers': { cell: [4, 4], budget: 1300, look: { flat: true } },
}
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(models)) {
  const { cell: [w, h] = [1e9, 1e9], ...options } = models[name], started = Date.now(), items = new Map(), materials = {}, surfaces = []
  for (const s of solids(name.replace('/', '/forma/') + '.forma')) { const key = `${Math.round(s.m[3] / w)},${Math.round(s.m[11] / h)}`; items.set(key, [...(items.get(key) ?? []), s]) }
  for (const list of items.values()) for (const { mat, ...mesh } of item(list, options)) {
    materials[mat.name] = { pbrMetallicRoughness: { baseColorFactor: [...mat.color, 1], metallicFactor: 0, roughnessFactor: 0.8 } }; surfaces.push({ material: mat.name, ...mesh })
  }
  pack(name.replace('/', '/soft/') + '.glb', [{ name: name.split('/')[1], surfaces }], materials, 'scripts/soft/from-forma.mjs')
  console.log(name, Date.now() - started, 'ms')
}
