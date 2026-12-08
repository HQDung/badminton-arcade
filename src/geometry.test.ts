import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeCourtArchitecture } from './courtArchitecture'
import { makeGeometry } from './geometry'

function arraysClose(actual: ArrayLike<number> | null, expected: ArrayLike<number> | null, epsilon = 1e-5) {
  expect(actual?.length).toBe(expected?.length)
  if (!actual || !expected) return
  for (let index = 0; index < actual.length; index++) {
    expect(Math.abs(actual[index] - expected[index])).toBeLessThanOrEqual(epsilon)
  }
}

function compareMeshData(actual: Mesh, expected: Mesh) {
  for (const kind of [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind, VertexBuffer.ColorKind]) {
    arraysClose(actual.getVerticesData(kind), expected.getVerticesData(kind))
  }
  expect(Array.from(actual.getIndices() ?? [])).toEqual(Array.from(expected.getIndices() ?? []))
  expect(actual.sideOrientation).toBe(expected.sideOrientation)
}

describe('boxData and meshFromData', () => {
  it('matches rotated, tinted boxes built as meshes and merged', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const geometry = makeGeometry(scene)
      const material = geometry.paint('test material', '#ffffff')

      for (const colored of [false, true]) {
        const specs = [
          { x: 1.2, y: 0.4, z: -0.7, width: 0.5, height: 0.8, depth: 1.1, yaw: 0.35 },
          { x: -0.8, y: 1.1, z: 0.6, width: 1.4, height: 0.3, depth: 0.6, yaw: -0.72 },
        ]
        const parts = specs.map((spec) => geometry.boxData(spec.x, spec.y, spec.z, spec.width, spec.height, spec.depth, spec.yaw,
          colored ? '#3f8fd2' : undefined))
        const actual = geometry.meshFromData('vertex data merge', parts, material)
        const references = specs.map((spec) => {
          const mesh = geometry.box('reference box', spec.x, spec.y, spec.z, spec.width, spec.height, spec.depth, material)
          mesh.rotation.y = spec.yaw
          if (colored) {
            const colors = new Float32Array(mesh.getTotalVertices() * 4)
            for (let index = 0; index < colors.length; index += 4) colors.set([0.24705882352941178, 0.5607843137254902, 0.8235294117647058, 1], index)
            mesh.setVerticesData(VertexBuffer.ColorKind, colors)
          }
          return mesh
        })
        const expected = Mesh.MergeMeshes(references, true, true)!
        compareMeshData(actual, expected)
      }
    } finally {
      engine.dispose()
    }
  })

  it('builds spectator seat fallback data with three boxes per placement', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const architecture = makeCourtArchitecture(makeGeometry(scene))
      const count = 3
      for (let index = 0; index < count; index++) architecture.spectatorSeat(index * 0.5, 1 + index * 0.1, -2, index * 0.3)
      const module = architecture.finish().find(({ name }) => name === 'spectator-seat')!
      expect(module.placements).toHaveLength(count)
      expect(module.fallback.length).toBeGreaterThan(0)
      expect(module.fallback.reduce((total, mesh) => total + mesh.getTotalVertices(), 0)).toBe(3 * 24 * count)
    } finally {
      engine.dispose()
    }
  })
})
