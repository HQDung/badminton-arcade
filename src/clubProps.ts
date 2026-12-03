import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { scenery, wallZ, type Point, type Rect } from './walkmap'

const center = ({ x0, x1, z0, z1 }: Rect) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 })
type Placement = Point & { height: number; lift?: number; turn?: number; baseX?: number }

export async function loadClubProps(scene: Scene, root: TransformNode, replace: { trees: () => void; benches: () => void }) {
  async function placeModel(name: string, url: string, placements: Placement[]) {
    const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return
    }
    try {
      const source = asset.meshes[0]
      source.computeWorldMatrix(true)
      const { min, max } = source.getHierarchyBoundingVectors(true)
      const center = min.add(max).scale(0.5)
      for (const [i, spot] of placements.entries()) {
        const anchor = new TransformNode(`${name} ${i + 1}`, scene)
        anchor.parent = root
        anchor.position.set(spot.x, spot.lift ?? 0, spot.z)
        anchor.rotation.y = spot.turn ?? 0
        anchor.scaling.setAll(spot.height / (max.y - min.y))
        const group = new TransformNode(`${name} model`, scene)
        group.parent = anchor
        group.position.copyFromFloats(-(spot.baseX ?? center.x), -min.y, -center.z)
        const entries = asset.instantiateModelsToScene((node) => `${name} ${node}`, false)
        for (const node of entries.rootNodes) {
          node.parent = group
          for (const mesh of node.getChildMeshes()) {
            mesh.isPickable = false
            mesh.computeWorldMatrix(true)
            mesh.freezeWorldMatrix()
          }
        }
      }
    } catch (error) {
      asset.dispose()
      throw error
    }
    // Instances share the container's geometry and materials. Release its templates with the scene.
    scene.onDisposeObservable.addOnce(() => asset.dispose())
  }

  const results = await Promise.allSettled([
    placeModel('birch', new URL('./assets/club/birch.glb', import.meta.url).href,
      scenery.trees.filter(({ kind }) => kind === 'round').map(({ x, z, size }, index) => ({
        x, z, height: size * 3.45, lift: index < 2 ? 0.49 : 0, turn: index * 1.7,
      }))).then(replace.trees),
    placeModel('park bench', new URL('./assets/club/park-bench.glb', import.meta.url).href,
      scenery.benches.map(center).filter(({ z }) => z > wallZ).map((spot) => ({
        ...spot, height: 1.03,
      }))).then(replace.benches),
    placeModel('plaza lamp', new URL('./assets/club/plaza-lamp.glb', import.meta.url).href,
      scenery.lamps.map(center).map((spot) => ({
        ...spot, height: 3.2, baseX: 0, turn: spot.x < 0 ? 0 : Math.PI,
      }))),
    placeModel('bike rack', new URL('./assets/club/bike-rack.glb', import.meta.url).href, [
      { ...center(scenery.bike), height: 0.55 },
    ]),
  ])
  results.forEach((result) => {
    if (result.status === 'rejected' && !scene.isDisposed) console.warn('Club prop unavailable.', result.reason)
  })
}
