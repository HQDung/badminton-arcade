import { stadiumArchBase, stadiumArchScale, stadiumFront, stadiumWalls } from './stadiumLayout'
import { roof, roofHeight, scenery } from './walkmap'
import * as items from './itemShapes'
import { cornice, panel } from './buildingShapes'
import { flowerTrough, shuttleBadge } from './clubShapes'
import { drumData, placed, ringData, roundedRect } from './roundShapes'
import type { Piece } from './peopleShapes'

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number) => void

export function dressCoast(put: Put, shine: Put) {
  // Trim follows the actual faceted rim, including the change in arch height.
  for (const wall of stadiumWalls) {
    if (!wall.front) continue
    const { x, z, length, yaw, bays } = wall
    const width = length / bays
    const top = stadiumArchBase + 3.82 * stadiumArchScale(x)
    // The wall's outer side is its own -z.
    const trims = [cornice(length + 0.1, '#284f59', 0.12, 0.24), cornice(length + 0.14, '#dc8055', 0.17, 0.11)].map((piece, i) => items.move([piece], 0, top - 0.11 + i * 0.17, -0.32)[0])
    put([...trims, ...items.move([cornice(length + 0.08, '#a35b46', 0.1, 0.16)], 0, 4.19, -0.34)], x, 0, z, yaw)
    for (let i = 0; i < bays; i++) {
      const along = (i + 0.5) * width - length / 2
      // A wall lamp in a rounded housing under the eave, and a trough of flowers on the ledge.
      put([panel('#995648', roundedRect(0.54, 0.5, 0.15, 5), along, top - 0.59, -0.31, 0.16), items.bar('#7a4136', [[along - 0.29, top - 0.33, -0.36, 0.05], [along, top - 0.27, -0.42, 0.06], [along + 0.29, top - 0.33, -0.36, 0.05]], { sides: 8, smooth: 3 })], x, 0, z, yaw)
      shine([items.pebble('#ffcb78', along, top - 0.59, -0.4, 0.31, 0.31, 0.12, undefined, 14)], x, 0, z, yaw)
      put(items.move(flowerTrough(width * 0.8, 0.38), along, 4.23, -0.46, Math.PI), x, 0, z, yaw)
    }
  }

  // A stepped enamel shuttle crest bridges the central portal.
  const face = stadiumFront + 0.4
  put(items.move([cornice(2.65, '#284f59', 0.12, 0.28)], 0, 8.14, 0).concat(items.move([cornice(2.72, '#dc8055', 0.17, 0.11)], 0, 8.32, 0)), 0, 0, face)
  // The crest: an enamel roundel with a shuttle on it.
  const front: readonly [number, number, number] = [Math.PI / 2, 0, 0]
  put([
    { hex: '#d98750', shape: placed(drumData(1.7, 0.2, 1.7, 64), 0, 0, 0, front) },
    { hex: '#203e50', shape: placed(drumData(1.46, 0.16, 1.46, 64), 0, 0, 0.08, front) },
    ...items.move(shuttleBadge(), 0, 0, 0.2),
  ], 0, 7.99, face + 0.12)

  // Tiled eaves and brass bands around the existing entrance pillars.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      // Courses of tiles, each a row of round pans.
      const deep = roof.z1 - roof.z0 - 0.08, n = Math.round(deep / 0.3)
      put(Array.from({ length: n }, (_, k) => items.bar((i + k) % 2 ? '#bc6144' : '#d17a50', [[side * 0.29, -0.03, ((k + 0.5) / n - 0.5) * deep, 0.16, 0.07], [-side * 0.29, 0.06, ((k + 0.5) / n - 0.5) * deep, 0.15, 0.065]], { sides: 9, ends: 0.3 })), side * (1.94 - 0.55 * i), roofHeight + 0.2 + i * 0.105, (roof.z0 + roof.z1) / 2)
    }
    for (const y of [0.5, 3.17, 3.42]) put([items.spun('#db9854', [[0, -0.055], [0.17, -0.055], [0.195, 0], [0.17, 0.055], [0, 0.055]], 0, 0, 0, 22)], side * (roof.x1 - 0.35), y, roof.z1 - 0.23)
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
      put([items.spun('#684639', [[0, 0], [0.18, 0], [0.16, 0.1], [0.145, 0.7], [0.15, 1.34], [0, 1.36]], 0, 0, 0, 16), items.spun('#324756', [[0.13, 1.33], [0.19, 1.35], [0.185, 1.42], [0.12, 1.47], [0, 1.47]], 0, 0, 0, 18), ...[0.86, 0.94, 1.02, 1.1].map((y): Piece => ({ hex: '#efbe80', shape: placed(ringData(0.155, 0.042, 20), 0, y, 0) }))], x, 0.01, end)
      shine([items.spun('#ffc363', [[0, 1.46], [0.1, 1.46], [0.125, 1.55], [0.12, 1.64], [0.1, 1.69], [0, 1.69]], 0, 0, 0, 16)], x, 0, end)
      put([items.spun('#324756', [[0, 1.67], [0.15, 1.67], [0.17, 1.69], [0.08, 1.77], [0.03, 1.8], [0, 1.83]], 0, 0, 0, 16)], x, 0, end)
    }
  }

  // Resting gulls with folded wings, on the roof and rail.
  for (const [x, y, z, side] of [[-1.94, roofHeight + 0.27, 22.45, 1], [-31, 1.215, 31.82, -1], [-31, 1.215, 32.42, 1]]) {
    put(items.gull(), x, y, z, side > 0 ? 0 : Math.PI)
  }

  for (const bed of scenery.flowerBeds) {
    for (const x of [bed.x0 + 0.16, bed.x1 - 0.16]) {
      const z = bed.z1 - 0.16
      put([items.spun('#34515a', [[0, 0.17], [0.1, 0.17], [0.09, 0.22], [0.05, 0.26], [0.045, 0.5], [0.1, 0.55], [0.09, 0.58], [0, 0.58]])], x, 0, z)
      shine([items.spun('#ffce72', [[0, 0.57], [0.08, 0.57], [0.105, 0.64], [0.1, 0.71], [0.08, 0.76], [0, 0.76]], 0, 0, 0, 14)], x, 0, z)
      put([items.spun('#34515a', [[0, 0.74], [0.13, 0.74], [0.145, 0.76], [0.06, 0.83], [0.02, 0.86], [0, 0.88]])], x, 0, z)
    }
  }
}
