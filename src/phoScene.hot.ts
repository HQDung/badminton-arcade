import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { makeAthlete } from './athlete'
import { jumpGestureHeight } from './social.hot'
import { phoCashier, phoKitchen, type PhoCustomer, type PhoShift } from './phoShift'

type PhoResident = { root: TransformNode; legs: AbstractMesh[]; shoes: AbstractMesh[]; arm: AbstractMesh }
type SteamVent = { x: number; z: number; wisps: AbstractMesh[] }
type Table = { x: number; z: number }

function poseLimbs(resident: PhoResident, seated: boolean, step: number, lift: number) {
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

export function resetPhoHost(resident: PhoResident) {
  resident.root.position.set(-39.49, 0, 24.28)
  resident.root.rotation.y = -Math.PI * 0.75
  poseLimbs(resident, false, 0, 0)
}

export function posePhoCustomer(resident: PhoResident, customer: PhoCustomer, elapsed: number, reduced = false) {
  const seated = customer.phase === 'waiting' || customer.phase === 'eating' || customer.phase === 'awaiting-checkout'
  const motion = customer.motion
  let x = customer.position.x
  let z = customer.position.z
  let yaw = customer.phase === 'queued' ? Math.PI : Math.PI * 0.5
  let step = 0
  if (motion && elapsed < motion.end) {
    const t = Math.max(0, (elapsed - motion.start) / (motion.end - motion.start))
    let distance = t * motion.distance
    for (let i = 1; i < motion.points.length; i++) {
      const from = motion.points[i - 1]
      const to = motion.points[i]
      const dx = to.x - from.x
      const dz = to.z - from.z
      const length = Math.hypot(dx, dz)
      if (length < 0.001) continue
      if (distance <= length) {
        const progress = distance / length
        x = from.x + dx * progress
        z = from.z + dz * progress
        yaw = Math.atan2(dx, dz)
        break
      }
      distance -= length
    }
    if (!reduced && t > 0) step = Math.sin((elapsed - motion.start) / 85)
  }
  const lift = customer.phase === 'eating' ? (reduced ? 0.45 : (1 + Math.sin((elapsed - customer.since) / 235)) * 0.5) : 0
  resident.root.position.set(x, seated ? -0.22 : Math.abs(step) * 0.045, z)
  resident.root.rotation.y = yaw
  poseLimbs(resident, seated, step, lift)
}

export function stepPhoKitchen(vents: SteamVent[], bubbles: AbstractMesh[], strainer: TransformNode, shift: PhoShift | null, reduced: boolean) {
  const active = shift !== null
  const elapsed = shift?.elapsed ?? 0
  const cooking = shift?.bowl.stage === 'cooking'
  for (let i = 0; i < vents.length; i++) {
    const vent = vents[i]
    const rate = i === 0 && cooking ? 0.00125 : 0.00062
    for (let j = 0; j < vent.wisps.length; j++) {
      const mesh = vent.wisps[j]
      const p = ((reduced ? 0 : elapsed * rate) + j / vent.wisps.length) % 1
      mesh.setEnabled(active && (!reduced || j < 2))
      mesh.position.set(vent.x + Math.sin(j * 4.1 + p) * p * 0.29, 1.60 + p * 0.67, vent.z + Math.cos(j * 3.4) * p * 0.29)
      mesh.scaling.setAll(0.7 + 1.15 * p)
      mesh.visibility = (1 - p) * (i === 0 && !cooking ? 0.29 : 0.60)
    }
  }
  for (let i = 0; i < bubbles.length; i++) {
    const bubble = bubbles[i]
    const t = ((reduced ? 0 : elapsed / 510) + i * 0.31) % 1
    bubble.setEnabled(active && cooking && (!reduced || i === 0))
    bubble.position.set(phoKitchen[0].x + Math.sin(i * 2.3) * 0.20, 1.55 + t * 0.12,
      phoKitchen[0].z + Math.cos(i * 2.3) * 0.20)
    bubble.scaling.setAll(0.67 + t * 0.8)
  }
  strainer.setEnabled(active)
  strainer.position.set(phoKitchen[0].x + (cooking ? 0 : 0.11),
    cooking ? 1.53 + (reduced ? 0 : Math.sin(elapsed / 130) * 0.035) : 1.72, phoKitchen[0].z)
  strainer.rotation.z = cooking ? 0 : -0.34
}

export function stepPhoServiceEffect(reaction: AbstractMesh, table: Table, shift: PhoShift | null, index: number, reduced: boolean) {
  const event = shift?.lastRejection?.table === index ? shift.lastRejection : shift?.lastServe
  const age = shift && event?.table === index ? shift.elapsed - event.at : Infinity
  const active = age < 1450
  const progress = active && !reduced ? age / 1450 : 0
  reaction.setEnabled(active)
  reaction.position.set(table.x - 0.82, 1.78 + progress * 0.64, table.z)
  reaction.rotation.set(0, 0, Math.PI * 0.25)
  reaction.visibility = 1 - progress
}

export function stepPhoCheckoutEffect(coins: AbstractMesh[], shift: PhoShift | null, reduced: boolean) {
  const payment = shift?.lastPayment
  const age = shift && payment ? shift.elapsed - payment.at : Infinity
  const active = age < 1700
  const progress = active && !reduced ? age / 1700 : 0
  for (let i = 0; i < coins.length; i++) {
    const coin = coins[i]
    coin.setEnabled(active && (!reduced || i === 0))
    coin.position.set(phoCashier.x + (i - 1) * 0.23, 1.02 + progress * 1.43 + i * 0.15, phoCashier.z)
    coin.rotation.set(0, progress * 6 + i * 0.4, 0)
    coin.visibility = 1 - progress * 0.95
  }
}

export function posePhoPlayerCelebration(pivot: TransformNode, body: Pick<ReturnType<typeof makeAthlete>, 'walk'>,
  facing: number, elapsed: number, reduced: boolean) {
  const time = elapsed / 1000
  const jump = time < 1.68 && !reduced ? jumpGestureHeight(time % 0.84) : 0
  pivot.position.y = jump * 0.64
  pivot.rotation.set(0, facing, 0)
  body.walk(0, false, 0, 'Dance', reduced ? 0 : time)
}
