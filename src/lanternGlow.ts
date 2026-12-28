import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'

// Lantern props are Forma GLB decorations, so they only exist after a lazy
// model load. Keeping this helper out of `sunsetSky.ts` means the lobby sky —
// which the very first frame needs — never pulls the PBR material (and the BRDF
// texture tools behind it) into the startup graph for the props' sake.
// Applies warm honey-gold emissive glow to all `lantern_core` materials on loaded Forma GLB models.
export function boostLanternMaterials(meshes: readonly AbstractMesh[], nightFactor = 0) {
  const warm = Color3.FromHexString('#ffca57')
  const bright = Color3.FromHexString('#ffe282')
  const emissive = Color3.Lerp(warm, bright, Math.max(0, Math.min(1, nightFactor))).scale(1.1 + nightFactor * 0.45)
  const seen = new Set<unknown>()
  for (const mesh of meshes) {
    const mat = mesh.material
    if (!mat || seen.has(mat)) continue
    seen.add(mat)
    if (!mat.name.toLowerCase().includes('lantern_core')) continue
    if (mat instanceof PBRMaterial) {
      mat.emissiveColor = emissive.clone()
      mat.emissiveIntensity = 1.45 + nightFactor * 0.45
      mat.unlit = false
    } else if (mat instanceof StandardMaterial) {
      mat.emissiveColor = emissive.clone()
      mat.disableLighting = true
    }
  }
}
