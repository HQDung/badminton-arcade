// Rounded cemetery spirits and dock anglers from their Forma layouts: node scripts/soft/cemetery.mjs
// Material names, places and moving groups stay exactly as the game expects them.
import { readdirSync, readFileSync } from 'node:fs'
import { bendRound, softBoxData } from '../../src/softShapes.ts'
import { pack } from './pack.mjs'
import { boxOf, read } from './read.mjs'

const folder = new URL('../../src/assets/cemetery/forma/', import.meta.url)
for (const file of readdirSync(folder).filter((f) => f.endsWith('.forma'))) {
  const text = readFileSync(new URL(file, folder), 'utf8').replace(/^#.*$/gm, '').replace(/\n\s+\|/g, ' |')
  const boxes = new Map(), groups = new Map(), materials = {}
  let odd = 0
  for (const line of text.split('\n')) {
    const box = line.match(/^(\w+) = box\(([^,]+),([^,]+),([^,]+),at=\(([^,]+),([^,]+),([^)]+)\)\)(?: \| bevel\([^)]*\))?\s*$/)
    if (box) { const [w, d, h, x, y, z] = box.slice(2).map(Number); boxes.set(box[1], [x, z, -y, w, h, d]); continue }
    const mat = line.match(/mat\("([^"]+)",\s*color=\(([^)]+)\)/)
    if (!mat) { if (/box|revolve|cyl/.test(line)) odd++; continue }
    const list = [...line.split('=')[0 + 1].matchAll(/\b(\w+_\d+)\b/g)].map((m) => boxes.get(m[1])).filter(Boolean)
    materials[mat[1]] = { pbrMetallicRoughness: { baseColorFactor: [...mat[2].split(',').map(Number), 1], metallicFactor: 0, roughnessFactor: 0.9 } }
    const group = mat[1].split(' ')[0]
    groups.set(group, [...(groups.get(group) ?? []), ...list.map((shape) => ({ material: mat[1], shape }))])
  }
  if (odd || !groups.size) { console.log(file, 'keeps its Forma model:', odd, 'other shapes'); continue }
  const surfaces = [...groups].flatMap(([group, parts]) => {
    const kind = group === 'head' ? 'ball' : group === 'body' ? 'column' : undefined
    // Specks sit on a figure; they must not decide how it bends.
    const bend = kind && bendRound(parts.map((p) => p.shape), kind, kind === 'ball' ? 2.2 : 2.6)
    return parts.map(({ material, shape }) => ({ material, ...clockwise(softBoxData(shape, bend, Math.max(0.034, Math.max(...shape.slice(3)) / 9))) }))
  })
  pack(`cemetery/soft/${file.replace('.forma', '.glb')}`, [{ name: 'forma_mesh', surfaces }], materials, 'scripts/soft/cemetery.mjs')
}

// The two anglers sit in the model as turned boxes; each is rounded in its own axes.
{
  const { doc, nodes } = read('festival/anglers.glb')
  const materials = Object.fromEntries(doc.materials.map((m, i) => [m.name ?? String(i), m]))
  pack('festival/soft/anglers.glb', nodes.map((node) => ({ name: node.name, at: node.translation, surfaces: node.pieces.map((piece) => {
    const { centre, axes, half } = boxOf(piece), flip = axes[0][0] * (axes[1][1] * axes[2][2] - axes[1][2] * axes[2][1]) - axes[0][1] * (axes[1][0] * axes[2][2] - axes[1][2] * axes[2][0]) + axes[0][2] * (axes[1][0] * axes[2][1] - axes[1][1] * axes[2][0]) < 0
    const { positions, normals, indices } = clockwise(softBoxData([0, 0, 0, ...half.map((v) => v * 2)]))
    const turn = (list, offset) => list.map((_, i) => { const at = i - i % 3, k = i % 3; return list[at] * axes[0][k] + list[at + 1] * axes[1][k] + list[at + 2] * axes[2][k] + offset[k] })
    if (flip) for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
    return { material: doc.materials[piece.material].name ?? String(piece.material), positions: turn(positions, centre), normals: turn(normals, [0, 0, 0]), indices }
  }) })), materials, 'scripts/soft/cemetery.mjs')
}

/** glTF winds the other way round from Babylon. */
function clockwise(mesh) {
  for (let i = 0; i < mesh.indices.length; i += 3) [mesh.indices[i + 1], mesh.indices[i + 2]] = [mesh.indices[i + 2], mesh.indices[i + 1]]
  return mesh
}
