import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader.js'
import { Scene } from '@babylonjs/core/scene.js'
import '@babylonjs/loaders/glTF/2.0/glTFLoader.js'
import '@babylonjs/loaders/glTF/2.0/Extensions/KHR_mesh_quantization.js'

const repoAssets = fileURLToPath(new URL('../src/assets/', import.meta.url))

/** Checks the Harry pistol spec, strict model and smooth runtime model against each other. */
export async function verifyHarry(assets = repoAssets) {
  const folder = join(repoAssets, 'harry')
  const spec = JSON.parse(await readFile(join(folder, 'pistol.json'), 'utf8'))
  const forma = await readFile(join(repoAssets, 'harry/forma/pistol.forma'), 'utf8')
  assert.ok(forma.includes('pistol slide') && forma.includes('pistol frame') && forma.includes('pistol sights'), 'pistol Forma materials')
  const strict = await readFile(join(assets, 'harry/pistol.glb'))
  const soft = await readFile(join(repoAssets, 'harry/soft/pistol.glb'))
  assert.ok(strict.length > 200 && soft.length > 200, 'pistol GLB bytes')
  assert.equal(spec.materials.length, 3, 'pistol material count')
  assert.deepEqual(spec.materials.map((item) => item.name).sort(), ['pistol frame', 'pistol sights', 'pistol slide'])
  assert.ok(spec.triangles > 100 && spec.triangles < 6000, 'pistol triangle budget')
  assert.ok(spec.bounds.min[2] < -0.18 && spec.bounds.min[1] < -0.09, 'pistol bounds')
  const engine = new NullEngine()
  try {
    for (const [label, bytes] of [['strict', strict], ['soft', soft]]) {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      try {
        const asset = await LoadAssetContainerAsync(bytes, scene, { pluginExtension: '.glb' })
        asset.addAllToScene()
        assert.equal(asset.textures.length, 0, `${label} textures`)
        const meshes = asset.meshes.filter((mesh) => mesh.getTotalVertices() > 0)
        assert.ok(meshes.length >= 1, `${label} meshes`)
        let triangles = 0
        for (const mesh of meshes) {
          assert.ok(mesh.material, `${label} material`)
          assert.ok(spec.materials.some((item) => item.name === mesh.material.name), `${label} material name`)
          const positions = mesh.getVerticesData('position')
          const normals = mesh.getVerticesData('normal')
          assert.equal(positions.length, normals.length, `${label} normals`)
          assert.ok(positions.every(Number.isFinite), `${label} finite positions`)
          triangles += mesh.getTotalIndices() / 3
        }
        assert.equal(triangles, spec.triangles, `${label} triangles`)
      } finally {
        scene.dispose()
      }
    }
    const digest = createHash('sha256').update(soft).digest('hex')
    console.log(`Harry pistol: ${strict.length} bytes; ${soft.length} bytes soft; ${spec.triangles} triangles; ${digest}`)
  } finally {
    engine.dispose()
  }
}
