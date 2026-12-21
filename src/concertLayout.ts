import type { Rect } from './walkmap'

// The T-stage stands on the north kerb opposite "Mua bánh mì", facing south
// across the food street. Local +Z is the catwalk; the stage is rotated 180°
// so the catwalk points back toward the stall.
export const concertStageAnchor = { x: -97, z: 38.58, yaw: Math.PI }
export const concertStageScale = { x: 1.65, y: 1.95, z: 1.2 }
export const concertStageDeck = { halfWidth: 5.3, backZ: 4.8, frontZ: 0.3, catwalkHalfWidth: 1.35, catwalkTip: 4.8 }
export const concertStageSize = { width: 20.922, height: 15.0618, depth: 11.7311 }
export const concertStageBounds: Rect = {
  x0: concertStageAnchor.x - concertStageSize.width / 2, x1: concertStageAnchor.x + concertStageSize.width / 2,
  z0: concertStageAnchor.z - concertStageSize.depth / 2, z1: concertStageAnchor.z + concertStageSize.depth / 2,
}
export const concertSinger = {
  x: concertStageAnchor.x, y: 0.85 * concertStageScale.y, z: concertStageAnchor.z - 2.8 * concertStageScale.z, yaw: Math.PI,
}
export const concertSolids: Rect[] = [
  // Main crossbar deck (includes the LED wall and side speakers).
  { x0: -105.745, x1: -88.255, z0: 38.94, z1: 44.4455 },
  // T-catwalk: walkers may stand at its tip but not inside the deck.
  { x0: -99.2275, x1: -94.7725, z0: 32.7145, z1: 38.94 },
]
export type ConcertAudienceMember = {
  x: number; z: number; phase: number; yaw: number; scale: number; body: 0 | 1 | 2; stick: 0 | 1 | 2
}
// Three sides of the larger catwalk. None of these sit in the stage, roads or
// the relocated market solids.
export const concertAudience: readonly ConcertAudienceMember[] = [
  ...[-103.6, -102.3, -101.0, -93.0, -91.7, -90.4].flatMap((x, i) => [0, 1].map((row): ConcertAudienceMember => ({
    x, z: 33.2 + row * 1.6, phase: i * 0.9 + row * 0.6, yaw: Math.atan2(concertStageAnchor.x - x, concertStageAnchor.z - (33.2 + row * 1.6)),
    scale: 0.9 + (i % 3) * 0.05, body: ((i + row) % 3) as 0 | 1 | 2, stick: ((i + row * 2) % 3) as 0 | 1 | 2,
  }))),
  ...[-109.5, -108.2, -85.5, -84.2].flatMap((x, i) => [0, 1, 2].map((row): ConcertAudienceMember => ({
    x, z: 39.5 + row * 1.5, phase: i * 1.1 + row * 0.8, yaw: Math.atan2(concertStageAnchor.x - x, concertStageAnchor.z - (39.5 + row * 1.5)),
    scale: 0.88 + (i % 3) * 0.06, body: ((i + row + 1) % 3) as 0 | 1 | 2, stick: ((i + row + 2) % 3) as 0 | 1 | 2,
  }))),
] as const
export const concertBpm = 112
