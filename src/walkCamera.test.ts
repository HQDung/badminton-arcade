import { describe, expect, it } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import '@babylonjs/core/Culling/ray'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { aftMast, aftSailPoint } from './courtShipRig'
import { clipShipRig, walkElevation } from './walkCamera.hot'
import { shipDeck, shipMooring } from './walkmap'

describe('walk camera', () => {
  it('clips the moved starboard aft rig and keeps the centre and side views clear', () => {
    // The lobby ship is turned a half-turn in walkway.ts, so the shared starboard
    // aft mast (x=4.4) sits at local -x from the mooring centre.
    const mastX = shipMooring.x - aftMast.x
    const mastZ = shipMooring.z - aftMast.z
    expect(mastX).toBeCloseTo(28.2, 6)
    expect(mastZ).toBeCloseTo(40.9, 6)
    expect(clipShipRig(mastX, 1.25, shipMooring.z + 4, 0, 4.25, 8)).toBeCloseTo(5 / 8)

    // A sightline from the deck to the starboard gaff sail's luff hits the rig box.
    const sail = aftSailPoint(0, 0.5)
    const sailX = shipMooring.x - sail[0]
    const sailZ = shipMooring.z - sail[2]
    const fromZ = shipMooring.z + 3.4
    expect(clipShipRig(shipMooring.x, 1.25, fromZ, sailX - shipMooring.x, 4.25, sailZ - fromZ))
      .toBeCloseTo((9 - 3.4) / (sailZ - fromZ))

    // The old centreline aft sightline is now clear of the rig.
    expect(clipShipRig(32.6, 1.25, 34.4, 0, 4.25, 8.16)).toBe(1)
    expect(clipShipRig(32.6, 1.25, 34.4, 0, 2, 4)).toBe(1)
    expect(clipShipRig(32.6, 1.25, 34.4, 8.16, 4.25, 0)).toBe(1)
    // The moved starboard sail's inboard edge crosses this side-to-side view.
    expect(clipShipRig(36.8, 1.25, 39, -7, 3.5, 6)).toBeCloseTo(4.8 / 7)
    expect(clipShipRig(30, 1.25, 25, 0, 4.25, -8.16)).toBe(1)
  })

  it('clips the aft rig at the deck edge without snapping or collapsing the camera', () => {
    const mastX = shipMooring.x - aftMast.x
    const edgeZ = shipDeck.z1
    expect(edgeZ).toBe(shipMooring.z + 9)
    const edge = clipShipRig(mastX, 1.25, edgeZ, 0, 4.25, 8)
    const nearEdge = clipShipRig(mastX, 1.25, 39.99, 0, 4.25, 8)
    const approaching = clipShipRig(mastX, 1.25, 39.90, 0, 4.25, 8)
    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThanOrEqual(0.002)
    expect(nearEdge).toBeCloseTo(0.01 / 8, 6)
    expect(approaching).toBeCloseTo(0.1 / 8, 6)
    expect(edge).toBeLessThan(nearEdge)
    expect(nearEdge).toBeLessThan(approaching)
    // Looking forward or inboard away from the rig at the deck edge stays clear.
    expect(clipShipRig(mastX, 1.25, edgeZ, 0, 4.25, -8)).toBe(1)
    expect(clipShipRig(mastX, 1.25, edgeZ, 8, 4.25, 0)).toBe(1)
    // The clamped edge clip still places the camera off the walker's shoulder.
    expect(edge).toBeGreaterThanOrEqual(0.001)
    expect(Math.hypot(4.25 * edge, 8 * edge)).toBeGreaterThan(0)
  })

  it('keeps the following view at reset and reaches both vertical directions without flipping', () => {
    const engine = new NullEngine()
    try {
      const scene = new Scene(engine)
      scene.useRightHandedSystem = true
      const camera = new FreeCamera('walker', new Vector3(1, 4, 2), scene)
      camera.updateUpVectorFromRotation = true
      const base = -0.32
      expect(walkElevation(base, 0)).toBe(base)
      for (const yaw of [0, Math.PI / 2, Math.PI, Math.PI * 2]) {
        for (const look of [-1, 1]) {
          camera.rotation.set(walkElevation(base, look), yaw, 0)
          camera.getViewMatrix()
          expect(camera.getForwardRay().direction.y).toBeCloseTo(look, 6)
          const up = camera.upVector.clone()
          camera.rotation.x = walkElevation(base, look * 0.999)
          camera.getViewMatrix()
          expect(Vector3.Dot(up, camera.upVector)).toBeGreaterThan(0.999)
        }
      }
    } finally {
      engine.dispose()
    }
  })
})
