// The house and its garden once the walls are down: what stands of them, what lies about, what
// still burns, and the arcs round the gate. Where each lies is in brokenGarden.ts.
import { arcs, ruins, type Ruin } from '../../../brokenGarden'
import { panel } from '../../../buildingShapes'
import { rand, range } from '../../../gateShapes'
import { bar, boulder, move, pebble, spun } from '../../../itemShapes'
import { deadTree, gardenWall } from '../../../otherShapes'
import type { Piece } from '../../../peopleShapes'
import { placed } from '../../../roundShapes'
import { hipRoof } from '../../../sceneryShapes'
import type { makeKit } from './stageKit'

const tilted = (pieces: readonly Piece[], x: number, y: number, z: number, turn: [number, number, number]) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, x, y, z, turn) }))
/** A piece of house wall, broken off along its top, the bricks showing where the plaster fell. */
function chunk(long: number, seed: number): Piece[] {
  const top = (seedling: number, high: number) => range(8).map((i) => [long / 2 - i / 7 * long, high * (0.45 + 0.55 * Math.sin((i + 0.6) / 8 * Math.PI)) + rand(seedling + i) * 0.5] as const)
  const outline = (low: number, high: number, grow: number) => [[-long / 2 - grow, low] as const, [long / 2 + grow, low] as const, ...top(seed, high)]
  return [panel('#a5604e', outline(0, 1.9, 0), 0, 0, 0, 0.3), panel('#c3bda6', outline(0, 1.25, 0.01), 0, 0, 0, 0.36), bar('#7a7268', [[-long / 2, 0.16, 0, 0.24], [long / 2, 0.16, 0, 0.24]], { sides: 8 })]
}
const heap = (seed: number): Piece[] => [
  ...range(6).flatMap((i) => { const a = i * 1.05 + seed, far = i ? 0.55 + rand(seed + i) * 0.35 : 0; return move(boulder(0.6 + rand(seed * 3 + i) * 0.5, 0.4 + rand(i + seed) * 0.4, 0.6, ['#8f887c', '#a5604e', '#7a7268'][i % 3], i + seed), Math.cos(a) * far, 0, Math.sin(a) * far) }),
  ...range(3).map((i) => { const a = i * 2 + seed; return bar('#5b4436', [[Math.cos(a) * 1.2, 0.08, Math.sin(a) * 1.2, 0.09], [-Math.cos(a) * 0.5, 0.9 + i * 0.25, -Math.sin(a) * 0.5, 0.08]], { sides: 7 }) }),
]
const makes: Record<Ruin['kind'], { make: (ruin: Ruin, i: number) => readonly Piece[]; high: number }> = {
  chunk: { make: ({ long }, i) => chunk(long, i * 7), high: 2.4 },
  stub: { make: ({ long }, i) => gardenWall(long, i * 5 + 1), high: 1.1 },
  heap: { make: (_, i) => heap(i), high: 1.3 },
  // Lying along x, its foot at one end.
  trunk: { make: (_, i) => tilted(deadTree(i * 3 + 2, 6), -2.6, 0.3, 0, [0, 0, -Math.PI / 2 + 0.06]), high: 1.8 },
  roof: { make: ({ long, half }) => tilted(hipRoof(long + 0.6, half * 2 + 0.6, 3.2, '#7d4a40'), 0, -0.25, 0, [0.05, 0, -0.11]), high: 3.6 },
}
export function* ruinPieces({ put, hides }: ReturnType<typeof makeKit>) {
  for (const [i, ruin] of ruins.entries()) {
    const { dx, z, long, half, turned, kind } = ruin, { make, high } = makes[kind], [a, b] = turned ? [half, long / 2] : [long / 2, half]
    put(() => make(ruin, i), dx, 0, z, turned ? Math.PI / 2 : 0)
    hides(dx - a - 0.3, 0, z - b - 0.3, dx + a + 0.3, high, z + b + 0.3)
    // Loose stones round about, too low to stop anybody.
    if (kind !== 'heap') for (const k of range(3)) put(() => boulder(0.3 + rand(i + k) * 0.3, 0.2, 0.3, k % 2 ? '#8f887c' : '#a39c8e', i + k), dx + (rand(i * 5 + k) - 0.5) * (a * 2 + 2.4), 0, z + (rand(i * 9 + k) - 0.5) * (b * 2 + 2.4))
    if (i % 5 === 4) yield
  }
  // Trampled earth, laid anyhow, so that no lane is left to be seen.
  for (const i of range(46)) put(() => [pebble(['#5a5144', '#454f42', '#625848'][i % 3], 0, 0, 0, 2.4 + rand(i * 3) * 3.4, 0.05, 1.8 + rand(i * 7) * 2.6)], (rand(i * 13) - 0.5) * 60, 0.004 + i * 0.0004, -61 * rand(i * 17), rand(i) * 3)
}
export const flame = (seed: number): Piece[] => range(4).map((i) => { const h = 0.5 + rand(seed + i) * 0.7; return spun('#ffffff', [[0, 0], [0.16, h * 0.22], [0.1, h * 0.6], [0, h]], (rand(seed * 3 + i) - 0.5) * 0.8, 0.02, (rand(seed * 5 + i) - 0.5) * 0.8) })
/** Dashes on the ground, half a round each. */
export const gateArcs = (hex: string): Piece[] => arcs.flatMap((r) => {
  const many = Math.round(r * 2.4)
  return range(many).map((i) => {
    const at = (k: number) => { const a = Math.PI * (i + 0.5 + k) / many; return [Math.cos(a) * r, 0.07, -Math.sin(a) * r, 0.055] as const }
    return bar(hex, [at(-0.26), at(0), at(0.26)], { sides: 6 })
  })
})
