import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { stadiumArchBase, stadiumArchScale, stadiumFront, stadiumWalls } from './stadiumLayout'
import { roof, roofHeight, scenery } from './walkmap'

type Block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number) => Mesh

export function dressCoast(block: Block, light: Block) {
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
  block('#d98750', 0, 7.99, face + 0.12, 1.68, 1.63, 0.18)
  block('#203e50', 0, 7.99, face + 0.23, 1.49, 1.44, 0.12)
  for (const side of [-1, 0, 1]) {
    block('#fff1cc', side * 0.36, 8.2, face + 0.32, 0.21, 0.73, 0.09).rotation.z = -side * 0.38
  }
  light('#ffd067', 0, 7.85, face + 0.39, 0.73, 0.15, 0.08)
  block('#f48154', 0, 7.65, face + 0.32, 0.46, 0.25, 0.09)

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
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      block(i % 3 ? '#f45434' : '#fff4cf', -30.81, 0.85 + 0.32 * Math.cos(a), z + 0.32 * Math.sin(a),
        0.14, 0.16, 0.19).rotation.x = a
    }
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
    block('#f9aa49', x, y + 0.055, z, 0.1, 0.11, 0.12)
    block('#fff5dd', x, y + 0.17, z, 0.22, 0.17, 0.39)
    block('#a4b4c5', x, y + 0.18, z - side * 0.08, 0.26, 0.12, 0.31)
    block('#fff7dd', x, y + 0.3, z + side * 0.14, 0.18, 0.18, 0.18)
    block('#373443', x, y + 0.32, z + side * 0.17, 0.19, 0.035, 0.035)
    block('#fda52f', x, y + 0.28, z + side * 0.27, 0.09, 0.07, 0.11)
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
