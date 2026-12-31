import { describe, expect, it } from 'vitest'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import '@babylonjs/core/Culling/ray'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Scene } from '@babylonjs/core/scene'
import { aftMast, aftMastRadius, aftSailPoint } from './courtShipRig'
import { clipShipRig, minShipRigClip, shipRigBounds, walkElevation, walkFollowFraming, type FollowFraming } from './walkCamera.hot'
import { mooredShipHeightScale, mooredShipWidthScale, shipDeck, shipDeckY, shipMooring, wallZ } from './walkmap'

// The lobby's follow camera at the ship deck (same values as src/lobby.ts).
const orbitPitch = 0.48
const defaultZoom = 6.8
const signFraming = 1.55
const mastX = shipMooring.x - aftMast.x * mooredShipWidthScale
const mastZ = shipMooring.z - aftMast.z * mooredShipWidthScale
// Top of the walker's hair above the deck (pelvis, shoulders and hair in src/athlete.ts).
const headTop = 1.85
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

type DeckFrame = { camera: Vector3; pitch: number; clip: number; height: number; reach: number }

// The camera the lobby places when the walker stands at (mastX, z), facing the court.
function deckFrame(z: number): DeckFrame {
  const shoulderY = shipDeckY + 1.25
  const camHeight = shoulderY + defaultZoom * Math.sin(orbitPitch)
  const reach = defaultZoom * Math.cos(orbitPitch)
  const wide = 1
  const targetY = shipDeckY + 0.85 + signFraming * wide * clamp((z - shipMooring.z + 31 - 19.5) / 4, 0, 1)
  const clip = clipShipRig(mastX, (shoulderY - shipDeckY) / mooredShipHeightScale, z, 0,
    (camHeight - shoulderY) / mooredShipHeightScale, reach)
  const follow: FollowFraming = { height: 0, pitch: 0 }
  walkFollowFraming(follow, camHeight, targetY, reach, clip, wide)
  return { camera: new Vector3(mastX, follow.height, z + reach * clip), pitch: follow.pitch, clip, height: follow.height, reach }
}

function walkFov(aspect: number, z: number) {
  const plaza = clamp((z - shipMooring.z + 31 - wallZ) / 10, 0, 1)
  return Math.max(0.89, 2 * Math.atan((0.57 + 0.16 * plaza) / aspect))
}

function projectPoints(width: number, height: number, frame: DeckFrame, z: number, points: Record<string, Vector3>) {
  const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 })
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const camera = new FreeCamera('deck edge camera', frame.camera, scene)
    camera.minZ = 0.1
    camera.maxZ = 10000
    camera.updateUpVectorFromRotation = true
    camera.fov = walkFov(width / height, z)
    camera.rotation.set(walkElevation(frame.pitch, 0), 0, 0)
    const transform = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true))
    const viewport = new Viewport(0, 0, width, height)
    const out: Record<string, Vector3> = {}
    for (const [name, point] of Object.entries(points)) {
      out[name] = Vector3.Project(point, Matrix.Identity(), transform, viewport)
    }
    return out
  } finally {
    engine.dispose()
  }
}

describe('walk camera', () => {
  it('clips the moved starboard aft rig and keeps the centre and side views clear', () => {
    // The lobby ship is turned a half-turn in walkway.ts, so the shared starboard
    // aft mast (x=4.4) sits at local -x from the mooring centre.
    expect(mastX).toBeCloseTo(28.64, 6)
    expect(mastZ).toBeCloseTo(5.91, 6)
    expect(clipShipRig(mastX, 1.25, shipMooring.z + 4, 0, 4.25, 8)).toBeCloseTo((9.5 * mooredShipWidthScale - 4) / 8)

    // A sightline from the deck to the starboard gaff sail's luff hits the rig box.
    const sail = aftSailPoint(0, 0.5)
    const sailX = shipMooring.x - sail[0] * mooredShipWidthScale
    const sailZ = shipMooring.z - sail[2] * mooredShipWidthScale
    const fromZ = shipMooring.z + 3.4
    expect(clipShipRig(shipMooring.x, 1.25, fromZ, sailX - shipMooring.x, 4.25, sailZ - fromZ))
      .toBeCloseTo((9.5 * mooredShipWidthScale - 3.4) / (sailZ - fromZ))

    // The old centreline aft sightline is now clear of the rig.
    expect(clipShipRig(shipMooring.x, 1.25, shipMooring.z + 3.4, 0, 4.25, 8.16)).toBe(1)
    expect(clipShipRig(shipMooring.x, 1.25, shipMooring.z + 3.4, 0, 2, 4)).toBe(1)
    expect(clipShipRig(shipMooring.x, 1.25, shipMooring.z + 3.4, 8.16, 4.25, 0)).toBe(1)
    // The moved starboard sail's inboard edge crosses this side-to-side view.
    expect(clipShipRig(shipMooring.x + 4.2 * mooredShipWidthScale, 1.25, shipMooring.z + 8 * mooredShipWidthScale, -7 * mooredShipWidthScale, 3.5, 6 * mooredShipWidthScale)).toBeCloseTo(4.8 / 7)
    expect(clipShipRig(30, 1.25, shipMooring.z - 6, 0, 4.25, -8.16)).toBe(1)
  })

  it('clips the aft rig at the deck edge without snapping or collapsing the camera', () => {
    const edgeZ = shipDeck.z1
    expect(edgeZ).toBeCloseTo(shipMooring.z + 8.05)
    const edge = clipShipRig(mastX, 1.25, edgeZ, 0, 4.25, 8)
    const nearEdge = clipShipRig(mastX, 1.25, edgeZ - 0.01, 0, 4.25, 8)
    const approaching = clipShipRig(mastX, 1.25, edgeZ - 0.1, 0, 4.25, 8)
    expect(edge).toBeCloseTo(0.5 / 8, 6)
    expect(nearEdge).toBeCloseTo(0.51 / 8, 6)
    expect(approaching).toBeCloseTo(0.6 / 8, 6)
    expect(edge).toBeLessThan(nearEdge)
    expect(nearEdge).toBeLessThan(approaching)
    expect(edge).toBeLessThan(1)
    // Looking forward or inboard away from the rig at the deck edge stays clear.
    expect(clipShipRig(mastX, 1.25, edgeZ, 0, 4.25, -8)).toBe(1)
    expect(clipShipRig(mastX, 1.25, edgeZ, 8, 4.25, 0)).toBe(1)
    // The clipped follow offset keeps a real distance off the walker's shoulder.
    expect(Math.hypot(4.25 * edge, 8 * edge)).toBeGreaterThan(0.5)
  })

  it('handles sightlines that start on the aft collision face or strictly inside the box', () => {
    // The aft rig box's deck-facing face sits half a metre past the inclusive
    // deck edge (local z=9.5 before the horizontal scale).
    const faceZ = shipMooring.z + 9.5 * mooredShipWidthScale
    const faceX = shipMooring.x - 2
    expect(faceZ).toBeCloseTo(5.55)
    expect(faceZ - shipDeck.z1).toBeCloseTo(0.5, 6)
    // Turning into the box from its deck-facing face takes the minimum positive clip.
    expect(clipShipRig(faceX, 1.25, faceZ, 0, 4.25, 8)).toBeCloseTo(minShipRigClip, 12)
    expect(clipShipRig(faceX, 1.25, faceZ, 0, 0, 8)).toBeCloseTo(minShipRigClip, 12)
    expect(clipShipRig(faceX, 1.25, faceZ, 3, 4.25, 8)).toBeCloseTo(minShipRigClip, 12)
    // Looking away from the box, or sliding along the face, stays clear.
    expect(clipShipRig(faceX, 1.25, faceZ, 0, 4.25, -8)).toBe(1)
    expect(clipShipRig(faceX, 1.25, faceZ, 0, 0, -8)).toBe(1)
    expect(clipShipRig(faceX, 1.25, faceZ, 8, 4.25, 0)).toBe(1)
    expect(clipShipRig(faceX, 1.25, faceZ, -8, 4.25, 0)).toBe(1)
    expect(clipShipRig(faceX, 1.25, faceZ, 8, 0, 0)).toBe(1)
    // On the face plane but outside the box footprint stays clear.
    expect(clipShipRig(shipMooring.x - 0.2, 1.25, faceZ, 0, 4.25, 8)).toBe(1)
    expect(clipShipRig(faceX, 11.5, faceZ, 0, 0, 8)).toBe(1)
    // Strictly inside the aft box keeps a positive, non-zero clip in every
    // direction and never reports the sightline clear.
    const insideZ = shipMooring.z + 10.5 * mooredShipWidthScale
    for (const [dx, dy, dz] of [[0, 0, 8], [0, 0, -8], [8, 0, 0], [0, 4.25, 0], [-8, 4.25, -8]]) {
      const clip = clipShipRig(faceX, 1.25, insideZ, dx, dy, dz)
      expect(clip).toBeCloseTo(minShipRigClip, 12)
      expect(clip).toBeGreaterThan(0)
      expect(clip).toBeLessThan(1)
    }
  })

  it('keeps a clear forward court view at the aft deck edge for portrait and desktop', () => {
    for (const [width, height] of [[390, 844], [1280, 800]] as const) {
      for (const z of [shipDeck.z1 - 1, shipDeck.z1 - 0.5, shipDeck.z1 - 0.27, shipDeck.z1]) {
        const frame = deckFrame(z)
        // The camera keeps the lobby's full follow height, well above the walker's head.
        expect(frame.height).toBeCloseTo(shipDeckY + 1.25 + defaultZoom * Math.sin(orbitPitch), 6)
        expect(frame.height - (shipDeckY + headTop)).toBeGreaterThan(2)
        // The horizontal follow stops in front of the rig's collision face.
        expect(frame.camera.x).toBeCloseTo(mastX, 6)
        expect(frame.camera.z).toBeLessThanOrEqual(shipMooring.z + 9.5 * mooredShipWidthScale + 1e-9)
        // No rig box contains the camera point.
        const lx = (frame.camera.x - shipMooring.x) / mooredShipWidthScale
        const ly = (frame.height - shipDeckY) / mooredShipHeightScale
        const lz = (frame.camera.z - shipMooring.z) / mooredShipWidthScale
        for (const rig of shipRigBounds) {
          const within = (value: number, lo: number, hi: number) => value > lo && value < hi
          expect(within(lx, rig.x0, rig.x1) && within(ly, rig.y0, rig.y1) && within(lz, rig.z0, rig.z1)).toBe(false)
        }
        // The real mast and sail stay further back than the box face, leaving room
        // for their sway and the near plane.
        expect(Math.hypot(frame.camera.x - mastX, frame.camera.z - mastZ) - aftMastRadius(ly) * mooredShipWidthScale).toBeGreaterThan(0.2)
        let luffZ = Infinity
        for (let step = 0; step <= 10; step++) luffZ = Math.min(luffZ, shipMooring.z - aftSailPoint(0, step / 10)[2] * mooredShipWidthScale)
        expect(luffZ - frame.camera.z).toBeGreaterThan(0.5 * mooredShipWidthScale)
        // The follow frame looks down the court instead of up over the walker's head.
        expect(frame.pitch).toBeLessThan(-0.3)
        expect(frame.pitch).toBeGreaterThan(-0.9)
        // The net and the court floor ahead are on screen; the walker's head sits
        // in the lower frame, below the court and much narrower than the view.
        const at = projectPoints(width, height, frame, z, {
          netTop: new Vector3(shipMooring.x, shipDeckY + 1.55, shipMooring.z),
          netBottom: new Vector3(shipMooring.x, shipDeckY + 0.79, shipMooring.z),
          nearPost: new Vector3(shipMooring.x - 3.06, shipDeckY + 1.55, shipMooring.z),
          courtFloor: new Vector3(shipMooring.x, shipDeckY, shipMooring.z + 2),
          head: new Vector3(mastX, shipDeckY + headTop, z),
          headLeft: new Vector3(mastX - 0.125, shipDeckY + headTop - 0.16, z),
          headRight: new Vector3(mastX + 0.125, shipDeckY + headTop - 0.16, z),
        })
        for (const name of ['netTop', 'netBottom', 'nearPost']) {
          expect(at[name].z).toBeGreaterThan(0)
          expect(at[name].z).toBeLessThan(1)
          expect(at[name].x).toBeGreaterThan(width * 0.05)
          expect(at[name].x).toBeLessThan(width * 0.95)
          expect(at[name].y).toBeGreaterThan(height * 0.15)
          expect(at[name].y).toBeLessThan(height * 0.6)
        }
        expect(at.courtFloor.x).toBeGreaterThan(0)
        expect(at.courtFloor.x).toBeLessThan(width)
        expect(at.courtFloor.y).toBeGreaterThan(height * 0.4)
        expect(at.courtFloor.y).toBeLessThan(height * 0.65)
        expect(at.head.y).toBeGreaterThan(at.netBottom.y + height * 0.15)
        expect(at.head.y).toBeGreaterThan(height * 0.62)
        expect(at.headRight.x - at.headLeft.x).toBeLessThan(width * 0.2)
      }
    }
  })

  it('approaches the aft deck edge without a camera snap', () => {
    let previous = deckFrame(shipDeck.z1 - 6)
    let previousPitch = previous.pitch
    for (let step = 1; step <= 600; step++) {
      const frame = deckFrame(shipDeck.z1 - 6 + step / 100)
      expect(frame.camera.x).toBeCloseTo(mastX, 6)
      expect(frame.camera.z).toBeLessThanOrEqual(shipMooring.z + 9.5 * mooredShipWidthScale + 1e-9)
      expect(Math.abs(frame.camera.z - previous.camera.z)).toBeLessThan(0.02)
      expect(Math.abs(frame.pitch - previousPitch)).toBeLessThan(0.005)
      expect(frame.height).toBeCloseTo(previous.height, 6)
      previous = frame
      previousPitch = frame.pitch
    }
    // Crossing the point where the follow ray first touches the rig's face keeps
    // the height, position and pitch continuous.
    const boundary = shipMooring.z + 9.5 * mooredShipWidthScale - defaultZoom * Math.cos(orbitPitch)
    const before = deckFrame(boundary - 0.01)
    const after = deckFrame(boundary + 0.01)
    expect(before.clip).toBe(1)
    expect(after.clip).toBeLessThan(1)
    expect(Math.abs(after.camera.z - before.camera.z)).toBeLessThan(0.02)
    expect(Math.abs(after.pitch - before.pitch)).toBeLessThan(0.005)
    expect(after.height).toBeCloseTo(before.height, 6)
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
