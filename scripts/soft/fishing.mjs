// The fishing game's models, soft, from their Forma sources: node scripts/soft/fishing.mjs [lagoon|voyage|gear]
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { inverse, item, solids } from './forma.mjs'
import { pack } from './pack.mjs'

// A fish's body: full at the head, slim before the tail, never flat.
const fish = (s) => {
  const { r: m } = inverse(s.m), [a, b, c] = s.half
  return (x, y, z) => {
    const p = m[0] * x + m[1] * y + m[2] * z + m[3], q = m[4] * x + m[5] * y + m[6] * z + m[7], r = m[8] * x + m[9] * y + m[10] * z + m[11]
    const t = Math.max(0, Math.min(1, (p / a + 1) / 1.15)), w = 0.5 + 0.54 * t * t * (3 - 2 * t), u = Math.abs(p / a), v = Math.hypot(q / (b * w), r / (c * w))
    const k = (u ** 2.7 + v ** 2.7) ** (1 / 2.7)
    return (k - 1) * Math.min(a, b, c) * 0.62
  }
}
const look = { body: { shape: fish }, gbody: { shape: fish }, arm: { longer: [0, 0, 0.13], round: 1 }, tentacle: { longer: [0, 0, 0.1], round: 1 } }

const budgets = { lagoon: 2000, voyage: 1500, gear: 2200 }
// Head and body turn against each other at this line, as in the first rig.
const rigged = [0, 1, 2, 4, 5, 6], neck = 0.16
function halves(mesh, x0) {
  const sides = [1, -1].map(() => ({ positions: [], normals: [], indices: [] })), corner = (i) => [0, 1, 2].map((k) => mesh.positions[i * 3 + k]).concat([0, 1, 2].map((k) => mesh.normals[i * 3 + k]))
  const known = [new Map(), new Map()], put = (side, v) => { const k = v.map((q) => q.toFixed(5)).join(), had = known[side].get(k); if (had !== undefined) return had; const at = sides[side].positions.push(...v.slice(0, 3)) / 3 - 1, l = Math.hypot(v[3], v[4], v[5]) || 1; sides[side].normals.push(v[3] / l, v[4] / l, v[5] / l); known[side].set(k, at); return at }
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const tri = mesh.indices.slice(i, i + 3).map(corner)
    for (const side of [0, 1]) {
      const inside = (v) => side ? x0 - v[0] : v[0] - x0, out = []
      tri.forEach((a, j) => { const b = tri[(j + 1) % 3], p = inside(a), q = inside(b); if (p >= 0) out.push(a); if (p * q < 0) out.push(a.map((v, k) => v + (b[k] - v) * p / (p - q))) })
      for (let j = 2; j < out.length; j++) { const ids = [out[0], out[j - 1], out[j]].map((v) => put(side, v)); if (new Set(ids).size === 3) sides[side].indices.push(...ids) }
    }
  }
  return sides
}
const assets = new URL('../../src/assets/', import.meta.url), hash = (file) => createHash('sha256').update(readFileSync(new URL(file, assets))).digest('hex')

export function build(name, only) {
  const cells = new Map(), all = solids(`fishing/forma/${name}.forma`)
  for (const s of all) { const c = Math.round(s.m[3] / 4) - 4 * Math.round(s.m[11] / 4); cells.set(c, [...(cells.get(c) ?? []), s]) }
  const surfaces = [], materials = {}
  for (const [c, list] of [...cells].sort((a, b) => a[0] - b[0])) {
    if (only && !only.includes(c)) continue
    for (const { mat, ...mesh } of item(list, { budget: budgets[name], look: c === 15 && name === 'lagoon' ? { ...look, join: 0.14 } : name === 'gear' ? { flat: true, join: 0.02 } : look })) { materials[mat.name] = { pbrMetallicRoughness: { baseColorFactor: [...mat.color, 1], metallicFactor: 0, roughnessFactor: 0.8 } }; 
      if (name !== 'lagoon' || !rigged.includes(c)) surfaces.push({ material: mat.name, ...mesh })
      else if (mat.name.startsWith('tail')) surfaces.push({ material: mat.name, cell: c, group: 'tail', ...mesh })
      else halves(mesh, (c % 4) * 4 + neck).forEach((half, i) => half.indices.length && surfaces.push({ material: mat.name, cell: c, group: i ? 'body' : 'head', ...half }))
    }
  }
  pack(`fishing/soft/${name}.glb`, [{ name, surfaces }], materials, 'scripts/soft/fishing.mjs')
  if (name !== 'lagoon' || only) return
  // The joints name triangles by number, so the table is written again for this model.
  const table = JSON.parse(readFileSync(new URL('fishing/lagoon.rig.json', assets), 'utf8')), order = [...new Set(surfaces.map((s) => s.material))], count = new Map()
  for (const { groups } of Object.values(table.cells)) for (const group of Object.values(groups)) group.triangles = []
  for (const s of surfaces) {
    const start = count.get(s.material) ?? 0, end = start + s.indices.length / 3; count.set(s.material, end)
    if (s.group) table.cells[s.cell].groups[s.group].triangles.push({ mesh: 0, primitive: order.indexOf(s.material), material: s.material, ranges: [[start, end]] })
  }
  table.glbSha256 = hash('fishing/soft/lagoon.glb')
  writeFileSync(new URL('fishing/soft/lagoon.rig.json', assets), JSON.stringify(table) + '\n')
}
if (process.argv[1]?.endsWith('fishing.mjs')) for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(budgets)) { const t = Date.now(); build(name); console.log(name, Date.now() - t, 'ms') }
