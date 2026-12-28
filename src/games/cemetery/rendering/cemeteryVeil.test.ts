import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { makeCemeteryVeil } from './cemeteryVeil'

function city() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.fogColor = Color3.FromHexString('#e88565')
  scene.fogDensity = 0.0044
  const veil = makeCemeteryVeil(scene)
  const walk = (seconds: number, inside: boolean) => {
    for (let i = 0; i < seconds * 20; i++) veil.step(0.05, inside, inside ? 1 : 0, false)
  }
  return { engine, scene, veil, walk }
}

describe('cemetery veil', () => {
  it('gives the city its own fog back', () => {
    const { engine, scene, walk } = city()
    walk(5, true)
    expect(scene.fogDensity).toBeGreaterThan(0.02)
    walk(5, false)
    expect(scene.fogColor.toHexString()).toBe('#E88565')
    expect(scene.fogDensity).toBe(0.0044)
    engine.dispose()
  })

  it('never takes its own thick fog for the city’s when the lights change inside', () => {
    const { engine, scene, veil, walk } = city()
    walk(5, true)
    // What the stadium lights do on a day/night or quality change: colour only.
    scene.fogColor.copyFrom(Color3.FromHexString('#12203d'))
    veil.rebase()
    walk(1, true)
    walk(5, false)
    expect(scene.fogColor.toHexString()).toBe('#12203D')
    expect(scene.fogDensity).toBe(0.0044)
    engine.dispose()
  })

  it('comes off at once for a visitor who leaves without walking out', () => {
    const { engine, scene, veil, walk } = city()
    walk(5, true)
    veil.lift()
    expect(scene.fogDensity).toBe(0.0044)
    expect(veil.gloom).toBe(0)
    engine.dispose()
  })
})
