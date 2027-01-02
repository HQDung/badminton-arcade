import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeAthlete } from './athlete'
import { defaults } from './characterAppearance'
import { makeGeometry } from './geometry'
import { harryJointNames, harryParent, harryRest, createHarryModel } from './harryModel'
import {
  createHarryPlayer, setHarryPlayerActive, setHarryPlayerFinish, setHarryPlayerSuppressed,
  startHarryPlayerAction, harryPlayerAiming, harryPlayerFlash, harryPlayerBusy,
} from './harryPlayer'
import { stepHarryPlayer } from './harryPlayer.hot'

function makeScene() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  return { engine, scene }
}

function missingModel() {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })))
  return warn
}

function world(meshOrNode: { computeWorldMatrix: (force?: boolean) => Matrix; getAbsolutePosition?: () => Vector3 }) {
  const matrix = meshOrNode.computeWorldMatrix(true)
  return matrix.getTranslation()
}

it('builds all fifteen joints, the robe pieces, the glasses and the pistol anchors with a fallback', async () => {
  const warn = missingModel()
  const { engine, scene } = makeScene()
  try {
    const model = createHarryModel(scene, makeGeometry(scene))
    expect(harryJointNames).toHaveLength(15)
    for (const name of harryJointNames) {
      const joint = model.joints[name]
      joint.computeWorldMatrix(true)
      const position = joint.getAbsolutePosition().asArray()
      harryRest[name].forEach((value, axis) => expect(position[axis], `${name}[${axis}]`).toBeCloseTo(value, 5))
      expect(joint.parent?.name).toBe(harryParent[name] ? `harry ${harryParent[name]}` : 'harry model')
      const mesh = scene.getMeshByName(`harry ${name}`)
      expect(mesh, `mesh ${name}`).toBeTruthy()
      expect(mesh!.parent).toBe(joint)
      expect(mesh!.getTotalVertices()).toBeGreaterThan(0)
      expect(mesh!.isVerticesDataPresent('color')).toBe(true)
    }
    expect(scene.getMeshByName('harry torso')!.getTotalVertices()).toBeGreaterThan(200)
    expect(scene.getMeshByName('harry head')!.getTotalVertices()).toBeGreaterThan(150)
    expect(scene.getMeshByName('harry thighR')!.getTotalVertices()).toBeGreaterThan(80)
    const coat = scene.getMeshByName('harry coat')
    expect(coat?.parent).toBe(model.joints.pelvis)
    expect(coat!.getTotalVertices()).toBeGreaterThan(300)
    expect(coat!.isDescendantOf(model.joints.thighR)).toBe(false)
    expect(model.anchors.grip.parent).toBe(model.joints.handR)
    expect(model.anchors.grip.position.asArray()).toEqual([0, 0, -0.025])
    expect(model.pistolRoot.parent).toBe(model.anchors.grip)
    expect(model.anchors.muzzle.parent).toBe(model.pistolRoot)
    expect(model.anchors.muzzle.position.asArray()).toEqual([0, 0.052, -0.213])
    expect(model.anchors.support.parent).toBe(model.pistolRoot)
    expect(model.anchors.support.position.asArray()).toEqual([-0.028, -0.024, 0.012])
    const fallback = scene.getMeshByName('harry pistol fallback')
    expect(fallback?.parent).toBe(model.pistolRoot)
    expect(fallback?.isEnabled()).toBe(true)
    // The middle of the grip handle sits inside the fist, not on its corner.
    const handMesh = scene.getMeshByName('harry handR')!
    handMesh.computeWorldMatrix(true)
    const handBox = handMesh.getHierarchyBoundingVectors(true)
    const handleCenter = Vector3.TransformCoordinates(new Vector3(0, -0.05, 0.023), model.anchors.grip.computeWorldMatrix(true))
    expect(handleCenter.y).toBeGreaterThan(handBox.min.y + 0.03)
    expect(handleCenter.y).toBeLessThan(handBox.max.y - 0.03)
    expect(handleCenter.z).toBeGreaterThan(handBox.min.z + 0.02)
    expect(handleCenter.z).toBeLessThan(handBox.max.z - 0.02)
    const slide = model.pistolMaterials.slide.diffuseColor.asArray()
    expect(await model.ready).toBe(false)
    expect(model.usingFallback()).toBe(true)
    expect((await model.ready), 'ready stays resolved false when the GLB is missing').toBe(false)
    expect(warn).toHaveBeenCalled()
    model.select('muted')
    expect(model.pistolMaterials.slide.diffuseColor.asArray()).not.toEqual(slide)
    expect(model.rig().joints).toBe(model.joints)
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})

it('switches pistol finish without rebuilding the rig', async () => {
  const warn = missingModel()
  const { engine, scene } = makeScene()
  try {
    const player = createHarryPlayer(scene, makeGeometry(scene), null)
    setHarryPlayerActive(player, true)
    await player.model.ready
    const head = player.joints.head
    const hand = player.joints.handR
    const pistol = player.model.pistolRoot
    const slide = player.model.pistolMaterials.slide.diffuseColor.asArray()
    const frame = player.model.pistolMaterials.frame.diffuseColor.asArray()
    const meshes = scene.meshes.length
    setHarryPlayerFinish(player, 'bright')
    expect(player.finish).toBe('bright')
    setHarryPlayerFinish(player, 'muted')
    expect(player.finish).toBe('muted')
    expect(player.model.pistolMaterials.slide.diffuseColor.asArray()).not.toEqual(slide)
    expect(player.model.pistolMaterials.frame.diffuseColor.asArray()).not.toEqual(frame)
    expect(player.joints.head).toBe(head)
    expect(player.joints.handR).toBe(hand)
    expect(player.model.pistolRoot).toBe(pistol)
    expect(scene.meshes.length).toBe(meshes)
    setHarryPlayerFinish(player, 'bright')
    expect(player.model.pistolMaterials.slide.diffuseColor.asArray()).toEqual(slide)
    expect(warn).toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})

it('carries, walks, aims, fires, reloads and turns through the shared controller without breaking court isolation', async () => {
  const warn = missingModel()
  const { engine, scene } = makeScene()
  try {
    const root = new TransformNode('player', scene)
    const player = createHarryPlayer(scene, makeGeometry(scene), root)
    setHarryPlayerActive(player, true)
    await player.model.ready
    const pelvis = new Vector3(0, 0.925, 0)
    const shoulders = new Vector3()
    const wrist = new Vector3(0.2, 1.1, -0.3)
    const footL = new Vector3(-0.1, 0, 0)
    const footR = new Vector3(0.1, 0, 0)
    const step = (now: number, court = false, carries = false, action = '', moving = false, stride = 0) =>
      stepHarryPlayer(player, pelvis, shoulders, wrist, null, footL, footR, 0, 0, moving, stride, action, carries, court, now)
    const syncWorld = () => {
      player.root.computeWorldMatrix(true)
      for (const name of harryJointNames) player.joints[name].computeWorldMatrix(true)
      player.model.anchors.muzzle.computeWorldMatrix(true)
      player.model.anchors.support.computeWorldMatrix(true)
    }
    const handR = () => {
      syncWorld()
      return player.joints.handR.getAbsolutePosition().clone()
    }
    const handL = () => {
      syncWorld()
      return player.joints.handL.getAbsolutePosition().clone()
    }
    const localHand = () => {
      const inverse = new Matrix()
      player.root.computeWorldMatrix(true).invertToRef(inverse)
      return Vector3.TransformCoordinates(handR(), inverse)
    }

    step(0)
    expect(player.model.pistolRoot.isEnabled()).toBe(true)
    expect(harryPlayerAiming(player)).toBe(false)
    expect(Number.isFinite(handR().x + handR().y + handR().z)).toBe(true)
    expect(handR().y).toBeGreaterThan(0.7)
    expect(handR().y).toBeLessThan(0.9)
    expect(handR().x).toBeGreaterThan(0.2)
    // The pistol hangs lowered beside the right thigh, muzzle down.
    syncWorld()
    const loweredMuzzle = player.model.anchors.muzzle.getAbsolutePosition()
    expect(loweredMuzzle.y).toBeLessThan(handR().y - 0.05)
    // Both shoes stay planted on the ground.
    for (const side of ['L', 'R'] as const) {
      syncWorld()
      const shoe = scene.getMeshByName(`harry foot${side}`)!
      shoe.computeWorldMatrix(true)
      expect(shoe.getHierarchyBoundingVectors(true).min.y).toBeGreaterThan(-0.02)
      expect(shoe.getHierarchyBoundingVectors(true).min.y).toBeLessThan(0.03)
    }

    // Alternating footfalls turn the thighs and the robe panels attached to them.
    footR.z = -0.18
    footL.z = 0.18
    step(10, false, false, '', true, 0)
    const phaseA = player.joints.thighR.rotationQuaternion!.clone()
    const panelA = scene.getMeshByName('harry thighR')!
    syncWorld()
    panelA.computeWorldMatrix(true)
    const boundsA = panelA.getHierarchyBoundingVectors(true).min.z
    footR.z = 0.18
    footL.z = -0.18
    step(20, false, false, '', true, Math.PI)
    const phaseB = player.joints.thighR.rotationQuaternion!.clone()
    const dot = (a: Quaternion, b: Quaternion) => a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
    expect(Math.abs(dot(phaseA, phaseB))).toBeLessThan(0.999)
    syncWorld()
    panelA.computeWorldMatrix(true)
    expect(panelA.getHierarchyBoundingVectors(true).min.z).not.toBeCloseTo(boundsA, 2)
    footR.z = 0
    footL.z = 0
    // The same rig reads identically from all eight directions.
    step(30)
    const reference = localHand()
    for (let i = 1; i < 8; i++) {
      player.root.rotation.y = i * Math.PI / 4
      step(30)
      const turned = localHand()
      expect(turned.x).toBeCloseTo(reference.x, 4)
      expect(turned.y).toBeCloseTo(reference.y, 4)
      expect(turned.z).toBeCloseTo(reference.z, 4)
    }
    player.root.rotation.y = 0
    step(40)
    const zA = handR().z
    step(50, false, false, '', true, Math.PI)
    expect(Math.abs(handR().z - zA)).toBeGreaterThan(0.03)
    step(60)

    // Aim: two hands on the pistol, support hand on the grip marker.
    expect(startHarryPlayerAction(player, 'aim', 1000)).toBe(true)
    expect(harryPlayerAiming(player)).toBe(true)
    step(1500)
    expect(handR().y).toBeGreaterThan(1.05)
    const support = player.model.anchors.support
    syncWorld()
    const supportPosition = support.getAbsolutePosition().clone()
    expect(Vector3.Distance(handL(), supportPosition)).toBeLessThan(0.05)
    expect(player.model.pistolRoot.isEnabled()).toBe(true)

    // Fire from the raised pose flashes at the muzzle and blocks overlapping actions.
    expect(startHarryPlayerAction(player, 'fire', 1600)).toBe(true)
    expect(harryPlayerBusy(player)).toBe(true)
    expect(startHarryPlayerAction(player, 'reload', 1610)).toBe(false)
    step(1650)
    expect(harryPlayerFlash(player)).toBe(true)
    expect(player.flash.mesh.isEnabled()).toBe(true)
    step(2100)
    expect(harryPlayerFlash(player)).toBe(false)
    expect(harryPlayerAiming(player)).toBe(true)

    // Reload brings the free hand to the grip and returns to the aim pose.
    expect(startHarryPlayerAction(player, 'reload', 2200)).toBe(true)
    step(2560)
    syncWorld()
    expect(Vector3.Distance(handL(), support.getAbsolutePosition())).toBeLessThan(0.05)
    step(3300)
    expect(harryPlayerBusy(player)).toBe(false)
    expect(harryPlayerAiming(player)).toBe(true)

    // Special turns the torso with two distinct flash beats, then settles.
    expect(startHarryPlayerAction(player, 'special', 4000)).toBe(true)
    step(4310)
    expect(harryPlayerFlash(player)).toBe(true)
    const firstTurn = player.joints.torso.rotationQuaternion!.clone()
    step(4500)
    expect(harryPlayerFlash(player)).toBe(false)
    step(4735)
    expect(harryPlayerFlash(player)).toBe(true)
    expect(Math.abs(dot(firstTurn, player.joints.torso.rotationQuaternion!))).toBeLessThan(0.99)
    step(5400)
    expect(harryPlayerBusy(player)).toBe(false)

    // Court isolation: no pistol, standard racket pose, actions blocked.
    step(6000, true)
    expect(player.court).toBe(true)
    expect(player.model.pistolRoot.isEnabled()).toBe(false)
    expect(startHarryPlayerAction(player, 'fire', 6000)).toBe(false)
    step(6200, false)
    expect(player.court).toBe(false)
    expect(player.model.pistolRoot.isEnabled()).toBe(true)

    // Occupied hands hide the prop and restore carry afterwards.
    step(6300, false, true)
    expect(player.model.pistolRoot.isEnabled()).toBe(false)
    step(6400, false, false, 'Push-up')
    expect(player.model.pistolRoot.isEnabled()).toBe(false)
    step(6500)
    expect(player.model.pistolRoot.isEnabled()).toBe(true)

    // Vehicles and games suppress the pistol and cancel actions.
    setHarryPlayerSuppressed(player, true)
    step(6600)
    expect(player.model.pistolRoot.isEnabled()).toBe(false)
    expect(startHarryPlayerAction(player, 'fire', 6600)).toBe(false)
    setHarryPlayerSuppressed(player, false)
    step(6700)
    expect(player.model.pistolRoot.isEnabled()).toBe(true)
    expect(warn).toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})

it('integrates through the athlete with the procedural body while loading and on the court', async () => {
  const warn = missingModel()
  const { engine, scene } = makeScene()
  try {
    const root = new TransformNode('receiver', scene)
    const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
    athlete.setAppearance({ ...defaults, character: 'harry', harryFinish: 'muted' })
    expect(athlete.harry()).toBeUndefined()
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(true)
    await vi.waitFor(() => expect(athlete.harry()).toBeTruthy())
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(false)
    const harry = athlete.harry()!
    await harry.model.ready
    expect(harry.finish).toBe('muted')
    athlete.walk(0, false)
    expect(harry.model.pistolRoot.isEnabled()).toBe(true)
    // In the athlete's lowered block stance the Harry pelvis is lifted so the legs stand straight.
    expect(Math.abs(harry.joints.thighR.rotationQuaternion!.w)).toBeGreaterThan(0.99)
    expect(athlete.harryAction('aim', performance.now())).toBe(true)
    athlete.walk(0, false)
    expect(athlete.harryAiming()).toBe(true)
    expect(athlete.harryAction('fire', performance.now())).toBe(true)
    athlete.setHarrySuppressed(true)
    athlete.walk(0, false)
    expect(harry.model.pistolRoot.isEnabled()).toBe(false)
    athlete.setHarrySuppressed(false)
    athlete.pose(-1000)
    expect(harry.court).toBe(true)
    expect(harry.model.pistolRoot.isEnabled()).toBe(false)
    expect(athlete.harryAction('fire', performance.now())).toBe(false)
    expect(athlete.racket.isEnabled()).toBe(true)
    athlete.walk(0, false)
    expect(harry.court).toBe(false)
    expect(harry.model.pistolRoot.isEnabled()).toBe(true)
    expect(athlete.harryAction('fire', performance.now())).toBe(true)
    athlete.setAppearance({ ...defaults, character: 'harry', harryFinish: 'bright' })
    expect(harry.finish).toBe('bright')
    athlete.setAppearance(defaults)
    expect(athlete.harry()!.active).toBe(false)
    expect(scene.getMeshByName('jersey chest')!.isVisible).toBe(true)
    expect(warn).toHaveBeenCalled()
  } finally {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    engine.dispose()
  }
})
