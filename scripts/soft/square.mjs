// The tools of shapes.mjs for a square, joined body: flat planes with cut edges in place of round skins (docs/LOOK.md, People).
import * as flat from '../square-solid.mjs'
import { meshesWith } from './shapes.mjs'
export { blend, block, caps, cut, ell, grow, rbox } from '../square-solid.mjs'
export { mirror, moved, patch, slab, turnedBy } from './shapes.mjs'

/** A square bar through points [x, y, z, r], straight from joint to joint. */
export const tube = (k, ...points) => points.length === 2 ? flat.caps(points[0], points[1], points[0][3], points[1][3])
  : flat.blend(k, ...points.slice(1).map((q, i) => flat.caps(points[i], q, points[i][3], q[3])))
export const meshes = (parts, budget) => meshesWith(flat.solid, flat.planes, parts, budget)
/** How far (x, y) is out along a square with cut corners, 1 at its sides. */
export const squareOf = (x, y) => Math.max(Math.abs(x), Math.abs(y), (Math.abs(x) + Math.abs(y)) * 0.64)
