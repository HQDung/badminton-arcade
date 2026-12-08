import { describe, expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'

// The block-material plugin stores pattern ids in UV2.u per vertex because UV2 is
// expected to survive Mesh.MergeMeshes. This probe proves that assumption on the
// real merge path: if Babylon ever drops UV2, the walkway would lose its patterns.
describe('uv2 survives mesh merging', () => {
  it('keeps per-vertex uv2 data after Mesh.MergeMeshes', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const parts = [7, 3].map((pattern, i) => {
      const box = CreateBox(`probe ${i}`, { size: 1 }, scene)
      box.position.set(i * 3, 0, 0)
      const count = box.getTotalVertices()
      const uv2 = new Float32Array(count * 2)
      for (let v = 0; v < count; v++) uv2[v * 2] = pattern
      box.setVerticesData(VertexBuffer.UV2Kind, uv2)
      return box
    })
    const merged = Mesh.MergeMeshes(parts, true)!
    const data = merged.getVerticesData(VertexBuffer.UV2Kind)
    expect(data).not.toBeNull()
    expect(data!.length).toBe(merged.getTotalVertices() * 2)
    const perBox = merged.getTotalVertices() / 2
    const patternAt = (vertex: number) => data![vertex * 2]
    for (let v = 0; v < perBox; v++) expect(patternAt(v)).toBe(7)
    for (let v = perBox; v < perBox * 2; v++) expect(patternAt(v)).toBe(3)
    scene.dispose()
    engine.dispose()
  })
})
