// The two cooks and the two anglers of the festival in the people's square build (src/blockShapes.ts).
// dock.mjs puts them beside their grill and stools. Each looks along -z; a colour is a material name of dock.mjs.
import { block as worked, cuts, solid, tuft } from '../../src/blockShapes.ts'
import { placed } from '../../src/roundShapes.ts'

const cut = cuts.block, plain = { ...cut, turns: 1 }
/** A small block needs one cut along its edges, a large one three. */
const block = (material, at, size, worn, turn) => worked(material, Math.max(...size) < 0.12 || Math.min(...size) < 0.03 ? plain : cut, at, size, worn, turn)
const both = (make) => [...make(-1), ...make(1)]
/** Model files wind the other way round. */
export const surfaces = (pieces) => pieces.map(({ hex, shape: { positions, normals, indices } }) => ({ material: hex, positions, normals, indices: indices.map((_, i) => indices[i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i]) }))
export const turned = (pieces, yaw, [x, y, z]) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, [0, yaw, 0]) }))

/** A square animal's head: a block with a muzzle, upright eyes and ears; the neck is at the origin. */
const head = (coat, pointed, low = 0) => [solid(coat, cut, [[0, 0.4, 0.34], [0.09, 0.42, 0.36], [0.36, 0.41, 0.35]], 0.034, [0.03, 0.026]),
  ...both((s) => [...(pointed ? [tuft(coat, cut, [[s * 0.135, 0.33, 0.02, 0.12, 0.07], [s * 0.15, 0.4, 0.02, 0.095, 0.06], [s * 0.165, 0.47, 0.02, 0.04, 0.034]]), tuft('coral', plain, [[s * 0.137, 0.36, -0.017, 0.058, 0.014], [s * 0.15, 0.42, -0.014, 0.034, 0.012]])]
    : [block(coat, [s * 0.215, 0.32 - low, 0.02], [0.09, 0.1, 0.07], 0.02), block('cream', [s * 0.215, 0.318 - low, -0.018], [0.05, 0.056, 0.014], 0.005)]),
    block('ink', [s * 0.112, 0.225, -0.181], [0.05, 0.076, 0.014], 0.004), block('white', [s * 0.112 + 0.009, 0.244, -0.1895], [0.017, 0.022, 0.004], 0.0015)]),
  block('cream', [0, 0.112, -0.2], [0.21, 0.125, 0.085], 0.022), block('ink', [0, 0.155, -0.246], [0.07, 0.042, 0.018], 0.007), block('ink', [0, 0.095, -0.2435], [0.05, 0.01, 0.004], 0.0015)]

/** A cook's head under a tall square hat. */
export const cookHead = (coat, scarf) => [...head(coat), solid('white', cut, [[0.35, 0.4, 0.34], [0.47, 0.4, 0.34]], 0.03, [0.008, 0.008]), solid('white', cut, [[0.46, 0.47, 0.42], [0.54, 0.5, 0.45], [0.62, 0.47, 0.42]], 0.05, [0.024, 0.036]),
  ...(scarf ? [block(scarf, [0, -0.012, 0], [0.37, 0.05, 0.31], 0.014), block(scarf, [0.05, -0.05, -0.165], [0.075, 0.1, 0.026], 0.008, [0, 0, 0.3])] : [])]
/** A cook's body with an apron and one resting arm. */
export const cookBody = (x, coat, cloth, apron, side) => turned([solid(cloth, cut, [[0.24, 0.45, 0.33], [0.55, 0.45, 0.33], [0.82, 0.4, 0.29], [0.9, 0.28, 0.22]], 0.034, [0.024, 0.012]),
  block(apron, [0, 0.47, -0.17], [0.35, 0.44, 0.022], 0.008), block(apron, [0, 0.735, -0.158], [0.23, 0.13, 0.026], 0.008), block(cloth, [0, 0.41, -0.186], [0.17, 0.1, 0.012], 0.004), block(apron, [0, 0.55, 0], [0.464, 0.034, 0.344], 0.008),
  ...both((s) => [block(apron, [s * 0.085, 0.84, -0.12], [0.03, 0.12, 0.1], 0.006, [0.5, 0, 0]), solid('black', cut, [[0.07, 0.17, 0.17, s * 0.108], [0.28, 0.185, 0.2, s * 0.108]], 0.024, [0.006, 0.006]), solid('ink', cut, [[0, 0.18, 0.28, s * 0.11, -0.04], [0.1, 0.17, 0.25, s * 0.11, -0.03]], 0.024, [0.008, 0.018])]),
  tuft(coat, cut, [[side * 0.23, 0.83, 0, 0.12, 0.125], [side * 0.275, 0.64, -0.02, 0.118, 0.122], [side * 0.27, 0.46, -0.08, 0.108, 0.112]]), tuft(cloth, cut, [[side * 0.225, 0.85, 0, 0.142, 0.148], [side * 0.258, 0.7, -0.012, 0.146, 0.152]])], 0, [x, 0, 0.38])
export const plateArm = [tuft('wood', cut, [[0.02, -0.01, 0, 0.12, 0.125], [-0.05, -0.18, -0.03, 0.118, 0.12], [-0.1, -0.15, -0.22, 0.104, 0.104]]), tuft('white', cut, [[0.022, 0.01, 0, 0.142, 0.148], [-0.028, -0.115, -0.014, 0.146, 0.15]])]
export const flipArm = [tuft('gray', cut, [[-0.02, -0.01, 0, 0.12, 0.125], [0.03, -0.2, -0.04, 0.118, 0.12], [0.045, -0.2, -0.19, 0.104, 0.104]]), tuft('teal', cut, [[-0.022, 0.01, 0, 0.142, 0.148], [0.008, -0.12, -0.02, 0.146, 0.15]])]

export const otterHead = [...head('wood', false, 0.09), solid('gold', cut, [[0.305, 0.66, 0.6], [0.335, 0.64, 0.58]], 0.06, [0.008, 0.008]), solid('wood', cut, [[0.32, 0.43, 0.38], [0.46, 0.39, 0.34]], 0.04, [0.006, 0.03]), solid('coral', cut, [[0.338, 0.438, 0.388], [0.378, 0.425, 0.375]], 0.04, [0.005, 0.005])]
export const catHead = head('gray', true)
/** Sitting on a stool whose top is at 0.34; `arms` are lists of points from the shoulder to the hand. */
export const sitter = (coat, cloth, arms) => [solid(cloth, cut, [[0.33, 0.38, 0.3, 0, 0.01], [0.6, 0.39, 0.29, 0, 0.01], [0.85, 0.36, 0.26, 0, 0.01], [0.93, 0.25, 0.2, 0, 0]], 0.032, [0.02, 0.012]),
  ...both((s) => [tuft('ink', cut, [[s * 0.1, 0.41, 0.02, 0.16, 0.15], [s * 0.105, 0.41, -0.2, 0.155, 0.146], [s * 0.112, 0.34, -0.285, 0.146, 0.146], [s * 0.115, 0.09, -0.29, 0.13, 0.135]]), solid('ink', cut, [[0, 0.15, 0.26, s * 0.117, -0.335], [0.095, 0.142, 0.23, s * 0.117, -0.325]], 0.022, [0.008, 0.018])]),
  ...arms.flatMap(([from, by, to]) => [tuft(coat, cut, [[...from, 0.115, 0.12], [...by, 0.112, 0.116], [...to, 0.1, 0.1]]), tuft(cloth, cut, [[from[0], from[1] + 0.02, from[2], 0.137, 0.142], [from[0] * 0.35 + by[0] * 0.65, from[1] * 0.35 + by[1] * 0.65, from[2] * 0.35 + by[2] * 0.65, 0.139, 0.144]])])]
export const rodArm = [tuft('wood', cut, [[0.14, 0, 0, 0.12, 0.115], [0.03, -0.18, -0.03, 0.116, 0.112], [-0.12, -0.15, 0.02, 0.1, 0.1]]), tuft('teal', cut, [[0.142, 0.02, 0, 0.142, 0.137], [0.068, -0.117, -0.02, 0.144, 0.139]])]
