import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { BlockAsset, BlockMount, RivalPartMount } from './blockPeople'
import { attachFlatTone } from './flatTone'
import { loadGlb } from './loadGlb'
import zinnia from './assets/court/people/soft/block-zinnia.glb?url&no-inline'
import kiki from './assets/court/people/soft/block-kiki.glb?url&no-inline'
import bruno from './assets/court/people/soft/block-bruno.glb?url&no-inline'
import orson from './assets/court/people/soft/block-orson.glb?url&no-inline'

const urls: Record<BlockAsset, string> = { zinnia, kiki, bruno, orson }

// The rivals' rackets are the Forma ones; their bodies are sculpted.
const rivalUrls = import.meta.glob<string>(['./assets/court/people/soft/*.glb', './assets/court/people/rivals/*-racket.glb'], {
  eager: true, import: 'default', query: '?url&no-inline',
})

export function loadBlockPerson(scene: Scene, { name, socket, fallback }: BlockMount, onLoaded: () => void) {
  return mountBlockModel(scene, name, urls[name], socket, [fallback], onLoaded)
}

export function loadRivalPart(scene: Scene, { name, socket, fallback }: RivalPartMount, onLoaded: () => void) {
  return mountBlockModel(scene, name, rivalUrls[`./assets/court/people/${name.endsWith('racket') ? 'rivals' : 'soft'}/${name}.glb`], socket, fallback, onLoaded)
}

async function mountBlockModel(scene: Scene, name: string, url: string, socket: TransformNode,
  fallback: readonly TransformNode[], onLoaded: () => void) {
  const lifetime = new AbortController()
  const disposal = scene.onDisposeObservable.addOnce(() => lifetime.abort())
  try {
    const asset = await loadGlb(scene, url, lifetime.signal)
    if (lifetime.signal.aborted) {
      asset.dispose()
      return
    }
    const model = new TransformNode(`block ${name} Forma`, scene)
    model.parent = socket
    model.setEnabled(false)
    try {
      asset.addAllToScene()
      for (const root of asset.rootNodes) root.parent = model
      const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
      if (!meshes.length) throw new Error('Missing block geometry')
      for (const mesh of meshes) {
        mesh.isPickable = false
        if (mesh.material && !name.endsWith('racket')) attachFlatTone(mesh.material, { figure: true })
      }
      await Promise.all(meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
      if (lifetime.signal.aborted) return
      for (const node of fallback) node.setEnabled(false)
      model.setEnabled(true)
      onLoaded()
    } catch (error) {
      model.dispose(true)
      asset.dispose()
      throw error
    }
  } finally {
    disposal.remove()
  }
}
