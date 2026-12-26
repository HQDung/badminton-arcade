import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { makeGeometry } from './geometry'
import {
  createGokuPlayer, setGokuPlayerActive, setGokuPlayerForm, setGokuPlayerReduced,
  startGokuPlayerTransform, syncGokuPlayer,
} from './gokuPlayer'
import { stepGokuPlayer } from './gokuPlayer.hot'

function makeScene() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return { engine, scene }
}

it('plays Base to Super Saiyan through the transform timeline and keeps the aura in the scene', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  const { engine, scene } = makeScene()
  try {
    const geometry = makeGeometry(scene)
    const root = new TransformNode('parent', scene)
    const goku = createGokuPlayer(scene, geometry, root, 4.84)
    setGokuPlayerActive(goku, true)
    syncGokuPlayer(goku)
    expect(goku.root.isEnabled()).toBe(true)
    expect(goku.aura.root.isEnabled()).toBe(false)
    startGokuPlayerTransform(goku, 1000)
    const pelvis = new Vector3(0, 0.945, 4.84)
    const shoulders = new Vector3()
    const hand = new Vector3(0.2, 1.2, 4.5)
    const elbow = new Vector3(0.25, 1.1, 4.65)
    const footL = new Vector3(-0.2, 0, 4.9)
    const footR = new Vector3(0.2, 0, 4.8)
    stepGokuPlayer(goku, pelvis, shoulders, elbow, elbow, hand, shoulders, footL, footR, 0, 0, 2400)
    expect(goku.gold).toBe(false)
    expect(goku.aura.root.isEnabled()).toBe(true)
    expect(goku.aura.material.alpha).toBeGreaterThan(0)
    stepGokuPlayer(goku, pelvis, shoulders, elbow, elbow, hand, shoulders, footL, footR, 0, 0, 2700)
    expect(goku.gold).toBe(true)
    expect(goku.shownGold).toBe(true)
    stepGokuPlayer(goku, pelvis, shoulders, elbow, elbow, hand, shoulders, footL, footR, 0, 0, 3300)
    expect(goku.transformStartedAt).toBe(-1)
    expect(goku.gold).toBe(true)
    expect(goku.aura.root.isEnabled()).toBe(false)
    expect(goku.joints.pelvis.position.y).toBeGreaterThan(0.5)
    expect(goku.joints.bootL.rotationQuaternion).not.toBeNull()
    setGokuPlayerForm(goku, 'base')
    expect(goku.gold).toBe(false)
    setGokuPlayerReduced(goku, true)
    expect(goku.reduced).toBe(true)
    await goku.model.ready
    expect(warn).toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})

it('hides the athlete body while Goku is active and restores it when deselected', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  const { engine, scene } = makeScene()
  try {
    const root = new TransformNode('receiver', scene)
    const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
    athlete.walk(0, false)
    expect(athlete.gokuState()).toBe('base')
    athlete.setGoku(true)
    await vi.waitFor(() => expect(athlete.goku()).toBeTruthy())
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(false)
    expect(athlete.gokuState()).toBe('base')
    athlete.pose(-1000)
    const g = athlete.goku()!
    g.root.computeWorldMatrix(true)
    const proceduralPelvis = scene.getTransformNodeByName('pelvis')!
    const gokuPelvis = g.joints.pelvis
    proceduralPelvis.computeWorldMatrix(true)
    gokuPelvis.computeWorldMatrix(true)
    expect(gokuPelvis.getAbsolutePosition().x).toBeCloseTo(proceduralPelvis.getAbsolutePosition().x, 2)
    expect(gokuPelvis.getAbsolutePosition().z).toBeCloseTo(proceduralPelvis.getAbsolutePosition().z, 2)
    g.joints.thighL.computeWorldMatrix(true)
    g.joints.shinL.computeWorldMatrix(true)
    const boot = g.joints.bootL
    boot.computeWorldMatrix(true)
    expect(boot.getHierarchyBoundingVectors(true).min.y).toBeCloseTo(0, 1)
    athlete.startGokuTransform(performance.now())
    expect(athlete.gokuState()).toBe('transforming')
    athlete.walk(1, true)
    expect(athlete.goku()!.transformStartedAt).toBeGreaterThanOrEqual(0)
    athlete.setGokuForm('gold')
    expect(athlete.gokuState()).toBe('gold')
    athlete.setGoku(false)
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(true)
    expect(athlete.gokuState()).toBe('base')
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})
