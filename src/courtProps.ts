import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import roundedBoard from './assets/court/scoreboard-rounded.glb?url&no-inline'
import clippedBoard from './assets/court/scoreboard-clipped.glb?url&no-inline'
import chairModel from './assets/court/umpire-chair.glb?url&no-inline'
import postModel from './assets/court/net-post.glb?url&no-inline'

type Placement = { x: number; y: number; z: number; rotation?: number }

export async function loadCourtProps(scene: Scene, fallback: { board: Mesh; chair: Mesh[]; posts: Mesh[] },
  clipped: boolean, onLoaded: () => void) {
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

  const { position, rotation } = fallback.board
  const results = await Promise.allSettled([
    replace('Forma scoreboard shell', clipped ? clippedBoard : roundedBoard,
      [{ x: position.x, y: position.y, z: position.z, rotation: rotation.y }], [fallback.board]),
    replace('Forma umpire chair', chairModel, [{ x: 3.52, y: 0, z: -0.26 }], fallback.chair),
    replace('Forma net posts', postModel, fallback.posts.map(({ position }) =>
      ({ x: position.x, y: 0, z: position.z })), fallback.posts),
  ])
  for (const result of results) {
    if (result.status === 'rejected' && !scene.isDisposed) console.warn('Court prop unavailable.', result.reason)
  }
}
