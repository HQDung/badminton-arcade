// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { makeConcertExtras } from './extras'
import { makeGeometry } from '../../../geometry'

it('creates potato rain and decor without spectator dialogue bubbles', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const canvas = vi.spyOn(DynamicTexture.prototype, 'getContext').mockReturnValue({
    beginPath() {}, moveTo() {}, bezierCurveTo() {}, ellipse() {}, fill() {},
  } as unknown as ReturnType<DynamicTexture['getContext']>)
  try {
    const extras = makeConcertExtras(scene, new TransformNode('audience', scene), makeGeometry(scene))
    expect(scene.getMeshByName('concert cheer bubble')).toBeNull()
    expect(scene.getTextureByName('concert cheer')).toBeNull()
    expect(scene.meshes.filter(mesh => mesh.name === 'concert potato confetti').length).toBe(12)
    extras?.update(0, true, true)
    extras?.update(1600, true, true)
    expect(scene.getMeshByName('concert cheer bubble')).toBeNull()
    extras?.dispose()
  } finally {
    canvas.mockRestore()
    scene.dispose()
    engine.dispose()
  }
})
