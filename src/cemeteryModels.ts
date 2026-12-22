// Forma 3D models of the cemetery's ghosts and spirits. Each replaces its block stand-in
// in cemeteryStage.ts once the GLB arrives; if it is missing, slow or broken
// the loader resolves to null and the stand-in simply stays.
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { ghostIds, type GhostId } from './cemeteryGhosts'
import type { SpiritId } from './cemeterySpirits'

export const cemeteryModelNames = ghostIds

// Written out per file so the bundler can see every asset.
export const cemeteryModelUrls: Record<GhostId | SpiritId, string> = {
  phong: new URL('./assets/cemetery/phong.glb', import.meta.url).href,
  dinh: new URL('./assets/cemetery/dinh.glb', import.meta.url).href,
  nhai: new URL('./assets/cemetery/nhai.glb', import.meta.url).href,
  luoi: new URL('./assets/cemetery/luoi.glb', import.meta.url).href,
  chui: new URL('./assets/cemetery/chui.glb', import.meta.url).href,
  den: new URL('./assets/cemetery/den.glb', import.meta.url).href,
  do: new URL('./assets/cemetery/do.glb', import.meta.url).href,
  chuong: new URL('./assets/cemetery/chuong.glb', import.meta.url).href,
  giay: new URL('./assets/cemetery/giay.glb', import.meta.url).href,
  non: new URL('./assets/cemetery/non.glb', import.meta.url).href,
  gieng: new URL('./assets/cemetery/gieng.glb', import.meta.url).href,
  domdom: new URL('./assets/cemetery/domdom.glb', import.meta.url).href,
  trang: new URL('./assets/cemetery/trang.glb', import.meta.url).href,
  bong: new URL('./assets/cemetery/bong.glb', import.meta.url).href,
  em: new URL('./assets/cemetery/em.glb', import.meta.url).href,
  nhang: new URL('./assets/cemetery/nhang.glb', import.meta.url).href,
  thay: new URL('./assets/cemetery/thay.glb', import.meta.url).href,
  ruoc: new URL('./assets/cemetery/ruoc.glb', import.meta.url).href,
}

export async function loadCemeteryModel(scene: Scene, name: GhostId | SpiritId): Promise<AssetContainer | null> {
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
