import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { concertAudience, concertBridge, concertStageAnchor, concertStageLot } from '../layout'
import { potatoRainSeconds, updatePotatoRain } from './extras.hot'
import type { makeGeometry } from '../../../geometry'

export function makeConcertExtras(scene: Scene, parent: TransformNode, geometry: ReturnType<typeof makeGeometry>) {
  if (typeof document === 'undefined') return
  function ink(name: string, width: number, height: number) {
    const texture = new DynamicTexture(name, { width, height }, scene, false)
    texture.hasAlpha = true
    const material = geometry.paint(name, '#000000')
    material.disableLighting = true
    material.backFaceCulling = false
    material.emissiveTexture = texture
    material.opacityTexture = texture
    return { texture, material, ctx: texture.getContext() as CanvasRenderingContext2D }
  }

  const potatoZ = concertAudience[34]!.z
  const potato = ink('concert potato paper', 64, 64)
  const ctx = potato.ctx
  ctx.fillStyle = '#e7ac61'
  ctx.beginPath()
  ctx.moveTo(11, 44)
  ctx.bezierCurveTo(0, 29, 19, 10, 37, 8)
  ctx.bezierCurveTo(62, 3, 67, 40, 45, 52)
  ctx.bezierCurveTo(29, 61, 17, 56, 11, 44)
  ctx.fill()
  ctx.fillStyle = '#9b5935'
  for (const [x, y] of [[20, 32], [39, 19], [42, 41], [27, 48]]) {
    ctx.beginPath()
    ctx.ellipse(x!, y!, 2.5, 1.7, -0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  potato.texture.update()
  const pieces = Array.from({ length: 12 }, (_, index) => {
    const piece = CreatePlane('concert potato confetti', { size: 0.29 + index % 3 * 0.04 }, scene)
    piece.parent = parent
    piece.material = potato.material
    piece.isPickable = false
    piece.setEnabled(false)
    return piece
  })

  let raining = false
  function hide() {
    if (raining) updatePotatoRain(pieces, -1, 0, 0)
    raining = false
  }
  const decorMeshes: Mesh[] = []
  const poleMat = geometry.paint('concert decor pole', '#2c3040')
  const bulbMats = ['#ffd166', '#ff7eb6', '#56f0d8'].map((hex, idx) => {
    const mat = geometry.paint(`concert decor bulb ${idx}`, hex)
    mat.emissiveColor = mat.diffuseColor.scale(0.9)
    return mat
  })
  const addPost = (name: string, x: number, z: number, height: number, bulbIdx: number) => {
    const post = CreateCylinder(name, { diameter: 0.14, height, tessellation: 8 }, scene)
    post.position.set(x, height / 2, z)
    post.material = poleMat
    post.parent = parent
    post.isPickable = false
    const bulb = CreateSphere(`${name} bulb`, { diameter: 0.34, segments: 6 }, scene)
    bulb.position.set(x, height + 0.14, z)
    bulb.material = bulbMats[bulbIdx % bulbMats.length]!
    bulb.parent = parent
    bulb.isPickable = false
    decorMeshes.push(post, bulb)
  }
  const archZ = concertBridge.z1 - 0.1
  addPost('concert arch left', concertBridge.x0 - 0.12, archZ, 3.25, 0)
  addPost('concert arch right', concertBridge.x1 + 0.12, archZ, 3.25, 1)
  const archBar = CreateCylinder('concert arch bar', { diameter: 0.08, height: concertBridge.x1 - concertBridge.x0 + 0.36, tessellation: 8 }, scene)
  archBar.rotation.z = Math.PI / 2
  archBar.position.set((concertBridge.x0 + concertBridge.x1) / 2, 3.15, archZ)
  archBar.material = poleMat
  archBar.parent = parent
  archBar.isPickable = false
  decorMeshes.push(archBar)
  for (let i = 0; i < 5; i++) {
    const t = (i + 1) / 6
    const bulb = CreateSphere(`concert arch bulb ${i}`, { diameter: 0.22, segments: 6 }, scene)
    bulb.position.set(concertBridge.x0 + (concertBridge.x1 - concertBridge.x0) * t, 3.03, archZ)
    bulb.material = bulbMats[i % bulbMats.length]!
    bulb.parent = parent
    bulb.isPickable = false
    decorMeshes.push(bulb)
  }
  const edgeZs = [48.2, 53.5, 58.8]
  edgeZs.forEach((z, idx) => {
    addPost(`concert edge L ${idx}`, concertStageLot.x0 + 0.55, z, 1.65, idx)
    addPost(`concert edge R ${idx}`, concertStageLot.x1 - 0.55, z, 1.65, idx + 1)
  })

  return {
    hide,
    update(now: number, near: boolean, reduced: boolean) {
      if (!near) {
        hide()
        return
      }
      const seconds = reduced ? -1 : potatoRainSeconds(now)
      if (seconds >= 0 || raining) updatePotatoRain(pieces, seconds, concertStageAnchor.x, potatoZ)
      raining = seconds >= 0
    },
    dispose() {
      for (const piece of pieces) piece.dispose()
      for (const mesh of decorMeshes) mesh.dispose()
      potato.material.dispose(false, true)
    },
  }
}
