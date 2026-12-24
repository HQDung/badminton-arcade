// The fishing wharf: a deck of its own on the sea south of the city, straight on
// from the end of the avenue. Its numbers serve the walk map, both maps and the
// 3D wharf (fishingWharf.ts). No DOM or Babylon.
import type { Point, Rect } from './walkmap'

const x = -71
export const wharfBridge: Rect = { x0: x - 2.2, x1: x + 2.2, z0: -16.1, z1: -9 }
export const wharfDeck: Rect = { x0: x - 12, x1: x + 12, z0: -27.5, z1: -16 }
export const wharfJetty: Rect = { x0: x - 1.7, x1: x + 1.7, z0: -36.5, z1: -27.4 }
// Everything a walk between two points of the wharf may cross.
export const wharfArea: Rect = { x0: wharfDeck.x0, x1: wharfDeck.x1, z0: wharfJetty.z0, z1: wharfBridge.z1 }
// The way there from the city: from the avenue, over the bridge.
export const wharfMouth: Point = { x, z: -8 }
export const wharfEntry: Point = { x, z: -17 }
export const fishingSpot: Point = { x, z: -34.6 }
export const nearFishingSpot = (at: Point) => Math.hypot(at.x - fishingSpot.x, at.z - fishingSpot.z) < 1.25

export const onWharf = (at: Point) => [wharfBridge, wharfDeck, wharfJetty].some((r) => (
  at.x >= r.x0 && at.x <= r.x1 && at.z >= r.z0 && at.z <= r.z1
))
// On the wharf and off the city's own ground.
export const outOnWharf = (at: Point) => at.z < -10 && at.x >= wharfArea.x0 && at.x <= wharfArea.x1

// The aquarium, the anglers, the grill, the crane and the photo board keep the
// numbers they were made with, on a deck that looked west over z = 30.2. The
// whole set is turned a quarter to look south over the wharf's far edge.
export const dockTurn = -Math.PI / 2
export const dockOrigin: Point = { x: x + 30.2, z: wharfDeck.z0 + 30.75 }
export const fromDock = (at: Point): Point => ({ x: dockOrigin.x - at.z, z: dockOrigin.z + at.x })
export const toDockX = (z: number) => z - dockOrigin.z
export const toDockZ = (x: number) => dockOrigin.x - x
const turned = (dx: number, dz: number, hx: number, hz: number): Rect => {
  const at = fromDock({ x: dx, z: dz })
  return { x0: at.x - hz, x1: at.x + hz, z0: at.z - hx, z1: at.z + hx }
}
const about = (cx: number, cz: number, hx: number, hz: number): Rect => ({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz })

export const baitHut: Rect = about(-62.7, -20.6, 2.5, 1.9)
export const wharfTable: Point = { x: -78.6, z: -20.6 }
// On the corners of the railing, out of everyone's way.
export const wharfLamps: readonly Point[] = [
  { x: -83.2, z: -15.8 }, { x: -58.8, z: -15.8 }, { x: -83.2, z: -27.7 }, { x: -58.8, z: -27.7 }, { x: -72.9, z: -36.6 },
]
export const wharfBoat: Point = { x: -84.9, z: -21.8 }
// The gate stands on the bridge's edges, clear of the way.
export const wharfGate = { z: -13.4, half: 2.2 }
export const craneFootprint = turned(-29.8, 33.4, 0.8, 0.54)
export const wharfSolids: readonly Rect[] = [
  turned(-27.1, 26, 0.99, 0.36), // the aquarium
  turned(-30.28, 26.8, 0.32, 0.3), turned(-29.35, 27.61, 0.29, 0.38), // the anglers
  turned(-27.1, 33.315, 1.05, 0.615), // the grill
  baitHut, about(wharfTable.x, wharfTable.z, 1.6, 1.55), // the table and its benches
]
