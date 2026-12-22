import { describe, expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'

vi.mock('@babylonjs/core/Loading/sceneLoader', () => ({
  LoadAssetContainerAsync: vi.fn(async () => { throw new Error('GLB missing') }),
}))

import { cemeteryCloseFov } from './cemetery'
import { spotThings, type HauntEvent, type ThingId } from './cemeteryHaunt'
import { cemeterySpots, cemeteryTargets, makeCemeteryStage } from './cemeteryStage'
import { makeCity } from './city'
import { makeGeometry } from './geometry'
import { cemeteryGraveStones, cemeteryKeeper, cemeteryLanterns, cemeteryTrees, cityStops } from './walkmap'
import { copyFor } from './i18n'

vi.stubGlobal('OffscreenCanvas', class {
  getContext() {
    return new Proxy({}, {
      get: (_target, key) => key === 'measureText' ? () => ({ width: 100 })
        : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {},
      set: () => true,
    })
  }
})

function setUp(renderWidth = 390, renderHeight = 844) {
  const scene = new Scene(new NullEngine({ renderWidth, renderHeight, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 }))
  scene.useRightHandedSystem = true
  const camera = new TargetCamera('eye', Vector3.Zero(), scene)
  camera.fov = cemeteryCloseFov(renderWidth / renderHeight)
  const geometry = makeGeometry(scene)
  const stage = makeCemeteryStage(scene, geometry)
  const events: HauntEvent[] = []
  stage.setListener((event) => events.push(event))
  let now = 1000
  // Stands somewhere for a while and, at a close-up place, looks from its eye.
  const stand = (x: number, z: number, ms: number) => {
    for (let t = 0; t < ms; t += 50) stage.animate(now += 50, x, z, true, false)
    const focus = stage.focus
    if (focus?.eye && focus.look) {
      camera.position.copyFrom(focus.eye)
      camera.setTarget(focus.look)
      camera.getViewMatrix(true)
      camera.getProjectionMatrix(true)
    }
  }
  const screen = (id: ThingId) => {
    const at = Vector3.TransformCoordinates(cemeteryTargets[id].point, camera.getViewMatrix().multiply(camera.getProjectionMatrix()))
    return { x: (at.x + 1) / 2, y: (1 - at.y) / 2 }
  }
  return { scene, geometry, stage, events, stand, screen }
}
const place = (id: string) => cemeterySpots.find((spot) => spot.id === id)!
const settle = (stage: ReturnType<typeof setUp>['stage'], stand: ReturnType<typeof setUp>['stand'], x: number, z: number) => {
  for (let i = 0; i < 40 && stage.haunt.busy; i++) stand(x, z, 500)
}

describe('cemetery stage', () => {
  it.each([['a portrait phone', 390, 844], ['a tablet', 820, 1180], ['a wide desktop', 1440, 810]])('keeps everything touchable on %s at every close view', (_name, width, height) => {
    const { scene, stage, stand, screen } = setUp(width, height)
    for (const spot of cemeterySpots) {
      if (!spot.eye) { expect(stage.focus).toBeUndefined(); continue }
      stand(spot.x, spot.z, 600)
      expect(stage.focus?.id, spot.id).toBe(spot.id)
      for (const id of spotThings[spot.id] as readonly ThingId[]) {
        const { x, y } = screen(id)
        expect(x, `${id} x`).toBeGreaterThan(0.03)
        expect(x, `${id} x`).toBeLessThan(0.97)
        expect(y, `${id} y`).toBeGreaterThan(0.08)
        expect(y, `${id} y`).toBeLessThan(0.92)
      }
    }
    scene.dispose()
  }, 30000)

  it('keeps lanterns, trees and gravestones out of the way of every close view', () => {
    const standing = [...cemeteryLanterns, ...cemeteryTrees, ...cemeteryGraveStones.map((stone) => ({ x: (stone.x0 + stone.x1) / 2, z: (stone.z0 + stone.z1) / 2 }))]
    for (const { id, eye, look } of cemeterySpots) {
      if (!eye || !look) continue
      const along = Math.hypot(look.x - eye.x, look.z - eye.z)
      const dx = (look.x - eye.x) / along
      const dz = (look.z - eye.z) / along
      for (const { x, z } of standing) {
        const ahead = (x - eye.x) * dx + (z - eye.z) * dz
        const aside = Math.abs((x - eye.x) * dz - (z - eye.z) * dx)
        if (ahead > -0.5 && ahead < along) expect(aside, `${id} from ${x}, ${z}`).toBeGreaterThan(1.2)
      }
    }
  })

  it('lets go of the close view the moment the visitor walks', () => {
    const { scene, stage, stand } = setUp()
    const { x, z } = place('mirror')
    stand(x, z, 600)
    expect(stage.focus?.id).toBe('mirror')
    stand(x + 0.2, z, 50)
    expect(stage.focus).toBeUndefined()
    scene.dispose()
  }, 30000)

  it('turns a tap on a thing into a touch, and a tap on nothing into none', () => {
    const { scene, stage, events, stand, screen } = setUp()
    const { x, z } = place('altar')
    stand(x, z, 600)
    settle(stage, stand, x, z)
    events.length = 0
    expect(stage.tap(0.5, 0.02)).toBe(false)
    const lit = stage.haunt.state.lamp
    const lamp = screen('lamp')
    expect(stage.tap(lamp.x, lamp.y)).toBe(true)
    settle(stage, stand, x, z)
    expect(events.some((event) => event.type === 'sound')).toBe(true)
    expect(typeof lit).toBe('boolean')
    scene.dispose()
  }, 30000)

  it('lifts the cloth under a finger and lets it fall, and rubs moss away', () => {
    const { scene, stage, stand, screen } = setUp()
    const mirror = place('mirror')
    stand(mirror.x, mirror.z, 600)
    settle(stage, stand, mirror.x, mirror.z)
    const cloth = screen('cloth')
    expect(stage.grab(cloth.x, cloth.y)).toBe(true)
    stage.drag(cloth.x, cloth.y - 0.15)
    expect(stage.haunt.state.cloth).toBeGreaterThan(0.2)
    stage.release()

    const stone = place('stone')
    settle(stage, stand, stone.x, stone.z)
    stand(stone.x, stone.z, 600)
    settle(stage, stand, stone.x, stone.z)
    const before = stage.haunt.state.mossLeft
    const moss = screen('moss')
    expect(stage.grab(moss.x, moss.y)).toBe(true)
    stage.drag(moss.x, moss.y)
    expect(stage.haunt.state.mossLeft).toBeLessThan(before)
    stage.release()
    scene.dispose()
  }, 30000)

  it('works through a place with the one button alone', () => {
    const { scene, stage, stand } = setUp()
    const { x, z } = place('altar')
    stand(x, z, 600)
    const pressed = new Set<ThingId>()
    for (let i = 0; i < 12; i++) {
      settle(stage, stand, x, z)
      const id = stage.offer()
      if (id) pressed.add(id)
      stage.act()
      stand(x, z, 100)
    }
    expect(pressed.size).toBeGreaterThanOrEqual(5)
    scene.dispose()
  }, 30000)

  it('names every touchable thing for screen readers in both languages', () => {
    for (const id of Object.keys(cemeteryTargets) as ThingId[]) {
      expect(copyFor.en.city.haunt[id].length, id).toBeGreaterThan(2)
      expect(copyFor.vi.city.haunt[id].length, id).toBeGreaterThan(2)
    }
  })
})

describe('cemetery frame update', () => {
  it('never throws wherever the walker is, even with every model missing', () => {
    const { scene, geometry } = setUp()
    const material = geometry.paint('test', '#ffffff')
    const city = makeCity(scene, geometry, (color, x, y, z, w, h, d, into) => {
      const mesh = geometry.box(color, x, y, z, w, h, d, material)
      into?.push(mesh)
      return mesh
    })
    let now = 1000
    for (const spot of [cityStops['am-thuc'], cityStops.race, { x: -140, z: -8 }, cemeteryKeeper, ...cemeterySpots, { x: 0, z: 0 }]) {
      for (let frame = 0; frame < 30; frame++) {
        now += 33
        if (frame % 10 === 9) city.cemetery.act()
        expect(() => city.animateCemetery(now, spot.x, spot.z, false), `${spot.x},${spot.z}`).not.toThrow()
      }
    }
    scene.dispose()
  }, 60000)
})
