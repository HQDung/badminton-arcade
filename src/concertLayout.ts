import type { Rect } from './walkmap'

// Lot 14 (column B, row N2 in cityPlan.ts): reserved for the T-shaped concert
// stage, facing south toward the lane. Local +Z is the catwalk; rotated 180°
// so the catwalk points south toward the crowd.
export const concertStageLot: Rect = { x0: -102.6, x1: -74.6, z0: 55.2, z1: 71.4 }
export const concertStageScale = { x: 1.65, y: 1.95, z: 1.2 }
export const concertStageDeck = { halfWidth: 5.3, backZ: 4.8, frontZ: 0.3, catwalkHalfWidth: 1.35, catwalkTip: 4.8 }
export const concertStageSize = { width: 20.922, height: 15.0618, depth: 11.7311 }
export const concertStageAnchor = {
  x: (concertStageLot.x0 + concertStageLot.x1) / 2,
  z: 64.9,
  yaw: Math.PI,
}
export const concertStageBounds: Rect = {
  x0: concertStageAnchor.x - concertStageSize.width / 2, x1: concertStageAnchor.x + concertStageSize.width / 2,
  z0: concertStageAnchor.z - concertStageSize.depth / 2, z1: concertStageAnchor.z + concertStageSize.depth / 2,
}
export const concertSinger = {
  x: concertStageAnchor.x, y: 0.85 * concertStageScale.y, z: concertStageAnchor.z - 2.8 * concertStageScale.z, yaw: Math.PI,
}
const deckHalfWidth = concertStageDeck.halfWidth * concertStageScale.x
const catwalkHalfWidth = concertStageDeck.catwalkHalfWidth * concertStageScale.x
const deckJoinZ = concertStageAnchor.z + concertStageDeck.frontZ * concertStageScale.z
export const concertSolids: Rect[] = [
  // Main crossbar deck (includes the LED wall and side speakers).
  { x0: concertStageAnchor.x - deckHalfWidth, x1: concertStageAnchor.x + deckHalfWidth, z0: deckJoinZ, z1: concertStageBounds.z1 },
  // T-catwalk: walkers may stand at its tip but not inside the deck.
  { x0: concertStageAnchor.x - catwalkHalfWidth, x1: concertStageAnchor.x + catwalkHalfWidth, z0: concertStageBounds.z0, z1: deckJoinZ },
]
// What fades when the stage hides the walker (seeThrough.ts): the set with its
// screens and lights as one, and the low catwalk. Six numbers a box.
export const concertThings = [
  concertStageBounds.x0, 0, deckJoinZ, concertStageBounds.x1, concertStageSize.height, concertStageBounds.z1,
  concertSolids[1].x0, 0, concertSolids[1].z0, concertSolids[1].x1, 0.9 * concertStageScale.y, concertSolids[1].z1,
]
export type ConcertAudienceMember = {
  x: number; z: number; phase: number; yaw: number; scale: number; body: 0 | 1 | 2; stick: 0 | 1 | 2
}
// Three sides of the catwalk inside Lot 14, clear of the stage solids and streets.
export const concertAudience: readonly ConcertAudienceMember[] = [
  ...[-6.6, -5.3, -4.0, 4.0, 5.3, 6.6].flatMap((dx, i) => [0, 1].map((row): ConcertAudienceMember => {
    const x = concertStageAnchor.x + dx
    const z = concertStageAnchor.z - 5.3 + row * 1.6
    return {
      x, z, phase: i * 0.9 + row * 0.6, yaw: Math.atan2(concertStageAnchor.x - x, concertStageAnchor.z - z),
      scale: 0.9 + (i % 3) * 0.05, body: ((i + row) % 3) as 0 | 1 | 2, stick: ((i + row * 2) % 3) as 0 | 1 | 2,
    }
  })),
  ...[-12.2, -10.9, 10.9, 12.2].flatMap((dx, i) => [0, 1, 2].map((row): ConcertAudienceMember => {
    const x = concertStageAnchor.x + dx
    const z = concertStageAnchor.z + 0.9 + row * 1.5
    return {
      x, z, phase: i * 1.1 + row * 0.8, yaw: Math.atan2(concertStageAnchor.x - x, concertStageAnchor.z - z),
      scale: 0.88 + (i % 3) * 0.06, body: ((i + row + 1) % 3) as 0 | 1 | 2, stick: ((i + row + 2) % 3) as 0 | 1 | 2,
    }
  })),
] as const
export const concertBpm = 112
