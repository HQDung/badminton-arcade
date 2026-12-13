import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { expect, it } from 'vitest'
import { eyeOpening } from './character.hot'
import { makeGeometry } from './geometry'
import { makeDuck } from './lobbyAvatar'

it('staggers short blinks across the three visitors', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const t = 2.6 - seed * 1.37 + 4.1 + seed * 0.23
    expect(eyeOpening(t, seed)).toBeCloseTo(0.1)
    expect(eyeOpening(t, seed % 3 + 1)).toBe(1)
    expect(eyeOpening(t + 0.11, seed)).toBe(1)
  }
})

it('batches visitor blocks by joint and resets the pose for reduced motion', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine)
    const parent = new TransformNode('visitor', scene)
    parent.position.set(4, 0, 7)
    const duck = makeDuck(scene, makeGeometry(scene), parent, ['#ffe055', '#fffedd'], 1)
    expect(duck.root.getChildMeshes()).toHaveLength(5)
    const eyes = scene.getTransformNodeByName('duck eyes')!
    const neck = scene.getTransformNodeByName('duck neck')!
    duck.walk(0.2, true, 0, 1.23, true)
    expect(eyes.scaling.y).toBeCloseTo(0.1)
    expect(neck.rotation.length()).toBeGreaterThan(0)
    duck.walk(0, false)
    expect(eyes.scaling.y).toBe(1)
    expect(neck.rotation.length()).toBe(0)
    expect(eyes.computeWorldMatrix(true).getTranslation().y).toBeCloseTo(1.36)
  } finally {
    engine.dispose()
  }
})
