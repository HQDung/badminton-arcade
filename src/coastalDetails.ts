import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { stadiumArchBase, stadiumArchScale, stadiumFront, stadiumWalls } from './stadiumLayout'
import { roof, roofHeight, scenery } from './walkmap'
import * as items from './itemShapes'
import { drumData, placed, ringData } from './roundShapes'
import type { Piece } from './peopleShapes'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function dressCoast(block: Block, light: Block, put: Put) {
  // Trim follows the actual faceted rim, including the change in arch height.
  for (const wall of stadiumWalls) {
    if (!wall.front) continue
    const { x, z, length, yaw, bays } = wall
    const cos = Math.cos(yaw), sin = Math.sin(yaw)
    const width = length / bays
    const top = stadiumArchBase + 3.82 * stadiumArchScale(x)
    const trim = (hex: string, along: number, y: number, out: number, w: number, h: number, d: number, lit = false) => {
      const make = lit ? light : block
      make(hex, x + cos * along - sin * out, y, z - sin * along - cos * out, w, h, d).rotation.y = yaw
    }
    trim('#284f59', 0, top - 0.11, 0.32, length, 0.24, 0.22)
    trim('#dc8055', 0, top + 0.05, 0.32, length, 0.1, 0.32)
    trim('#a35b46', 0, 4.19, 0.34, length, 0.16, 0.18)
    for (let i = 0; i < bays; i++) {
      const along = (i + 0.5) * width - length / 2
      trim('#995648', along, top - 0.59, 0.31, 0.54, 0.50, 0.16)
      trim('#ffcb78', along, top - 0.59, 0.41, 0.27, 0.29, 0.07, true)
      trim('#65433a', along, 4.34, 0.44, width * 0.8, 0.22, 0.38)
      trim('#4d7749', along, 4.54, 0.47, width * 0.74, 0.23, 0.37)
      for (const side of [-1, 1]) {
        trim('#8eaf54', along + side * 0.22 * width, 4.68, 0.5, 0.39, 0.18, 0.33)
        trim(side > 0 ? '#ff9672' : '#ffcf75', along + side * 0.24 * width, 4.8, 0.56, 0.18, 0.17, 0.18)
      }
    }
  }

  // A stepped enamel shuttle crest bridges the central portal.
  const face = stadiumFront + 0.4
  block('#284f59', 0, 8.14, face, 2.65, 0.28, 0.23)
  block('#dc8055', 0, 8.32, face, 2.65, 0.1, 0.32)
  // The crest: an enamel roundel with a shuttle on it.
  const front: readonly [number, number, number] = [Math.PI / 2, 0, 0]
  put([
    { hex: '#d98750', shape: placed(drumData(1.7, 0.2, 1.7, 32), 0, 0, 0, front) },
    { hex: '#203e50', shape: placed(drumData(1.46, 0.16, 1.46, 32), 0, 0, 0.08, front) },
    ...[-2, -1, 0, 1, 2].map((i) => items.bar('#fff1cc', [[i * 0.05, -0.2, 0.2, 0.05, 0.03], [i * 0.13, 0.2, 0.2, 0.085, 0.03], [i * 0.17, 0.44 - Math.abs(i) * 0.03, 0.2, 0.06, 0.02]], { sides: 8 })),
    items.bar('#f48154', [[-0.19, -0.2, 0.2, 0.05], [0.19, -0.2, 0.2, 0.05]], { sides: 8 }),
    items.pebble('#fff1cc', 0, -0.33, 0.2, 0.4, 0.32, 0.22),
  ], 0, 7.99, face + 0.12)
  light('#ffd067', 0, 7.85, face + 0.39, 0.5, 0.05, 0.05)

  // Tiled eaves and brass bands around the existing entrance pillars.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      block(i % 2 ? '#bc6144' : '#d17a50', side * (1.94 - 0.55 * i), roofHeight + 0.2 + i * 0.105,
        (roof.z0 + roof.z1) / 2, 0.57, 0.14, roof.z1 - roof.z0 - 0.08)
    }
    for (const y of [0.5, 3.17, 3.42]) block('#db9854', side * (roof.x1 - 0.35), y, roof.z1 - 0.23, 0.35, 0.11, 0.35)
  }

  // Painted life rings on the seaward railing, timber bollards and rope wraps.
  for (const z of [26.5, 33.9]) {
    put([
      { hex: '#fff4cf', shape: placed(ringData(0.31, 0.085, 28, 10), 0, 0, 0, [0, 0, Math.PI / 2]) },
      ...[0, 1, 2, 3].map((i): Piece => {
        const at = (t: number): readonly [number, number, number, number] => { const a = i * Math.PI / 2 + t; return [0, Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.09] }
        return items.bar('#f45434', [at(-0.3), at(0), at(0.3)], { sides: 12, ends: 0 })
      }),
    ], -30.81, 0.85, z)
    const end = z < 30 ? 25.2 : 35.2
    for (const x of [-30.95, -25.08]) {
      block('#684639', x, 0.7, end, 0.29, 1.38, 0.29)
      block('#324756', x, 1.42, end, 0.35, 0.12, 0.35)
      for (const y of [0.86, 0.98, 1.1]) block('#efbe80', x, y, end, 0.34, 0.09, 0.34)
      light('#ffc363', x, 1.58, end, 0.22, 0.21, 0.22)
      block('#324756', x, 1.72, end, 0.3, 0.07, 0.3)
    }
  }

  // Resting gulls with folded wings, on the roof and rail.
  for (const [x, y, z, side] of [[-1.94, roofHeight + 0.27, 22.45, 1], [-31, 1.215, 31.82, -1], [-31, 1.215, 32.42, 1]]) {
    put(items.gull(), x, y, z, side > 0 ? 0 : Math.PI)
  }

  for (const bed of scenery.flowerBeds) {
    for (const x of [bed.x0 + 0.16, bed.x1 - 0.16]) {
      const z = bed.z1 - 0.16
      block('#34515a', x, 0.39, z, 0.14, 0.38, 0.14)
      light('#ffce72', x, 0.66, z, 0.18, 0.17, 0.18)
      block('#34515a', x, 0.78, z, 0.24, 0.07, 0.24)
    }
  }
}
