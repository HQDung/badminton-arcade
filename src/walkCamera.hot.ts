import { cityEnterables, festivalZ, shipMooring } from './walkmap'

const vertical = Math.PI / 2

// Preserve follow framing at neutral and use the entire elevation range in either direction.
export function walkElevation(base: number, look: number) {
  return base + look * (vertical - Math.sign(look) * base)
}

// Lower the follow camera before its sightline crosses the plaza arch.
export function plazaGateCameraHeight(x: number, z: number, dx: number, dz: number, height: number) {
  return archCameraHeight(x, z, dx, dz, height, 26.6)
}

export function festivalGateCameraHeight(x: number, z: number, dx: number, dz: number, height: number) {
  return archCameraHeight(z - festivalZ, x, dz, dx, height, -18)
}

// Hold the follow camera under the door header of the enterable city building
// whose door plane the sightline crosses — the nursing home and the two shops.
// This is the same rule the plaza and festival arches apply to their gates, so
// walking in through a city door never parks the camera behind the lintel.
export function cityGateCameraHeight(x: number, z: number, dx: number, dz: number, height: number) {
  let result = height
  for (let i = 0; i < cityEnterables.length; i++) {
    const entry = cityEnterables[i]
    const door = entry.door
    const half = door.width / 2 - 0.1
    if (door.side === 'north' || door.side === 'south') {
      const plane = door.side === 'north' ? entry.outer.z1 : entry.outer.z0
      result = archCameraHeight(x - door.at, z, dx, dz, result, plane, half)
    } else {
      const plane = door.side === 'east' ? entry.outer.x1 : entry.outer.x0
      result = archCameraHeight(z - door.at, x, dz, dx, result, plane, half)
    }
  }
  return result
}

function archCameraHeight(x: number, z: number, dx: number, dz: number, height: number, gateZ: number, half = 1.9) {
  const t = dz === 0 ? 0 : Math.max(0, Math.min(1, (gateZ - z) / dz))
  const sideways = Math.abs(x + dx * t)
  const depth = Math.abs(z + dz * t - gateZ)
  const weight = Math.max(0, 1 - Math.max((sideways - half) / 0.8, (depth - 0.8) / 1.2))
  return height - Math.max(0, height - 2.15) * Math.min(1, weight)
}

// Deck-relative bounds after the lobby ship's half-turn. Leave room for the near
// plane and the rig's small cosmetic sway.
const shipRigBounds = [
  { x: 0.8, z0: 9.5, z1: 18.4, y0: 1.4, y1: 10.7 },
  { x: 0.8, z0: 9, z1: 10.8, y0: 0, y1: 12.6 },
  { x: 0.8, z0: -13, z1: -10, y0: 1.2, y1: 4.9 },
  { x: 0.7, z0: -11.5, z1: -9.9, y0: 0, y1: 6.6 },
]

export function clipShipRig(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const localX = x - shipMooring.x
  const localZ = z - shipMooring.z
  let clip = 1
  for (let i = 0; i < shipRigBounds.length; i++) {
    const rig = shipRigBounds[i]
    if (dx === 0 && Math.abs(localX) > rig.x) continue
    if (dy === 0 && (y < rig.y0 || y > rig.y1)) continue
    if (dz === 0 && (localZ < rig.z0 || localZ > rig.z1)) continue

    const tx0 = dx === 0 ? -Infinity : (-rig.x - localX) / dx
    const tx1 = dx === 0 ? Infinity : (rig.x - localX) / dx
    const ty0 = dy === 0 ? -Infinity : (rig.y0 - y) / dy
    const ty1 = dy === 0 ? Infinity : (rig.y1 - y) / dy
    const tz0 = dz === 0 ? -Infinity : (rig.z0 - localZ) / dz
    const tz1 = dz === 0 ? Infinity : (rig.z1 - localZ) / dz
    const enter = Math.max(Math.min(tx0, tx1), Math.min(ty0, ty1), Math.min(tz0, tz1))
    const exit = Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1), Math.max(tz0, tz1))
    if (enter > 0 && enter <= exit) clip = Math.min(clip, enter)
  }
  return clip
}
