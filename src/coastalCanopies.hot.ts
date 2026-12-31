import type { Mesh } from '@babylonjs/core/Meshes/mesh'

// A slight lean about each grove's buried base, with distinct wind phases.
export function stepCoastalCanopies(groves: readonly Mesh[], now: number, still: boolean) {
  for (let i = 0; i < groves.length; i++) {
    groves[i].rotation.z = still ? 0 : 0.009 * Math.sin(now * 0.0008 + i * 2.4)
  }
}
