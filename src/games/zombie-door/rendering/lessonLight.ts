// The light of the lesson, in the world itself: the night closes in, and a lamp from above falls on
// the walker and another on what they are to go to. Whoever the step is about is drawn after the
// dark, in the full light they always have; nothing about their own look changes.
import { Constants } from '@babylonjs/core/Engines/constants'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { GuardArt } from './guardArt.hot'
import type { Lamp, LessonLight } from './lessonLight.hot'
import type { Geometry } from './stageKit'

/** The dark lies over everything of the first group; people, signs and lamps come in the one after it. */
const darkGroup = 1, litGroup = 2
/** What stays in the dark with the house: the marks of places nobody asks about yet, and the wide circles that would outshine the lamps. */
const scenery = ['keep', 'keep hit', 'beacon', 'beacon hit', 'dome', 'dome hit', 'motes', 'zone', 'free', 'taken'] as const

export function makeLessonLight(scene: Scene, geometry: Geometry, root: TransformNode, art: GuardArt) {
  const glowing = (name: string, hex: string, positions: number[], alphas: number[], indices: number[]) => {
    const paint = geometry.paint(name, hex, 1), mesh = geometry.shaped(name, 0, 0, 0, { positions, indices, uvs: [], normals: alphas.flatMap(() => [0, 1, 0]) }, paint)
    mesh.setVerticesData('color', alphas.flatMap((a) => [1, 1, 1, a]))
    mesh.hasVertexAlpha = true
    mesh.isPickable = false
    mesh.alwaysSelectAsActiveMesh = true
    paint.disableLighting = true
    paint.backFaceCulling = false
    paint.disableDepthWrite = true
    paint.fogEnabled = false
    mesh.parent = root
    mesh.renderingGroupId = litGroup
    mesh.setEnabled(false)
    return { mesh, paint }
  }
  // Rings of points one over or round the other: metres out, metres up, how bright.
  const rings = (rows: readonly (readonly [number, number, number])[], sides = 40) => {
    const positions: number[] = [], alphas: number[] = [], indices: number[] = []
    rows.forEach(([far, up, bright], k) => {
      for (let i = 0; i <= sides; i++) {
        const a = i / sides * Math.PI * 2, at = k * (sides + 1) + i
        positions.push(Math.cos(a) * far, up, Math.sin(a) * far)
        alphas.push(bright)
        if (k && i < sides) indices.push(at, at + 1, at - sides - 1, at + 1, at - sides, at - sides - 1)
      }
    })
    return [positions, alphas, indices] as const
  }
  const lamp = (name: string, hex: string): Lamp => {
    const pool = glowing(`lesson pool ${name}`, hex, ...rings([[0, 0, 0.46], [0.8, 0, 0.42], [1.25, 0, 0.27], [1.7, 0, 0]]))
    const beam = glowing(`lesson beam ${name}`, hex, ...rings([[1.35, 0, 0.12], [1.02, 2.6, 0.1], [0.5, 6.6, 0]]))
    // Light is hidden by nothing, not by a gate that has turned see-through either; the pool lies under whoever stands in it.
    for (const { paint } of [pool, beam]) {
      paint.alphaMode = Constants.ALPHA_ADD
      paint.depthFunction = Constants.ALWAYS
    }
    pool.mesh.renderingGroupId = darkGroup
    pool.mesh.alphaIndex = 1
    return { pool: pool.mesh, beam: beam.mesh, x: 0, z: 0 }
  }
  const dark = glowing('lesson dark', '#0b1226', [-9, -9, 0, 9, -9, 0, 9, 9, 0, -9, 9, 0], [1, 1, 1, 1], [0, 1, 2, 0, 2, 3])
  dark.mesh.renderingGroupId = darkGroup
  dark.mesh.alphaIndex = 0
  dark.paint.depthFunction = Constants.ALWAYS
  dark.mesh.position.z = -1
  // Whatever stands before somebody still hides them.
  for (const group of [darkGroup, litGroup]) scene.setRenderingAutoClearDepthStencil(group, false)
  const walkers = new Set<AbstractMesh>()
  const light: LessonLight = {
    dark: dark.mesh, me: lamp('warm', '#ffe2a0'), ring: lamp('green', '#b4f58c'), foe: lamp('foe', '#ffc98f'), share: 0,
    lift(up, walker) {
      const group = up ? litGroup : 0
      if (up) for (const mesh of walker.getChildMeshes()) if (!/shadow|contact/.test(mesh.name)) walkers.add(mesh)
      for (const mesh of walkers) mesh.renderingGroupId = group
      for (const { mesh } of art.all) if (!scenery.some((name) => art[name].mesh === mesh)) mesh.renderingGroupId = group
      if (!up) walkers.clear()
      dark.mesh.parent = up ? scene.activeCamera : root
    },
  }
  return light
}
