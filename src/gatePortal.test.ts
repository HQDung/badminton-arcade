import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { describe, expect, it } from 'vitest'
import { farGate } from './gateLayout'
import { makePortal, makePortalState } from './gatePortal'
import { drawPortal, nearPlaneAt, openness, seenThrough, stepPortal } from './gatePortal.hot'
import { makeGeometry } from './geometry'
import { otherGate } from './otherSide'

describe('the open gate', () => {
  it('is clear from afar, and opens on the other world only for whoever steps up to it', () => {
    expect(openness(9, 0)).toBe(0)
    expect(openness(3.2, 0)).toBe(0)
    expect(openness(1, 0.5)).toBe(1)
    expect(openness(0, 0)).toBe(1)
    const half = openness(1.9, 0)
    expect(half).toBeGreaterThan(0.1)
    expect(half).toBeLessThan(0.9)
    // Walking past the pillars opens nothing.
    expect(openness(0.8, 5)).toBe(0)
  })

  it('melts the old world round the arch into the new one at once, without waiting for the eye to walk through', () => {
    const s = makePortalState()
    const eye = { x: farGate.x, y: 3, z: farGate.z + 5.5 }, me = { x: farGate.x, y: 0.06, z: farGate.z + 0.2 }
    stepPortal(s, eye, me, 1 / 60)
    expect([s.shown, s.open]).toEqual([0, 1])
    // One step through: the walker is over there, the eye is still on the bridge.
    s.crossed = true
    const over = (z: number) => ({ x: otherGate.x, z })
    stepPortal(s, { ...over(4.9), y: 3 }, { ...over(-0.4), y: 0.06 }, 1 / 60)
    expect([s.shown, s.open, s.wash]).toEqual([0, 1, 0])
    let before = s.melt, frames = 0
    while (s.shown === 0 && frames++ < 60) {
      stepPortal(s, { ...over(4.5), y: 3 }, { ...over(-0.8), y: 0.06 }, 1 / 60)
      if (s.shown === 0) expect(s.melt).toBeGreaterThan(before)
      before = s.melt
    }
    // A third of a second, with the eye still metres behind the arch, and nothing washes over it afterwards.
    expect(frames).toBeLessThan(22)
    expect([s.shown, s.wash, s.melt, s.lag]).toEqual([1, 0, 0, false])
    // And it stays that way, looking back at the gate or not.
    stepPortal(s, { ...over(3), y: 2.6 }, { ...over(-2), y: 0.06 }, 1 / 60)
    expect(s.shown).toBe(1)
  })

  it('melts into the new world instead of losing the walker behind a pillar', () => {
    const s = makePortalState()
    stepPortal(s, { x: otherGate.x, y: 3, z: 5 }, { x: otherGate.x, y: 0, z: -0.4 }, 1 / 60)
    s.crossed = true
    stepPortal(s, { x: otherGate.x + 2.5, y: 3, z: 3 }, { x: otherGate.x + 3.4, y: 0, z: -1 }, 1 / 60)
    expect(s.shown).toBe(1)
    expect(s.wash).toBeGreaterThan(0.8)
    for (let i = 0; i < 30; i++) stepPortal(s, { x: otherGate.x + 2.5, y: 3, z: 3 }, { x: otherGate.x + 3.4, y: 0, z: -1 }, 1 / 60)
    expect(s.wash).toBe(0)
  })

  it('does the same on the way home', () => {
    const s = makePortalState()
    stepPortal(s, { x: otherGate.x, y: 3, z: -5 }, { x: otherGate.x, y: 0, z: -0.3 }, 1 / 60)
    expect([s.shown, s.open]).toEqual([1, 1])
    s.crossed = true
    stepPortal(s, { x: farGate.x, y: 3, z: farGate.z - 4.7 }, { x: farGate.x, y: 0, z: farGate.z + 0.3 }, 1 / 60)
    expect([s.shown, s.open]).toEqual([1, 1])
    stepPortal(s, { x: farGate.x, y: 3, z: farGate.z + 0.1 }, { x: farGate.x, y: 0, z: farGate.z + 5 }, 1 / 60)
    expect(s.shown).toBe(0)
  })

  it('knows whether the walker can be seen through the arch', () => {
    expect(seenThrough(0, 3, 5, 0, 1, -3, 0)).toBe(true)
    expect(seenThrough(3, 3, 1, 3.5, 1, -3, 0)).toBe(false)
    expect(seenThrough(0, 14, 1, 0, 1, -1, 0)).toBe(false)
  })

  it('cuts the picture off at the plane of the gate and changes nothing else in it', () => {
    const view = new Matrix(), plain = new Matrix(), cut = new Matrix(), eye = new Vector3(1.2, 3, 4)
    Matrix.LookAtRHToRef(eye, new Vector3(0, 1, -6), new Vector3(0, 1, 0), view)
    Matrix.PerspectiveFovRHToRef(0.9, 0.5, 0.1, 160, plain)
    cut.copyFrom(plain)
    nearPlaneAt(cut, view, eye, 0, -1)
    const [a, b] = [plain, cut].map((p) => (x: number, y: number, z: number) => Vector3.TransformCoordinates(new Vector3(x, y, z), view.multiply(p)))
    for (const [x, y, z] of [[0, 1, -4], [-1, 2, -30], [2, 0, -1]] as const) {
      expect(b(x, y, z).x).toBeCloseTo(a(x, y, z).x, 4)
      expect(b(x, y, z).y).toBeCloseTo(a(x, y, z).y, 4)
      expect(Math.abs(b(x, y, z).z)).toBeLessThan(1)
    }
    expect(b(0.4, 1.4, 0).z).toBeCloseTo(-1, 3)
    // What stands before the gate over there is left out, what is nearer is drawn over what is farther.
    expect(b(0.2, 1, 1).z).toBeLessThan(-1)
    expect(b(0, 1, -4).z).toBeLessThan(b(0, 1, -30).z)
  })

  /** A gate, somebody before it and an eye behind them, ready to be drawn. */
  function setUp() {
    const engine = new NullEngine({ renderWidth: 390, renderHeight: 844, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 }), scene = new Scene(engine)
    scene.useRightHandedSystem = true
    const camera = new FreeCamera('eye', Vector3.Zero(), scene), walker = new TransformNode('walker', scene)
    camera.minZ = 0.1
    camera.maxZ = 10000
    camera.fov = 1.779
    scene.activeCamera = camera
    const portal = makePortal(scene, makeGeometry(scene), camera, walker, () => {})
    portal.ready(false)
    return { camera, walker, portal, end: () => { scene.dispose(); engine.dispose() } }
  }

  it('leaves the walker alone and draws one world only once the way is closed', () => {
    const { camera, walker, portal, end } = setUp()
    let drawn = 0
    portal.picture.onBeforeRenderObservable.add(() => { drawn++ })
    camera.position.set(farGate.x, 4, farGate.z + 6)
    walker.position.set(farGate.x, 0, farGate.z + 0.4)
    drawPortal(portal)
    expect(drawn).toBe(0)
    portal.state.open = 1
    drawPortal(portal)
    drawPortal(portal)
    expect(drawn).toBe(2)
    expect(walker.position.z).toBeCloseTo(farGate.z + 0.4, 5)
    portal.state.open = 0
    for (const z of [4, 8, 12]) {
      walker.position.z = farGate.z + z
      drawPortal(portal)
      expect(walker.position.asArray()).toEqual([farGate.x, 0, farGate.z + z])
    }
    expect(drawn).toBe(2)
    // And it opens again.
    portal.state.open = 1
    drawPortal(portal)
    expect(drawn).toBe(3)
    end()
  })

  it('lays the new world over the whole screen while the old one melts', () => {
    const { camera, walker, portal, end } = setUp()
    camera.position.set(otherGate.x, 4, 5)
    walker.position.set(otherGate.x, 0, -0.8)
    Object.assign(portal.state, { open: 1, lag: true, melt: 0.4 })
    drawPortal(portal)
    expect([portal.arch.isEnabled(false), portal.arch.material!.alpha]).toEqual([true, 1])
    expect([portal.screen.isEnabled(false), portal.screen.material!.alpha]).toEqual([true, 0.4])
    Object.assign(portal.state, { shown: 1, open: 0, lag: false, melt: 0 })
    drawPortal(portal)
    expect([portal.arch.isEnabled(false), portal.screen.isEnabled(false), portal.taking]).toEqual([false, false, false])
    end()
  })

  it('takes the picture once in a frame, however many sheets show it', () => {
    const { camera, walker, portal, end } = setUp()
    let drawn = 0
    portal.picture.onBeforeRenderObservable.add(() => { drawn++ })
    camera.position.set(otherGate.x, 4, 5)
    walker.position.set(otherGate.x, 0, -0.8)
    portal.arch.alwaysSelectAsActiveMesh = true
    Object.assign(portal.state, { open: 1, lag: true, melt: 0.4 })
    for (let i = 0; i < 3; i++) drawPortal(portal)
    expect(drawn).toBe(3)
    end()
  })

  it('takes two unseen pictures ahead, so that the first step through does not wait for it', () => {
    const { camera, portal, end } = setUp()
    let drawn = 0
    portal.picture.onBeforeRenderObservable.add(() => { drawn++ })
    camera.position.set(farGate.x, 4, farGate.z + 40)
    portal.ahead = 2
    const { y } = portal.arch.position
    for (let i = 0; i < 4; i++) drawPortal(portal)
    expect(drawn).toBe(2)
    expect(portal.arch.position.y).toBeCloseTo(y, 6)
    expect([portal.ahead, portal.taking, portal.arch.isEnabled(false), portal.screen.isEnabled(false)]).toEqual([0, false, false, false])
    expect(camera.position.z).toBe(farGate.z + 40)
    end()
  })

  it('draws all of the other world that is in sight, however one looks at the gate', () => {
    const { camera, walker, portal, end } = setUp()
    portal.state.open = 1
    for (const [away, high, down, turn] of [[6.13, 4.45, 0.44, 0], [3.4, 3.2, 0.3, 0.5], [6, 5.4, 0.7, -0.6], [4, 1.4, -0.2, 0.2]] as const) {
      camera.position.set(farGate.x + Math.sin(turn) * away, high, farGate.z + Math.cos(turn) * away)
      camera.rotation.set(-down, turn, 0)
      walker.position.set(farGate.x, 0, farGate.z + 0.4)
      drawPortal(portal)
      const seen = portal.eye.getViewMatrix().multiply(portal.projection)
      for (const z of [-0.5, -2.6, -14, -34, -80, -140]) {
        const { z: deep } = Vector3.TransformCoordinates(new Vector3(otherGate.x, 1, z), seen)
        expect(Math.abs(deep), `${z} from ${away}`).toBeLessThan(1)
      }
    }
    end()
  })
})
