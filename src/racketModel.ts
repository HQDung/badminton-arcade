import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import url from './assets/court/zinnia-racket.glb?url&no-inline'
import { materials } from './assets/court/zinnia-racket.json'
import { color } from './geometry'
import { loadGlb } from './loadGlb'
import { faceFromGrip, megaRacketFace } from './stroke'

async function prepareRacket(scene: Scene, grip: TransformNode, forma: boolean, signal: AbortSignal) {
  const asset = await loadGlb(scene, forma ? url : `${import.meta.env.BASE_URL}assets/racket.glb.gz`, signal)
  if (scene.isDisposed || signal.aborted) {
    asset.dispose()
    return
  }

  const model = new TransformNode(forma ? 'Zinnia racket Forma' : 'Zinnia racket legacy', scene)
  model.parent = grip
  if (!forma) model.scaling.set(1.48, megaRacketFace[1] / faceFromGrip[1], 1)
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
    if (Vector3.Distance(localFace, Vector3.FromArray(megaRacketFace)) > 0.00001) {
      throw new Error('Racket face does not match stroke contact')
    }

    let recolor: ((hex?: string) => void) | undefined
    let setReadyGlow: ((ready: boolean) => void) | undefined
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
      const frame = asset.materials.find(material => material.name === 'racket sea glass')
      if (frame instanceof PBRMaterial) frame.roughness = 0.25
      const strings = asset.materials.find(material => material.name === 'racket ivory strings')
      if (strings instanceof PBRMaterial) strings.albedoColor.scaleToRef(0.31, strings.emissiveColor)
      if (frame instanceof PBRMaterial) setReadyGlow = (ready) => {
        if (ready) frame.emissiveColor.set(0.72, 0.35, 0.06)
        else frame.albedoColor.scaleToRef(0.15, frame.emissiveColor)
      }
    }
    for (const mesh of meshes) mesh.isPickable = false
    await Promise.all(meshes.map(mesh => mesh.material?.forceCompilationAsync(mesh)))
    if (scene.isDisposed || signal.aborted) {
      dispose()
      return
    }
    return { model, recolor, setReadyGlow, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

export async function loadRacket(
  scene: Scene, mount: TransformNode,
  onLoaded: (recolor?: (hex?: string) => void, setReadyGlow?: (ready: boolean) => void) => void,
  useLegacy = false,
) {
  const lifetime = new AbortController()
  let active: Awaited<ReturnType<typeof prepareRacket>>
  let fallback: Promise<void> | undefined
  let formaReady = false

  function equip(racket: NonNullable<typeof active>) {
    const previous = active
    racket.model.setEnabled(true)
    active = racket
    previous?.dispose()
    onLoaded(racket.recolor, racket.setReadyGlow)
  }

  function loadFallback() {
    fallback ??= prepareRacket(scene, mount, false, lifetime.signal).then((racket) => {
      if (!racket) return
      if (formaReady || lifetime.signal.aborted) racket.dispose()
      else equip(racket)
    }).catch((error) => {
      if (!lifetime.signal.aborted) console.warn('Legacy racket unavailable.', error)
    })
    return fallback
  }

  const timer = useLegacy ? setTimeout(() => { void loadFallback() }, 350) : undefined
  scene.onDisposeObservable.addOnce(() => {
    clearTimeout(timer)
    lifetime.abort()
    active?.dispose()
  })
  try {
    const racket = await prepareRacket(scene, mount, true, lifetime.signal)
    if (racket) {
      formaReady = true
      equip(racket)
    }
  } catch (error) {
    if (useLegacy) await loadFallback()
    throw error
  } finally {
    clearTimeout(timer)
  }
}
