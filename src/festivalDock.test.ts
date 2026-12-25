import { fishingStore, recordsEvent, webStorage } from './games/sunset-catch'
import { buildAquarium } from './aquarium'
import { makeGeometry } from './geometry'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { animateFestivalDock, bindFestivalJoint, type DockMotion } from './festivalDock.hot'

let engine: NullEngine
let dock: DockMotion

beforeEach(() => {
  engine = new NullEngine()
  const scene = new Scene(engine)
  const mesh = () => new Mesh('prop', scene)
  const joint = () => {
    const node = new TransformNode('joint', scene)
    node.rotationQuaternion = Quaternion.Identity()
    return node
  }
  dock = {
    gateNear: false, lastGateX: NaN, lastGateZ: NaN, blinkUntil: 0,
    pupils: joint(), rodArm: joint(), flipArm: joint(),
    fishY: 0, pupilZ: 0, paperY: 0, paperZ: 0,
    flag: mesh(), float: mesh(), lineFish: mesh(), line: mesh(), ripple: mesh(),
    sparks: [], smoke: [], jump: mesh(), flame: mesh(),
    duck: joint(), slipper: mesh(), droppedSlipper: mesh(),
  }
})

afterEach(() => engine.dispose())

function frame(now: number, x: number, z: number, reduced = false) {
  animateFestivalDock(dock, now, reduced, true, x, z, 0, 0, false)
}

describe('festival dock', () => {
  it.each([[-16.36, -19.21], [-19.21, -16.36]])('blinks through a skipped gate sample from %s to %s', (from, to) => {
    frame(1000, from, 32.6)
    frame(1100, to, 28.2)
    expect(dock.pupils!.scaling.y).toBe(0.18)
    frame(1240, to, 28.2)
    expect(dock.pupils!.scaling.y).toBe(1)
  })

  it('blinks once on entry and rearms after leaving', () => {
    frame(1000, -16.36, 30.2)
    frame(1100, -18.1, 30.2)
    frame(1220, -17.9, 30.2)
    expect(dock.blinkUntil).toBe(1240)
    frame(1300, -17.9, 30.2)
    expect(dock.pupils!.scaling.y).toBe(1)
    frame(1400, -16.36, 30.2)
    frame(1500, -18, 30.2)
    expect(dock.blinkUntil).toBe(1640)
  })

  it('ignores travel outside the gate and disables blinking with reduced motion', () => {
    frame(1000, -16.36, 32.6)
    frame(1100, -19.21, 32.6)
    expect(dock.blinkUntil).toBe(0)
    frame(1200, -19.21, 30.2)
    frame(1300, -16.36, 30.2, true)
    expect(dock.blinkUntil).toBe(0)
    expect(dock.pupils!.scaling.y).toBe(1)
  })

  it('moves quaternion-backed rod and grill joints in world space from their rest poses', () => {
    const rod = dock.rodArm!
    const grill = dock.flipArm!
    rod.position.set(-30.42, 0.9, 26.68)
    dock.float.position.set(-32.1, 0.04, 27.44)
    grill.rotationQuaternion = Quaternion.RotationYawPitchRoll(0.35, 0, 0)
    bindFestivalJoint(rod)
    bindFestivalJoint(grill)
    const tip = new Vector3(-0.48, 0.16, 0)
    const spatula = new Vector3(0, 0, 0.5)
    frame(2000, -29, 30.2)
    const restTip = Vector3.TransformCoordinates(tip, rod.computeWorldMatrix(true))
    const restSpatula = Vector3.TransformCoordinates(spatula, grill.computeWorldMatrix(true))
    expect(restSpatula.x).toBeCloseTo(Math.sin(0.35) * 0.5)
    frame(3500, -29, 30.2)
    const liftedTip = Vector3.TransformCoordinates(tip, rod.computeWorldMatrix(true))
    const lineTip = Vector3.TransformCoordinates(new Vector3(0, 0.5, 0), dock.line.computeWorldMatrix(true))
    expect(Vector3.Distance(restTip, liftedTip)).toBeGreaterThan(0.25)
    expect(Vector3.Distance(liftedTip, lineTip)).toBeLessThan(0.002)
    frame(2600 + 6100, -29, 30.2)
    const liftedSpatula = Vector3.TransformCoordinates(spatula, grill.computeWorldMatrix(true))
    expect(Vector3.Distance(restSpatula, liftedSpatula)).toBeGreaterThan(0.1)
  })
})

it('stocks each aquarium species once, animates it and cleans up the listener', async () => {
  const events = new EventTarget()
  vi.stubGlobal('window', events)
  vi.stubGlobal('localStorage', { getItem: (key: string) => key === 'badminton-arcade.fishing-records' ? '{"minnow":11}' : null })
  await fishingStore.init(webStorage)
  try {
    const scene = dock.duck.getScene()
    dock.swimmers = buildAquarium(dock.duck, makeGeometry(scene), (mesh) => {
      // The walkway's own tint gives every block its colour and pattern corners, as items have.
      mesh.setVerticesData('color', new Float32Array(mesh.getTotalVertices() * 4))
      mesh.setVerticesData('uv2', new Float32Array(mesh.getTotalVertices() * 2))
      return mesh
    })
    expect(dock.swimmers).toHaveLength(1)
    events.dispatchEvent(new CustomEvent(recordsEvent, { detail: { minnow: 14, gold: 32 } }))
    expect(dock.swimmers).toHaveLength(2)
    const fish = dock.swimmers[0]
    frame(200, -27, 27)
    const start = fish.position.clone()
    frame(700, -27, 27)
    expect(fish.position.x).not.toBe(start.x)
    frame(1000, -27, 27, true)
    const still = fish.position.clone()
    frame(1300, -27, 27, true)
    expect(fish.position.equals(still)).toBe(true)
    scene.dispose()
    events.dispatchEvent(new CustomEvent(recordsEvent, { detail: { tuna: 150 } }))
    expect(dock.swimmers).toHaveLength(2)
  } finally {
    vi.unstubAllGlobals()
  }
})
