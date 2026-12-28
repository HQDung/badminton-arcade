// Keep the two hair sets and all joints separate. Boolean-unioning overlapping
// solids would discard the hidden joint caps needed when turning a limb.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { verifyGoku } from './verify-goku.mjs'
import { loadForma } from 'forma-3d'

const assets = fileURLToPath(new URL('../src/assets/', import.meta.url))
const dir = join(assets, 'goku')
const specBytes = await readFile(join(dir, 'goku.json'))
const spec = JSON.parse(specBytes)
const source = await readFile(join(dir, spec.forma), 'utf8')
const hash = value => createHash('sha256').update(value).digest('hex')
const parts = Object.keys(spec.joints)
const data = new Map(parts.map(name => [name, { positions: [], normals: [], colors: [], indices: [] }]))

function append(bytes, name, color, mirror) {
  const length = bytes.readUInt32LE(12)
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + length))
  const primitive = gltf.meshes[0].primitives[0]
  function array(id, type, width) {
    const a = gltf.accessors[id]
    const view = gltf.bufferViews[a.bufferView]
    const offset = bytes.byteOffset + length + 28 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
    if (view.byteStride || (type === Float32Array ? a.componentType !== 5126 : a.componentType !== 5125)) throw Error('Unexpected Forma accessor')
    return new type(bytes.buffer, offset, a.count * width)
  }
  const positions = array(primitive.attributes.POSITION, Float32Array, 3)
  const normals = array(primitive.attributes.NORMAL, Float32Array, 3)
  const indices = array(primitive.indices, Uint32Array, 1)
  const out = data.get(name)
  const pivot = spec.joints[name].pivot
  const rgb = spec.palette[color].slice(1).match(/../g).map(s => Math.pow(parseInt(s, 16) / 255, 2.2))
  const start = out.positions.length / 3
  for (let i = 0; i < positions.length; i++) {
    const sign = mirror && i % 3 === 0 ? -1 : 1
    out.positions.push(sign * positions[i] - pivot[i % 3])
    out.normals.push(sign * normals[i])
    out.colors.push(rgb[i % 3])
  }
  for (let i = 0; i < indices.length; i += 3) {
    out.indices.push(start + indices[i], start + indices[i + (mirror ? 2 : 1)], start + indices[i + (mirror ? 1 : 2)])
  }
}

const engine = await loadForma()
const session = engine.createSession()
try {
  const result = session.eval(source, { strict: true })
  if (!result.ok) throw Error(result.text)
  for (const [, part, joint, color, pair] of source.matchAll(/^(([A-Za-z]+)_([A-Za-z]+)_(pair)?\d+)\s*=/gm)) {
    const raw = Buffer.from(session.exportBytes('glb', { part }))
    append(raw, joint, color, false)
    if (pair) append(raw, joint.replace(/L$/, 'R'), color, true)
  }
} finally {
  session.free()
}

const extra = { revision: spec.revision, formaSha256: hash(source), specSha256: hash(specBytes) }
const gltf = {
  asset: { version: '2.0', generator: 'Forma 0.4.2 / Badminton Arcade', extras: extra },
  scene: 0, scenes: [{ nodes: [0] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [],
}
let size = 0
const chunks = []
function write(values, indices = false, bounds = false) {
  const bytes = Buffer.from((indices ? new Uint16Array(values) : new Float32Array(values)).buffer)
  const accessor = { bufferView: gltf.bufferViews.length, componentType: indices ? 5123 : 5126,
    count: indices ? values.length : values.length / 3, type: indices ? 'SCALAR' : 'VEC3' }
  if (bounds) {
    const axes = [0, 1, 2].map(axis => values.filter((_, i) => i % 3 === axis))
    accessor.min = axes.map(a => Math.fround(Math.min(...a)))
    accessor.max = axes.map(a => Math.fround(Math.max(...a)))
  }
  gltf.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length })
  const padding = Buffer.alloc((-bytes.length) & 3)
  chunks.push(bytes, padding)
  size += bytes.length + padding.length
  return gltf.accessors.push(accessor) - 1
}
for (const [name, part] of data) {
  const { parent, pivot } = spec.joints[name]
  const node = { name, mesh: gltf.meshes.length, translation: pivot.map((v, i) => v - (parent ? spec.joints[parent].pivot[i] : 0)) }
  if (parent) (gltf.nodes[parts.indexOf(parent)].children ??= []).push(node.mesh)
  if (!part.indices.length || part.positions.length / 3 >= 65536) throw Error(`Invalid joint geometry: ${name}`)
  const attributes = { POSITION: write(part.positions, false, true), NORMAL: write(part.normals), COLOR_0: write(part.colors) }
  gltf.meshes.push({ name, primitives: [{ attributes, indices: write(part.indices, true) }] })
  gltf.nodes.push(node)
}
gltf.buffers.push({ byteLength: size })
const json = Buffer.from(JSON.stringify(gltf))
const meta = Buffer.concat([json, Buffer.alloc((-json.length) & 3, 32)])
const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
const glb = Buffer.concat([words(0x46546c67, 2, 28 + meta.length + size, meta.length, 0x4e4f534a), meta, words(size, 0x004e4942), ...chunks])
const target = join(process.argv[2] ?? assets, 'goku')
await mkdir(target, { recursive: true })
await writeFile(join(target, spec.glb), glb)
await verifyGoku(process.argv[2] ?? assets)
