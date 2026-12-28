// Writes smooth models: named nodes, each with one surface for every material.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const root = fileURLToPath(new URL('../../src/assets/', import.meta.url))

/** nodes: { name, at?, children?, surfaces: { material, positions, normals, indices, colors? }[] }[]; materials: name -> glTF material. */
export function pack(file, nodes, materials, generator) {
  const doc = { asset: { version: '2.0', generator }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] }
  const chunks = []; let size = 0, triangles = 0
  const view = (array, type, count, componentType, byteStride, extra = {}) => {
    const b = Buffer.from(array.buffer), pad = Buffer.alloc(-b.length & 3)
    doc.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(byteStride && { byteStride }) }); chunks.push(b, pad); size += b.length + pad.length
    return doc.accessors.push({ bufferView: doc.bufferViews.length - 1, componentType, count, type, ...extra }) - 1
  }
  const known = new Map()
  const material = (name) => {
    if (!known.has(name)) known.set(name, doc.materials.push({ pbrMetallicRoughness: {}, ...materials[name], name }) - 1)
    return known.get(name)
  }
  for (const { name, at, surfaces, children } of nodes) {
    const merged = new Map()
    for (const s of surfaces) {
      const had = merged.get(s.material) ?? { positions: [], normals: [], indices: [], ...(s.colors && { colors: [] }) }, from = had.positions.length / 3
      merged.set(s.material, had)
      for (const v of s.positions) had.positions.push(v)
      for (const v of s.normals) had.normals.push(v)
      if (s.colors) for (const v of s.colors) had.colors.push(v)
      for (const v of s.indices) had.indices.push(v + from)
    }
    const primitives = [...merged].filter(([, s]) => s.indices.length).map(([key, s]) => {
      // Steps of a quarter millimetre pack far better than raw floats.
      const p = new Float32Array(s.positions.map((v) => Math.round(v * 4096) / 4096)), n = p.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
      p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v) })
      const normal = new Int8Array(n * 4); s.normals.forEach((v, i) => { normal[Math.floor(i / 3) * 4 + i % 3] = Math.round(v * 127) })
      triangles += s.indices.length / 3
      return { attributes: { POSITION: view(p, 'VEC3', n, 5126, 0, { min: lo, max: hi }), NORMAL: view(normal, 'VEC3', n, 5120, 4, { normalized: true }), ...(s.colors && { COLOR_0: view(new Uint8Array(s.colors), 'VEC4', n, 5121, 4, { normalized: true }) }) },
        indices: n > 65535 ? view(new Uint32Array(s.indices), 'SCALAR', s.indices.length, 5125) : view(new Uint16Array(s.indices), 'SCALAR', s.indices.length, 5123), material: material(key) }
    })
    doc.nodes.push({ name, ...(children && { children }), ...(at && { translation: at }), ...(primitives.length && { mesh: doc.meshes.push({ name, primitives }) - 1 }) })
  }
  const inside = new Set(nodes.flatMap((n) => n.children ?? []))
  doc.scenes[0].nodes = nodes.map((_, i) => i).filter((i) => !inside.has(i))
  doc.buffers.push({ byteLength: size })
  let text = Buffer.from(JSON.stringify(doc)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)])
  const start = Buffer.alloc(20), mid = Buffer.alloc(8)
  start.write('glTF'); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + text.length + size, 8); start.writeUInt32LE(text.length, 12); start.write('JSON', 16); mid.writeUInt32LE(size); mid.write('BIN\0', 4)
  const bytes = Buffer.concat([start, text, mid, ...chunks]), path = root + file, out = path.endsWith('.gz') ? gzipSync(bytes, { level: 9 }) : bytes
  mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, out)
  console.log(file, 'triangles', triangles, 'bytes', out.length)
}
