import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { expect, it } from 'vitest'
import { makeAthlete } from './athlete'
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

it('swings the racket from right to left in front, and never stretches the arm', () => {
  const engine = new NullEngine()
  try {
    const scene = new Scene(engine), root = new TransformNode('walker', scene), player = makeAthlete(scene, makeGeometry(scene), root, true), arm = scene.getTransformNodeByName('racket shoulder')!
    const head = () => { player.walk(0, false); const at = player.racketMount.getAbsolutePosition().clone(); player.racketMount.computeWorldMatrix(true); player.racketHead(at); return at }
    player.racket.setEnabled(true)
    const rest = head(), path = [0.1, 0.25, 0.39, 0.55, 0.7].map((k) => {
      player.swing(k)
      const at = head()
      expect(arm.scaling.asArray()).toEqual([1, 1, 1])
      return at
    })
    for (let i = 1; i < path.length; i++) expect(path[i].x).toBeLessThan(path[i - 1].x)
    // Halfway it is well out in front, where it hits.
    expect(path[2].z - player.baseZ).toBeLessThan(-0.7)
    player.swing(-1)
    expect(head().subtract(rest).length()).toBeLessThan(1e-6)
    expect(player.shoulders.rotation.y).toBeCloseTo(0, 9)
  } finally {
    engine.dispose()
  }
})
