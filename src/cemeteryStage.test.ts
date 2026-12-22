import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@babylonjs/core/Loading/sceneLoader', () => ({
  LoadAssetContainerAsync: vi.fn(async () => { throw new Error('GLB missing') }),
}))

import { ghostIds } from './cemeteryGhosts'
import { makeCemeteryStage } from './cemeteryStage'
import { makeGeometry } from './geometry'
import { cemeteryGateX } from './walkmap'

function walk() {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  const camera = new FreeCamera('eye', new Vector3(cemeteryGateX, 5, -16), scene)
  scene.activeCamera = camera
  const stage = makeCemeteryStage(scene, makeGeometry(scene))
  let now = 1000
  const run = (seconds: number, x = cemeteryGateX, z = -24) => {
    for (let i = 0; i < seconds * 20; i++) stage.animate(now += 50, x, z, true)
  }
  const ghost = (id: string) => scene.getTransformNodeByName(`ghost ${id}`)!
  return { engine, scene, camera, stage, run, ghost }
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
    const { engine, scene, camera, run } = walk()
    const gate = scene.getMeshByName('cemetery gate')!
    run(0.1)
    expect(gate.visibility).toBeLessThan(0.5)
    camera.position.z = -26
    run(0.1, cemeteryGateX, -34)
    expect(gate.visibility).toBe(1)
    engine.dispose()
  })
})
