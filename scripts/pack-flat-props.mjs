// Packs flat-shaded props exported from the approved sample: `node scripts/pack-flat-props.mjs props.json`.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { simplify } from './smooth-solid.mjs'

const targets = { tree: ['coastal-tree', 9000], gate: ['badminton-gate', 9500], lamp: ['stone-lantern', 3600], bed: ['voxel-flowerbed', 11000], stall: ['juice-stand', 8000], bench: ['club-bench', 900] }

// Thin cloth and curved roofs lose their shape long before the rest does.
const finest = { 'cloth cream': 0.003, 'cloth coral': 0.003, banner: 0.004, 'lantern frame': 0.008 }

function weld({ P, N, C, I, uv }) {
  // Leaf cards go in as they are: each card keeps its own corners.
  if (uv) return { positions: P, normals: N, colors: C, indices: I, uvs: uv }
  const seen = new Map(), out = { positions: [], normals: [], colors: [], indices: [] }, sums = []
  for (const i of I) {
    const at = [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 5000)).join()
      // Every face is lit by its own plane in the shader, so corners are simply shared.
    const near = seen.get(at) ?? []; seen.set(at, near)
    let id = near.find((v) => [0, 1, 2].reduce((s, k) => s + out.normals[v * 3 + k] * N[i * 3 + k], 0) > -2)
    if (id === undefined) { id = out.positions.length / 3; near.push(id); for (let k = 0; k < 3; k++) { out.positions.push(P[i * 3 + k]); out.normals.push(N[i * 3 + k]); out.colors.push(C[i * 3 + k]) } }
    sums.push(id)
  }
  for (let i = 0; i < sums.length; i += 3) if (new Set(sums.slice(i, i + 3)).size === 3) out.indices.push(...sums.slice(i, i + 3))
  return out
}

for (const [name, meshes] of Object.entries(JSON.parse(readFileSync(process.argv[2], 'utf8')))) {
  const [file, budget] = targets[name], welded = meshes.map((mesh) => [mesh.mat, weld(mesh)])
  let best = null
  for (let slack = 0.004; !best || best.count > budget && slack < 0.2; slack *= 1.35) {
    const parts = welded.map(([mat, data]) => [mat, data.uvs ? data : simplify(data, null, Math.min(slack, finest[mat] ?? slack))])
    best = { slack, parts, count: parts.reduce((s, [, d]) => s + d.indices.length / 3, 0) }
  }
  const groups = new Map()
  for (const [mat, d] of best.parts) {
    const key = mat === 'lantern' ? 'lantern_core' : d.uvs ? 'flat_leaves' : 'flat', g = groups.get(key) ?? { positions: [], normals: [], colors: [], indices: [], uvs: [] }; groups.set(key, g)
    const o = g.positions.length / 3
    for (const v of d.positions) g.positions.push(v)
    for (const v of d.normals) g.normals.push(v)
    for (const v of d.colors) g.colors.push(v)
    for (const v of d.uvs ?? []) g.uvs.push(v)
    for (const i of d.indices) g.indices.push(i + o)
  }
  const doc = { asset: { version: '2.0', generator: 'scripts/pack-flat-props.mjs' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'], scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: file, children: [] }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }
  const chunks = []; let size = 0
  const view = (array, type, count, componentType, byteStride, extra = {}) => {
    const b = Buffer.from(array.buffer), pad = Buffer.alloc(-b.length & 3)
    doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(byteStride && { byteStride }) }); chunks.push(b, pad); size += b.length + pad.length
    return doc.accessors.push({ bufferView: doc.bufferViews.length - 1, componentType, count, type, ...extra }) - 1
  }
  const wide = (list, fill, map) => list.flatMap((v, i) => i % 3 === 2 ? [map(v), fill] : [map(v)])
  for (const [material, g] of groups) {
    const n = g.positions.length / 3, min = [0, 1, 2].map((k) => g.positions.reduce((m, v, i) => i % 3 === k ? Math.min(m, v) : m, Infinity)), max = [0, 1, 2].map((k) => g.positions.reduce((m, v, i) => i % 3 === k ? Math.max(m, v) : m, -Infinity))
    doc.materials.push({ name: material, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 }, ...(material === 'lantern_core' && { emissiveFactor: [1, 0.55, 0.14] }) })
    doc.meshes.push({ primitives: [{ attributes: {
      POSITION: view(new Float32Array(g.positions.map(Math.fround)), 'VEC3', n, 5126, 0, { min: min.map(Math.fround), max: max.map(Math.fround) }),
      NORMAL: view(new Int8Array(wide(g.normals, 0, (v) => Math.round(v * 127))), 'VEC3', n, 5120, 4, { normalized: true }),
      COLOR_0: view(new Uint16Array(wide(g.colors, 65535, (v) => Math.round(Math.min(1, v) * 65535))), 'VEC4', n, 5123, 0, { normalized: true }),
      ...(g.uvs.length && { TEXCOORD_0: view(new Float32Array(g.uvs), 'VEC2', n, 5126, 0) }),
    }, indices: view(n > 65535 ? new Uint32Array(g.indices) : new Uint16Array(g.indices), 'SCALAR', g.indices.length, n > 65535 ? 5125 : 5123), material: doc.materials.length - 1 }] })
    doc.nodes[0].children.push(doc.nodes.push({ name: material, mesh: doc.meshes.length - 1 }) - 1)
  }
  doc.buffers.push({ byteLength: size })
  let text = Buffer.from(JSON.stringify(doc)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)])
  const start = Buffer.alloc(20), mid = Buffer.alloc(8)
  start.write('glTF'); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + text.length + size, 8); start.writeUInt32LE(text.length, 12); start.write('JSON', 16); mid.writeUInt32LE(size); mid.write('BIN\0', 4)
  writeFileSync(fileURLToPath(new URL(`../src/assets/club/flat/${file}.glb`, import.meta.url)), Buffer.concat([start, text, mid, ...chunks]))
  console.log(file, 'triangles', best.count, 'slack', best.slack.toFixed(3), 'bytes', 28 + text.length + size)
}
