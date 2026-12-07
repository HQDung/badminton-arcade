import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import postModel from './assets/court/architecture/gear-post.glb?url&no-inline'

type Placement = { x: number; y: number; z: number; rotation?: number }

type CourtPropFallbacks = {
  posts: Mesh[][]
}

export async function loadCourtProps(scene: Scene, fallback: CourtPropFallbacks, onLoaded: () => void) {
  if (scene.isDisposed) return
  async function replace(name: string, url: string, placements: Placement[], originals: Mesh[]) {
    const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return
    }
    const group = new TransformNode(name, scene)
    group.setEnabled(false)
    try {
      for (const { x, y, z, rotation = 0 } of placements) {
        const anchor = new TransformNode(`${name} anchor`, scene)
        anchor.parent = group
        anchor.position.set(x, y, z)
        anchor.rotation.y = rotation
        const { rootNodes } = asset.instantiateModelsToScene()
        for (const node of rootNodes) {
          node.parent = anchor
          for (const mesh of node.getChildMeshes()) {
            mesh.isPickable = false
            mesh.computeWorldMatrix(true)
            mesh.freezeWorldMatrix()
          }
        }
      }
      group.setEnabled(true)
      for (const mesh of originals) mesh.setEnabled(false)
      onLoaded()
    } catch (error) {
      group.dispose()
      asset.dispose()
      throw error
    }
    scene.onDisposeObservable.addOnce(() => asset.dispose())
  }

  try {
    await replace('Forma net posts', postModel, fallback.posts.map(([shaft]) =>
      ({ x: shaft.position.x, y: 0, z: shaft.position.z })), fallback.posts.flat())
  } catch (error) {
    if (!scene.isDisposed) console.warn('Court prop unavailable.', error)
  }
}
