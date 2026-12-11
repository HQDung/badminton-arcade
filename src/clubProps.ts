import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { boostLanternMaterials } from './sunsetSky'
import { balconyOffset, plaza, scenery, type Point, type Rect } from './walkmap'

const center = ({ x0, x1, z0, z1 }: Rect) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 })
type Placement = Point & { height: number; lift?: number; turn?: number; baseX?: number }

export type ClubPropCallbacks = {
  replaceTrees: () => void
  replaceFlowerBeds?: () => void
  replaceLanterns?: () => void
  onLanternMeshes?: (meshes: AbstractMesh[]) => void
  onGate?: () => void
}

export async function loadClubProps(scene: Scene, root: TransformNode, callbacks: ClubPropCallbacks) {
  const lanternMeshes: AbstractMesh[] = []

  async function placeModel(name: string, url: string, placements: Placement[], hasLanternCore = false) {
    const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
    if (scene.isDisposed) {
      asset.dispose()
      return
    }
    try {
      const source = asset.meshes[0]
      source.computeWorldMatrix(true)
      const { min, max } = source.getHierarchyBoundingVectors(true)
      const mid = min.add(max).scale(0.5)
      const spanY = Math.max(0.001, max.y - min.y)
      for (const [i, spot] of placements.entries()) {
        const anchor = new TransformNode(`${name} ${i + 1}`, scene)
        anchor.parent = root
        anchor.position.set(spot.x, spot.lift ?? 0, spot.z)
        anchor.rotation.y = spot.turn ?? 0
        anchor.scaling.setAll(spot.height / spanY)
        const group = new TransformNode(`${name} model`, scene)
        group.parent = anchor
        group.position.copyFromFloats(-(spot.baseX ?? mid.x), -min.y, -mid.z)
        const entries = asset.instantiateModelsToScene((node) => `${name} ${node}`, false)
        for (const node of entries.rootNodes) {
          node.parent = group
          const children = node.getChildMeshes()
          if (hasLanternCore) {
            boostLanternMaterials(children, 0)
            lanternMeshes.push(...children)
          }
          for (const mesh of children) {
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

  const railZ = plaza.z1 - 0.35
  const treeSpots: Placement[] = [
    ...scenery.trees.filter(({ kind }) => kind === 'round').map(({ x, z, size }, index) => ({
      x, z, height: size * 4.4, lift: index < 2 ? 0.46 : 0, turn: index * 1.6,
    })),
    // Hero coastal tree framing the left corner of the plaza like the Sunset Resort reference.
    { x: -12.2, z: 34.4, height: 6.2, lift: 0, turn: 0.45 },
    { x: 14.4, z: 24.3, height: 4.9, lift: 0, turn: -0.7 },
  ]
  const lanternSpots: Placement[] = [
    // Coastal seawall front piers
    { x: -17.4, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: -13.05, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: -8.7, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: -4.35, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: 4.35, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: 8.7, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: 13.05, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    { x: 17.4, z: railZ, height: 1.46, lift: 0.32, turn: 0 },
    // Coastal lookout balcony corners
    { x: 21.55 + balconyOffset, z: 27.6, height: 1.42, lift: 0.30, turn: -Math.PI / 2 },
    { x: 21.55 + balconyOffset, z: 34.4, height: 1.42, lift: 0.30, turn: -Math.PI / 2 },
    // Plaza walkway corner stone lanterns
    ...scenery.lamps.map(center).map((spot) => ({
      ...spot, height: 1.56, lift: 0, turn: spot.x < 0 ? 0.25 : -0.25,
    })),
  ]
  const flowerBedSpots: Placement[] = scenery.flowerBeds.map((rect, index) => ({
    ...center(rect),
    height: 0.78,
    lift: 0.16,
    turn: index < 2 ? Math.PI / 2 : 0,
  }))

  const results = await Promise.allSettled([
    placeModel('coastal tree', new URL('./assets/club/coastal-tree.glb', import.meta.url).href, treeSpots, true)
      .then(callbacks.replaceTrees),
    placeModel('stone lantern', new URL('./assets/club/stone-lantern.glb', import.meta.url).href, lanternSpots, true)
      .then(() => callbacks.replaceLanterns?.()),
    placeModel('badminton gate', new URL('./assets/club/badminton-gate.glb', import.meta.url).href, [
      // Prominent wooden badminton archway on the open central stone spine (inner clearance ~2.36m x 2.54m).
      { x: 0, z: 26.6, height: 3.48, lift: 0, turn: 0 },
    ], true).then(() => callbacks.onGate?.()),
    placeModel('voxel flowerbed', new URL('./assets/club/voxel-flowerbed.glb', import.meta.url).href, flowerBedSpots)
      .then(() => callbacks.replaceFlowerBeds?.()),
    placeModel('bike rack', new URL('./assets/club/bike-rack.glb', import.meta.url).href, [
      { ...center(scenery.bike), height: 0.55 },
    ]),
  ])
  results.forEach((result) => {
    if (result.status === 'rejected' && !scene.isDisposed) console.warn('Club prop unavailable.', result.reason)
  })
  if (lanternMeshes.length) callbacks.onLanternMeshes?.(lanternMeshes)
}

// Shared loader for the Forma sunset-sailboat.glb (used in both plaza coastal waters and court horizon ocean).
export async function loadSunsetSailboats(scene: Scene, count: number, parent?: TransformNode) {
  const url = new URL('./assets/club/sunset-sailboat.glb', import.meta.url).href
  const asset = await LoadAssetContainerAsync(url, scene, { pluginExtension: '.glb' })
  if (scene.isDisposed) {
    asset.dispose()
    return []
  }
  const boats: TransformNode[] = []
  try {
    const source = asset.meshes[0]
    source.computeWorldMatrix(true)
    const { min, max } = source.getHierarchyBoundingVectors(true)
    const mid = min.add(max).scale(0.5)
    for (let i = 0; i < count; i++) {
      const anchor = new TransformNode(`sunset sailboat ${i + 1}`, scene)
      if (parent) anchor.parent = parent
      const offset = new TransformNode(`sunset sailboat offset ${i + 1}`, scene)
      offset.parent = anchor
      offset.position.set(-mid.x, -min.y, -mid.z)
      const entries = asset.instantiateModelsToScene((node) => `sunset sailboat ${i + 1} ${node}`, false)
      for (const node of entries.rootNodes) {
        node.parent = offset
        const children = node.getChildMeshes()
        boostLanternMaterials(children, 0)
        for (const mesh of children) mesh.isPickable = false
      }
      boats.push(anchor)
    }
  } catch (error) {
    asset.dispose()
    throw error
  }
  scene.onDisposeObservable.addOnce(() => asset.dispose())
  return boats
}
