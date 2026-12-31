import { describe, expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { makeFireGroundGlow } from './fireGroundGlow'

describe('Fire ground glow', () => {
  it('follows and fades without changing lights, hides, and reuses one mesh across retries', () => {
    const engine = new NullEngine()
    const scene = new Scene(engine)
    const lights = scene.lights.length
    const glow = makeFireGroundGlow(scene)
    const meshes = scene.meshes.length
    expect(glow.mesh.isEnabled()).toBe(false)
    for (let attempt = 0; attempt < 3; attempt++) {
      glow.draw(true, new Vector3(2, 3, -4), 200)
      expect(scene.lights.length).toBe(lights)
      expect(scene.meshes.length).toBe(meshes)
      expect(glow.mesh.isEnabled()).toBe(true)
      expect([glow.mesh.position.x, glow.mesh.position.z]).toEqual([2, -4])
      expect(glow.material.alpha).toBeCloseTo(0.285)
      glow.hide()
      expect(glow.mesh.isEnabled()).toBe(false)
    }
    glow.draw(true, Vector3.Zero(), 800)
    expect(glow.mesh.isEnabled()).toBe(false)
    glow.draw(true, Vector3.Zero(), 0)
    glow.draw(false, Vector3.Zero(), 0)
    expect(glow.mesh.isEnabled()).toBe(false)
    scene.dispose()
    expect(glow.mesh.isDisposed()).toBe(true)
    engine.dispose()
  })
})
