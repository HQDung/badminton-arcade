import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { gullPose } from './atmosphere.hot'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'

const rotation = new Quaternion()
const position = new Vector3()
const scale = new Vector3()
const matrix = new Matrix()

export type DriftBatch = {
  mesh: Mesh
  anchors: readonly { x: number; z: number }[]
  data: Float32Array
}

export function buoyLift(seconds: number, index: number) {
  return 0.075 * Math.sin(seconds * 2.1 + index * 1.9) + 0.035 * Math.cos(seconds * 3.6 + index)
}

export function leafProgress(seconds: number, index: number) {
  return (seconds / (5 + index % 4) + index * 0.618) % 1
}

export function stepSeaBreeze(seconds: number, seaY: number, buoys: DriftBatch, leaves: DriftBatch) {
  scale.setAll(1)
  for (let i = 0; i < buoys.anchors.length; i++) {
    const anchor = buoys.anchors[i]
    const phase = seconds * 2.1 + i * 1.9
    position.set(anchor.x, seaY + buoyLift(seconds, i), anchor.z)
    Quaternion.FromEulerAnglesToRef(0.08 * Math.sin(phase), i, 0.12 * Math.cos(phase), rotation)
    Matrix.ComposeToRef(scale, rotation, position, matrix)
    matrix.copyToArray(buoys.data, i * 16)
  }
  buoys.mesh.thinInstanceBufferUpdated('matrix')
  for (let i = 0; i < leaves.anchors.length; i++) {
    const anchor = leaves.anchors[i]
    const t = leafProgress(seconds, i)
    const turn = seconds * 2.4 + i * 2
    position.set(anchor.x + t * 2.2 + 0.38 * Math.sin(turn), 3.1 - 2.84 * t, anchor.z + 0.54 * Math.cos(turn * 0.7))
    // Shrink at both ends so the next leaf starts without a visible jump.
    scale.setAll(Math.min(1, t * 8, (1 - t) * 6))
    Quaternion.FromEulerAnglesToRef(turn, turn * 0.4, Math.sin(turn), rotation)
    Matrix.ComposeToRef(scale, rotation, position, matrix)
    matrix.copyToArray(leaves.data, i * 16)
  }
  leaves.mesh.thinInstanceBufferUpdated('matrix')
}

const gull = { x: 0, y: 0, z: 0, yaw: 0, bank: 0 }

export function stepFlocks(seconds: number, mesh: Mesh, data: Float32Array) {
  scale.setAll(1)
  for (let i = 0; i < data.length / 16; i++) {
    gullPose(gull, i, seconds)
    Quaternion.FromEulerAnglesToRef(0, gull.yaw, gull.bank, rotation)
    Matrix.ComposeToRef(scale, rotation, position.set(gull.x, gull.y, gull.z), matrix)
    matrix.copyToArray(data, i * 16)
  }
  mesh.thinInstanceBufferUpdated('matrix')
}
