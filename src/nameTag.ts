import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeGeometry } from './geometry'

export function createNameTag(root: TransformNode, text: string, paint: ReturnType<typeof makeGeometry>['paint'], height = 2.15) {
  const scene = root.getScene()
  const plate = CreatePlane('social label', { width: 1.24, height: 0.31 }, scene)
  plate.parent = root
  plate.position.y = height
  plate.billboardMode = Mesh.BILLBOARDMODE_ALL
  plate.isPickable = false
  const label = new DynamicTexture(text, { width: 256, height: 64 }, scene, false)
  const context = label.getContext()
  context.font = 'bold 38px sans-serif'
  const size = Math.min(38, Math.floor(38 * 238 / context.measureText(text).width))
  label.drawText(text, null, 32 + size * 0.36, `bold ${size}px sans-serif`, '#d3f65a', '#151f33', true)
  const material = paint('social label ' + text, '#ffffff')
  material.emissiveTexture = label
  material.disableLighting = true
  plate.material = material
  return () => plate.dispose(false, true)
}
