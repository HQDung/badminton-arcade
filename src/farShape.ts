import { MeshoptSimplifier } from 'meshoptimizer/simplifier'
import { farErrors } from './meshCells.hot'

// What a shape looks like from so far away that a detail of a few centimetres is less than a pixel. The far
// look is a second, shorter list of triangles over the very same corners: nothing is moved, coloured anew or
// added. This runs in a worker (farShape.worker.ts), so the simplifier is never part of the page itself.
export type FarJob = {
  positions: Float32Array
  normals: Float32Array
  colors: Float32Array | null
  indices: Uint32Array
  /** First corner and number of corners of each cell in `indices`. */
  spans: Uint32Array
}
export type FarLook = {
  indices: Uint32Array
  /** For each cell and each of `farErrors`: first corner and number of corners in `indices`, or 0, 0 where little is gained. */
  far: Uint32Array
}

// How much a turn of the light and a change of colour count beside a shift of the outline.
const light = 0.3, colour = 3
const weights = [light, light, light, colour, colour, colour]
// A stripe, a window bar or a painted band lies a hair above what is behind it. A piece may only be off by this
// share of its thinnest side, or it would sink in and be gone.
const thinShare = 0.12
// Pieces with fewer corners than this have nothing to spare.
const fewest = 60

/** Calls `each` with every piece in a run of the index list: a piece ends where the next triangle uses only corners not seen yet. */
export function eachPiece(indices: ArrayLike<number>, from: number, to: number, each: (from: number, to: number) => void) {
  for (let start = from, i = from; start < to; start = i) {
    let top = -1
    for (i = start; i < to; i += 3) {
      if (i > start && Math.min(indices[i], indices[i + 1], indices[i + 2]) > top) break
      top = Math.max(top, indices[i], indices[i + 1], indices[i + 2])
    }
    each(start, i)
  }
}

/** The far looks of one piece, one list for each of `farErrors`. */
function thinPiece({ positions, normals, colors, indices }: FarJob, from: number, to: number) {
  const whole = indices.subarray(from, to)
  if (whole.length < fewest) return farErrors.map(() => whole)
  const places = new Map<number, number>(), corners: number[] = []
  const list = Uint32Array.from(whole, (corner) => {
    let place = places.get(corner)
    if (place === undefined) {
      places.set(corner, place = corners.length)
      corners.push(corner)
    }
    return place
  })
  const at = new Float32Array(corners.length * 3), looks = new Float32Array(corners.length * 6), stride = colors ? colors.length / (positions.length / 3) : 0
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  corners.forEach((corner, i) => {
    for (let k = 0; k < 3; k++) {
      const v = at[i * 3 + k] = positions[corner * 3 + k]
      low[k] = Math.min(low[k], v)
      high[k] = Math.max(high[k], v)
      looks[i * 6 + k] = normals[corner * 3 + k]
      if (colors) looks[i * 6 + 3 + k] = colors[corner * stride + k]
    }
  })
  const most = Math.min(high[0] - low[0], high[1] - low[1], high[2] - low[2]) * thinShare
  let last: Uint32Array = whole, used = 0
  return farErrors.map((error) => {
    const allowed = Math.min(error, most)
    if (allowed <= used) return last
    used = allowed
    const [made] = MeshoptSimplifier.simplifyWithAttributes(list, at, 3, looks, 6, weights, null, 0, allowed, ['ErrorAbsolute'])
    if (made.length && made.length < last.length) last = made.map((place) => corners[place])
    return last
  })
}

export async function thinCells(job: FarJob): Promise<FarLook> {
  await MeshoptSimplifier.ready
  const { indices, spans } = job
  const far = new Uint32Array(spans.length * farErrors.length), parts: Uint32Array[] = []
  let total = 0
  for (let c = 0; c < spans.length / 2; c++) {
    const pieces: Uint32Array[][] = []
    eachPiece(indices, spans[c * 2], spans[c * 2] + spans[c * 2 + 1], (from, to) => { pieces.push(thinPiece(job, from, to)) })
    let least = spans[c * 2 + 1]
    for (let level = 0; level < farErrors.length; level++) {
      const count = pieces.reduce((sum, looks) => sum + looks[level].length, 0)
      // Not worth a second list when little is gained.
      if (count > least * 0.85) continue
      least = count
      far.set([total, count], (c * farErrors.length + level) * 2)
      for (const looks of pieces) parts.push(looks[level])
      total += count
    }
  }
  const out = new Uint32Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return { indices: out, far }
}
