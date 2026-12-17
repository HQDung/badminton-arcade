import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { expect, it } from 'vitest'
import { makeGeometry } from './geometry'
import { posePhoCustomer } from './phoScene.hot'
import { phoEntrance, phoTables, phoWalkMs, type PhoCustomer } from './phoShift'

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
