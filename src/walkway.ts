import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type { Scene } from '@babylonjs/core/scene'
import { gymSign } from './gym'
import type { makeGeometry } from './geometry'
import { scenery, wallZ, doorHalf, type Rect } from './walkmap'

// Everything outside the foyer plus the foyer furniture. Built only when the player first picks "Đi dạo".
export function buildWalkway(scene: Scene, geometry: ReturnType<typeof makeGeometry>) {
  const { box, paint } = geometry
  const solid = paint('walkway solid', '#ffffff')
  const glow = paint('walkway glow', '#ffffff', 1)
  const fillers: Mesh[] = []
  const lamps: Mesh[] = []

  function tint(mesh: Mesh, hex: string) {
    const { r, g, b } = Color3.FromHexString(hex)
    const colors = new Float32Array(mesh.getTotalVertices() * 4)
    for (let i = 0; i < colors.length; i += 4) colors.set([r, g, b, 1], i)
    mesh.setVerticesData(VertexBuffer.ColorKind, colors)
    return mesh
  }
  const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, into = fillers) => {
    into.push(tint(box('walkway block', x, y, z, w, h, d, solid), hex))
  }
  const centre = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, hx: (r.x1 - r.x0) / 2, hz: (r.z1 - r.z0) / 2 })

  // Facade with the door; the leaves stand open inside the foyer.
  const wall = '#2c4555'
  for (const side of [-1, 1]) {
    const width = 9.53 - doorHalf
    block(wall, side * (doorHalf + width / 2), 4.35, wallZ, width, 8.7, 0.3)
    block('#3a6571', side * (doorHalf + width / 2), 2.7, wallZ + 0.16, width, 0.18, 0.03)
    block('#3a6571', side * (doorHalf + width / 2), 2.7, wallZ - 0.16, width, 0.18, 0.03)
    block('#192c3a', side * 1.36, 1.35, wallZ, 0.12, 2.7, 0.42)
    block('#8fb6b8', side * 1.28, 1.3, 18.5, 0.06, 2.6, 1.3)
  }
  block(wall, 0, 5.7, wallZ, doorHalf * 2, 6, 0.3)
  block('#f0d27a', 0, 2.64, wallZ, doorHalf * 2, 0.07, 0.12, lamps)
  const sign = gymSign(scene, geometry, 'CLB Cầu lông Khu phố', '#d3f65a', 0, 4.4, wallZ + 0.2, 5.2, 1.3)

  // Canopy, forecourt, boundary and street furniture.
  block('#34505c', 0, 3.4, 21.65, 10.4, 0.16, 4.3)
  block('#f2e3a0', 0, 3.3, 21.65, 6, 0.04, 0.14, lamps)
  for (const post of scenery.posts) {
    const { x, z } = centre(post)
    block('#192c3a', x, 1.7, z, 0.4, 3.4, 0.4)
  }
  block('#44565d', 0, -0.12, 29.8, 28, 0.2, 20.6)
  block('#6b7f86', 0, -0.012, 25.8, 3.2, 0.02, 12.6)
  block('#2a3d49', 0, 1.3, 37.2, 26.8, 2.6, 0.4)
  for (const side of [-1, 1]) {
    block('#2a3d49', side * 13.2, 1.3, 28.45, 0.4, 2.6, 17.9)
    block('#2f6b4a', side * 6.4, 0.45, 32.4, 9.2, 0.9, 0.6)
    block('#2c6244', side * 12.5, 0.5, 26, 0.8, 1, 11)
  }
  for (const lamp of scenery.lamps) {
    const { x, z } = centre(lamp)
    block('#192c3a', x, 1.5, z, 0.12, 3, 0.12)
    block('#fff1b8', x, 3.05, z, 0.5, 0.1, 0.5, lamps)
  }

  // Foyer furniture.
  for (const column of scenery.columns) {
    const { x, z } = centre(column)
    block(wall, x, 4.3, z, 0.52, 8.6, 0.52)
    block('#192c3a', x, 0.25, z, 0.62, 0.5, 0.62)
    block('#9bbd45', x, 1.15, z, 0.56, 0.14, 0.56)
  }
  for (const bench of scenery.benches) {
    const { x, z, hx, hz } = centre(bench)
    block('#526a76', x, 0.42, z, hx * 2, 0.1, hz * 2)
    block('#526a76', x, 0.7, z + hz - 0.04, hx * 2, 0.45, 0.08)
    for (const end of [-1, 1]) block('#192c3a', x + end * (hx - 0.15), 0.18, z, 0.1, 0.36, hz * 2 - 0.08)
  }
  for (const chair of scenery.chairs) {
    const { x, z } = centre(chair)
    block('#192c3a', x, 0.2, z, 0.12, 0.4, 0.12)
    block('#6aa6b0', x, 0.43, z, 0.5, 0.07, 0.5)
  }

  const merge = (parts: Mesh[], material: Mesh['material']) => {
    const mesh = Mesh.MergeMeshes(parts, true)!
    mesh.material = material
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
  const rendered: Mesh[] = [merge(fillers, solid), merge(lamps, glow), sign]
  const lite: Mesh[] = []

  // Three tree shapes, each one mesh drawn once for all its instances.
  function shape(name: string, parts: [Mesh, string][]) {
    for (const [mesh, hex] of parts) tint(mesh, hex)
    const mesh = Mesh.MergeMeshes(parts.map(([part]) => part), true)!
    mesh.name = name
    mesh.material = solid
    mesh.isPickable = false
    return mesh
  }
  const sphere = (w: number, h: number, y: number) => {
    const mesh = CreateSphere('crown', { diameterX: w, diameterY: h, diameterZ: w, segments: 8 }, scene)
    mesh.position.y = y
    return mesh
  }
  const cone = (bottom: number, top: number, h: number, y: number, name = 'cone') => {
    const mesh = CreateCylinder(name, { diameterBottom: bottom, diameterTop: top, height: h, tessellation: 8 }, scene)
    mesh.position.y = y
    return mesh
  }
  const shapes = {
    round: shape('round tree', [[cone(0.3, 0.24, 1.4, 0.7), '#6b4a32'], [sphere(2.3, 2, 2.2), '#3e8a55'], [sphere(1.5, 1.3, 3.1), '#4aa062']]),
    conifer: shape('conifer', [[cone(0.24, 0.2, 0.8, 0.4), '#5c4130'], [cone(2, 0.2, 1.6, 1.6), '#2f6b4a'],
      [cone(1.5, 0.1, 1.4, 2.5), '#2f7a55'], [cone(1, 0, 1.3, 3.3), '#38875c']]),
    slender: shape('slender tree', [[cone(0.26, 0.2, 0.6, 0.3), '#5c4130'], [sphere(1.1, 4.4, 2.7), '#3b7a4a']]),
  }
  const place = (mesh: Mesh, items: { x: number; z: number; scale: number[]; turn?: number }[], ground = false) => {
    const data = new Float32Array(items.length * 16)
    items.forEach(({ x, z, scale, turn = 0 }, i) => {
      const m = Matrix.Scaling(scale[0], scale[1], scale[2]).multiply(Matrix.RotationY(turn))
      m.setTranslationFromFloats(x, ground ? 0.012 : 0, z)
      m.copyToArray(data, i * 16)
    })
    mesh.thinInstanceSetBuffer('matrix', data, 16, true)
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isPickable = false
    return mesh
  }
  for (const kind of ['round', 'conifer', 'slender'] as const) {
    const trees = scenery.trees.filter((tree) => tree.kind === kind).map((tree, i) => ({
      x: tree.x, z: tree.z, scale: [tree.size, tree.size * (0.92 + (i % 3) * 0.06), tree.size], turn: i * 1.7 }))
    lite.push(place(shapes[kind], trees))
  }

  function radial(name: string, rgb: string, alpha: number) {
    const texture = new DynamicTexture(name, { width: 64, height: 64 }, scene, true)
    const ctx = texture.getContext()
    const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31)
    gradient.addColorStop(0, `rgba(${rgb},${alpha})`)
    gradient.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    texture.hasAlpha = true
    texture.update()
    return texture
  }
  const quad = (name: string, texture: DynamicTexture, additive: boolean) => {
    const mesh = CreateGround(name, { width: 2, height: 2 }, scene)
    const material = paint(name, '#000000')
    material.backFaceCulling = false
    material.disableDepthWrite = true
    if (additive) {
      material.disableLighting = true
      material.emissiveTexture = texture
      material.opacityTexture = texture
      material.alphaMode = Constants.ALPHA_ADD
    } else {
      material.diffuseTexture = texture
      material.useAlphaFromDiffuseTexture = true
    }
    mesh.material = material
    return mesh
  }
  // Blob shadows under every standing object; one mesh, one draw.
  const blobs: { x: number; z: number; scale: number[] }[] = []
  const radius = { round: 1.2, conifer: 1, slender: 0.65 }
  for (const tree of scenery.trees.slice(0, 10)) blobs.push({ x: tree.x, z: tree.z, scale: Array(3).fill(radius[tree.kind] * tree.size) })
  for (const rect of [...scenery.benches, ...scenery.chairs]) {
    const { x, z, hx, hz } = centre(rect)
    blobs.push({ x, z, scale: [hx + 0.35, 1, hz + 0.35] })
  }
  for (const rect of [...scenery.columns, ...scenery.lamps, ...scenery.posts]) {
    const { x, z } = centre(rect)
    blobs.push({ x, z, scale: [0.6, 1, 0.6] })
  }
  lite.push(place(quad('blob shadows', radial('blob shadow', '0,0,0', 0.42), false), blobs, true))
  // Warm light spilling from the door, the canopy and the lamps.
  const pools = [{ x: 0, z: 20.6, scale: [2.4, 1, 3.3] }, { x: 0, z: 17.4, scale: [2.6, 1, 2.2] },
    ...scenery.lamps.map((lamp) => ({ x: centre(lamp).x, z: centre(lamp).z, scale: [2.6, 1, 2.6] }))]
  lite.push(place(quad('light pools', radial('light pool', '255,214,138', 0.32), true), pools, true))

  let enabled = false
  let reduced = false
  function apply() {
    for (const mesh of rendered) mesh.setEnabled(enabled)
    for (const mesh of lite) mesh.setEnabled(enabled && !reduced)
  }
  apply()
  return {
    setEnabled(on: boolean) {
      enabled = on
      apply()
    },
    setLite(on: boolean) {
      reduced = on
      apply()
    },
  }
}
