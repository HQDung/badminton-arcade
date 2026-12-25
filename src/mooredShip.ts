import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { bar, pebble, spun } from './itemShapes'
import { lanternFrame } from './clubShapes'
import type { Piece } from './peopleShapes'
import { placed, type Ring } from './roundShapes'
import { sheetData } from './sceneryShapes'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import shipUrl from './assets/club/soft/wooden-court-ship.glb?url&no-inline'

// Meters below the asset's deck pivot, shared by the lobby and match.
export const shipWaterline = -2.84

// Run after the first drawn frame and out of the load path: the procedural
// hull stays on screen until the glTF model is ready, and its loader is only
// fetched when the ship itself loads.
function afterFirstPaint(scene: Scene, task: () => void) {
  scene.onAfterRenderObservable.addOnce(() => {
    if (scene.isDisposed) return
    const idle = (globalThis as {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number
    }).requestIdleCallback
    if (typeof idle === 'function') idle(task, { timeout: 4000 })
    else setTimeout(task, 600)
  })
}

export function makeMooredShip(scene: Scene, { item, paint }: ReturnType<typeof makeGeometry>, changed: () => void) {
  const root = new TransformNode('moored ship', scene)
  const sail = paint('ship canvas', '#ffffff', 0.28)
  const amber = paint('ship lanterns', '#ffffff', 0.8)

  // One batch of cord and cloth stays attached to both versions of the hull.
  const cloth = paint('regatta flags', '#ffffff', 0.29)
  const flags = ['#ff6354', '#ffce55', '#37ccc1', '#fff2bf']
  const bunting: Piece[] = [bar('#874e37', [[-4.3, 9.8, -9.9, 0.06], [0, 9.8, -9.9, 0.085], [4.3, 9.8, -9.9, 0.06]], { sides: 9 })]
  for (const side of [-1, 1]) {
    const at = (t: number) => [side * 4.22 * t, 8.2 + 1.6 * t - 3.2 * t * (1 - t), -9.8] as const
    bunting.push(bar('#643e36', Array.from({ length: 9 }, (_, i): Ring => [...at(i / 8), 0.022]), { sides: 6, smooth: 1 }))
    for (let i = 0; i < 8; i++) {
      const [x0, y0] = at((i + 0.12) / 8), [x1, y1] = at((i + 0.88) / 8)
      // A three-cornered pennant, a little full of wind.
      bunting.push({ hex: flags[(i + side + 1) % flags.length], shape: sheetData((u, v) => { const k = 0.5 + (u - 0.5) * (1 - v * 0.96); return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - v * 0.56, -9.8 + Math.sin(v * 2.6) * 0.07 * side] }, 4, 5, 0.022) })
    }
  }
  const rigging = item('wind pennants', bunting, 0, 0, 0, cloth)
  rigging.bakeTransformIntoVertices(Matrix.Translation(0, -8.2, 9.8))
  rigging.position.set(0, 8.2, -9.8)
  rigging.isPickable = false
  rigging.parent = root

  // The hull until the model is here: planked sides that swell and close at both ends, a sheer
  // that climbs to the bow and the stern, a deck, rails, two masts and sails full of wind.
  const half = (z: number) => 6.15 * (z < -6 ? Math.sqrt(Math.max(0, 1 - ((-z - 6) / 11.45) ** 2)) : z > 9 ? 1 - 0.62 * ((z - 9) / 7.8) ** 2 : 1)
  const sheer = (z: number) => 0.42 + 1.7 * Math.max(0, (-z - 10.6) / 6.8) ** 1.4 + 1.25 * Math.max(0, (z - 10.6) / 6.2) ** 1.3
  const from = -17.42, to = 16.8, along = (u: number) => from + u * (to - from)
  const planks = ['#5d3829', '#885337', '#7a4a31', '#885337', '#5d3829', '#885337', '#7a4a31', '#5d3829']
  const wood: Piece[] = [
    ...planks.flatMap((hex, row) => [-1, 1].map((side): Piece => ({ hex, shape: sheetData((u, v) => {
      const z = along(u), t = (row + v * 0.97) / planks.length, top = sheer(z), foot = -2.92 + 0.9 * Math.max(0, (Math.abs(z) - 11) / 6.4) ** 2
      return [side * (half(z) * (1 - t ** 2.6) ** 0.7 + (1 - v) * 0.05), top + (foot - top) * t, z]
    }, 36, 2, 0.09) }))),
    // The transom closes the stern; the keel runs under it all.
    { hex: '#885337', shape: sheetData((u, v) => { const top = sheer(to), t = v * 0.98; return [(u - 0.5) * 2 * half(to) * (1 - t ** 2.6) ** 0.7, top + (-2.4 - top) * t, to] }, 14, 8, 0.12) },
    bar('#5d3829', [[0, 0.9, -17.7, 0.16, 0.2], [0, -1.2, -17.0, 0.2, 0.26], [0, -2.7, -13.5, 0.24, 0.26], [0, -2.95, 0, 0.26, 0.24], [0, -2.7, 14, 0.22, 0.24]], { sides: 12, square: 3, smooth: 4 }),
    ...Array.from({ length: 14 }, (_, i): Piece => ({ hex: i % 2 ? '#b78351' : '#ad7a4a', shape: sheetData((u, v) => { const z = -16.6 + u * 32.9, k = (i + 0.02 + v * 0.96) / 7 - 1; return [k * half(z) * 0.97, -0.03, z] }, 24, 1, 0.06) })),
    // The cap along the sheer, open amidships for the gangway.
    ...[-1, 1].flatMap((side) => [[-17.3, -10.6], [10.6, 16.7]].map(([a, b]) => bar('#d3a166', Array.from({ length: 9 }, (_, i): Ring => { const z = a + (b - a) * i / 8; return [side * half(z), sheer(z) + 0.05, z, 0.12, 0.07] }), { sides: 10, smooth: 2, ends: 0.4 }))),
    spun('#5d3829', [[0, -0.1], [0.42, -0.1], [0.4, 0.1], [0.29, 0.2], [0.28, 0.6], [0.2, 10.8], [0.24, 10.9], [0.24, 11.2], [0, 11.4]], 0, 0, -9.9, 16), bar('#5d3829', [[0, 10.9, -14.1, 0.07], [0, 10.9, -10, 0.13], [0, 10.9, -5.9, 0.07]], { sides: 10, smooth: 3 }),
    spun('#5d3829', [[0, -0.1], [0.28, -0.1], [0.27, 0.08], [0.19, 0.16], [0.18, 0.5], [0.12, 6.0], [0.15, 6.1], [0, 6.25]], 0, 0, 10.7, 14),
  ]
  const glow: Piece[] = []
  for (const side of [-1, 1]) {
    for (const z of [-6.15, 6.15]) wood.push(bar('#885337', [[side * 6.05, 0.56, z - 4.45, 0.055], [side * 6.05, 0.56, z + 4.45, 0.055]], { sides: 9, ends: 0.4 }), bar('#b78351', [[side * 6.05, 1.05, z - 4.5, 0.12, 0.07], [side * 6.05, 1.05, z + 4.5, 0.12, 0.07]], { sides: 12, ends: 0.5 }))
    for (const z of [-10.4, -9, -7.5, -6, -4.5, -3, -1.8, 1.8, 3, 4.5, 6, 7.5, 9, 10.4]) wood.push(spun('#5d3829', [[0, 0], [0.11, 0], [0.1, 0.06], [0.06, 0.12], [0.095, 0.42], [0.05, 0.62], [0.06, 0.9], [0.09, 0.98], [0, 1.0]], side * 6.05, 0, z, 10))
    for (const z of [-10.25, 10.35]) {
      wood.push(spun('#5d3829', [[0, 0], [0.13, 0], [0.12, 0.06], [0.07, 0.12], [0.055, 1.4], [0, 1.42]], side * 5.35, 0, z, 12), ...lanternFrame('#5d3829').map(({ hex, shape }) => ({ hex, shape: placed(shape, side * 5.35, 1.62, z) })))
      glow.push(pebble('#ffc77c', side * 5.35, 1.62, z, 0.27, 0.27, 0.27))
    }
  }
  const canvas: Piece[] = [
    // A tall mainsail abaft its mast and a small one astern, sewn from cloths.
    ...Array.from({ length: 5 }, (_, i): Piece => ({ hex: i % 2 ? '#fff8e8' : '#f6ecd6', shape: sheetData((u, v) => { const t = (i + v) / 5, w = 7.7 * (1 - t * 0.78); return [0.11 + Math.sin(u * Math.PI) * 0.7 * (1 - t * 0.5), 1.95 + t * 8.4, -14 - 3.85 + 3.0 * t + w * u + t * 2.6] }, 16, 3, 0.04) })),
    ...Array.from({ length: 2 }, (_, i): Piece => ({ hex: i ? '#fff8e8' : '#f6ecd6', shape: sheetData((u, v) => { const t = (i + v) / 2, w = 2.2 * (1 - t * 0.7); return [0.08 + Math.sin(u * Math.PI) * 0.28, 1.95 + t * 2.75, 10.9 + (1 - u) * w] }, 12, 4, 0.03) })),
  ]
  const boards = paint('ship timber', '#ffffff')
  const parts = [item('ship hull', wood, 0, 0, 0, boards), item('ship sails', canvas, 0, 0, 0, sail), item('ship lanterns', glow, 0, 0, 0, amber)]
  const fallback = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
  fallback.parent = root
  fallback.isPickable = false

  const lifetime = new AbortController()
  scene.onDisposeObservable.addOnce(() => lifetime.abort())
  afterFirstPaint(scene, () => {
    void import('./loadGlb')
      .then(({ loadGlb }) => loadGlb(scene, shipUrl, lifetime.signal))
      .then((asset) => {
        if (scene.isDisposed || lifetime.signal.aborted) {
          asset.dispose()
          return
        }
        asset.addAllToScene()
        for (const node of asset.rootNodes) node.parent = root
        for (const mesh of asset.meshes) mesh.isPickable = false
        const planks = asset.materials.find(material => material.name === 'plank') as PBRMaterial | undefined
        if (planks) planks.roughness = 0.76
        const lamp = asset.materials.find((material) => material.name === 'lantern_core') as PBRMaterial | undefined
        lamp?.emissiveColor.copyFromFloats(1, 0.53, 0.15)
        fallback.setEnabled(false)
        changed()
      }).catch((error) => {
        if (!scene.isDisposed && !lifetime.signal.aborted) console.warn('Forma moored ship unavailable.', error)
      })
  })
  return root
}
