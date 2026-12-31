import { cityEnterables, shipMooring, mooredShipWidthScale } from './walkmap'

const vertical = Math.PI / 2

// Preserve follow framing at neutral and use the entire elevation range in either direction.
export function walkElevation(base: number, look: number) {
  return base + look * (vertical - Math.sign(look) * base)
}

// The follow camera's state once a clip has pulled the horizontal follow in.
export type FollowFraming = { height: number; pitch: number }
// The lobby's wall and roof clips only shorten the horizontal follow; the ship
// rig does the same instead of sliding the camera down the clipped sightline
// into the walker's head. A minimum look-ahead keeps the camera framing the
// court ahead when the follow is pulled in to half a metre at the deck edge.
const minFollowLook = 2
const wideLookAhead = 1.5

export function walkFollowFraming(out: FollowFraming, camHeight: number, targetY: number, reach: number, clip: number, wide: number) {
  out.height = camHeight
  out.pitch = Math.atan2(targetY - camHeight, Math.max(reach * clip, minFollowLook) + wideLookAhead * wide)
}

// Lower the follow camera before its sightline crosses the plaza arch.
export function plazaGateCameraHeight(x: number, z: number, dx: number, dz: number, height: number) {
  return archCameraHeight(x, z, dx, dz, height, 26.6)
}

// Hold the follow camera under the door header of the enterable city building
// whose door plane the sightline crosses — the nursing home and the two shops.
// This is the same rule the plaza arch applies to its gate, so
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
// plane and the rig's small cosmetic sway. The half-turn puts the starboard aft
// rig from courtShipRig.ts (aftMast x=4.4, gaff sail inboard to x~1.2, bunting
// and spars between) at local -x, so the aft box is offset to starboard. Its
// inboard face sits half a metre past the deck's inclusive edge so the
// horizontal follow stops in front of the rig on the very edge.
export const shipRigBounds = [
  { x0: -5.3, x1: -0.6, z0: 9.5, z1: 13, y0: 0, y1: 11.1 },
  { x0: -0.8, x1: 0.8, z0: -13, z1: -10, y0: 1.2, y1: 4.9 },
  { x0: -0.7, x1: 0.7, z0: -11.5, z1: -9.9, y0: 0, y1: 6.6 },
]
// If a sightline still starts inside a box, keep a small positive clip so the
// follow camera never collapses to a zero-length offset.
export const minShipRigClip = 0.001

export function clipShipRig(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
  const localX = (x - shipMooring.x) / mooredShipWidthScale
  const localZ = (z - shipMooring.z) / mooredShipWidthScale
  let clip = 1
  dx /= mooredShipWidthScale
  dz /= mooredShipWidthScale
  for (let i = 0; i < shipRigBounds.length; i++) {
    const rig = shipRigBounds[i]
    if (dx === 0 && (localX < rig.x0 || localX > rig.x1)) continue
    if (dy === 0 && (y < rig.y0 || y > rig.y1)) continue
    if (dz === 0 && (localZ < rig.z0 || localZ > rig.z1)) continue

    const tx0 = dx === 0 ? -Infinity : (rig.x0 - localX) / dx
    const tx1 = dx === 0 ? Infinity : (rig.x1 - localX) / dx
    const ty0 = dy === 0 ? -Infinity : (rig.y0 - y) / dy
    const ty1 = dy === 0 ? Infinity : (rig.y1 - y) / dy
    const tz0 = dz === 0 ? -Infinity : (rig.z0 - localZ) / dz
    const tz1 = dz === 0 ? Infinity : (rig.z1 - localZ) / dz
    const enter = Math.max(Math.min(tx0, tx1), Math.min(ty0, ty1), Math.min(tz0, tz1))
    const exit = Math.min(Math.max(tx0, tx1), Math.max(ty0, ty1), Math.max(tz0, tz1))
    if (exit <= 0 || enter > exit) continue
    if (enter <= 0) {
      // A ray starting on a box face only collides when it turns into the box;
      // one looking away or sliding along the face stays clear.
      const xEnters = (localX > rig.x0 && localX < rig.x1) || (localX === rig.x0 ? dx > 0 : localX === rig.x1 ? dx < 0 : false)
      const yEnters = (y > rig.y0 && y < rig.y1) || (y === rig.y0 ? dy > 0 : y === rig.y1 ? dy < 0 : false)
      const zEnters = (localZ > rig.z0 && localZ < rig.z1) || (localZ === rig.z0 ? dz > 0 : localZ === rig.z1 ? dz < 0 : false)
      if (!xEnters || !yEnters || !zEnters) continue
    }
    const hit = enter > minShipRigClip ? enter : minShipRigClip
    if (hit < clip) clip = hit
  }
  return clip
}
