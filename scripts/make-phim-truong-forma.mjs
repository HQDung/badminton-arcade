// Writes the Forma sources and specs of the film studio's people and props from the
// blocks in src/games/phim-truong/stage/parts.ts, then exports and packs their GLBs.
// Usage: node scripts/make-phim-truong-forma.mjs [name ...]
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { modelParts, partSpread, softEdge } from '../src/games/phim-truong/stage/parts.ts'

const run = promisify(execFile)
const repo = fileURLToPath(new URL('..', import.meta.url))
const folder = join(repo, 'src/assets/phim-truong')
const n = (value) => String(Number(value.toFixed(3)) + 0)
const rgb = (hex) => [1, 3, 5].map((i) => Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)))

function write(name) {
  const lines = [`# Film studio "${name}": soft-edged blocks, front is -Y in Forma, Z up.`,
    '# Written by scripts/make-phim-truong-forma.mjs from src/games/phim-truong/stage/parts.ts.',
    `# Material names are "<group> <colour>"; the groups stand ${partSpread} m apart along x.`]
  const materials = []
  const solids = []
  Object.entries(modelParts[name]).forEach(([group, blocks], place) => {
    for (const hex of new Set(blocks.map(([color]) => color))) {
      const solid = `${group}_${hex.slice(1)}`
      const pieces = blocks.filter(([color]) => color === hex).map((block, i) => {
        const [, x, y, z, w, h, d, lean = 0] = block
        const edge = softEdge(block)
        // Game (x, y, z) is Forma (x, -z, y).
        lines.push(`${solid}_${i} = box(${n(w)},${n(d)},${n(h)})${edge >= 0.008 ? ` | bevel(all, ${n(edge)})` : ''}${lean ? ` | rot(0,${n(-lean * 180 / Math.PI)},0)` : ''} | move(${n(x + place * partSpread)},${n(-z)},${n(y)})`)
        return `${solid}_${i}`
      })
      lines.push(`${solid} = ${pieces.map((piece, i) => i ? `add(${piece})` : piece).join(' | ')}`,
        `  | mat("${group} ${hex}", color=(${rgb(hex).join(',')}), metallic=0, roughness=0.9)`)
      materials.push({ name: `${group} ${hex}`, color: rgb(hex), metallic: 0, roughness: 0.9 })
      solids.push(solid)
    }
  })
  lines.push(`model = ${solids.map((solid, i) => i ? `add(${solid})` : solid).join(' | ')}`, '')
  return { source: lines.join('\n'), materials }
}

async function measure(path) {
  const bytes = await readFile(path)
  const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
  const primitives = model.meshes.flatMap((mesh) => mesh.primitives)
  const ends = primitives.map((primitive) => model.accessors[primitive.attributes.POSITION])
  const over = (pick, key) => [0, 1, 2].map((axis) => pick(...ends.map((accessor) => accessor[key][axis])))
  return { min: over(Math.min, 'min'), max: over(Math.max, 'max'), triangles: primitives.reduce((sum, { indices }) => sum + model.accessors[indices].count / 3, 0) }
}

await mkdir(join(folder, 'forma'), { recursive: true })
const work = await mkdtemp(join(tmpdir(), 'phim-truong-forma-'))
try {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(modelParts)) {
    const { source, materials } = write(name)
    const forma = join(folder, 'forma', `${name}.forma`)
    await writeFile(forma, source)
    const raw = join(work, `${name}.raw.glb`)
    const packed = join(folder, `${name}.glb`)
    await run('npx', ['--yes', 'forma-3d@0.4.2', 'eval', '--strict', '--out', raw, forma], { cwd: repo, maxBuffer: 1e8 })
    await run('python3', [join(repo, 'scripts/pack-forma-stall.py'), raw, packed])
    const { min, max, triangles } = await measure(packed)
    await writeFile(join(folder, `${name}.json`), `${JSON.stringify({
      units: 'm', formaToGlb: ['+X', '+Z', '-Y'], localOrigin: [0, 0, 0], bounds: { min, max }, sceneOrigin: [0, 0, 0], triangles, materials, anchors: { origin: [0, 0, 0] }, surfaceProbes: [],
    }, null, 2)}\n`)
    console.log(name, triangles, 'triangles', (await readFile(packed)).length, 'bytes')
  }
} finally {
  await rm(work, { recursive: true })
}
