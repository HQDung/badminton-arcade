import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'

export type MeshCandidates = { data: AbstractMesh[]; length: number }

/** Preserve Babylon's order and instance sources. Readiness uses scene.meshes directly. */
export function collectLobbyCandidates(meshes: AbstractMesh[], result: MeshCandidates): MeshCandidates {
  let count = 0
  for (let i = 0; i < meshes.length; i++) {
    const mesh = meshes[i]
    if (mesh.isEnabled() || (mesh as Mesh).instances?.length) result.data[count++] = mesh
  }
  result.data.length = result.length = count
  return result
}
