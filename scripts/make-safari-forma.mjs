// Writes the Forma sources and specs of the safari's animals, cars and goods from
// the shapes in src/safariParts.ts, then exports and packs their GLBs.
// Usage: node scripts/make-safari-forma.mjs [name ...]
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

// The game's modules leave out the extension.
registerHooks({ resolve: (path, context, next) => next(/^\.\.?\/[^.]+$/.test(path) ? `${path}.ts` : path, context) })
const { animalIds, carIds, goodIds } = await import('../src/safariKinds.ts')
const { animalParts, carParts, goodParts, softnessOf, carSoftness, goodSoftness, softEdge, modelSpread } = await import('../src/safariParts.ts')

const run = promisify(execFile)
const repo = fileURLToPath(new URL('..', import.meta.url))
const folder = join(repo, 'src/assets/safari')
const n = (value) => String(Number(value.toFixed(3)) + 0)
const rgb = (hex) => [1, 3, 5].map((i) => Number((parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)))

// Each group stands apart along x, so that no surface inside another is lost.
const models = {
  ...Object.fromEntries(animalIds.map((id) => [id, [['body', undefined], ['one', 1], ['two', -1]].map(([group, leg]) => [group, animalParts[id].filter((part) => part.leg === leg), softnessOf(id)])])),
  ...Object.fromEntries(carIds.map((id) => [id, [['body', carParts[id], carSoftness(id)]]])),
  goods: goodIds.map((id) => [id, goodParts[id], goodSoftness(id)]),
}

function write(name, groups) {
  const lines = [`# Safari "${name}": soft-edged blocks, front is -Y in Forma, Z up, feet at z=0.`,
    '# Written by scripts/make-safari-forma.mjs from src/safariParts.ts. Material names are',
    `# "<group> <colour>"; the groups stand ${modelSpread} m apart along x so no surface is lost.`]
  const materials = []
  const solids = []
  groups.forEach(([group, parts, soft], place) => {
    for (const color of new Set(parts.map((part) => part.color))) {
      const solid = `${group}_${color.slice(1)}`
      const pieces = parts.filter((part) => part.color === color).map((part, i) => {
        const { at: [x, y, z], size: [w, h, d], turn = [0, 0, 0] } = part
        if (turn.filter(Boolean).length > 1) throw new Error(`${name}: turn a part round one axis only`)
        // Game (x, y, z) is Forma (x, -z, y).
        const spin = turn.some(Boolean) ? ` | rot(${[turn[0], -turn[2], turn[1]].map((a) => n(a * 180 / Math.PI)).join(',')})` : ''
        const edge = softEdge(part, soft)
        lines.push(`${solid}_${i} = box(${n(w)},${n(d)},${n(h)})${edge >= 0.008 ? ` | bevel(all, ${n(edge)})` : ''}${spin} | move(${n(x + place * modelSpread)},${n(-z)},${n(y)})`)
        return `${solid}_${i}`
      })
      lines.push(`${solid} = ${pieces.map((piece, i) => i ? `add(${piece})` : piece).join(' | ')}`,
        `  | mat("${group} ${color}", color=(${rgb(color).join(',')}), metallic=0, roughness=0.9)`)
      materials.push({ name: `${group} ${color}`, color: rgb(color), metallic: 0, roughness: 0.9 })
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

async function make(name, work) {
  const { source, materials } = write(name, models[name])
  const forma = join(folder, 'forma', `${name}.forma`)
  await writeFile(forma, source)
  const raw = join(work, `${name}.raw.glb`)
  const packed = join(folder, `${name}.glb`)
  await run('npx', ['--yes', 'forma-3d@0.4.2', 'eval', '--strict', '--out', raw, forma], { cwd: repo, maxBuffer: 1e8 })
  await run('python3', [join(repo, 'scripts/pack-forma-stall.py'), raw, packed])
  const { min, max, triangles } = await measure(packed)
  await writeFile(join(folder, `${name}.json`), `${JSON.stringify({
    units: 'm', formaToGlb: ['+X', '+Z', '-Y'], localOrigin: [0, 0, 0], bounds: { min, max }, sceneOrigin: [0, 0, 0], triangles, materials, anchors: { feet: [0, 0, 0] }, surfaceProbes: [],
  }, null, 2)}\n`)
  console.log(name, triangles, 'triangles', (await readFile(packed)).length, 'bytes')
}

const names = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(models)
await mkdir(join(folder, 'forma'), { recursive: true })
const work = await mkdtemp(join(tmpdir(), 'safari-forma-'))
try {
  const queue = [...names]
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await make(queue.shift(), work) }))
} finally {
  await rm(work, { recursive: true })
}
