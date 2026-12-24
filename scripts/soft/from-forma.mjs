// Soft models straight from their Forma sources: node scripts/soft/from-forma.mjs [name ...]
// To give another model the look, add its source here, run this, and load the file from "soft/".
import { item, solids } from './forma.mjs'
import { pack } from './pack.mjs'

const eased = { round: 0.42, rim: 0.6 }
const stand = { round: 0.16, rim: 0.4 }
// `cell` is how far apart the items of a sheet stand, [across, down].
const models = {
  'race/kart-items': { cell: [4, 4], budget: 900, look: { flat: true, step1: stand, step2: stand, step3: stand, podium: stand } },
  'race/kart-racers': { cell: [4, 4], budget: 1300, look: { flat: true } },
  'safari/goods': { cell: [12, 1e9], budget: 1400, look: { flat: true, join: 0.05 } },
  // Furniture and small buildings keep their build; every edge is eased and every post is round.
  ...Object.fromEntries([['club/club-bench', 2500], ['club/singles-gate', 3000], ['club/stone-lantern', 4000], ['club/juice-stand', 9000], ['club/string-counter', 3500], ['club/string-machine', 5000], ['club/zinnia-sling', 3000],
    ['club/badminton-gate', 14000], ['club/voxel-flowerbed', 9000], ['club/coastal-tree', 9000], ['court/umpire-chair', 5000], ['court/line-judge-chair', 4000], ['court/net-post', 3000], ['court/zinnia-racket', 5000], ['concert/stage', 9000]]
    .map(([name, budget]) => [name, { budget, look: { flat: true, join: 0.004, all: eased }, detail: 80 }])),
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
