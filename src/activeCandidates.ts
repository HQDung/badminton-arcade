import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import type { ISmartArrayLike } from '@babylonjs/core/Misc/smartArray'

type CandidateFilter = {
  excluded: Set<AbstractMesh>
  list: AbstractMesh[]
  result: ISmartArrayLike<AbstractMesh>
  dirty: boolean
  seenCount: number
}

const filters = new WeakMap<Scene, CandidateFilter>()

/**
 * Installs an exclusion-based getActiveMeshCandidates provider on the scene.
 * Meshes NOT explicitly excluded are always returned (zero per-frame allocations).
 */
export function installCandidateFilter(scene: Scene) {
  if (filters.has(scene)) return
  const list: AbstractMesh[] = []
  const state: CandidateFilter = {
    excluded: new Set(),
    list,
    result: { data: list, length: 0 },
    dirty: true,
    seenCount: -1,
  }
  filters.set(scene, state)

  const onAdd = scene.onNewMeshAddedObservable.add(() => { state.dirty = true })
  const onRemove = scene.onMeshRemovedObservable.add((mesh) => {
    state.excluded.delete(mesh)
    state.dirty = true
  })
  scene.onDisposeObservable.addOnce(() => {
    scene.onNewMeshAddedObservable.remove(onAdd)
    scene.onMeshRemovedObservable.remove(onRemove)
    filters.delete(scene)
  })

  scene.getActiveMeshCandidates = () => {
    const meshes = scene.meshes
    if (state.dirty || state.seenCount !== meshes.length) {
      state.dirty = false
      state.seenCount = meshes.length
      let count = 0
      for (let i = 0; i < meshes.length; i++) {
        const mesh = meshes[i]
        if (!state.excluded.has(mesh)) state.list[count++] = mesh
      }
      state.list.length = count
      state.result.length = count
    }
    return state.result
  }
}

/** Excludes or restores a single mesh from active-mesh evaluation. No-op if no filter is installed. */
export function setMeshExcluded(scene: Scene, mesh: AbstractMesh, excluded: boolean) {
  const state = filters.get(scene)
  if (!state) return
  const had = state.excluded.has(mesh)
  if (had === excluded) return
  if (excluded) state.excluded.add(mesh)
  else state.excluded.delete(mesh)
  state.dirty = true
}

/** Excludes or restores a list of meshes from active-mesh evaluation. */
export function setMeshesExcluded(scene: Scene, meshes: readonly AbstractMesh[], excluded: boolean) {
  const state = filters.get(scene)
  if (!state) return
  let changed = false
  for (let i = 0; i < meshes.length; i++) {
    const mesh = meshes[i]
    const had = state.excluded.has(mesh)
    if (had === excluded) continue
    if (excluded) state.excluded.add(mesh)
    else state.excluded.delete(mesh)
    changed = true
  }
  if (changed) state.dirty = true
}
