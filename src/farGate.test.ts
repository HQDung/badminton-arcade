import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Ray } from '@babylonjs/core/Culling/ray'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { makeGate, makeGateDeck } from './farGate'
import { parkPlantIds } from './friends'
import { farGate } from './gateLayout'
import { archHalf, gateScale, gateStones, gateIron } from './gateShapes'
import { makeGeometry } from './geometry'
import { makeSeeThrough } from './seeThrough'
import { seeThrough } from './seeThrough.hot'

function raise() {
  const scene = new Scene(new NullEngine())
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('eye', new Vector3(farGate.x, 4, farGate.z + 8), scene)
  const effect = makeSeeThrough(scene), geometry = makeGeometry(scene)
  return { scene, effect, gate: makeGate(scene, geometry, farGate, 1), deck: makeGateDeck(scene, geometry) }
}

it('towers over a person, and lets two walk through side by side', () => {
  const { gate } = raise(), top = Math.max(...gate.meshes.map((m) => { m.computeWorldMatrix(true); m.refreshBoundingInfo(); return m.getBoundingInfo().boundingBox.maximumWorld.y }))
  expect(top).toBeGreaterThan(6.4)
  expect(top).toBeLessThan(7.4)
  expect(archHalf * 2).toBeGreaterThan(3.8)
  expect(archHalf).toBeCloseTo(1.55 * gateScale, 5)
})

it('looks old, not like a toy: grey stone and dark iron only', () => {
  for (const { hex } of [...gateStones(), ...gateIron()]) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), high = Math.max(r, g, b), low = Math.min(r, g, b)
    expect((high - low) / (1 - Math.abs(high + low - 1)), hex).toBeLessThan(0.2)
  }
})

it('is quite clear: nothing at all hangs in the arch', () => {
  const { scene } = raise()
  for (const mesh of scene.meshes) expect(mesh.name).not.toMatch(/mirage|mist|veil/)
})

it('leaves the way open: no solid thing between its pillars', () => {
  const { gate } = raise(), hit = new Ray(new Vector3(farGate.x, 2.2, farGate.z + 6), new Vector3(0, 0, -1), 12)
  for (const mesh of gate.meshes) expect(hit.intersectsMesh(mesh).hit, mesh.name).toBe(false)
})

it('shows a pot for everyone who came along, without piling up meshes', () => {
  const { scene, gate, deck } = raise(), all = scene.meshes.length
  const grown = () => scene.meshes.filter((m) => m.name.startsWith('gate plant') && m.isEnabled()).map((m) => m.name.split(' ')[2])
  const shoots = () => scene.meshes.filter((m) => m.name.startsWith('gate shoot') && m.isEnabled()).length
  for (const ids of [[], ['ot', 'sen', 'chuoi'], parkPlantIds, ['ot']] as const) {
    deck.setPots(ids)
    expect(grown().sort()).toEqual([...ids].sort())
    expect(shoots()).toBe(6 - ids.length)
    expect(scene.meshes).toHaveLength(all)
  }
  const lights = scene.meshes.filter((m) => m.name.startsWith('gate light')), lit = () => lights.map(({ material }) => material!.name)
  gate.setLit(true)
  const bright = lit()
  gate.setLit(false)
  expect(lit()).not.toEqual(bright)
  gate.setLit(true)
  expect(lit()).toEqual(bright)
  expect(scene.meshes).toHaveLength(all)
  // Whatever stands between the camera and the walker can turn see-through.
  for (const mesh of scene.meshes.filter((m) => m.name.startsWith('gate'))) expect(mesh.material?.pluginManager?.getPlugin('SeeThrough'), mesh.name).toBeTruthy()
})

it('puts out one of its three lamps for each zombie that slipped through', () => {
  const { scene, gate } = raise(), lights = scene.meshes.filter((m) => m.name.startsWith('gate light'))
  const burning = () => lights.filter(({ material }) => material!.name.includes('lit')).length
  gate.setLamps(3)
  expect(burning()).toBe(3)
  gate.setLamps(1)
  expect(burning()).toBe(1)
  gate.setLamps(0)
  expect(burning()).toBe(0)
})

it('stays whole for whoever stands in front of it, and fades for whoever is behind it', () => {
  const { effect } = raise()
  const fading = (z: number) => {
    for (let i = 0; i < 40; i++) effect.step({ x: farGate.x + 0.1, y: 3.2, z: farGate.z + 7 }, { x: farGate.x, y: 0.04, z }, true, 0.05)
    return Array.from(seeThrough.fade).filter((v) => v > 0.5).length
  }
  expect(fading(farGate.z + 1)).toBe(0)
  expect(fading(farGate.z - 2)).toBeGreaterThan(0)
})

it('swings its leaves shut and flings them open only over there, where the losing film needs it', () => {
  const { scene, gate } = raise()
  expect(scene.meshes.some(({ name }) => name.startsWith('gate leaf'))).toBe(false)
  const there = makeGate(scene, makeGeometry(scene), farGate, -1), leaves = there.meshes.filter(({ name }) => name.startsWith('gate leaf'))
  expect(leaves).toHaveLength(2)
  const reachIn = () => leaves.map((m) => { m.computeWorldMatrix(true); const { minimumWorld, maximumWorld } = m.getBoundingInfo().boundingBox; return Math.min(Math.abs(minimumWorld.x - farGate.x), Math.abs(maximumWorld.x - farGate.x)) })
  const open = reachIn()
  there.swing(1, 0)
  for (const [i, gap] of reachIn().entries()) { expect(gap).toBeLessThan(0.2); expect(open[i]).toBeGreaterThan(1) }
  there.swing(1, 1)
  for (const gap of reachIn()) expect(gap).toBeGreaterThan(1)
  gate.swing(1, 1)
})
