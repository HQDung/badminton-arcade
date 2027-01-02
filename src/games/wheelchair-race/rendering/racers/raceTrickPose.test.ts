import { expect, it } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { RACE_JUMP_TUNING } from '../../gameplay/raceJump'
import { poseRacerTrick, TRICK_PIVOT_Y, TRICK_PIVOT_Z } from './raceTrickPose'

it('keeps the chair and seated rider above the ramp through a full spin without moving the camera anchor', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  try {
    const root = new TransformNode('gameplay anchor', scene), visual = new TransformNode('visual', scene)
    visual.parent = root
    root.position.set(4, 0, 7)
    // Measured rig extremities: helmet, rear wheel, forward wheel and torso.
    const points = [new Vector3(0, 1.43, 0.05), new Vector3(0, 0.02, -0.36), new Vector3(0, 0.1, 1.32), new Vector3(0, 0.49, -0.3)]
    for (const delay of [0, RACE_JUMP_TUNING.inputWindowSec]) {
      for (let i = 0; i <= 100; i++) {
        const angle = 2 * Math.PI * i / 100
        const time = delay + RACE_JUMP_TUNING.spinSec * i / 100
        const lift = RACE_JUMP_TUNING.smallHeight * Math.sin(Math.PI * Math.min(1, time / RACE_JUMP_TUNING.smallFlightSec))
        root.position.y = lift
        poseRacerTrick(visual, angle, true)
        visual.computeWorldMatrix(true)
        for (const point of points) expect(Vector3.TransformCoordinates(point, visual.getWorldMatrix()).y).toBeGreaterThanOrEqual(-0.001)
        expect(root.position.x).toBe(4)
        expect(root.position.z).toBe(7)
        // The rotating center only moves by the deliberate clearance lift.
        const center = Vector3.TransformCoordinates(new Vector3(0, TRICK_PIVOT_Y, TRICK_PIVOT_Z), visual.getWorldMatrix())
        expect(center.z).toBeCloseTo(7 + TRICK_PIVOT_Z, 6)
      }
    }
    poseRacerTrick(visual, 2 * Math.PI, true)
    expect(visual.position.length()).toBeLessThan(1e-12)
    poseRacerTrick(visual, Math.PI, false)
    expect(visual.position.length()).toBe(0)
    expect(visual.rotation.x).toBe(0)
  } finally { scene.dispose(); engine.dispose() }
})
