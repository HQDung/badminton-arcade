import type { Plane } from '@babylonjs/core/Maths/math.plane'

/** The cells of one mesh, packed for the frame loop. */
export type Cells = {
  count: number
  /** World box of each cell: x0, y0, z0, x1, y1, z1. */
  boxes: Float32Array
  /** First corner and number of corners of each cell in the index list. */
  spans: Uint32Array
  /** How far away each cell is still drawn. */
  reach: Float32Array
  /** The same runs in the index list of the far mesh, once for each of `farErrors`; empty until it is made. */
  far: Uint32Array
}
/** How far, in metres, a surface or an outline may be off in each far look, light and colour included. */
export const farErrors: readonly number[] = [0.01, 0.03, 0.08]
const levels = farErrors.length
// The most a far look may be off on screen, in pixels.
const slack = 0.7
/** How many metres away a look that is `error` metres off may be drawn. */
export const farFrom = (error: number, pixels: number) => error * pixels / slack
/** What to draw: first corner and number of corners of each run. */
export const runs = new Uint32Array(8192)

function inView(boxes: Float32Array, i: number, planes: readonly Plane[]) {
  for (let p = 0; p < planes.length; p++) {
    const { normal: { x, y, z }, d } = planes[p]
    // The corner furthest along the plane is the last one to leave the picture.
    if (x * boxes[x > 0 ? i + 3 : i] + y * boxes[y > 0 ? i + 4 : i + 1] + z * boxes[z > 0 ? i + 5 : i + 2] + d < 0) return false
  }
  return true
}

function awaySquared(boxes: Float32Array, i: number, x: number, y: number, z: number) {
  const dx = Math.max(boxes[i] - x, 0, x - boxes[i + 3])
  const dy = Math.max(boxes[i + 1] - y, 0, y - boxes[i + 4])
  const dz = Math.max(boxes[i + 2] - z, 0, z - boxes[i + 5])
  return dx * dx + dy * dy + dz * dz
}

// Cells that lie one after another in the list are drawn in one go.
function addRun(at: number, from: number, count: number) {
  if (at && runs[at - 2] + runs[at - 1] === from) {
    runs[at - 1] += count
    return at
  }
  runs[at] = from
  runs[at + 1] = count
  return at + 2
}

/** Fills `runs` with every cell in view, whatever its distance; returns how many numbers it wrote. */
export function pickCells(cells: Cells, planes: readonly Plane[]) {
  const { boxes, spans } = cells
  let at = 0
  for (let c = 0; c < cells.count; c++) if (inView(boxes, c * 6, planes)) at = addRun(at, spans[c * 2], spans[c * 2 + 1])
  return at
}

/**
 * The same for the walker's own view: small pieces only up close, and each cell either whole or, once a detail
 * is less than a pixel, in its far look (`afar`). `pixels` is how many pixels a metre takes a metre away.
 */
export function pickSeen(cells: Cells, planes: readonly Plane[], afar: boolean, x: number, y: number, z: number, pixels: number) {
  const { boxes, spans, reach, far } = cells
  let at = 0
  for (let c = 0; c < cells.count; c++) {
    const away = awaySquared(boxes, c * 6, x, y, z)
    if (away > reach[c] * reach[c]) continue
    let from = spans[c * 2], count = spans[c * 2 + 1], isFar = false
    for (let level = 0; level < levels; level++) {
      const f = (c * levels + level) * 2
      if (!far[f + 1] || away < farFrom(farErrors[level], pixels) ** 2) continue
      isFar = true
      from = far[f]
      count = far[f + 1]
    }
    if (isFar === afar && inView(boxes, c * 6, planes)) at = addRun(at, from, count)
  }
  return at
}

export type Touches = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => boolean
/** The same for the cells in view that `touches` says yes to. */
export function touchCells(cells: Cells, planes: readonly Plane[], touches: Touches) {
  const { boxes, spans } = cells
  let at = 0
  for (let c = 0; c < cells.count; c++) {
    const i = c * 6
    if (inView(boxes, i, planes) && touches(boxes[i], boxes[i + 1], boxes[i + 2], boxes[i + 3], boxes[i + 4], boxes[i + 5])) at = addRun(at, spans[c * 2], spans[c * 2 + 1])
  }
  return at
}
