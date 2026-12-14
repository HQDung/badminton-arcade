import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { loadGlb } from './loadGlb'
import harbor from './assets/skyline/harbor.glb?url'

// Bake the orthographic facade once, rather than keeping another WebGL context per tower.
export async function facade(signal: AbortSignal) {
  const engine = new NullEngine(),
    scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const model = await loadGlb(scene, harbor, signal)
    const canvas = document.createElement('canvas')
    canvas.width = 400
    canvas.height = 126
    const ctx = canvas.getContext('2d')!
    for (const mesh of model.meshes) {
      const indices = mesh.getIndices(),
        v = mesh.getVerticesData('position'),
        n = mesh.getVerticesData('normal')
      if (!indices || !v || !n) continue
      ctx.fillStyle = ctx.strokeStyle = (mesh.material as PBRMaterial).albedoColor.toGammaSpace().toHexString()
      for (let i = 0; i < indices.length; i += 3) {
        if (n[indices[i] * 3 + 2] < 0.9) continue
        ctx.beginPath()
        for (let j = 0; j < 3; j++) {
          const k = indices[i + j] * 3
          ctx.lineTo(200 + v[k] * 100, 68 - v[k + 1] * 100)
        }
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
    }
    return `url(${canvas.toDataURL()})`
  } finally {
    scene.dispose()
    engine.dispose()
  }
}
