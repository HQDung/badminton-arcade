import { Constants } from '@babylonjs/core/Engines/constants'
import { Material } from '@babylonjs/core/Materials/material'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { concertAudience, concertBridge, concertStageAnchor, concertStageLot } from '../layout'
import { nextCheer, potatoRainSeconds, updatePotatoRain } from './extras.hot'
import type { makeGeometry } from '../../../geometry'
import { copyFor } from '../../../i18n'

export const concertCheerStencil = 1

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

  const cheer = ink('concert cheer', 512, 128)
  // Upload the blank texture before scene readiness waits for the first line.
  cheer.texture.update()
  // Draw the lettering and cloth-colored panel in the depth-tested cutout
  // pass so the stage's translucent effects cannot mask the speech.
  cheer.material.opacityTexture = null
  cheer.material.diffuseTexture = cheer.texture
  cheer.material.useAlphaFromDiffuseTexture = true
  cheer.material.transparencyMode = Material.MATERIAL_ALPHATEST
  const stencil = cheer.material.stencil
  stencil.enabled = true
  stencil.mask = concertCheerStencil
  stencil.funcRef = concertCheerStencil
  stencil.opStencilDepthPass = Constants.REPLACE
  stencil.backOpStencilDepthPass = Constants.REPLACE
  const bubble = CreatePlane('concert cheer bubble', { width: 2.25, height: 0.5625 }, scene)
  bubble.parent = parent
  bubble.material = cheer.material
  bubble.billboardMode = Mesh.BILLBOARDMODE_ALL
  bubble.isPickable = false
  bubble.setEnabled(false)
  // Use wing seats that leave the middle aisle and the stage clear.
  const fans = [...concertAudience.slice(34, 40), ...concertAudience.slice(26, 30)]
  const portraitFans = [...fans, ...concertAudience.slice(0, 6), ...concertAudience.slice(16, 22), ...concertAudience.slice(32, 34)]
  const identity = Matrix.IdentityReadOnly
  const viewport = new Viewport(0, 0, 1, 1)
  const right = new Vector3()
  const up = new Vector3()
  const corner = new Vector3()
  const projected = new Vector3()
  const sightline = new Ray(new Vector3(), new Vector3())
  function blocksCheer(mesh: AbstractMesh) {
    if (mesh === bubble || !mesh.isEnabled() || !mesh.isVisible || mesh.visibility <= 0 || !mesh.material) return false
    // Reject distant geometry in world space before Babylon transforms the ray
    // into mesh space. A candidate that survives still gets an exact depth test.
    const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox
    if (maximumWorld.x < Math.min(sightline.origin.x, corner.x) || minimumWorld.x > Math.max(sightline.origin.x, corner.x)
      || maximumWorld.y < Math.min(sightline.origin.y, corner.y) || minimumWorld.y > Math.max(sightline.origin.y, corner.y)
      || maximumWorld.z < Math.min(sightline.origin.z, corner.z) || minimumWorld.z > Math.max(sightline.origin.z, corner.z)) return false
    return sightline.intersectsBoxMinMax(minimumWorld, maximumWorld) && !mesh.material.needAlphaBlendingForMesh(mesh)
  }

  function fitsView() {
    const camera = scene.activeCamera
    if (!camera) return false
    const world = camera.getWorldMatrix()
    Vector3.TransformNormalToRef(Vector3.RightReadOnly, world, right).scaleInPlace(1.125)
    Vector3.TransformNormalToRef(Vector3.UpReadOnly, world, up).scaleInPlace(0.28125)
    for (let i = 0; i < 4; i++) {
      const h = i & 1 ? 1 : -1
      const v = i & 2 ? 1 : -1
      const p = bubble.position
      corner.set(p.x + h * right.x + v * up.x, p.y + h * right.y + v * up.y, p.z + h * right.z + v * up.z)
      Vector3.ProjectToRef(corner, identity, scene.getTransformMatrix(), viewport, projected)
      if (projected.x < 0.035 || projected.x > 0.965 || projected.y < 0.15 || projected.y > 0.82
        || projected.z < 0 || projected.z > 1) return false
    }
    // Check the text panel at the speaker before showing a line. Frustum
    // margins alone cannot detect a railing, prop or fan in front of it.
    sightline.origin.copyFrom(camera.globalPosition)
    for (let column = -1; column <= 1; column++) {
      for (let row = 0; row <= 1; row++) {
        const p = bubble.position
        const h = column * 0.86
        const v = row * 0.76
        corner.set(p.x + h * right.x + v * up.x, p.y + h * right.y + v * up.y, p.z + h * right.z + v * up.z)
        corner.subtractToRef(sightline.origin, sightline.direction)
        sightline.length = sightline.direction.length()
        sightline.direction.normalize()
        if (scene.pickWithRay(sightline, blocksCheer, true)?.hit) return false
      }
    }
    return true
  }

  function placeCheer() {
    const camera = scene.activeCamera
    if (!camera) return false
    const portrait = scene.getEngine().getAspectRatio(camera) < 1
    const candidates = portrait ? portraitFans : fans
    let nearest = Infinity
    let selected = -1
    let selectedX = 0
    for (let i = 0; i < candidates.length; i++) {
      const fan = candidates[i]!
      const distance = Math.hypot(fan.x - camera.globalPosition.x, fan.z - camera.globalPosition.z)
      if (distance >= nearest) continue
      // Front-row fans can speak slightly inward into the open aisle on portrait screens.
      const shift = portrait && fan.z < concertAudience[32]!.z ? 2.05 : 0
      const x = fan.x - Math.sign(fan.x - concertStageAnchor.x) * shift
      bubble.position.set(x, 1.38 * fan.scale + 1.18, fan.z)
      if (!fitsView()) continue
      nearest = distance
      selected = i
      selectedX = x
    }
    if (selected < 0) return false
    const fan = candidates[selected]!
    bubble.position.set(selectedX, 1.38 * fan.scale + 1.18, fan.z)
    return true
  }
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

  let previous = -1
  let next = -1
  let until = 0
  let raining = false
  function hide() {
    bubble.setEnabled(false)
    next = -1
    until = 0
    if (raining) updatePotatoRain(pieces, -1, 0, 0)
    raining = false
  }
  function draw(text: string) {
    const ctx = cheer.ctx
    ctx.clearRect(0, 0, 512, 128)
    ctx.fillStyle = '#fff4df'
    ctx.beginPath()
    ctx.roundRect(4, 4, 504, 98, 38)
    ctx.moveTo(232, 94)
    ctx.lineTo(256, 125)
    ctx.lineTo(280, 94)
    ctx.fill()
    ctx.font = 'bold 60px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#412934'
    ctx.fillText(text, 256, 53, 465)
    cheer.texture.update()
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
      if (next < 0) next = now + 1200
      if (now >= next && !placeCheer()) next = now + 400
      if (now >= next) {
        const lines = copyFor[document.documentElement.lang === 'vi' ? 'vi' : 'en'].concertCheers
        previous = nextCheer(previous, lines.length, Math.random())
        draw(lines[previous]!)
        until = now + 2200
        next = until + 3600 + Math.random() * 2400
      }
      bubble.setEnabled(now < until && until < next)
      const seconds = reduced ? -1 : potatoRainSeconds(now)
      if (seconds >= 0 || raining) updatePotatoRain(pieces, seconds, concertStageAnchor.x, fans[0]!.z)
      raining = seconds >= 0
    },
    dispose() {
      bubble.dispose()
      for (const piece of pieces) piece.dispose()
      for (const mesh of decorMeshes) mesh.dispose()
      cheer.material.dispose(false, true)
      potato.material.dispose(false, true)
    },
  }
}
