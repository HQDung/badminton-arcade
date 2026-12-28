// The garden round the kite field: stone path, leaf arch, beds, lotus pond, pump and
// benches, as in the approved sample. The plants themselves live in ./parkStage.
import { parkBench } from './cityShapes'
import { roundTree, slenderTree, tuft, flower } from './sceneryShapes'
import { bar, pebble, spun } from './itemShapes'
import type { ParkLayout } from './parkLayout'
import type { Piece } from './peopleShapes'
import { flagstone, placed, roundedRect, slabData } from './roundShapes'

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number, size?: number) => void

const both = (make: (side: 1 | -1) => Piece[]) => [...make(-1), ...make(1)]
const greens = ['#3f8a3c', '#57a548', '#6fba52'], stone = ['#b9b0a0', '#a99f90', '#c8bfae'], paving = ['#e2d5bf', '#d5c6ac', '#dccdb4']
const rand = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}
const bend = (v: number, k: number) => Math.sign(v) * Math.abs(v) ** k

/** Two posts and an arch grown over with leaves and flowers. */
const leafArch = (): Piece[] => {
  const w = 1.75, line = Array.from({ length: 17 }, (_, i) => {
    const a = Math.PI - i / 16 * Math.PI
    return [Math.cos(a) * w, 2 + Math.sin(a) * 1.15] as const
  })
  return [
    ...both((s) => [bar('#8a5a3b', [[s * w, 0, 0, 0.12], [s * w, 2, 0, 0.1]])]), bar('#8a5a3b', line.map(([x, y]) => [x, y, 0, 0.09] as const)),
    ...line.flatMap(([x, y], i) => [pebble(greens[i % 3], x, y + 0.03, (i % 2) * 0.12 - 0.06, 0.62, 0.42, 0.5),
      ...(i % 2 ? [-1, 1].map((s) => pebble(['#f2a7c3', '#ffe08a', '#f4efe3'][i % 3], x * 1.04, y + 0.12, 0.27 * s, 0.17, 0.17, 0.09)) : [])]),
    ...both((s) => [0.4, 0.95, 1.5].map((y, i) => pebble(greens[i], s * w, y, 0.05, 0.4, 0.42, 0.36))),
  ]
}

/** Loose earth with a rim of round stones. */
const bed = (rx: number, rz: number): Piece[] => {
  const count = Math.round((rx + rz) * 6)
  return [pebble('#5b3d2c', 0, 0, 0, rx * 2, 0.26, rz * 2), pebble('#6e4b34', 0.1, 0.05, 0, rx * 1.6, 0.22, rz * 1.5), ...Array.from({ length: count }, (_, i) => {
    const a = i / count * Math.PI * 2
    return pebble(stone[i % 3], Math.sin(a) * rx, 0.05, Math.cos(a) * rz, 0.34 + (i % 3) * 0.04, 0.24, 0.3)
  })]
}

const pump = (): Piece[] => [
  spun('#3f7f8a', [[0, 0], [0.2, 0], [0.2, 0.06], [0.12, 0.1], [0.11, 0.95], [0.15, 1], [0.15, 1.1], [0, 1.2]], 0, 0, 0, 20), bar('#3f7f8a', [[0, 0.85, 0.05, 0.055], [0, 0.9, 0.3, 0.05], [0, 0.72, 0.4, 0.045]]),
  bar('#e0584d', [[0, 1.1, 0, 0.035], [0, 1.28, -0.25, 0.035], [0, 0.95, -0.62, 0.03]]), pebble('#e0584d', 0, 0.94, -0.64, 0.1, 0.1, 0.1),
  spun('#b9b0a0', [[0, 0.02], [0.46, 0.02], [0.52, 0.3], [0.44, 0.31], [0.4, 0.14], [0, 0.14]], 0, 0, 0.62, 26), pebble('#79c1cd', 0, 0.22, 0.62, 0.84, 0.05, 0.84),
]

/** A small lotus with its pads, on the water. */
const lotus = (): Piece[] => [
  ...[0, 2, 4].map((a) => pebble('#4f9a58', Math.sin(a) * 0.4, 0.03, Math.cos(a) * 0.34, 0.6, 0.05, 0.54)), bar('#5c9a4a', [[0, 0, 0, 0.05], [0, 0.6, 0, 0.045]]),
  ...[0, 1].flatMap((ring) => Array.from({ length: 8 }, (_, i) => {
    const a = i / 8 * Math.PI * 2 + ring * 0.39, r = ring ? 0.18 : 0.33
    return bar(ring ? '#ffd0dd' : '#f59ab8', [[0, 0.58, 0, 0.03], [Math.sin(a) * r, 0.72 + ring * 0.08, Math.cos(a) * r, 0.13, 0.03], [Math.sin(a) * r * 1.25, 0.98 + ring * 0.08, Math.cos(a) * r * 1.25, 0.015, 0.015]], { sides: 8, smooth: 3 })
  })), pebble('#ffd45c', 0, 0.76, 0, 0.26, 0.2, 0.26),
]

/** A round bush, with a few flowers on every other one. */
const bush = (seed: number): Piece[] => [
  ...[[0, 0.28, 0, 0.72], [0.3, 0.2, 0.12, 0.5], [-0.28, 0.2, -0.08, 0.54], [0.04, 0.18, -0.3, 0.46]].map(([x, y, z, s], i) => pebble(greens[(seed + i) % 3], x, y, z, s, s * 0.8, s)),
  ...(seed % 2 ? [0, 1, 2, 3, 4].map((i) => pebble(['#f2a7c3', '#ffe08a', '#f4efe3', '#ff8a6a'][seed % 4], Math.sin(i * 2.4) * 0.3, 0.42 + (i % 2) * 0.08, Math.cos(i * 2.4) * 0.26, 0.11, 0.09, 0.11)) : []),
]

export function makeParkGarden(put: Put, { beds, pump: well, arch, gate, benches, path, trees, bushes }: ParkLayout): void {
  for (const { x, z, seed } of trees) put(seed % 4 ? roundTree() : slenderTree(), x, 0, z, seed * 2.4, 0.85 + rand(seed) * 0.4)
  for (const { x, z, seed } of bushes) {
    put(bush(seed), x, 0, z, seed, 0.75 + rand(seed + 9) * 0.6)
    put(seed % 3 ? tuft() : flower(['#f2a7c3', '#ffe08a', '#f4efe3'][seed % 3], 0.26, '#e5a341', 0, 0, 1.3), x + 0.7, 0.01, z + 0.4, seed, 1.6)
  }
  const flag = (x: number, z: number, seed: number) => put([{ hex: paving[Math.floor(rand(seed) * 3)], shape: slabData(flagstone(0.72, 0.66, seed), 0.05) }], x, 0.03 + rand(seed + 3) * 0.006, z)
  const middle = { x: path.reduce((sum, p) => sum + p.x, 0) / path.length, z: path.reduce((sum, p) => sum + p.z, 0) / path.length }
  path.forEach(({ x, z }, i) => {
    const away = Math.hypot(x - middle.x, z - middle.z)
    for (const side of [-0.4, 0.4]) flag(x + (x - middle.x) / away * side, z + (z - middle.z) / away * side, i + side * 5)
  })
  for (let x = arch.x + 0.4, i = 0; x > gate.x + 0.5; x -= 0.72, i++) for (const side of [-0.4, 0.4]) flag(x, arch.z + side, 200 + i + side * 5)
  put(leafArch(), arch.x, 0, arch.z, Math.PI / 2)
  put(pump(), well.x, 0.02, well.z, 0.3, 1.25)
  for (const { x, z, yaw } of benches) put(parkBench(1.8), x, 0, z, yaw)
  for (const [id, { x, z, rx, rz }] of Object.entries(beds)) {
    if (id !== 'sen') {
      put(bed(rx, rz), x, 0.02, z)
      continue
    }
    put([{ hex: '#4f9aa6', shape: slabData(roundedRect(rx * 2, rz * 2, Math.min(rx, rz) * 0.95), 0.05) }], x, 0.03, z)
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2
      put([{ hex: stone[i % 3], shape: placed(pebble('', 0, 0, 0, 0.72, 0.36, 0.5).shape, 0, 0, 0) }], x + bend(Math.cos(a), 0.7) * (rx + 0.05), 0.06, z + bend(Math.sin(a), 0.7) * (rz + 0.1), -a)
    }
    for (const [dx, dz, size] of [[-2.2, -0.9, 0.9], [2.4, 0.8, 0.9]] as const) put(lotus(), x + dx, 0.08, z + dz, dx, size)
  }
}
