// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Material } from '@babylonjs/core/Materials/material'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { concertAudience } from '../layout'
import { makeConcertExtras } from './extras'
import { makeGeometry } from '../../../geometry'

it('uploads the cheer texture on creation, before the first scene update', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const uploads = vi.spyOn(DynamicTexture.prototype, 'update')
  const canvas = vi.spyOn(DynamicTexture.prototype, 'getContext').mockReturnValue({
    beginPath() {}, moveTo() {}, bezierCurveTo() {}, ellipse() {}, fill() {},
  } as unknown as ReturnType<DynamicTexture['getContext']>)
  try {
    const extras = makeConcertExtras(scene, new TransformNode('audience', scene), makeGeometry(scene))
    const bubble = scene.getMeshByName('concert cheer bubble')
    expect(bubble?.isEnabled()).toBe(false)
    expect(bubble?.material?.transparencyMode).toBe(Material.MATERIAL_ALPHATEST)
    expect(bubble?.material?.disableDepthWrite).toBe(false)
    expect(bubble?.material?.stencil.enabled).toBe(true)
    expect(bubble?.material?.stencil.mask).toBe(1)
    expect(uploads.mock.contexts.map(texture => (texture as DynamicTexture).name))
      .toContain('concert cheer')
    extras?.dispose()
  } finally {
    canvas.mockRestore()
    uploads.mockRestore()
    scene.dispose()
    engine.dispose()
  }
})

it('keeps close obstructions in the cheer sightline test and skips meshes beyond the fan', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const canvas = vi.spyOn(DynamicTexture.prototype, 'getContext').mockReturnValue({
    beginPath() {}, moveTo() {}, bezierCurveTo() {}, ellipse() {}, fill() {},
    clearRect() {}, roundRect() {}, lineTo() {}, fillText() {},
  } as unknown as ReturnType<DynamicTexture['getContext']>)
  try {
    const fan = concertAudience[34]!
    const height = 1.38 * fan.scale + 1.18
    const camera = new FreeCamera('viewer', new Vector3(fan.x, height, fan.z - 8), scene)
    camera.setTarget(new Vector3(fan.x, height, fan.z))
    const geometry = makeGeometry(scene)
    const wall = CreateBox('wall', { width: 20, height: 10, depth: 1 }, scene)
    wall.position.set(fan.x, height, fan.z - 2)
    wall.isPickable = false
    wall.material = geometry.paint('wall', '#303030')
    const distant = wall.clone('distant')!
    distant.position.z = fan.z + 30
    const farIntersections = vi.spyOn(distant, 'intersects')
    const extras = makeConcertExtras(scene, new TransformNode('audience', scene), geometry)!
    const bubble = scene.getMeshByName('concert cheer bubble')!
    scene.render()
    extras.update(0, true, true)
    extras.update(1200, true, true)
    expect(bubble.isEnabled()).toBe(false)

    wall.setEnabled(false)
    extras.update(1600, true, true)
    expect(bubble.isEnabled()).toBe(true)
    expect(farIntersections).not.toHaveBeenCalled()
  } finally {
    canvas.mockRestore()
    scene.dispose()
    engine.dispose()
  }
})
