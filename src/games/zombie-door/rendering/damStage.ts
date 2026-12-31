// The flooded park once its dam has burst: the broken dam at the far end, the two mounds that stay dry, and
// the water that comes nearer in three steps, each with the light that says beforehand where it will be.
// The numbers are in flood.ts; damStage.hot.ts moves it all.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { panel } from '../../../buildingShapes'
import { damFoot, floodEnds, moundHigh, mounds, moundWide } from '../../../flood'
import { rand, range } from '../../../gateShapes'
import { bar, boulder, lakeDuck, move, pebble, spun } from '../../../itemShapes'
import { otherX } from '../../../otherSide'
import type { Piece } from '../../../peopleShapes'
import { placed, ringData } from '../../../roundShapes'
import { tuft } from '../../../sceneryShapes'
import { pad } from '../../cemetery/rendering/cemeteryShapes'
import type { Tide } from './damStage.hot'
import type { Geometry, makeKit } from './stageKit'

export type Dam = { stands: readonly Mesh[]; tides: readonly Tide[] }

const wide = 70, breach = 8, wall = damFoot - 3
/** How far the edge of the water strays from its line. */
const stray = (x: number) => Math.sin(x * 0.31) * 0.3 + Math.sin(x * 0.83 + 1.7) * 0.15
/** A flat strip right across, from `from` to `to` at each x. */
function strip(hex: string, half: number, from: (x: number) => number, to: (x: number) => number, y: (x: number, near: boolean) => number = () => 0): Piece {
  const many = Math.ceil(half * 2 / 0.5), positions: number[] = [], normals: number[] = [], indices: number[] = []
  for (const i of range(many + 1)) {
    const x = -half + half * 2 * i / many
    positions.push(x, y(x, false), from(x), x, y(x, true), to(x))
    normals.push(0, 1, 0, 0, 1, 0)
    if (i) indices.push(i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2 - 1)
  }
  return { hex, shape: { positions, normals, indices, uvs: [] } }
}

/** One side of the dam, broken off where the water came through. */
function side(s: 1 | -1): Piece[] {
  const long = 40, high = 5.6, torn = [[0.2, 0], [-0.7, 1.2], [0.5, 2.1], [-0.2, 3.3], [1.1, 4.2], [0.8, high]] as const
  const outline = [...torn.map(([x, y]) => [s * (breach + x), y] as const), [s * (breach + long), high] as const, [s * (breach + long), 0] as const]
  return [
    panel('#b3ada2', s > 0 ? outline.reverse() : outline, 0, 0, wall, 1.3),
    bar('#cbc5b8', [[s * (breach + 1.6), high + 0.12, wall, 0.8, 0.16], [s * (breach + long), high + 0.12, wall, 0.8, 0.16]], { sides: 8 }),
    ...range(6).map((i) => panel('#a19b90', [[0, 0], [2.4, 0], [0.7, high - 0.7], [0, high - 0.7]], s * (breach + 4 + i * 6.4), 0, wall + 0.5, 0.8, [0, -Math.PI / 2, 0])),
    ...range(10).map((i) => bar('#6f6a63', [[s * (breach + 2.4 + i * 4), high + 0.2, wall, 0.06], [s * (breach + 2.4 + i * 4), high + 1.1, wall, 0.06]], { sides: 7 })),
    bar('#6f6a63', [[s * (breach + 2.4), high + 1.1, wall, 0.06], [s * (breach + 38.4), high + 1.1, wall, 0.06]], { sides: 7 }),
  ]
}
/** The water that pours through the gap, and what it tore out. */
const fall = (): Piece[] => [
  ...range(6).map((i) => {
    const at = (k: number) => ({ z: wall - 3 + k * 1.5, y: k < 2 ? 3.6 : 3.6 * (1 - ((k - 2) / 4) ** 2) + 0.06 }), a = at(i), b = at(i + 1)
    return strip(i > 3 ? '#8cc4cd' : '#5fa9b6', breach + 0.4 + i * 0.3, () => a.z, () => b.z, (_, near) => near ? b.y : a.y)
  }),
  ...range(22).map((i) => pebble(i % 3 ? '#d9f1f2' : '#eefafa', (rand(i * 3) - 0.5) * 19, 0.12, damFoot + 2.4 + rand(i * 5) * 2, 1.3 + rand(i) * 1.2, 0.5, 0.9, undefined, 10)),
  ...range(9).flatMap((i) => move(boulder(1.5 + rand(i) * 1.3, 0.9 + rand(i * 2) * 0.7, 1.4, i % 2 ? '#a19b90' : '#b3ada2', i + 3), (i % 2 ? -1 : 1) * (breach - 1 + rand(i * 7) * 5), 0, damFoot - 0.6 - rand(i * 11) * 1.2)),
]

const mound = (seed: number): Piece[] => [
  spun('#d6c08a', [[moundWide + 0.75, 0], [moundWide + 0.5, moundHigh * 0.7], [moundWide, moundHigh], [moundWide - 0.4, moundHigh], [moundWide - 0.4, 0]], 0, 0, 0, 56),
  spun('#7fae62', [[moundWide - 0.35, 0], [moundWide - 0.35, moundHigh], [moundWide - 0.6, moundHigh + 0.015], [0, moundHigh + 0.015]], 0, 0, 0, 56),
  ...range(18).flatMap((i) => { const a = i / 18 * Math.PI * 2 + rand(seed + i) * 0.2; return move(boulder(0.5 + rand(seed * 2 + i) * 0.4, 0.26, 0.45, '#8d9a90', i + seed), Math.cos(a) * (moundWide + 0.55), 0.02, Math.sin(a) * (moundWide + 0.55)) }),
  ...range(12).flatMap((i) => { const a = i * 2.4 + seed; return move(tuft(['#94b94e', '#58873c', '#c6cf63']), Math.cos(a) * (3.4 + rand(i + seed) * 2.4), moundHigh, Math.sin(a) * (3.4 + rand(i + seed) * 2.4), a, 1.2) }),
]

export function* damPieces(kit: ReturnType<typeof makeKit>, geometry: Geometry): Generator<void, Dam> {
  const { put, finish, keep, shining } = kit
  put(() => [...side(-1), ...side(1), ...fall()])
  const dam = finish('dam')
  yield
  mounds.forEach(({ x, z }, i) => put(() => mound(i * 5 + 1), x - otherX, 0, z))
  const stands = [dam, finish('mounds')], plain = geometry.paint('flood', '#ffffff'), light = shining('flood light', '#c9f6ff')
  yield
  const tides: Tide[] = []
  for (const [i, end] of floodEnds.entries()) {
    const start = i ? floodEnds[i - 1] - 1.2 : wall, y = 0.05 + i * 0.004, edge = (x: number) => end - start + stray(x + i * 9)
    const mesh = (name: string, pieces: readonly Piece[], up: number, z = 0, paint = plain) => {
      const made = keep(geometry.item(`${name} ${i}`, pieces, otherX, up, z, paint))
      made.setEnabled(false)
      made.alwaysSelectAsActiveMesh = true
      return made
    }
    // It grows from its far edge, so it is made from there.
    const water = mesh('flood', [strip('#4f97a6', wide, () => 0, edge), strip('#7cb9c4', wide, (x) => edge(x) - 1.1 - Math.sin(x * 0.5) * 0.3, (x) => edge(x) - 0.75, () => 0.004)], y, start)
    const foam = mesh('foam', [strip('#e2f5f5', wide, (x) => edge(x) - 0.32, (x) => edge(x) + 0.06)], y + 0.006, start)
    // What drifts on it once it has come.
    const drift: Piece[] = [], from = i ? floodEnds[i - 1] : damFoot + 6
    for (const k of range(i ? 16 : 26)) {
      const x = -36 + rand(i * 50 + k * 3) * 72, z = from + 1 + rand(i * 70 + k * 7) * (end - from - 2.4)
      if (mounds.some((m) => Math.hypot(m.x - otherX - x, m.z - z) < moundWide + 1.6)) continue
      drift.push(...move(k % 5 === 4 ? lakeDuck() : k % 5 === 3 ? [bar('#8a6242', [[-1.1, 0.06, 0, 0.16], [1.1, 0.06, 0, 0.13]], { sides: 9 }), bar('#7a5538', [[0.2, 0.08, 0, 0.07], [0.7, 0.3, 0.3, 0.04]], { sides: 7 })]
        : k % 5 === 2 ? [0, 1, 2].map((n) => pebble('#cfeaec', n * 0.8 - 0.8, 0.012, n % 2 * 0.5, 1.3, 0.012, 0.16, undefined, 10)) : pad(k % 2 ? '#3f7f4a' : '#4c8f52'), x, y + 0.01, z, rand(k) * 6, k % 5 === 4 ? 1 : k % 5 < 2 ? 0.6 : 1))
    }
    const things = mesh('drift', drift, 0)
    // Where it will end, told beforehand: a bright line, round the mounds as well when it comes to them, and the ground lit up to it.
    const round = mounds.filter((m) => m.z > start && m.z < end)
    const line = mesh('flood line', [strip('#ffffff', 39, (x) => edge(x) + start - 0.2, (x) => edge(x) + start + 0.2),
      ...round.map((m) => ({ hex: '#ffffff', shape: placed(ringData(moundWide + 0.9, 0.09, 72), m.x - otherX, 0.05, m.z, [0, 0, 0]) }))], 0.1, 0, light)
    const glow = mesh('flood glow', [strip('#ffffff', 39, () => from, (x) => edge(x) + start)], 0.062, 0, light)
    glow.visibility = 0
    for (const one of [water, foam]) one.unfreezeWorldMatrix()
    tides.push({ water, foam, things, line, glow, come: 0 })
    yield
  }
  return { stands, tides }
}
