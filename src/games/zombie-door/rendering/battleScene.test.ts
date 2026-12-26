import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { EngineStore } from '@babylonjs/core/Engines/engineStore'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../doorModels', async (load) => {
  const real = await load<typeof import('../../../doorModels')>()
  const { doorGroups, doorShapes } = await import('../../../doorShapes')
  return { ...real, loadDoorModels: async () => Object.fromEntries(real.doorModelNames.map((name) => [name, Object.fromEntries(doorGroups[name].map((g) => [g, real.joined(doorShapes[name][g])]))])) }
})

import { aimFrom, createBattle, lawn, lanes, plantAt, shoot, type Battle } from '../gameplay/battle'
import { stepBattle } from '../gameplay/battle.hot'
import { drawBattle, mountBattle } from './battleScene'

const team = (['duaHau', 'ot', 'sauRieng', 'chuoi', 'chomChom', 'sen'] as const).map((id) => ({ id, hearts: 3 as const }))
const canvasOf = (width: number, height: number) => ({ clientWidth: width, clientHeight: height }) as HTMLCanvasElement
async function open(width = 390, height = 844) {
  const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 1 })
  const view = mountBattle(canvasOf(width, height), engine)
  await view.ready
  const scene = EngineStore.Instances.at(-1)!.scenes[0]
  const drawn = (name: string) => {
    const mesh = scene.meshes.find((m) => m.name === name) as unknown as { thinInstanceCount: number; isEnabled(): boolean }
    return mesh.isEnabled() ? mesh.thinInstanceCount : 0
  }
  return { view, scene, engine, drawn }
}
const crowd = (): Battle => {
  const b = createBattle({ id: 1, gap: 0.01, waves: [{ size: 64, tough: 20 }] }, team, 3)
  b.wait = 0
  return b
}

describe('the scene of a fight', () => {
  it('draws a full field without making a mesh on the way', async () => {
    const { view, scene, drawn } = await open()
    const b = crowd()
    b.light = 9999
    lanes.forEach((x, lane) => [2.5, 0, -2.5, -5].forEach((z, row) => plantAt(b, team[(lane + row) % 6].id, x, z)))
    view.show(b)
    const meshes = scene.meshes.length
    for (let i = 0; i < 300; i++) {
      stepBattle(b, 1 / 60)
      if (i % 50 === 0) shoot(b, aimFrom(i % 3 * 40 - 40, 90))
      drawBattle(scene, 1 / 60)
    }
    expect(scene.meshes.length).toBe(meshes)
    expect(drawn('zombie body') + drawn('zombie-toc body')).toBe(b.foes.filter((f) => f.on).length)
    expect(drawn('sen plant')).toBe(1)
    view.dispose()
    expect(scene.meshes).toHaveLength(0)
  })

  it('does not draw whoever is gone', async () => {
    const { view, scene, drawn } = await open()
    const b = crowd()
    view.show(b)
    for (let i = 0; i < 100; i++) stepBattle(b, 1 / 60)
    b.foes.forEach((f, i) => { if (i > 2) f.on = false })
    drawBattle(scene, 1 / 60)
    expect(drawn('zombie head') + drawn('zombie-toc head')).toBe(3)
    b.foes.forEach((f) => { f.on = false })
    drawBattle(scene, 1 / 60)
    expect(drawn('zombie head')).toBe(0)
    view.dispose()
  })

  it.each([[390, 844], [360, 640], [844, 390]])('finds any spot of the lawn under the finger at %i by %i', async (width, height) => {
    const { view } = await open(width, height)
    for (let x = lawn.x0; x <= lawn.x1; x += 0.5) for (let z = lawn.z0; z <= lawn.z1; z += 0.7) {
      const at = view.spotPoint(x, z)
      expect(at.x).toBeGreaterThan(0)
      expect(at.x).toBeLessThan(1)
      const spot = view.spotAt(at.x, at.y)!
      expect(spot.x).toBeCloseTo(x, 3)
      expect(spot.z).toBeCloseTo(z, 3)
    }
    // A finger just past the edge means the edge; the sky and the sling mean nothing.
    const edge = view.spotPoint(lawn.x1 + 0.3, 0)
    expect(view.spotAt(edge.x, edge.y)!.x).toBe(lawn.x1)
    expect(view.spotAt(0.5, 0.02)).toBeNull()
    expect(view.spotAt(view.slingPoint().x, view.slingPoint().y)).toBeNull()
    view.dispose()
  })

  it('finds a drop of light under the finger, and only there', async () => {
    const { view, scene } = await open()
    const b = createBattle({ id: 1, gap: 5, waves: [{ size: 1, tough: 0 }] }, team)
    Object.assign(b.drops[4], { on: true, x: 1.1, z: 3.7, left: 5 })
    view.show(b)
    drawBattle(scene, 1 / 60)
    const at = view.dropPoint(4)
    expect(view.dropAt(at.x, at.y)).toBe(4)
    expect(view.dropAt(at.x, at.y - 0.3)).toBe(-1)
    b.drops[4].on = false
    expect(view.dropAt(at.x, at.y)).toBe(-1)
    view.dispose()
  })
})
