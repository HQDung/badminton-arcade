// The fishing wharf off the club’s east aisle. Its numbers serve the walk map, both maps and the
// 3D wharf (fishingWharf.ts). No DOM or Babylon.
import type { Point, Rect } from './walkmap'

const x = -71
export const originalWharfBridge: Rect = { x0: x - 2.2, x1: x + 2.2, z0: -16.1, z1: -9 }
export const originalWharfDeck: Rect = { x0: x - 12, x1: x + 12, z0: -27.5, z1: -16 }
export const originalWharfJetty: Rect = { x0: x - 1.7, x1: x + 1.7, z0: -36.5, z1: -27.4 }
// Quarter-turn the existing wharf so its jetty points out to sea.
export const wharfShoreX = 19
const wharfCenterZ = -3
const wharfLocalZ = wharfCenterZ - x
export const wharfTurn = -Math.PI / 2
export const fromWharf = ({ x, z }: Point): Point => ({ x: 8.8 - z, z: wharfLocalZ + x })
const moveRect = ({ x0, x1, z0, z1 }: Rect): Rect => ({
  x0: 8.8 - z1, x1: 8.8 - z0, z0: wharfLocalZ + x0, z1: wharfLocalZ + x1,
})
export const wharfBridge = moveRect(originalWharfBridge)
export const wharfDeck = moveRect(originalWharfDeck)
export const wharfJetty = moveRect(originalWharfJetty)
export const wharfMouth: Point = { x: 17.5, z: wharfCenterZ }
export const wharfEntry = fromWharf({ x, z: -17 })
export const fishingSpot = fromWharf({ x, z: -34.6 })
export const nearFishingSpot = (at: Point) => Math.hypot(at.x - fishingSpot.x, at.z - fishingSpot.z) < 1.25
export const onWharf = ({ x, z }: Point) => x >= wharfBridge.x0 && (
  (x <= wharfBridge.x1 && z >= wharfBridge.z0 && z <= wharfBridge.z1)
  || (x >= wharfDeck.x0 && x <= wharfDeck.x1 && z >= wharfDeck.z0 && z <= wharfDeck.z1)
  || (x >= wharfJetty.x0 && x <= wharfJetty.x1 && z >= wharfJetty.z0 && z <= wharfJetty.z1)
)

export const dockTurn = -Math.PI
export const dockOrigin = fromWharf({ x: x + 30.2, z: originalWharfDeck.z0 + 30.75 })
export const fromDock = (at: Point): Point => ({ x: dockOrigin.x - at.x, z: dockOrigin.z - at.z })
export const toDockX = (x: number) => dockOrigin.x - x
export const toDockZ = (z: number) => dockOrigin.z - z
const turned = (dx: number, dz: number, hx: number, hz: number): Rect => {
  const at = fromDock({ x: dx, z: dz })
  return { x0: at.x - hx, x1: at.x + hx, z0: at.z - hz, z1: at.z + hz }
}
const about = (cx: number, cz: number, hx: number, hz: number): Rect => ({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz })

export const originalBaitHut: Rect = about(-62.7, -20.6, 2.5, 1.9)
export const originalWharfTable: Point = { x: -78.6, z: -20.6 }
// On the corners of the railing, out of everyone's way.
export const originalWharfLamps: readonly Point[] = [
  { x: -83.2, z: -15.8 }, { x: -58.8, z: -15.8 }, { x: -83.2, z: -27.7 }, { x: -58.8, z: -27.7 }, { x: -72.9, z: -36.6 },
]
export const originalWharfBoat: Point = { x: -84.9, z: -21.8 }
// The gate stands on the bridge's edges, clear of the way.
export const originalWharfGate = { z: -13.4, half: 2.2 }
export const baitHut = moveRect(originalBaitHut)
export const wharfLamps = originalWharfLamps.map(fromWharf)
export const craneFootprint = turned(-29.8, 33.4, 0.8, 0.54)
export const wharfSolids: readonly Rect[] = [
  turned(-27.1, 26, 0.99, 0.36), // the aquarium
  turned(-30.28, 26.8, 0.32, 0.3), turned(-29.35, 27.61, 0.29, 0.38), // the anglers
  turned(-27.1, 33.315, 1.05, 0.615), // the grill
  baitHut, moveRect(about(originalWharfTable.x, originalWharfTable.z, 1.6, 1.55)), // the table and its benches
]
