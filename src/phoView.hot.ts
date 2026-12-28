import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { phoRoom } from './phoShift'
import { constrain, type Point } from './walkmap'

export const phoViewLayer = 0x10000000
export const phoYaw = 0.43
export const phoPitch = -0.92
export const phoViewX = (phoRoom.x0 + phoRoom.x1) * 0.5
export const phoViewZ = (phoRoom.z0 + phoRoom.z1) * 0.5
export const phoViewY = 1.35
const halfWidth = (phoRoom.x1 - phoRoom.x0) * 0.5
const halfDepth = (phoRoom.z1 - phoRoom.z0) * 0.5
const width = Math.cos(phoYaw) * halfWidth + Math.sin(phoYaw) * halfDepth
const height = Math.sin(-phoPitch) * (Math.sin(phoYaw) * halfWidth + Math.cos(phoYaw) * halfDepth)
  + Math.cos(phoPitch) * phoViewY

export function framePhoCamera(camera: FreeCamera, aspect: number) {
  const radius = 24
  const horizontal = radius * Math.cos(phoPitch)
  camera.position.set(phoViewX + horizontal * Math.sin(phoYaw), phoViewY - radius * Math.sin(phoPitch),
    phoViewZ + horizontal * Math.cos(phoYaw))
  camera.rotation.set(phoPitch, phoYaw, 0)
  // Reserve space above for order tickets and below for station controls.
  const portrait = aspect < 0.82
  const topInset = portrait ? 0.25 : 0.07
  const bottomInset = portrait ? 0.13 : 0.09
  const half = Math.max(width / aspect, height / (1 - topInset - bottomInset)) / 0.88
  const center = half * (topInset - bottomInset)
  camera.orthoLeft = -half * aspect
  camera.orthoRight = half * aspect
  camera.orthoTop = half + center
  camera.orthoBottom = -half + center
}

export function constrainLobbyWalk(point: Point, open: boolean, insidePho: boolean) {
  if (insidePho) {
    point.x = Math.min(phoRoom.x1 - 0.48, Math.max(phoRoom.x0 + 0.48, point.x))
    point.z = Math.min(phoRoom.z1 - 0.48, Math.max(phoRoom.z0 + 0.48, point.z))
  }
  return constrain(point, open, insidePho)
}
