import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { phoRoom } from './phoShift'
import { constrain, type Point } from './walkmap'

export const phoYaw = 0.43
export const phoPitch = -0.92
export const phoViewX = (phoRoom.x0 + phoRoom.x1) * 0.5
export const phoViewZ = (phoRoom.z0 + phoRoom.z1) * 0.5
export const phoViewY = 1.0
const halfWidth = (phoRoom.x1 - phoRoom.x0) * 0.5
const halfDepth = (phoRoom.z1 - phoRoom.z0) * 0.5
const width = Math.cos(phoYaw) * halfWidth + Math.sin(phoYaw) * halfDepth
const height = Math.sin(-phoPitch) * (Math.sin(phoYaw) * halfWidth + Math.cos(phoYaw) * halfDepth)
  + Math.cos(phoPitch) * 1.2

// Leave room for tickets and the bottom controls while retaining every station.
export function phoViewHalfHeight(aspect: number): number {
  return Math.max((width + 0.38) / aspect, (height + 0.28) / (aspect < 0.82 ? 0.58 : 0.71))
}

export function framePhoCamera(camera: FreeCamera, aspect: number) {
  const radius = 24
  const horizontal = radius * Math.cos(phoPitch)
  camera.position.set(phoViewX + horizontal * Math.sin(phoYaw), phoViewY - radius * Math.sin(phoPitch),
    phoViewZ + horizontal * Math.cos(phoYaw))
  camera.rotation.set(phoPitch, phoYaw, 0)
  const half = phoViewHalfHeight(aspect)
  camera.orthoLeft = -half * aspect
  camera.orthoRight = half * aspect
  camera.orthoTop = half * 1.04
  camera.orthoBottom = -half * 0.96
}

export function constrainLobbyWalk(point: Point, open: boolean, insidePho: boolean) {
  if (insidePho) {
    point.x = Math.min(phoRoom.x1 - 0.48, Math.max(phoRoom.x0 + 0.48, point.x))
    point.z = Math.min(phoRoom.z1 - 0.48, Math.max(phoRoom.z0 + 0.48, point.z))
  }
  return constrain(point, open)
}
