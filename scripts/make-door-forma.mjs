// Writes the Forma sources and specs of what stands at and beyond the door, then
// exports and packs their GLBs. The shapes come from src/doorShapes.ts: a long part
// becomes a tube along its middle, a flat-sided one a block with eased edges, and
// anything else an egg. The smooth models the game loads come from scripts/soft/door.mjs.
// Usage: node scripts/make-door-forma.mjs [name ...]
import './game-modules.mjs'
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const { doorGroups, doorModelNames, doorShapes } = await import('../src/doorShapes.ts')
// Close enough together to keep every corner exact.

const spreads = [3, 4, 5, 12]
const run = promisify(execFile)
const repo = fileURLToPath(new URL('..', import.meta.url))
const folder = join(repo, 'src/assets/door')
const n = (value) => String(Number(value.toFixed(3)) + 0)
const rgb = (hex) => [1, 3, 5].map((i) => Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)))
const point = ([x, y, z], shift) => `(${n(x + shift)},${n(-z)},${n(y)})`

/** The direction a part is longest in, by turning a guess towards the spread of its corners. */
function along(points, middle) {
  let way = [0.31, 0.87, 0.38]
  for (let i = 0; i < 30; i++) {
    const next = [0, 0, 0]
    for (const p of points) {
      const d = p.map((v, k) => v - middle[k]), dot = d[0] * way[0] + d[1] * way[1] + d[2] * way[2]
      for (let k = 0; k < 3; k++) next[k] += d[k] * dot
    }
    const long = Math.hypot(...next) || 1
    way = next.map((v) => v / long)
  }
  return way
}

// `girth` slims a trunk so that what is sewn onto it still shows.
function primitive({ positions, normals }, shift, sides, girth) {
  const points = Array.from({ length: positions.length / 3 }, (_, i) => positions.slice(i * 3, i * 3 + 3))
  const lo = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])))
  // A patch or a button is made thicker, so that joining does not swallow it.
  const middle = lo.map((v, k) => (v + hi[k]) / 2), size = lo.map((v, k) => hi[k] - v).map((v) => v < 0.03 ? 0.06 : v)
  let flat = 0
  for (let i = 0; i < normals.length; i += 3) if (Math.max(...normals.slice(i, i + 3).map(Math.abs)) > 0.97) flat++
  if (flat > points.length * 0.45) {
    const edge = Math.min(...size) * 0.2
    return `box(${n(size[0])},${n(size[2])},${n(size[1])})${edge > 0.012 ? ` | bevel(all, ${n(edge)})` : ''} | move${point(middle, shift)}`
  }
  const way = along(points, middle), at = points.map((p) => p.reduce((sum, v, k) => sum + (v - middle[k]) * way[k], 0))
  const from = Math.min(...at), long = Math.max(...at) - from
  const bins = Array.from({ length: 4 }, () => [])
  points.forEach((p, i) => bins[Math.min(3, Math.floor((at[i] - from) / long * 4))].push(p))
  const spine = bins.filter((bin) => bin.length).map((bin) => [0, 1, 2].map((k) => bin.reduce((sum, p) => sum + p[k], 0) / bin.length))
  const thick = bins.reduce((sum, bin, i) => sum + bin.reduce((all, p) => all + Math.hypot(...p.map((v, k) => v - spine[Math.min(i, spine.length - 1)][k])), 0), 0) / points.length
  if (long > thick * 4.5 && spine.length > 1) return `tube([${spine.map((p) => point(p, shift)).join(', ')}], r=${n(Math.max(0.02, thick * 0.8))}, segs=${sides})`
  return `sphere(1, segs=${sides + 4}) | scale(${n(size[0] / 2)},${n(size[2] / 2 * girth)},${n(size[1] / 2)}) | move${point(middle, shift)}`
}

function write(name, turn) {
  const modelSpread = spreads[(turn - 1) % spreads.length]
  const aside = (i, axis) => ((i * (0.31 + turn * 0.17) * axis * 1.37) % 1) * (0.006 + turn * 0.002)
  const lines = [`# "${name}" of the zombie door. Front is -Y in Forma, Z up, each group at its own joint.`,
    '# Written by scripts/make-door-forma.mjs from src/doorShapes.ts. Material names are',
    `# "<group> <colour>"; the groups stand ${modelSpread} m apart along x so no surface is lost.`]
  const materials = [], solids = []
  doorGroups[name].forEach((group, place) => {
    const pieces = doorShapes[name][group]
    for (const hex of new Set(pieces.map((piece) => piece.hex))) {
      const mine = pieces.filter((piece) => piece.hex === hex), solid = `${group}_${hex.slice(1)}`
      // A coat of spikes needs only some of them here, and so do petals that will not join.
      const some = mine.filter((_, i) => mine.length >= 40 ? i % 4 === 0 : turn < 6 || mine.length < 8 || i % 2 === 0)
      // Parts that meet in the very same corner cannot be joined, so each stands a hair aside.
      some.forEach(({ shape }, k) => { const i = k + solids.length * 5; lines.push(`${solid}_${k} = ${primitive(shape, place * modelSpread, 7 + (i + turn) % 4, name.startsWith('zombie') && group === 'body' && !k && !solids.length ? 0.8 : 1)} | move(${n(aside(i, 1))},${n(aside(i, 2))},${n(aside(i, 3))})`) })
      lines.push(`${solid} = ${some.map((_, i) => i ? `add(${solid}_${i})` : `${solid}_${i}`).join(' | ')}`,
        `  | mat("${group} ${hex}", color=(${rgb(hex).join(',')}), metallic=0, roughness=0.9)`)
      materials.push({ name: `${group} ${hex}`, color: rgb(hex), metallic: 0, roughness: 0.9 })
      solids.push(solid)
    }
  })
  lines.push(`model = ${solids.map((solid, i) => i ? `add(${solid})` : solid).join(' | ')}`, '')
  return { source: lines.join('\n'), materials }
}

async function measure(path) {
  const bytes = await readFile(path), model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
  let triangles = 0
  for (const { attributes, indices } of model.meshes[0].primitives) {
    const corners = model.accessors[attributes.POSITION]
    corners.min.forEach((v, i) => { min[i] = Math.min(min[i], v) })
    corners.max.forEach((v, i) => { max[i] = Math.max(max[i], v) })
    triangles += (indices === undefined ? corners : model.accessors[indices]).count / 3
  }
  return { min, max, triangles, bytes: bytes.length }
}

/** A sliver of a face, thinner than the numbers can tell, comes out with no direction: give it one. */
async function settle(path) {
  const bytes = await readFile(path), size = bytes.readUInt32LE(12), model = JSON.parse(bytes.subarray(20, 20 + size))
  for (const { attributes } of model.meshes[0].primitives) {
    const { bufferView, byteOffset = 0, count } = model.accessors[attributes.NORMAL], from = 28 + size + (model.bufferViews[bufferView].byteOffset ?? 0) + byteOffset
    for (let i = 0; i < count; i++) {
      const at = from + i * 12
      if (Math.hypot(...[0, 4, 8].map((k) => bytes.readFloatLE(at + k))) < 0.5) [0, 1, 0].forEach((v, k) => bytes.writeFloatLE(v, at + k * 4))
    }
  }
  await writeFile(path, bytes)
}

async function make(name, work) {
  const forma = join(folder, 'forma', `${name}.forma`), raw = join(work, `${name}.raw.glb`), packed = join(folder, `${name}.glb`)
  let materials
  for (let turn = 1; ; turn++) {
    const written = write(name, turn)
    materials = written.materials
    await writeFile(forma, written.source)
    try {
      await run('npx', ['--yes', 'forma-3d@0.4.2', 'eval', '--strict', '--out', raw, forma], { cwd: repo, maxBuffer: 1e8 })
      break
    } catch (error) {
      if (turn === 24) throw error
    }
  }
  await run('python3', [join(repo, 'scripts/pack-forma-stall.py'), raw, packed])
  await settle(packed)
  const kept = JSON.parse((await readFile(packed)).subarray(20, 20 + (await readFile(packed)).readUInt32LE(12))).meshes[0].primitives.length
  if (kept !== materials.length) throw new Error(`${name}: ${materials.length - kept} surfaces were swallowed`)
  const { min, max, triangles, bytes } = await measure(packed)
  await writeFile(join(folder, `${name}.json`), `${JSON.stringify({
    units: 'm', formaToGlb: ['+X', '+Z', '-Y'], localOrigin: [0, 0, 0], bounds: { min, max }, sceneOrigin: [0, 0, 0], triangles, materials, anchors: { joint: [0, 0, 0] }, surfaceProbes: [],
  }, null, 2)}\n`)
  console.log(name, triangles, 'triangles', bytes, 'bytes')
}

const names = process.argv.length > 2 ? process.argv.slice(2) : [...doorModelNames]
await mkdir(join(folder, 'forma'), { recursive: true })
const work = await mkdtemp(join(tmpdir(), 'door-forma-'))
try {
  await Promise.all([0, 1, 2].map(async () => { while (names.length) await make(names.shift(), work) }))
} finally {
  await rm(work, { recursive: true })
}
