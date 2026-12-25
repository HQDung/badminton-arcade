import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { tintMesh } from './stadiumBowl'
import { vector } from './geometry'
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeGeometry } from './geometry'
import shipUrl from './assets/club/wooden-court-ship.glb?url&no-inline'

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

export function makeMooredShip(scene: Scene, { box, paint, blockBeam }: ReturnType<typeof makeGeometry>, changed: () => void) {
  const root = new TransformNode('moored ship', scene)
  const hull = paint('ship hull', '#885337')
  const ribs = paint('ship trim', '#5d3829')
  const deck = paint('ship deck', '#b78351')
  const sail = paint('ship canvas', '#fff8e8', 0.28)
  const endOak = paint('ship end oak', '#d3a166')
  const amber = paint('ship lanterns', '#ffc77c', 0.8)

  // A single vertex-tinted batch stays attached to both versions of the hull.
  const cloth = paint('regatta flags', '#ffffff', 0.29)
  const flags = ['#ff6354', '#ffce55', '#37ccc1', '#fff2bf']
  const bunting = [tintMesh(box('signal yard', 0, 9.8, -9.9, 8.6, 0.15, 0.16, cloth), '#874e37')]
  for (const side of [-1, 1]) {
    let previous = vector(0, 8.2, -9.8)
    for (let i = 1; i <= 8; i++) {
      const t = i / 8
      const next = vector(side * 4.22 * t, 8.2 + 1.6 * t - 3.2 * t * (1 - t), -9.8)
      bunting.push(tintMesh(blockBeam('signal halyard', previous, next, 0.045, cloth), '#643e36'))
      const x = (previous.x + next.x) / 2
      const y = (previous.y + next.y) / 2
      for (let row = 0; row < 3; row++) {
        const flag = box('pennant', x, y - 0.09 - row * 0.18, -9.8, 0.41 - row * 0.12, 0.19, 0.055, cloth)
        flag.rotation.z = side * (0.8 * t - 0.2)
        bunting.push(tintMesh(flag, flags[(i + side) % flags.length]))
      }
      previous = next
    }
  }
  const rigging = Mesh.MergeMeshes(bunting, true)!
  rigging.name = 'wind pennants'
  rigging.bakeTransformIntoVertices(Matrix.Translation(0, -8.2, 9.8))
  rigging.position.set(0, 8.2, -9.8)
  rigging.isPickable = false
  rigging.parent = root

  const parts = [
    box('ship keel', 0, -2.78, 0, 2.5, 0.42, 16, ribs),
    box('mainmast', 0, 5.7, -9.9, 0.55, 11.4, 0.55, ribs),
    box('mainmast yard', 0, 10.9, -10, 0.25, 0.24, 8.2, ribs),
    box('aft mast', 0, 3.1, 10.7, 0.34, 6.2, 0.34, ribs),
  ]
  for (const [level, [width, y, height, stern, shoulder, bow]] of [
    [10.8, -0.2, 0.4, 12.4, 10.2, 17.42],
    [12.6, -0.68, 0.56, 11.8, 10.2, 17.42],
    [11.4, -1.22, 0.52, 11.6, 10.2, 17.42],
    [10, -1.72, 0.48, 11.4, 10.2, 17.42],
    [8.3, -2.18, 0.44, 11.2, 10.2, 17.42],
    [6.4, -2.6, 0.4, 9, 8, 16.6],
    [4.2, -2.89, 0.18, 8, 7, 16.6],
  ].entries()) {
    const material = level === 0 ? deck : level % 2 ? hull : ribs
    parts.push(box('ship strake', 0, y, (stern - shoulder) / 2, width, height, stern + shoulder, material))
    const step = (bow - shoulder) / 9
    for (let i = 0; i < 9; i++) {
      parts.push(box('stepped bow', 0, y + (i + 1) * 0.08, -shoulder - (i + 0.5) * step, width * (9 - i) / 10, height, step, material))
    }
  }
  for (let i = 0; i < 6; i++) {
    const width = 9 - i * 1.45
    const z = 12.65 + i * 0.8
    parts.push(box('stern rise', 0, i * 0.12 - 0.27, z, width, 1.34 - i * 0.05, 0.84, hull))
    parts.push(box('stern cap', 0, 0.48 + i * 0.14, z, width, 0.18, 0.84, endOak))
    const bowTop = 1.13 + i * 0.26
    parts.push(box('bow rise', 0, (0.4 + bowTop) / 2, -14.65 - i * 0.69,
      4 * (6 - i) / 6, bowTop - 0.4, 0.74, ribs))
  }
  parts.push(box('stern tip', 0, 1.66, 17.37, 0.55, 0.56, 1.11, endOak))
  for (const side of [-1, 1]) {
    for (const z of [-6.15, 6.15]) {
      parts.push(box('gunwale', side * 6.05, 0.53, z, 0.19, 0.16, 8.9, hull))
      parts.push(box('gunwale cap', side * 6.05, 1.04, z, 0.25, 0.16, 8.9, deck))
    }
    for (const z of [-9, -6, -3, 3, 6, 9]) parts.push(box('gunwale post', side * 6.05, 0.58, z, 0.22, 1.16, 0.22, ribs))
    for (const z of [-10.25, 10.35]) {
      parts.push(box('lantern post', side * 5.35, 0.81, z, 0.18, 1.62, 0.18, ribs))
      parts.push(box('lantern', side * 5.35, 1.62, z, 0.35, 0.35, 0.35, amber))
    }
  }
  for (let i = 0; i < 10; i++) {
    parts.push(box('stepped mainsail', 0.11, 2.35 + i * 0.84, -14 + i * 0.33,
      0.22, 0.82, 7.7 - i * 0.66, sail))
  }
  for (let i = 0; i < 4; i++) {
    parts.push(box('stepped aft sail', 0.08, 2.25 + i * 0.7, 11.7 - i * 0.18,
      0.16, 0.68, 1.8 - i * 0.36, sail))
  }
  const fallback = Mesh.MergeMeshes(parts, true, true, undefined, false, true)!
  fallback.parent = root
  fallback.isPickable = false

  // Light oak caps trace the sloped ends against the darker seawall.
  const endCaps = [
    [12.65, 0.64, 9.1, 0.9], [13.45, 0.81, 8, 0.9], [14.25, 0.97, 6.6, 0.9],
      [15.05, 1.12, 5.1, 0.9], [15.85, 1.27, 3.5, 0.9], [16.6, 1.43, 1.9, 0.8],
      [17.18, 1.68, 1, 0.65], [17.65, 1.94, 0.55, 0.55],
    [-14.65, 1.13, 4, 0.7], [-15.4, 1.37, 2.9, 0.7], [-16.2, 1.61, 1.9, 0.7],
      [-17, 1.87, 1, 0.7], [-17.6, 2.15, 0.6, 0.58], [-18.1, 2.43, 0.35, 0.58],
  ].map(([z, y, width, depth]) => box('oak cap', 0, y + 0.035, z, width + 0.06, 0.09, depth, endOak))
  const endTrim = Mesh.MergeMeshes(endCaps)!
  endTrim.name = 'ship end trim'
  endTrim.parent = root
  endTrim.isPickable = false
  // The simplified hull has a different stepped profile.
  endTrim.setEnabled(false)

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
        endTrim.setEnabled(true)
        changed()
      }).catch((error) => {
        if (!scene.isDisposed && !lifetime.signal.aborted) console.warn('Forma moored ship unavailable.', error)
      })
  })
  return root
}
