// Exports the Forma models of the ring flight, writes their specs, then packs the smooth ones the game loads,
// whose shapes come from src/games/ring-flight/rendering/shapes.ts. Usage: node scripts/make-flight-forma.mjs
import './game-modules.mjs'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { modelNames } = await import('../src/games/ring-flight/rendering/shapes.ts')
const repo = fileURLToPath(new URL('..', import.meta.url)), folder = join(repo, 'src/assets/ring-flight')
const work = mkdtempSync(join(tmpdir(), 'flight-forma-'))
try {
  for (const name of modelNames) {
    const raw = join(work, `${name}.glb`), packed = join(folder, `${name}.glb`)
    execFileSync('npx', ['--yes', 'forma-3d@0.4.2', 'eval', '--strict', '--out', raw, join(folder, 'forma', `${name}.forma`)], { cwd: repo, stdio: 'inherit' })
    execFileSync('python3', [join(repo, 'scripts/pack-forma-stall.py'), raw, packed])
    const bytes = readFileSync(packed), model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)))
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    let triangles = 0
    for (const { attributes, indices } of model.meshes[0].primitives) {
      const corners = model.accessors[attributes.POSITION]
      corners.min.forEach((v, i) => { min[i] = Math.min(min[i], v) })
      corners.max.forEach((v, i) => { max[i] = Math.max(max[i], v) })
      triangles += model.accessors[indices].count / 3
    }
    const materials = model.materials.map(({ name, pbrMetallicRoughness: { baseColorFactor } }) => ({ name, color: baseColorFactor.slice(0, 3).map((v) => Number(v.toFixed(3))), metallic: 0, roughness: 0.9 }))
    writeFileSync(join(folder, `${name}.json`), `${JSON.stringify({
      units: 'm', formaToGlb: ['+X', '+Z', '-Y'], localOrigin: [0, 0, 0], bounds: { min, max }, sceneOrigin: [0, 0, 0], triangles, materials, anchors: { joint: [0, 0, 0] }, surfaceProbes: [],
    }, null, 2)}\n`)
    console.log(name, triangles, 'triangles', bytes.length, 'bytes')
  }
} finally {
  rmSync(work, { recursive: true })
}
await import('./soft/flight.mjs')
