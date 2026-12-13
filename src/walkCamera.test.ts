import { describe, expect, it } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import '@babylonjs/core/Culling/ray'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { clipShipRig, terraceOpacity, walkElevation } from './walkCamera.hot'

describe('walk camera', () => {
  it('fades an obstructing net but keeps it solid above, beside or behind the sightline', () => {
    expect(terraceOpacity(0, 33.3, 0, 3.2, 37)).toBeCloseTo(0.15)
    expect(terraceOpacity(-0.5, 36, 3, 3, 36)).toBeCloseTo(0.15)
    expect(terraceOpacity(0, 32, 0, 5, 38)).toBe(1)
    expect(terraceOpacity(2, 33.3, 2, 3, 37)).toBe(1)
    expect(terraceOpacity(0, 33.3, 0, 3, 28)).toBe(1)
  })

  it('keeps a zoomed-out camera in front of the rig and preserves a clear side view', () => {
    expect(clipShipRig(32.6, 1.25, 34.4, 0, 4.25, 8.16)).toBeCloseTo(5.6 / 8.16)
    expect(clipShipRig(32.6, 1.25, 34.4, 8.16, 4.25, 0)).toBe(1)
    expect(clipShipRig(32.6, 1.25, 34.4, 0, 2, 4)).toBe(1)
    // The wider, lower v2 sail crosses this side-to-side view ahead of the bow.
    expect(clipShipRig(36.8, 1.25, 39, -7, 3.5, 6)).toBeCloseTo(3.4 / 7)
    expect(clipShipRig(30, 1.25, 25, 0, 4.25, -8.16)).toBe(1)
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
