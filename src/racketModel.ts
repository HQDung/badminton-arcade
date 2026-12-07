import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { makeAthlete } from './athlete'
import url from './assets/court/zinnia-racket.glb?url&no-inline'
import { materials } from './assets/court/zinnia-racket.json'
import { color } from './geometry'
import { loadGlb } from './loadGlb'
import { faceFromGrip } from './stroke'

async function prepareRacket(scene: Scene, grip: TransformNode, forma: boolean, signal: AbortSignal) {
  const asset = await loadGlb(scene, forma ? url : `${import.meta.env.BASE_URL}assets/racket.glb.gz`, signal)
  if (scene.isDisposed || signal.aborted) {
    asset.dispose()
    return
  }

  const model = new TransformNode(forma ? 'Zinnia racket Forma' : 'Zinnia racket legacy', scene)
  model.parent = grip
  model.setEnabled(false)
  const dispose = () => {
    model.dispose(true)
    asset.dispose()
  }

  try {
    const meshes = asset.meshes.filter(mesh => mesh.getTotalVertices() > 0)
    const face = [...asset.transformNodes, ...asset.meshes].find(node => node.name === 'face')
    if (!face || meshes.length === 0) throw new Error('Racket geometry or face missing')

    asset.addAllToScene()
    for (const root of asset.rootNodes) root.parent = model
    face.computeWorldMatrix(true)
    const inverseGrip = grip.computeWorldMatrix(true).clone().invert()
    const localFace = Vector3.TransformCoordinates(face.getAbsolutePosition(), inverseGrip)
    if (Vector3.Distance(localFace, Vector3.FromArray(faceFromGrip)) > 0.00001) {
      throw new Error('Racket face does not match stroke contact')
    }

    let recolor: ((hex?: string) => void) | undefined
    if (forma) {
      const gripMaterial = asset.materials.find(material => material.name === 'racket plum grip')
      const settings = materials.find(material => material.name === gripMaterial?.name)
      if (!(gripMaterial instanceof PBRMaterial) || !settings) throw new Error('Racket grip material missing')
      recolor = (hex) => {
        gripMaterial.albedoColor.copyFrom(hex ? color(hex) : gripMaterial.albedoColor.set(
          settings.color[0], settings.color[1], settings.color[2],
        ))
        gripMaterial.albedoColor.scaleToRef(0.1, gripMaterial.emissiveColor)
      }
      for (const material of asset.materials) {
        if (material instanceof PBRMaterial) material.albedoColor.scaleToRef(0.15, material.emissiveColor)
      }
    }
    for (const mesh of meshes) mesh.isPickable = false
    await Promise.all(meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
    if (scene.isDisposed || signal.aborted) {
      dispose()
      return
    }
    return { model, recolor, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

export async function loadCourtRacket(
  scene: Scene, athlete: Pick<ReturnType<typeof makeAthlete>, 'racketMount' | 'replaceRacket'>, onLoaded: () => void,
) {
  const lifetime = new AbortController()
  let active: Awaited<ReturnType<typeof prepareRacket>>
  let fallback: Promise<void> | undefined
  let formaReady = false

  function equip(racket: NonNullable<typeof active>) {
    const previous = active
    athlete.replaceRacket(racket.recolor)
    racket.model.setEnabled(true)
    active = racket
    previous?.dispose()
    onLoaded()
  }

  function loadFallback() {
    fallback ??= prepareRacket(scene, athlete.racketMount, false, lifetime.signal).then((racket) => {
      if (!racket) return
      if (formaReady || lifetime.signal.aborted) racket.dispose()
      else equip(racket)
    }).catch((error) => {
      if (!lifetime.signal.aborted) console.warn('Legacy racket unavailable.', error)
    })
    return fallback
  }

  const timer = setTimeout(() => { void loadFallback() }, 350)
  scene.onDisposeObservable.addOnce(() => {
    clearTimeout(timer)
    lifetime.abort()
    active?.dispose()
  })
  try {
    const racket = await prepareRacket(scene, athlete.racketMount, true, lifetime.signal)
    if (racket) {
      formaReady = true
      equip(racket)
    }
  } catch (error) {
    await loadFallback()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
