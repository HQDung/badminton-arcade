import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader.js'
import { Scene } from '@babylonjs/core/scene.js'
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js'

export async function verifyGoku(assets) {
  const folder = fileURLToPath(new URL('../src/assets/goku/', import.meta.url))
  const specBytes = await readFile(join(folder, 'goku.json'))
  const spec = JSON.parse(specBytes)
  const source = await readFile(join(folder, spec.forma))
  const bytes = await readFile(join(assets, 'goku', spec.glb))
  const raw = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  const hash = data => createHash('sha256').update(data).digest('hex')
  assert.deepEqual(raw.asset.extras, { revision: spec.revision, formaSha256: hash(source), specSha256: hash(specBytes) })
  assert.equal(raw.animations, undefined)
  assert.equal(raw.textures, undefined)
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
    asset.addAllToScene()
    const parts = asset.meshes.filter(m => m.getTotalVertices() > 0)
    assert.deepEqual(parts.map(m => m.name).sort(), Object.keys(spec.joints).sort())
    let triangles = 0
    for (const mesh of parts) {
      const { parent, pivot } = spec.joints[mesh.name]
      if (parent) assert.equal(mesh.parent.name, parent)
      mesh.computeWorldMatrix(true)
      mesh.getAbsolutePosition().asArray().forEach((v, i) => assert.ok(Math.abs(v - pivot[i]) < 1e-5, mesh.name))
      for (const key of ['position', 'normal', 'color']) assert.ok(mesh.getVerticesData(key).every(Number.isFinite))
      const indices = mesh.getIndices()
      assert.ok(indices.length && indices.length % 3 === 0 && indices.every(i => i < mesh.getTotalVertices()))
      triangles += indices.length / 3
    }
    const { min, max } = asset.rootNodes[0].getHierarchyBoundingVectors(true)
    assert.ok(Math.abs(min.y) < 1e-5 && max.y > 2.3 && max.y < 2.6)
    console.log(`Goku ${spec.revision}: ${bytes.length} bytes; ${triangles} triangles; ${parts.length} joints; ${hash(bytes)}`)
  } finally {
    engine.dispose()
  }
}
