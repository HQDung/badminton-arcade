import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

/** A feathered orange pool under the shuttle, without changing the scene lights. */
export function makeFireGroundGlow(scene: Scene) {
  const mesh = new Mesh('fire ground glow', scene)
  const data = new VertexData()
  const positions = [0, 0, 0], colors = [1, 0.31, 0.06, 1], indices: number[] = []
  const segments = 32
  for (let i = 0; i < segments; i++) {
    const angle = i * Math.PI * 2 / segments
    positions.push(Math.cos(angle) * 1.6, 0, Math.sin(angle) * 1.6)
    colors.push(1, 0.31, 0.06, 0)
    indices.push(0, 1 + i, 1 + (i + 1) % segments)
  }
  data.positions = positions
  data.colors = colors
  data.indices = indices
  data.applyToMesh(mesh)
  mesh.hasVertexAlpha = true
  mesh.isPickable = false
  mesh.position.y = 0.012
  const material = new StandardMaterial('fire ground glow', scene)
  material.disableLighting = true
  material.emissiveColor = Color3.FromHexString('#ff5010')
  material.diffuseColor = Color3.Black()
  material.backFaceCulling = false
  material.alpha = 0
  mesh.material = material
  mesh.setEnabled(false)
  function hide() { mesh.setEnabled(false) }
  return {
    mesh, material, hide,
    draw(show: boolean, point: Vector3, age: number) {
      if (!show || age >= 800) { hide(); return }
      mesh.position.x = point.x
      mesh.position.z = point.z
      material.alpha = 0.38 * Math.max(0, 1 - age / 800)
      mesh.setEnabled(true)
    },
  }
}
