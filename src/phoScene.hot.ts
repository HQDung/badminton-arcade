import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { phoEntrance, phoWalkMs, type PhoCustomer } from './phoShift'

type PhoResident = { root: TransformNode; legs: AbstractMesh[]; shoes: AbstractMesh[]; arm: AbstractMesh }

export function posePhoCustomer(resident: PhoResident, table: { x: number; z: number }, customer: PhoCustomer, elapsed: number) {
  const age = elapsed - customer.since
  const seated = customer.phase === 'waiting' || customer.phase === 'eating'
  const leaving = customer.phase === 'leaving'
  const seatX = table.x - 0.75
  const aisleLength = phoEntrance.z - table.z
  const pathLength = aisleLength + seatX - phoEntrance.x
  const progress = Math.min(1, age / phoWalkMs)
  const distance = seated ? pathLength : (leaving ? 1 - progress : progress) * pathLength
  const x = phoEntrance.x + Math.max(0, distance - aisleLength)
  const z = phoEntrance.z - Math.min(distance, aisleLength)
  const step = Math.sin(age / 85)
  const lift = customer.phase === 'eating' ? (1 + Math.sin(age / 235)) * 0.5 : 0
  resident.root.position.set(x, seated ? -0.22 : Math.abs(step) * 0.045, z)
  resident.root.rotation.y = distance >= aisleLength
    ? (leaving ? -Math.PI / 2 : Math.PI / 2)
    : (leaving ? 0 : Math.PI)
  for (let i = 0; i < resident.legs.length; i++) {
    const stride = step * (i === 0 ? 1 : -1)
    const leg = resident.legs[i]
    const shoe = resident.shoes[i]
    leg.rotation.x = seated ? -Math.PI / 2 : stride * 0.36
    leg.position.y = seated ? 0.84 : 0.38
    leg.position.z = seated ? 0.25 : stride * 0.08
    shoe.position.y = seated ? 0.31 : 0.07 + Math.max(0, stride) * 0.08
    shoe.position.z = seated ? 0.43 : 0.06 + stride * 0.14
  }
  resident.arm.rotation.x = -lift * 1.5
  resident.arm.position.y = 0.96 + lift * 0.23
  resident.arm.position.z = lift * 0.16
}
