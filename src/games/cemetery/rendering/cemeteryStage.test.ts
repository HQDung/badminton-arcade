import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@babylonjs/core/Loading/sceneLoader', () => ({
  LoadAssetContainerAsync: vi.fn(async () => { throw new Error('GLB missing') }),
}))

import { ghostIds } from '../gameplay/cemeteryGhosts'
import { makeCemeteryStage } from './cemeteryStage'
import { spiritIds } from '../gameplay/cemeterySpirits'
import { makeGeometry } from '../../../geometry'
import { makeSeeThrough } from '../../../seeThrough'
import { cemeteryGateX, cemeterySpots, cemeteryUrn } from '../../../walkmap'

function walk() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('eye', new Vector3(cemeteryGateX, 5, -16), scene)
  scene.activeCamera = camera
  const effect = makeSeeThrough(scene)
  const stage = makeCemeteryStage(scene, makeGeometry(scene))
  stage.raise()
  let now = 1000
  const run = (seconds: number, x = cemeteryGateX, z = -21) => {
    for (let i = 0; i < seconds * 20; i++) stage.animate(now += 50, x, z, true)
  }
  const ghost = (id: string) => scene.getTransformNodeByName(`ghost ${id}`)!
  return { engine, scene, effect, stage, run, ghost }
}

describe('cemetery stage', () => {
  it('gives every ghost a block body until its model arrives, one in sight at a time', () => {
    const { engine, stage, run, ghost } = walk()
    run(4)
    expect(stage.state.who).toBeGreaterThanOrEqual(0)
    for (const id of ghostIds) {
      expect(ghost(id).getChildMeshes().length, id).toBeGreaterThan(0)
      expect(ghost(id).isEnabled(), id).toBe(ghostIds.indexOf(id) === stage.state.who)
    }
    expect(stage.state.blip).toBe(true)
    engine.dispose()
  })

  it('lets go of the visitor and hides every ghost on the way out', () => {
    const { engine, stage, run, ghost } = walk()
    run(4)
    stage.visitor.y = 1
    run(0.1, 0, 0)
    expect(stage.visitor).toEqual({ x: 0, y: 0, roll: 0, spin: 0 })
    expect(stage.state.blip).toBe(false)
    for (const id of ghostIds) expect(ghost(id).isEnabled(), id).toBe(false)
    engine.dispose()
  })

  it('turns the gate see-through only when it hangs between the camera and the visitor', () => {
    const { engine, scene, effect } = walk()
    const ghosts = () => ['cemetery gate', 'cemetery gate lamps'].map((name) => scene.getMeshByName(`${name} see-through`)?.isEnabled() ?? false)
    const stand = (eyeZ: number, z: number) => {
      for (let i = 0; i < 60; i++) effect.step(new Vector3(cemeteryGateX, 4.4, eyeZ), new Vector3(cemeteryGateX, 0, z), true, 1 / 20)
    }
    stand(-28, -34)
    expect(ghosts()).toEqual([false, false])
    stand(-15, -21)
    expect(ghosts()).toEqual([true, true])
    stand(-28, -34)
    expect(ghosts()).toEqual([false, false])
    engine.dispose()
  })
})

describe('the quiet spirits on stage', () => {
  it('shows the bell keeper to one who comes near, and hides him from one who has left', () => {
    const { engine, scene, stage, run } = walk()
    const { x, z } = cemeterySpots.bell
    run(2, x, z + 3)
    expect(stage.spirits[spiritIds.indexOf('chuong')].on).toBe(true)
    const keeper = scene.getTransformNodeByName('spirit chuong')!
    expect(keeper.isEnabled()).toBe(true)
    expect(stage.offer()).toBe(true)
    run(0.1, 0, 0)
    expect(keeper.isEnabled()).toBe(false)
    engine.dispose()
  })

  it('has the one who can be befriended come first, and offers them among all the others about', () => {
    for (const wanted of ghostIds) {
      const { engine, stage, run } = walk()
      stage.setOptions({ soft: false, paused: false, friendly: (id) => id === wanted })
      run(5, cemeteryUrn.x1 + 1, cemeteryUrn.z1 + 4)
      expect(stage.spirits.filter((one) => one.on).length).toBeGreaterThan(1)
      expect(ghostIds[stage.state.who]).toBe(wanted)
      expect(stage.near()?.id).toBe(wanted)
      engine.dispose()
    }
    const { engine, stage, run } = walk()
    stage.setOptions({ soft: false, paused: false, friendly: (id) => id === 'nhang' })
    run(5, cemeteryUrn.x1 + 1, cemeteryUrn.z1 + 4)
    expect(stage.near()?.id).toBe('nhang')
    stage.setOptions({ soft: false, paused: false, friendly: () => false })
    expect(stage.near()).toBeNull()
    engine.dispose()
  })

  it('shows several at once, a prankster among them', () => {
    const { engine, scene, stage, run, ghost } = walk()
    run(5, cemeteryUrn.x1 + 1, cemeteryUrn.z1 + 4)
    for (const id of ['nhang', 'trang'] as const) {
      expect(stage.spirits[spiritIds.indexOf(id)].on, id).toBe(true)
      expect(scene.getTransformNodeByName(`spirit ${id}`)!.isEnabled(), id).toBe(true)
    }
    expect(stage.state.who).toBeGreaterThanOrEqual(0)
    expect(ghost(ghostIds[stage.state.who]).isEnabled()).toBe(true)
    engine.dispose()
  })
})
