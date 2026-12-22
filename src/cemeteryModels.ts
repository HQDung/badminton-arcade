// Forma 3D models for the cemetery. Each one replaces its block stand-in in
// cemeteryStage.ts once the GLB arrives; if it is missing, slow or broken the
// loader resolves to null and the stand-in simply stays.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'

export const cemeteryModelNames = [
  'gravekeeper', 'restless-ghost', 'paper-doll', 'lantern-child', 'drift-lantern',
  'water-hand', 'ancestor-altar', 'veiled-mirror', 'moss-stele', 'banana-tree',
] as const
export type CemeteryModelName = (typeof cemeteryModelNames)[number]

// Written out per file so the bundler can see every asset.
export const cemeteryModelUrls: Record<CemeteryModelName, string> = {
  gravekeeper: new URL('./assets/cemetery/gravekeeper.glb', import.meta.url).href,
  'restless-ghost': new URL('./assets/cemetery/restless-ghost.glb', import.meta.url).href,
  'paper-doll': new URL('./assets/cemetery/paper-doll.glb', import.meta.url).href,
  'lantern-child': new URL('./assets/cemetery/lantern-child.glb', import.meta.url).href,
  'drift-lantern': new URL('./assets/cemetery/drift-lantern.glb', import.meta.url).href,
  'water-hand': new URL('./assets/cemetery/water-hand.glb', import.meta.url).href,
  'ancestor-altar': new URL('./assets/cemetery/ancestor-altar.glb', import.meta.url).href,
  'veiled-mirror': new URL('./assets/cemetery/veiled-mirror.glb', import.meta.url).href,
  'moss-stele': new URL('./assets/cemetery/moss-stele.glb', import.meta.url).href,
  'banana-tree': new URL('./assets/cemetery/banana-tree.glb', import.meta.url).href,
}

export async function loadCemeteryModel(scene: Scene, name: CemeteryModelName): Promise<AssetContainer | null> {
  try {
    const asset = await LoadAssetContainerAsync(cemeteryModelUrls[name], scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return null
    }
    scene.onDisposeObservable.addOnce(() => asset.dispose())
    return asset
  } catch {
    return null
  }
}
