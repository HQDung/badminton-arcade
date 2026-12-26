// Babylon adapter that places the Forma Casilô exterior on its approved
// mainland parcel. The procedural fallback stands at once; the Forma GLB
// replaces it when it arrives. Both join the shared see-through system so the
// building turns see-through as a whole when it hides the walker.
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { buildCasiloFallback } from './casiloFallback'
import { casiloBuildingTopY, casiloCentre, casiloSite } from './casiloLayout'
import { CasiloLeds } from './casiloLeds'
import { stepCasiloLeds } from './casiloLeds.hot'
import { casiloModelUrls } from './casiloModels'
import { loadGlb } from './loadGlb'
import { adoptThings, refreshThings } from './seeThrough'

export type CasiloCity = {
  root: TransformNode
  setEnabled(enabled: boolean): void
  setLite(lite: boolean): void
  dispose(): void
}

// One world-space box for the whole venue, the same in fallback and GLB.
const casiloThings = Float32Array.from([
  casiloSite.x0, 0, casiloSite.z0, casiloSite.x1, casiloBuildingTopY, casiloSite.z1,
])

export function makeCasiloCity(scene: Scene, url = casiloModelUrls.exterior): CasiloCity {
  const root = new TransformNode('casilo venue', scene)
  root.position.set(casiloCentre.x, 0, casiloCentre.z)
  const fallback = buildCasiloFallback(scene, 'exterior')
  fallback.parent = root
  const meshes = fallback.getChildMeshes()
  for (const mesh of meshes) {
    mesh.isPickable = false
    mesh.receiveShadows = true
  }
  adoptThings(scene, meshes, casiloThings)
  const leds = new CasiloLeds()
  leds.collect(meshes)

  // Blinking LED trim and signage on the exterior, refreshed each frame.
  const ledObserver = scene.onBeforeRenderObservable.add(() => stepCasiloLeds(leds, performance.now() * 0.001))

  // A warm marquee light over the south entrance so the door reads at dusk.
  const light = new PointLight('casilo entrance light', new Vector3(casiloCentre.x, 4.4, casiloSite.z0 - 1.3), scene)
  light.diffuse = Color3.FromHexString('#ffd9a0')
  light.specular = Color3.Black()
  light.intensity = 0.55
  light.range = 17

  let disposed = false
  let glbRoot: TransformNode | undefined
  loadGlb(scene, url).then((asset) => {
    if (disposed || scene.isDisposed) { asset.dispose(); return }
    const loaded = asset.meshes.filter((mesh) => mesh.getTotalVertices() > 0)
    if (!loaded.length) { asset.dispose(); return }
    asset.addAllToScene()
    glbRoot = new TransformNode('casilo exterior glb', scene)
    glbRoot.parent = root
    for (const child of asset.rootNodes) child.parent = glbRoot
    for (const mesh of loaded) {
      mesh.isPickable = false
      mesh.receiveShadows = true
    }
    adoptThings(scene, loaded, casiloThings)
    leds.collect(loaded)
    stepCasiloLeds(leds, performance.now() * 0.001)
    refreshThings(scene)
    fallback.setEnabled(false)
  }).catch((error) => {
    if (!disposed && !scene.isDisposed) console.warn('Casilô exterior asset unavailable; keeping the fallback.', error)
  })

  return {
    root,
    setEnabled(enabled) { root.setEnabled(enabled) },
    setLite(lite) {
      light.setEnabled(!lite)
      leds.motion = !lite
      if (lite) stepCasiloLeds(leds, 0)
    },
    dispose() {
      disposed = true
      scene.onBeforeRenderObservable.remove(ledObserver)
      light.dispose()
      glbRoot?.dispose(false, true)
      fallback.dispose(false, true)
      root.dispose()
    },
  }
}
