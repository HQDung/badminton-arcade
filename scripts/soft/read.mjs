// Reads a Forma GLB back into its separate solids: node -> material -> welded, connected pieces.
import { readFileSync } from 'node:fs'

export function read(file) {
  const bytes = readFileSync(new URL(`../../src/assets/${file}`, import.meta.url)), length = bytes.readUInt32LE(12)
  const doc = JSON.parse(bytes.subarray(20, 20 + length)), bin = bytes.subarray(28 + length)
  const values = (index) => {
    const a = doc.accessors[index], v = doc.bufferViews[a.bufferView], size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type]
    const [step, get] = { 5126: [4, 'readFloatLE'], 5125: [4, 'readUInt32LE'], 5123: [2, 'readUInt16LE'], 5121: [1, 'readUInt8'], 5120: [1, 'readInt8'] }[a.componentType]
    const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride = v.byteStride ?? step * size, out = []
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out.push(bin[get](from + i * stride + k * step))
    return out
  }
  const nodes = doc.nodes.map((node) => ({ ...node, pieces: (doc.meshes[node.mesh]?.primitives ?? []).flatMap((p, primitive) => {
    const at = values(p.attributes.POSITION), order = p.indices === undefined ? at.map((_, i) => i).slice(0, at.length / 3) : values(p.indices)
    const paint = p.attributes.COLOR_0 === undefined ? undefined : values(p.attributes.COLOR_0)
    // Every face remembers where it came from, and its own colour when the corners carry one.
    return pieces(at, order).map((piece) => ({ ...piece, material: p.material, primitive, mesh: node.mesh, paint: paint && piece.from.map((i) => paint.slice(order[i * 3] * 4, order[i * 3] * 4 + 4)) }))
  }) }))
  return { doc, nodes }
}

function pieces(at, order) {
  const known = new Map(), points = [], parent = []
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const id = order.map((i) => {
    const p = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], key = p.map((v) => Math.round(v * 2e4)).join()
    if (!known.has(key)) { known.set(key, points.push(p) - 1); parent.push(parent.length) }
    return known.get(key)
  })
  for (let i = 0; i < id.length; i += 3) { parent[find(id[i])] = find(id[i + 1]); parent[find(id[i + 2])] = find(id[i + 1]) }
  const groups = new Map()
  for (let i = 0; i < id.length; i += 3) {
    const root = find(id[i])
    if (!groups.has(root)) groups.set(root, [])
    if (id[i] !== id[i + 1] && id[i + 1] !== id[i + 2] && id[i] !== id[i + 2]) groups.get(root).push([id[i], id[i + 1], id[i + 2], i / 3])
  }
  return [...groups.values()].map((faces) => ({ faces: faces.map((f) => f.slice(0, 3).map((i) => points[i])), from: faces.map((f) => f[3]) }))
}

/** The box a piece is: { centre, axes, half }, or undefined when it is not one. */
export function boxOf({ faces }) {
  const sides = []
  let total = 0
  for (const [a, b, c] of faces) {
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i])
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], area = Math.hypot(...n)
    if (area < 1e-12) continue
    total += area
    const had = sides.find((s) => Math.abs(s.n[0] * n[0] + s.n[1] * n[1] + s.n[2] * n[2]) / area > 0.9995)
    if (had) had.area += area
    else sides.push({ n: n.map((v) => v / area), area })
  }
  sides.sort((a, b) => b.area - a.area)
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], axes = []
  for (const s of sides) if (axes.length < 3 && axes.every((a) => Math.abs(dot(a.n, s.n)) < 0.02)) axes.push(s)
  if (axes.length < 3 || axes.reduce((sum, a) => sum + a.area, 0) < total * 0.72) return undefined
  const points = faces.flat(), span = axes.map(({ n }) => { let lo = Infinity, hi = -Infinity; for (const p of points) { const d = dot(p, n); lo = Math.min(lo, d); hi = Math.max(hi, d) } return [lo, hi] })
  const centre = [0, 1, 2].map((k) => axes.reduce((sum, { n }, i) => sum + n[k] * (span[i][0] + span[i][1]) / 2, 0))
  return { centre, axes: axes.map((a) => a.n), half: span.map(([lo, hi]) => (hi - lo) / 2) }
}
