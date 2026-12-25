import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { type makeGeometry, vector } from '../../../../geometry'
import { loftData } from '../../../../roundShapes'

export function makeGiantShuttle(scene: Scene, { ball, shaped, paint, beam }: ReturnType<typeof makeGeometry>) {
  const root = new TransformNode('giant shuttle', scene)
  const orientation = root.rotationQuaternion = Quaternion.Identity()
  root.setEnabled(false)
  const spin = new TransformNode('giant shuttle spin', scene)
  spin.parent = root
  const fallback = new TransformNode('procedural giant shuttle', scene)
  fallback.parent = spin
  const cork = paint('giant shuttle cork', '#ff9540', 0.32)
  const ivory = paint('giant shuttle ivory', '#fff9e9', 0.40)
  const shade = paint('giant shuttle feather edges', '#dbe7ee', 0.30)

  const head = ball('giant shuttle head', 0, 0, 0, 0.48, 0.46, 0.48, cork, 7)
  head.parent = fallback
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    const x = Math.cos(angle), z = Math.sin(angle)
    const quill = beam('giant quill', vector(x * 0.13, 0.14, z * 0.13), vector(x * 0.34, 0.59, z * 0.34), 0.04, shade)
    quill.parent = fallback
    const feather = shaped('giant white feather', x * 0.29, 0.51, z * 0.29, loftData([[0, -0.2, 0, 0.03, 0.012], [0, -0.05, 0, 0.1, 0.016], [0, 0.12, 0, 0.12, 0.014], [0, 0.21, 0, 0.05, 0.008]], { sides: 12, smooth: 3 }), ivory)
    feather.parent = fallback
    feather.rotation.y = Math.PI / 2 - angle
    feather.rotation.x = 0.41
  }
  for (const mesh of root.getChildMeshes()) mesh.isPickable = false
  return { root, orientation, spin, fallback, model: undefined as TransformNode | undefined }
}
