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
import { choosePhoIngredient, phoCommand } from './phoInput'
import { joystickWorldMove } from './joystick'
import { posePhoCustomer, posePhoPlayerCelebration } from './phoScene.hot'
import { makeVoxelParticles } from './voxelParticles'
import { constrainLobbyWalk, framePhoCamera, phoViewLayer, phoYaw } from './phoView.hot'
import { advancePhoShift, nearbyPhoTarget, nextPhoTarget, phoArrivalAction, phoCashier, phoCoinDelta, phoEatMs, phoEntrance, phoInteractionZone, phoKitchen,
  phoRoom, phoStart, phoTables, startPhoShift as startConfiguredPhoShift, usePhoStation, type PhoShift, type PhoTarget, type PhoToppings } from './phoShift'
import { route } from './walkmap'
import { phoLevels } from './phoLevels'

const stressLevel = { ...phoLevels[0], mode: 'timed', target: 99, durationMs: 300_000, spawnMs: [8_000, 8_000], patienceMs: 46_000, foodPatienceMs: 46_000 } as const
const startPhoShift = (tutorial = false) => startConfiguredPhoShift(tutorial, stressLevel, () => 0.5)

it('celebrates on the player pivot and clears the shared particle effects', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const player = new TransformNode('test player', scene)
    const pivot = new TransformNode('test player pivot', scene)
    pivot.parent = player
    const customer = new TransformNode('test customer', scene)
    const body = { walk: vi.fn() }
    posePhoPlayerCelebration(pivot, body, phoYaw, 260, false)
    expect(pivot.position.y).toBeGreaterThan(0.4)
    expect(pivot.rotation.y).toBe(phoYaw)
    expect(body.walk).toHaveBeenLastCalledWith(0, false, 0, 'Dance', 0.26)
    expect(player.position.y).toBe(0)
    expect(customer.position.y).toBe(0)
    posePhoPlayerCelebration(pivot, body, phoYaw, 260, true)
    expect(pivot.position.y).toBe(0)

    const particles = makeVoxelParticles(scene, makeGeometry(scene))
    particles.emitImpactSparks(phoStart.x, 2.45, phoStart.z, true)
    particles.emitGiantConfetti(phoStart.x, 2.35, phoStart.z, false)
    particles.update(16, false)
    expect(particles.mesh.isEnabled()).toBe(true)
    particles.clear()
    expect(particles.mesh.isEnabled()).toBe(false)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})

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
    const shift = startPhoShift()
    advancePhoShift(shift, 0)
    const customer = shift.customers[0]!
    const seatTime = customer.since
    posePhoCustomer(resident, customer, 0)
    expect(root.position.x).toBe(phoEntrance.x)
    expect(root.position.z).toBe(phoEntrance.z)
    posePhoCustomer(resident, customer, seatTime / 2)
    expect(root.position.z).toBeLessThan(phoEntrance.z)
    expect(root.position.z).toBeGreaterThan(phoTables[0].z)

    advancePhoShift(shift, seatTime)
    posePhoCustomer(resident, customer, seatTime)
    expect(root.position.x).toBeCloseTo(phoTables[0].x - 0.75)
    expect(root.position.z).toBeCloseTo(phoTables[0].z)
    expect(root.position.y).toBeLessThan(0)
    expect(resident.legs[0].rotation.x).toBeCloseTo(-Math.PI / 2)

    usePhoStation(shift, 'noodles')
    advancePhoShift(shift, seatTime + 3_500)
    usePhoStation(shift, 'noodles')
    usePhoStation(shift, 'assembly', customer.order)
    usePhoStation(shift, 'broth')
    usePhoStation(shift, 0)
    posePhoCustomer(resident, customer, shift.elapsed + 300)
    expect(resident.arm.position.z).toBeGreaterThan(0)

    advancePhoShift(shift, shift.elapsed + phoEatMs(customer.id))
    if (customer.phase === 'awaiting-checkout') advancePhoShift(shift, shift.trafficUntil)
    expect(customer.phase).toBe('checkout')
    posePhoCustomer(resident, customer, customer.motion!.end)
    expect(root.position.x).toBeCloseTo(phoCashier.x)
    expect(root.position.z).toBeCloseTo(phoCashier.z)
    expect(resident.arm.position.z).toBe(0)
    advancePhoShift(shift, shift.trafficUntil)
    posePhoCustomer(resident, customer, customer.motion!.end)
    expect(root.position.x).toBeCloseTo(phoEntrance.x)
    expect(root.position.z).toBeCloseTo(phoEntrance.z)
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

it('runs practice and a paid shift using screen-relative keyboard actions in the actual city scene', () => {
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
    const trash = scene.getMeshByName('pho trash bin')!
    const trashGuide = scene.getMeshByName('pho discard spot')!
    expect(trash.layerMask & phoViewLayer).toBe(phoViewLayer)
    expect(trash.isEnabled()).toBe(true)
    expect(trashGuide.isEnabled()).toBe(false)
    const broth = city.phoCarry.getChildMeshes().find((mesh) => mesh.name === 'pho bowl broth')!
    expect(exterior.isEnabled()).toBe(true)
    expect(cutaway.isEnabled()).toBe(false)
    city.setPhoRoomActive(true)
    expect(constrainLobbyWalk({ x: phoEntrance.x, z: phoEntrance.z + 2 }, true, true).z).toBeLessThan(phoEntrance.z)
    expect(exterior.isEnabled()).toBe(false)
    expect(cutaway.isEnabled()).toBe(true)
    expect(cutaway.getChildMeshes().every(mesh => !!(mesh.layerMask & phoViewLayer))).toBe(true)
    expect(broth.layerMask & phoViewLayer).toBe(phoViewLayer)
    const arrows = [
      { key: 'ArrowUp', x: 0, y: 1 }, { key: 'ArrowDown', x: 0, y: -1 },
      { key: 'ArrowLeft', x: -1, y: 0 }, { key: 'ArrowRight', x: 1, y: 0 },
    ]
    function cookAndServe(shift: PhoShift) {
      let position = phoStart
      let menu: PhoToppings | null = null
      let lastZone: PhoTarget | null = null
      function checkArrival() {
        const zone = phoInteractionZone(position.x, position.z)
        const action = phoArrivalAction(shift, zone, lastZone)
        lastZone = zone
        if (action === 'assembly') menu = { recipe: 'tai', onions: true, extra: false }
        else if (action !== null) expect(usePhoStation(shift, action)).toBe(true)
        city.showPhoShift(shift, false, targetNow())
      }
      const targetNow = () => nearbyPhoTarget(position.x, position.z, shift)
      function press(key: string) {
        const command = phoCommand(key, menu !== null, false)
        if (command === 'context') {
          expect(targetNow()).toBe('noodles')
          expect(shift.bowl.stage).toBe('cooking')
          expect(usePhoStation(shift, 'noodles')).toBe(true)
        } else if (command === 'ingredient') {
          menu = choosePhoIngredient(menu!, key)
        } else if (command === 'confirm' && menu) {
          expect(usePhoStation(shift, 'assembly', menu)).toBe(true)
          menu = null
        }
        city.showPhoShift(shift, false, targetNow())
      }
      function walkTo(target: PhoTarget) {
        const station = typeof target === 'number' ? phoTables[target] : phoKitchen.find((item) => item.id === target)!
        const point = { x: station.x + (typeof target === 'number' ? -1.22 : 1.07), z: station.z }
        const waypoints = route(position, point, true)
        expect(waypoints.at(-1)).toEqual(point)
        for (const goal of waypoints) {
          const gap = () => Math.hypot(position.x - goal.x, position.z - goal.z)
          for (let frame = 0; frame < 300 && gap() > 0.17; frame++) {
            const candidates = arrows.map((key) => {
              expect(phoCommand(key.key, false, false)).toBe('walk')
              const vector = joystickWorldMove(key.x, key.y, phoYaw)
              const next = constrainLobbyWalk({
                x: position.x + vector.dx * 0.085,
                z: position.z + vector.dz * 0.085,
              }, true, true)
              return { next, distance: Math.hypot(next.x - goal.x, next.z - goal.z) }
            }).sort((a, b) => a.distance - b.distance)
            position = candidates[0].next
            advancePhoShift(shift, shift.elapsed + 30)
            checkArrival()
          }
          expect(gap()).toBeLessThanOrEqual(0.17)
        }
        expect(phoInteractionZone(position.x, position.z)).toBe(target)
      }

      expect(nextPhoTarget(shift)).toBe('noodles')
      walkTo('noodles')
      checkArrival()
      expect(shift.bowl.stage).toBe('cooking')
      expect(strainer.isEnabled()).toBe(true)
      const bubble = scene.getMeshByName('boiling water bubble')!
      expect(bubble.isEnabled()).toBe(true)
      if (shift.bowl.stage === 'cooking') advancePhoShift(shift, shift.bowl.since + 3_600)
      press('KeyZ')
      expect(bubble.isEnabled()).toBe(false)
      expect(shift.bowl).toMatchObject({ quality: 'perfect' })
      expect(city.phoCarry.isEnabled()).toBe(true)
      expect(broth.isEnabled()).toBe(false)
      walkTo('assembly')
      expect(menu).not.toBeNull()
      press('Digit1')
      if (shift.tutorial) {
        press('Digit4')
        press('Digit5')
      }
      press('KeyZ')
      walkTo('broth')
      expect(broth.isEnabled()).toBe(true)
      expect(trashGuide.isEnabled()).toBe(!shift.tutorial)
      walkTo(0)
      checkArrival()
      expect(shift.customers[0]?.phase).toBe('eating')
      expect(city.phoCarry.isEnabled()).toBe(false)
      expect(trashGuide.isEnabled()).toBe(false)
      expect(usePhoStation(shift, 0)).toBe(false)
    }

    const practice = startPhoShift(true)
    advancePhoShift(practice, 6 * 60_000)
    cookAndServe(practice)
    expect(practice).toMatchObject({ tutorial: 'ready', coins: 0, completed: 0, impatient: 0 })
    expect(coin.isEnabled()).toBe(false)
    expect(phoCommand('KeyZ', false, false)).toBe('context')

    const shift = startPhoShift()
    advancePhoShift(shift, 0)
    cookAndServe(shift)
    expect(shift.coins).toBe(0)
    const guest = shift.customers[0]!
    advancePhoShift(shift, shift.elapsed + phoEatMs(guest.id))
    expect(shift.departing?.phase).toBe('checkout')
    expect(shift.coins).toBe(0)
    advancePhoShift(shift, shift.trafficUntil)
    city.showPhoShift(shift)
    const payment = phoCoinDelta(shift, 0)
    expect(payment).toBeGreaterThan(0)
    expect(phoCoinDelta(shift, payment)).toBe(0)
    expect(coin.isEnabled()).toBe(true)
    expect(coin.layerMask & phoViewLayer).toBe(phoViewLayer)
    const guests = scene.transformNodes.filter((node) => node.name === 'city resident'
      && node.getChildMeshes().some((mesh) => mesh.layerMask & phoViewLayer))
    expect(guests).toHaveLength(9)
    expect(guests.every((guest) => guest.getChildMeshes().every((mesh) => mesh.layerMask & phoViewLayer))).toBe(true)

    const line = startPhoShift()
    advancePhoShift(line, 41_700)
    usePhoStation(line, 'noodles')
    advancePhoShift(line, 45_300)
    usePhoStation(line, 'noodles')
    usePhoStation(line, 'assembly', line.customers[0]!.order)
    usePhoStation(line, 'broth')
    usePhoStation(line, 0)
    for (let time = 45_300; time <= 64_000; time += 100) {
      advancePhoShift(line, time)
      city.showPhoShift(line)
      const visible = guests.filter((guest) => guest.isEnabled())
      for (let i = 0; i < visible.length; i++) {
        for (let j = i + 1; j < visible.length; j++) {
          const a = visible[i].position
          const b = visible[j].position
          expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.71)
        }
      }
    }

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

it('keeps kitchen shortcuts scoped to world, assembly and native dialog focus', () => {
  expect(phoCommand('ArrowUp', false, false)).toBe('walk')
  expect(phoCommand('ArrowUp', true, false)).toBeNull()
  expect(phoCommand('Space', false, false)).toBeNull()
  expect(phoCommand('Enter', false, false)).toBeNull()
  expect(phoCommand('KeyZ', false, false)).toBe('context')
  expect(phoCommand('KeyZ', true, false)).toBe('confirm')
  expect(phoCommand('KeyZ', true, true)).toBeNull()
  expect(phoCommand('Tab', true, false)).toBeNull()
  expect(phoCommand('Tab', false, false)).toBe('orders')
  expect(phoCommand('KeyQ', false, false)).toBe('discard')
  expect(phoCommand('Escape', true, false)).toBe('escape')
  expect(phoCommand('Escape', true, true)).toBeNull()
})
