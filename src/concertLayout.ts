import type { Rect } from './walkmap'

// Floating concert platform off the club plaza, facing the bridge. Local +Z is the catwalk; rotated 180°
// so the catwalk points south toward the crowd.
export const concertStageLot: Rect = { x0: -14, x1: 14, z0: 47, z1: 63.2 }
export const concertBridge: Rect = { x0: -2.2, x1: 2.2, z0: 38.7, z1: concertStageLot.z0 + 0.15 }
// The stage wants ×1.5 on every axis. Its model is ~12.7 m wide and ~9.8 m deep
// before scaling, so 1.5× would spill out of the 28 m × 16.2 m lot. Height keeps
// the full ×1.5; width and depth grow as far as the lot allows while keeping a
// 0.4 m edge margin and a 2.2 m apron in front of the catwalk for the crowd.
const targetScale = { x: 1.65 * 1.5, y: 1.95 * 1.5, z: 1.2 * 1.5 }
const modelSize = { width: 20.922 / 1.65, height: 15.0618 / 1.95, depth: 11.7311 / 1.2 }
const sideMargin = 0.4
const backMargin = 0.4
const frontApron = 2.2
const maxWidth = concertStageLot.x1 - concertStageLot.x0 - sideMargin * 2
const maxDepth = concertStageLot.z1 - concertStageLot.z0 - frontApron - backMargin
export const concertStageScale = {
  x: Math.min(targetScale.x, maxWidth / modelSize.width),
  y: targetScale.y,
  z: Math.min(targetScale.z, maxDepth / modelSize.depth),
}
export const concertStageDeck = { halfWidth: 5.3, backZ: 4.8, frontZ: 0.3, catwalkHalfWidth: 1.35, catwalkTip: 4.8 }
export const concertDeckTopY = 0.85
export const deckTopY = concertDeckTopY
// The four real spotlights on the LightRigTop truss in stage model local
// coordinates (lens plane z = -3.918): two inner high fixtures and two outer
// low ones, keeping the arch shape. `side` mirrors left and right.
export const concertBeamFixtures = [
  { x: -4.06, y: 5.988, z: -3.918, side: -1, cool: false },
  { x: 4.06, y: 5.988, z: -3.918, side: 1, cool: false },
  { x: -0.79, y: 7.461, z: -3.918, side: -1, cool: true },
  { x: 0.79, y: 7.461, z: -3.918, side: 1, cool: true },
] as const
export const concertStageSize = {
  width: modelSize.width * concertStageScale.x,
  height: modelSize.height * concertStageScale.y,
  depth: modelSize.depth * concertStageScale.z,
}
export const concertStageAnchor = {
  x: (concertStageLot.x0 + concertStageLot.x1) / 2,
  z: concertStageLot.z1 - backMargin - concertStageSize.depth / 2,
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
// The show keeps animating for a walker anywhere within this reach (sound fades
// out at 48 m), and always at full show energy inside the show radius.
export const concertStageMargin = 50
export const concertStageReach: Rect = {
  x0: concertStageBounds.x0 - concertStageMargin, x1: concertStageBounds.x1 + concertStageMargin,
  z0: concertStageBounds.z0 - concertStageMargin, z1: concertStageBounds.z1 + concertStageMargin,
}
export const concertStageShowRadius = 26
export type ConcertAudienceMember = {
  x: number; z: number; phase: number; yaw: number; scale: number; body: 0 | 1 | 2; stick: 0 | 1 | 2
}
function member(x: number, z: number, seed: number, row: number, spread: number): ConcertAudienceMember {
  const step = seed * 0.37 + row * 0.61 + spread
  return {
    x, z,
    phase: step % 6.2,
    yaw: Math.atan2(concertStageAnchor.x - x, concertStageAnchor.z - z),
    scale: 0.86 + ((seed + row * 2 + spread) % 5) * 0.03,
    body: ((seed + row + spread) % 3) as 0 | 1 | 2,
    stick: ((seed * 2 + row * 2 + spread) % 3) as 0 | 1 | 2,
  }
}
const side = [-1, 1] as const
// Crowd in front of the catwalk tip (leaving the centre aisle open), along both
// wings beside the catwalk, and beside the main deck: all on the platform, clear
// of the stage solids and of the walkable lane.
const frontRows = [concertStageLot.z0 + 0.75, concertStageLot.z0 + 1.6]
const frontOffsets = [3.3, 4.5, 5.7, 6.9, 8.1, 9.3, 10.5, 11.7]
const wingRows = [concertStageBounds.z0 + 1.1, concertStageBounds.z0 + 2.35, concertStageBounds.z0 + 3.6,
  concertStageBounds.z0 + 4.85, concertStageBounds.z0 + 6.1]
const wingOffsets = [4.0, 5.3, 6.6, 7.9, 9.2, 10.5, 11.8]
const deckRows = [deckJoinZ + 0.95, deckJoinZ + 2.5, deckJoinZ + 4.05, deckJoinZ + 5.6]
const deckOffset = 12.35
export const concertAudience: readonly ConcertAudienceMember[] = [
  ...frontRows.flatMap((z, row) => frontOffsets.flatMap((dx, i) =>
    side.map(s => member(concertStageAnchor.x + dx * s, z, frontOffsets.length * row + i, row, s > 0 ? 1 : 0)))),
  ...wingRows.flatMap((z, row) => wingOffsets.flatMap((dx, i) =>
    side.map(s => member(concertStageAnchor.x + dx * s, z, wingOffsets.length * row + i, row, s > 0 ? 2 : 1)))),
  ...deckRows.flatMap((z, row) => side.map(s => member(concertStageAnchor.x + deckOffset * s, z, row, row, s > 0 ? 2 : 0))),
] as const
export const concertBpm = 112
