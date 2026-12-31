// Exports the Harry Potter pistol from its editable Forma source and converts it
// to the smooth runtime model. Runs before tests, dev and build so a fresh
// checkout has src/assets/harry/pistol.{glb,json} and soft/pistol.glb.
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { loadForma } from 'forma-3d'

const run = promisify(execFile)
const repo = fileURLToPath(new URL('..', import.meta.url))
const sourcePath = fileURLToPath(new URL('../src/assets/harry/forma/pistol.forma', import.meta.url))

// Validate the editable source with Forma's strict parser first when the runtime is available.
try {
  const source = await readFile(sourcePath, 'utf8')
  const engine = await loadForma()
  const session = engine.createSession()
  try {
    const result = session.eval(source, { strict: true })
    if (!result.ok) console.warn(`Harry pistol Forma warning: ${result.text}`)
  } finally {
    session.free()
  }
} catch (error) {
  console.warn('Harry pistol Forma check skipped:', error instanceof Error ? error.message : error)
}

await run(process.execPath, ['scripts/soft/harry.mjs'], { cwd: repo })
