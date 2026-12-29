import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { defaults } from './characterAppearance'
import { makeGeometry } from './geometry'
import {
  cancelGokuPlayerKamehameha, createGokuPlayer, gokuPlayerCasting, setGokuPlayerActive, setGokuPlayerForm,
  setGokuPlayerReduced, startGokuPlayerKamehameha, startGokuPlayerTransform, syncGokuPlayer,
} from './gokuPlayer'
import { stepGokuPlayer } from './gokuPlayer.hot'

function localHands(goku: ReturnType<typeof createGokuPlayer>) {
  const inverse = new Matrix()
  goku.root.computeWorldMatrix(true).invertToRef(inverse)
  const left = Vector3.TransformCoordinates(goku.joints.handL.computeWorldMatrix(true).getTranslation(), inverse)
  const right = Vector3.TransformCoordinates(goku.joints.handR.computeWorldMatrix(true).getTranslation(), inverse)
  return { left, right }
}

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
    expect(goku.effect.root.isEnabled()).toBe(false)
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

it('runs the Kamehameha clip on the fallback rig with its beam only while charging or firing', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  const { engine, scene } = makeScene()
  try {
    const sceneRoot = new TransformNode('parent', scene)
    const goku = createGokuPlayer(scene, makeGeometry(scene), sceneRoot, 4.84)
    setGokuPlayerActive(goku, true)
    syncGokuPlayer(goku)
    const pelvis = new Vector3(0, 0.945, 4.84)
    const shoulders = new Vector3()
    const hand = new Vector3(0.2, 1.2, 4.5)
    const elbow = new Vector3(0.25, 1.1, 4.65)
    const footL = new Vector3(-0.2, 0, 4.9)
    const footR = new Vector3(0.2, 0, 4.8)
    const step = (at: number) => stepGokuPlayer(goku, pelvis, shoulders, elbow, elbow, hand, shoulders, footL, footR, 0, 0, at)
    expect(goku.effect.root.isEnabled()).toBe(false)
    expect(gokuPlayerCasting(goku)).toBe(false)
    expect(startGokuPlayerKamehameha(goku, 1000)).toBe(true)
    expect(gokuPlayerCasting(goku)).toBe(true)
    expect(startGokuPlayerKamehameha(goku, 1010)).toBe(false)
    expect(startGokuPlayerTransform(goku, 1020)).toBe(false)

    step(1400) // 0.4 s: still drawing both hands to the hip
    expect(goku.effect.root.isEnabled()).toBe(false)
    step(1900) // 0.9 s: charging the orb, no beam yet
    expect(goku.effect.root.isEnabled()).toBe(true)
    expect(goku.effect.orb.isEnabled()).toBe(true)
    expect(goku.effect.beam.isEnabled()).toBe(false)
    expect(goku.effect.orbMaterial.alpha).toBeGreaterThan(0)
    const chargeHands = localHands(goku)
    expect(chargeHands.right.y - chargeHands.left.y).toBeGreaterThan(0.08)
    expect(goku.effect.root.position.x).toBeCloseTo((chargeHands.left.x + chargeHands.right.x) / 2, 4)
    expect(goku.effect.root.position.y).toBeCloseTo((chargeHands.left.y + chargeHands.right.y) / 2, 4)
    expect(goku.effect.root.position.z).toBeCloseTo((chargeHands.left.z + chargeHands.right.z) / 2, 4)
    step(2500) // 1.5 s: thrust and beam
    expect(goku.effect.beamHalo.isEnabled()).toBe(true)
    expect(goku.effect.beamGlow.isEnabled()).toBe(true)
    expect(goku.effect.beam.isEnabled()).toBe(true)
    expect(goku.effect.beamCore.isEnabled()).toBe(true)
    expect(goku.effect.beamMid.isEnabled()).toBe(true)
    expect(goku.effect.streakA.isEnabled()).toBe(true)
    expect(goku.effect.streakB.isEnabled()).toBe(true)
    expect(goku.effect.streakC.isEnabled()).toBe(true)
    expect(goku.effect.flareOuter.isEnabled()).toBe(true)
    expect(goku.effect.flareMid.isEnabled()).toBe(true)
    expect(goku.effect.flareCore.isEnabled()).toBe(true)
    expect(goku.effect.beamHaloMaterial.alpha).toBeGreaterThan(0)
    expect(goku.effect.beamGlowMaterial.alpha).toBeGreaterThan(0)
    expect(goku.effect.beamMaterial.alpha).toBeGreaterThan(0)
    expect(goku.effect.beamCoreMaterial.alpha).toBeGreaterThan(0.9)
    expect(goku.effect.flareMaterial.alpha).toBeGreaterThan(0)
    expect(goku.joints.pelvis.position.y).toBeGreaterThan(0.5)
    step(2800) // 1.8 s: hold the wave with the right hand still above the left
    const fireHands = localHands(goku)
    expect(fireHands.right.y - fireHands.left.y).toBeGreaterThan(0.08)
    expect(fireHands.left.z).toBeGreaterThan(chargeHands.left.z + 0.05)
    expect(goku.effect.root.position.z).toBeCloseTo((fireHands.left.z + fireHands.right.z) / 2, 4)
    expect(goku.effect.beam.scaling.z).toBeGreaterThan(1.5)
    for (const side of ['L', 'R'] as const) {
      const arm = scene.getTransformNodeByName(`fallback_Arm${side}`)!
      expect(arm.scaling.x).toBe(1)
      expect(arm.scaling.y).toBe(1)
      expect(arm.scaling.z).toBe(1)
    }
    step(4000) // past 2.6 s: hidden again and idle
    expect(goku.kamehamehaStartedAt).toBe(-1)
    expect(goku.effect.root.isEnabled()).toBe(false)
    expect(goku.effect.beam.isEnabled()).toBe(false)

    setGokuPlayerForm(goku, 'gold')
    expect(startGokuPlayerKamehameha(goku, 5000)).toBe(true)
    step(7000) // full beam while Super Saiyan
    expect(goku.gold).toBe(true)
    expect(goku.shownGold).toBe(true)
    expect(goku.effect.beam.isEnabled()).toBe(true)
    cancelGokuPlayerKamehameha(goku)
    expect(gokuPlayerCasting(goku)).toBe(false)
    expect(goku.effect.root.isEnabled()).toBe(false)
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
    athlete.setAppearance({ ...defaults, character: 'goku' })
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
    expect(athlete.startGokuKamehameha(performance.now())).toBe(true)
    expect(athlete.gokuCasting()).toBe(true)
    expect(athlete.startGokuKamehameha(performance.now())).toBe(false)
    athlete.setAppearance(defaults)
    expect(athlete.gokuCasting()).toBe(false)
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(true)
    expect(athlete.gokuState()).toBe('base')
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})
