import { readFileSync } from 'node:fs'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { attachFlatTone, paintFlatProps } from './flatTone'
import { loadGlb } from './loadGlb'

vi.mock('@babylonjs/core/Materials/Textures/dynamicTexture', async () => {
  const { Texture } = await import('@babylonjs/core/Materials/Textures/texture')
  const context = new Proxy({}, { get: () => () => undefined, set: () => true })
  return {
    DynamicTexture: class extends Texture {
      constructor(_name: string, _size: unknown, scene: Scene) { super(null, scene) }
      getContext() { return context }
      update() {}
    },
  }
})

it.each([
  ['coastal-tree', true, true], ['voxel-flowerbed', true, false], ['badminton-gate', false, true],
  ['stone-lantern', false, true], ['juice-stand', false, false], ['club-bench', false, false],
])('%s takes the flat light and keeps its lantern cores', async (name, leaves, lantern) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const bytes = readFileSync(`src/assets/club/flat/${name}.glb`)
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(new Response(new Uint8Array(bytes))))
    const asset = await loadGlb(scene, `${name}.glb`)
    const meshes = asset.meshes.filter((mesh) => mesh.getTotalVertices()) as Mesh[]
    paintFlatProps(scene, meshes)
    const names = meshes.map((mesh) => mesh.material!.name).sort()
    expect(names).toEqual([...['flat'], ...(leaves ? ['flat_leaves'] : []), ...(lantern ? ['lantern_core'] : [])])
    for (const mesh of meshes) {
      const flat = mesh.material!.name !== 'lantern_core'
      expect(mesh.material instanceof StandardMaterial).toBe(flat)
      expect(!!mesh.material!.pluginManager?.getPlugin('FlatTone')).toBe(flat)
      expect(mesh.isVerticesDataPresent('color')).toBe(true)
    }
  } finally {
    vi.unstubAllGlobals()
    scene.dispose()
    engine.dispose()
  }
})

it('declares toneLight and toneSun in the fragment uniforms', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const material = attachFlatTone(new StandardMaterial('check-flat', scene))
    const uniforms = material.pluginManager?.getPlugin('FlatTone')?.getUniforms() as { fragment?: string } | undefined
    expect(uniforms?.fragment).toContain('uniform vec3 toneLight;')
    expect(uniforms?.fragment).toContain('uniform vec3 toneSun;')
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
