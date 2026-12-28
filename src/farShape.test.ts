import { describe, expect, it } from 'vitest'
import { eachPiece, thinCells, type FarJob } from './farShape'
import { farErrors } from './meshCells.hot'
import { eggData } from './roundShapes'

type Shape = { positions: ArrayLike<number>; normals: ArrayLike<number>; indices: ArrayLike<number> }
// Lays coloured shapes one after another, as the batches of the world do, all in one cell.
function job(shapes: [Shape, number[]][]): FarJob {
  const positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  for (const [shape, rgb] of shapes) {
    const base = positions.length / 3
    positions.push(...Array.from(shape.positions))
    normals.push(...Array.from(shape.normals))
    for (let i = 0; i < shape.positions.length / 3; i++) colors.push(...rgb, 1)
    for (const i of Array.from(shape.indices)) indices.push(base + i)
  }
  return { positions: Float32Array.from(positions), normals: Float32Array.from(normals), colors: Float32Array.from(colors), indices: Uint32Array.from(indices), spans: Uint32Array.of(0, indices.length) }
}
const lists = ({ indices, far }: { indices: Uint32Array; far: Uint32Array }) => farErrors.map((_, i) => indices.slice(far[i * 2], far[i * 2] + far[i * 2 + 1]))

describe('far looks', () => {
  it('finds pieces that lie one after another', () => {
    const found: number[][] = []
    eachPiece([0, 1, 2, 2, 1, 3, 4, 5, 6, 7, 8, 9], 0, 12, (from, to) => { found.push([from, to]) })
    expect(found).toEqual([[0, 6], [6, 9], [9, 12]])
  })

  it('makes a round shape lighter step by step, within its error', async () => {
    const ball = job([[eggData(2, 2, 2, 32), [1, 0, 0]]]), looks = lists(await thinCells(ball)).filter((list) => list.length)
    expect(looks.length).toBeGreaterThan(1)
    let last = ball.indices.length
    for (const list of looks) {
      expect(list.length).toBeLessThan(last)
      last = list.length
    }
    // The outline: no far look is smaller than the ball by more than the coarsest error on any side.
    for (const list of looks) for (let k = 0; k < 3; k++) {
      const side = Array.from(list, (corner) => ball.positions[corner * 3 + k])
      expect(Math.max(...side)).toBeGreaterThan(1 - farErrors.at(-1)! * 1.5)
      expect(Math.min(...side)).toBeLessThan(-1 + farErrors.at(-1)! * 1.5)
    }
  })

  it('keeps a thin piece from sinking into the one behind it', async () => {
    // A red sheet, 2 cm thick, as a stripe or a window bar is.
    const both = job([[eggData(2, 2, 2, 32), [1, 1, 1]], [eggData(1, 1, 0.02, 24), [1, 0, 0]]]), first = eggData(2, 2, 2, 32).positions.length / 3
    for (const list of lists(await thinCells(both)).filter((made) => made.length)) {
      const thin = Array.from(list).filter((corner) => corner >= first).map((corner) => both.positions[corner * 3 + 2])
      expect(Math.max(...thin)).toBeGreaterThan(0.007)
      expect(Math.min(...thin)).toBeLessThan(-0.007)
    }
  })
})
