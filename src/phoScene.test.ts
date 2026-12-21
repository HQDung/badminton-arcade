import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it, vi } from 'vitest'
import { makeCity } from './city'
import { makeGeometry } from './geometry'
import { posePhoCustomer } from './phoScene.hot'
import { constrainLobbyWalk, framePhoCamera, phoViewLayer } from './phoView.hot'
import { advancePhoShift, nearbyPhoTarget, nextPhoTarget, phoEntrance, phoKitchen, phoRoom, phoStart, phoTables,
  phoWalkMs, startPhoShift, usePhoStation, type PhoCustomer, type PhoShift, type PhoTarget } from './phoShift'
import { route } from './walkmap'

it('walks a voxel customer from the door to a stool, poses them eating and walks them back out', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const { box, paint } = makeGeometry(scene)
    const material = paint('customer', '#9ec5ca')
    const root = new TransformNode('customer', scene)
    const limb = () => {
      const mesh = box('limb', 0, 0, 0, 0.2, 0.4, 0.2, material)
      mesh.parent = root
      return mesh
    }
    const resident = { root, legs: [limb(), limb()], shoes: [limb(), limb()], arm: limb() }
    const table = phoTables[1]
    const customer: PhoCustomer = { phase: 'entering', since: 0, order: { recipe: 'nam', onions: false, extra: true } }

    posePhoCustomer(resident, table, customer, 0)
    expect(root.position.x).toBe(phoEntrance.x)
    expect(root.position.z).toBe(phoEntrance.z)
    posePhoCustomer(resident, table, customer, phoWalkMs / 2)
    expect(root.position.z).toBeLessThan(phoEntrance.z)
    expect(root.position.z).toBeGreaterThan(table.z)

    customer.phase = 'waiting'
    posePhoCustomer(resident, table, customer, phoWalkMs)
    expect(root.position.x).toBeCloseTo(table.x - 0.75)
    expect(root.position.z).toBeCloseTo(table.z)
    expect(root.position.y).toBeLessThan(0)
    expect(resident.legs[0].rotation.x).toBeCloseTo(-Math.PI / 2)

    customer.phase = 'eating'
    customer.since = phoWalkMs
    posePhoCustomer(resident, table, customer, phoWalkMs + 300)
    expect(resident.arm.position.z).toBeGreaterThan(0)

    customer.phase = 'leaving'
    posePhoCustomer(resident, table, customer, phoWalkMs * 2)
    expect(root.position.x).toBeCloseTo(phoEntrance.x)
    expect(root.position.z).toBeCloseTo(phoEntrance.z)
    expect(resident.arm.position.z).toBe(0)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

it.each([[390, 844], [360, 640], [1440, 900]])('fits the restaurant inside its gameplay region at %d by %d', (width, height) => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const camera = new FreeCamera('test camera', Vector3.Zero(), scene)
    camera.mode = Camera.ORTHOGRAPHIC_CAMERA
    framePhoCamera(camera, width / height)
    const viewProjection = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true))
    const viewport = new Viewport(0, 0, width, height)
    const project = (x: number, y: number, z: number) =>
      Vector3.Project(new Vector3(x, y, z), Matrix.Identity(), viewProjection, viewport)
    const corners = [phoRoom.x0, phoRoom.x1].flatMap(x =>
      [0, 2.7].flatMap(y => [phoRoom.z0, phoRoom.z1].map(z => project(x, y, z))))
    const top = height * (width / height < 0.82 ? 0.25 : 0.07)
    const bottom = height * (width / height < 0.82 ? 0.87 : 0.91)
    const xs = corners.map(point => point.x)
    const ys = corners.map(point => point.y)
    const fill = Math.max((Math.max(...xs) - Math.min(...xs)) / width,
      (Math.max(...ys) - Math.min(...ys)) / (bottom - top))
    expect(fill).toBeGreaterThanOrEqual(0.85)
    expect(fill).toBeLessThanOrEqual(0.90)
    for (const point of corners) {
      expect(point.x).toBeGreaterThan(0)
      expect(point.x).toBeLessThan(width)
      expect(point.y).toBeGreaterThan(top)
      expect(point.y).toBeLessThan(bottom)
      expect(point.z).toBeGreaterThan(0)
      expect(point.z).toBeLessThan(1)
    }
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

it('runs the physical practice bowl and a paid service through the actual city scene', () => {
  vi.stubGlobal('OffscreenCanvas', class {
    getContext() {
      return {
        fillRect() {}, clearRect() {}, beginPath() {}, arc() {}, stroke() {}, fillText() {},
        measureText: () => ({ width: 100 }), createRadialGradient: () => ({ addColorStop() {} }),
      }
    }
  })
  const engine = new NullEngine()
  const scene = new Scene(engine)
  scene.useRightHandedSystem = true
  try {
    const geometry = makeGeometry(scene)
    const mat = geometry.paint('test', '#ffffff')
    const city = makeCity(scene, geometry, (name, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(name, x, y, z, w, h, d, mat)
      into?.push(mesh)
      return mesh
    })
    const exterior = scene.getTransformNodeByName('pho street exterior')!
    expect(exterior.getChildMeshes().every(mesh => !(mesh.layerMask & phoViewLayer))).toBe(true)
    expect(city.ground.layerMask & phoViewLayer).toBe(0)
    const furniture = scene.getMeshByName('pho floor and furniture')!
    expect(furniture.layerMask & phoViewLayer).toBe(phoViewLayer)
    expect(furniture.layerMask & 0x0fffffff).not.toBe(0)
    const cutaway = scene.getTransformNodeByName('pho cutaway walls')!
    const strainer = scene.getTransformNodeByName('voxel noodle strainer')!
    const coin = scene.getMeshByName('floating service Xu')!
    const broth = city.phoCarry.getChildMeshes().find((mesh) => mesh.name === 'pho bowl broth')!
    expect(exterior.isEnabled()).toBe(true)
    expect(cutaway.isEnabled()).toBe(false)
    city.setPhoRoomActive(true)
    expect(constrainLobbyWalk({ x: phoEntrance.x, z: phoEntrance.z + 2 }, true, true).z).toBeLessThan(phoEntrance.z)
    expect(exterior.isEnabled()).toBe(false)
    expect(cutaway.isEnabled()).toBe(true)
    expect(cutaway.getChildMeshes().every(mesh => !!(mesh.layerMask & phoViewLayer))).toBe(true)
    expect(broth.layerMask & phoViewLayer).toBe(phoViewLayer)

    function cookAndServe(shift: PhoShift) {
      let position = phoStart
      function walkAndUse(target: PhoTarget) {
        const station = typeof target === 'number' ? phoTables[target] : phoKitchen.find((item) => item.id === target)!
        const point = { x: station.x + (typeof target === 'number' ? -1.22 : 1.07), z: station.z }
        expect(route(position, point, true).at(-1)).toEqual(point)
        position = point
        expect(nearbyPhoTarget(point.x, point.z)).toBe(target)
        const coins = usePhoStation(shift, target, shift.customers[0]?.order)
        city.showPhoShift(shift)
        return coins
      }
      expect(nextPhoTarget(shift)).toBe('noodles')
      walkAndUse('noodles')
      expect(strainer.isEnabled()).toBe(true)
      const bubble = scene.getMeshByName('boiling water bubble')!
      expect(bubble.isEnabled()).toBe(true)
      advancePhoShift(shift, shift.elapsed + 3_600)
      walkAndUse('noodles')
      expect(bubble.isEnabled()).toBe(false)
      expect(shift.bowl).toMatchObject({ quality: 'perfect' })
      expect(city.phoCarry.isEnabled()).toBe(true)
      expect(broth.isEnabled()).toBe(false)
      walkAndUse('assembly')
      walkAndUse('broth')
      expect(broth.isEnabled()).toBe(true)
      const payment = walkAndUse(0)
      expect(shift.customers[0]?.phase).toBe('eating')
      expect(city.phoCarry.isEnabled()).toBe(false)
      expect(walkAndUse(0)).toBe(0)
      return payment
    }
    const practice = startPhoShift(true)
    advancePhoShift(practice, 6 * 60_000)
    expect(cookAndServe(practice)).toBe(0)
    expect(practice).toMatchObject({ tutorial: 'ready', coins: 0, completed: 0, failed: 0 })
    expect(coin.isEnabled()).toBe(false)

    const shift = startPhoShift()
    advancePhoShift(shift, 0)
    const payment = cookAndServe(shift)
    expect(payment).toBeGreaterThan(0)
    expect(shift.coins).toBe(payment)
    expect(coin.isEnabled()).toBe(true)

    city.showPhoShift(null)
    city.setPhoRoomActive(false)
    expect(coin.isEnabled()).toBe(false)
    expect(strainer.isEnabled()).toBe(false)
    expect(exterior.isEnabled()).toBe(true)
    expect(cutaway.isEnabled()).toBe(false)
  } finally {
    scene.dispose()
    engine.dispose()
    vi.unstubAllGlobals()
  }
}, 20_000)
