// Forma 3D models for the cemetery night. Each one replaces its procedural
// stand-in in city.ts once the GLB arrives; if it is missing, slow or broken
// the loader resolves to null and the stand-in simply stays.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'

export type CemeteryModelName = 'gravekeeper' | 'incense-stick' | 'restless-ghost' | 'spirit-charm'
export const cemeteryModelNames: readonly CemeteryModelName[] = ['gravekeeper', 'incense-stick', 'restless-ghost', 'spirit-charm']

// Written out per file so the bundler can see every asset.
export const cemeteryModelUrls: Record<CemeteryModelName, string> = {
  gravekeeper: new URL('./assets/cemetery/gravekeeper.glb', import.meta.url).href,
  'incense-stick': new URL('./assets/cemetery/incense-stick.glb', import.meta.url).href,
  'restless-ghost': new URL('./assets/cemetery/restless-ghost.glb', import.meta.url).href,
  'spirit-charm': new URL('./assets/cemetery/spirit-charm.glb', import.meta.url).href,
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
