// Pure view configuration for the Casilô model viewer and the city adapter.
// No Babylon or DOM imports: the camera framing, floor cutaway and model list
// stay testable alongside the layout.
import {
  casiloFloor, casiloFloors, casiloGamesOnFloor, casiloModelIds,
  type CasiloFloorId, type CasiloModelId,
} from './casiloLayout'

export type CasiloViewId = 'exterior' | 'lobby' | 'floor-1' | 'floor-2' | 'floor-3'

export const casiloViewIds: readonly CasiloViewId[] = ['exterior', 'lobby', 'floor-1', 'floor-2', 'floor-3']

export type CasiloViewCamera = {
  target: readonly [x: number, y: number, z: number]
  /** ArcRotateCamera angles: alpha around +Y, beta from +Y (0 = top). */
  alpha: number
  beta: number
  radius: number
  minBeta: number
  maxBeta: number
  minRadius: number
  maxRadius: number
  /** Viewer-only horizontal cutaway height; null keeps the whole model. */
  clipY: number | null
}

export function casiloViewFloor(view: CasiloViewId): CasiloFloorId | undefined {
  if (view === 'exterior') return undefined
  return view === 'lobby' ? 0 : view === 'floor-1' ? 1 : view === 'floor-2' ? 2 : 3
}

export function casiloViewModels(view: CasiloViewId): readonly CasiloModelId[] {
  if (view === 'exterior' || view === 'lobby') return [view]
  const floor = casiloViewFloor(view)!
  return [casiloFloor(floor).model, ...casiloGamesOnFloor(floor).map((game) => game.model)]
}

export function casiloViewCamera(view: CasiloViewId): CasiloViewCamera {
  const floorId = casiloViewFloor(view)
  if (floorId === undefined) {
    return {
      target: [0, 8.4, 0], alpha: -Math.PI / 2 + 0.46, beta: 1.24, radius: 38,
      minBeta: 0.55, maxBeta: 1.5, minRadius: 16, maxRadius: 58, clipY: null,
    }
  }
  const floor = casiloFloor(floorId)
  return {
    // A steep three-quarter view from the south side sees into every room
    // once the viewer cuts only the ceiling slab away (casiloViewClip).
    target: [0, floor.floorY + 0.9, 0], alpha: -Math.PI / 2, beta: 0.64, radius: 31,
    minBeta: 0.2, maxBeta: 1.12, minRadius: 11, maxRadius: 44,
    clipY: casiloViewClipping(floorId),
  }
}

/** Just above the ceiling slab's underside, so the full walls and every tall prop survive. */
export function casiloViewClipping(floorId: CasiloFloorId): number {
  return casiloFloor(floorId).ceilingY + 0.006
}

/** Camera height in the viewer stays above the clipped floor, never under the mesh. */
export function casiloViewCameraY(view: CasiloViewId, radius = casiloViewCamera(view).radius, beta = casiloViewCamera(view).beta): number {
  const config = casiloViewCamera(view)
  return config.target[1] + radius * Math.cos(beta)
}

export const casiloViewAllModelsCovered = (): boolean =>
  casiloViewIds.every((view) => casiloViewModels(view).every((id) => casiloModelIds.includes(id)))
export const casiloFloorsCovered = (): boolean => casiloFloors.every((floor) => casiloViewIds.includes(floor.model))
