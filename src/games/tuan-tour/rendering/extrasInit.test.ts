// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Material } from '@babylonjs/core/Materials/material'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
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
