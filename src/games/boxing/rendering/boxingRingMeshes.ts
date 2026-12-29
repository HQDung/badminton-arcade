// 3D boxing ring builder shared by the city landmark (walkway.ts) and the active
// match scene (boxingStage.ts). Builds all static ring parts as vertex-colored
// Piece[] so the entire ring draws in a single frozen mesh (1 draw call).
// Follows docs/LOOK.md: one flat light, smooth shapes, zero extra box() calls.
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { boxingRing, ring } from '../../../boxingLayout'
import { easedBoxData, makeGeometry } from '../../../geometry'
import type { Piece } from '../../../peopleShapes'
import { drumData, eggData, placed, ringData, rodData, turnedData } from '../../../roundShapes'

export type BoxingRingVisual = {
  root: TransformNode
  meshes: Mesh[]
}

/** Pure geometry pieces for the boxing ring (platform, ropes, posts, bell, stool, overhead truss). */
export function boxingRingPieces(canvasHalf: number = ring.canvasHalf): Piece[] {
  const half = canvasHalf
  const apron = canvasHalf + (ring.apronHalf - ring.canvasHalf)
  const deckY = ring.deckY
  const pieces: Piece[] = []
  const put = (hex: string, shape: Piece['shape'], x: number, y: number, z: number) => {
    pieces.push({ hex, shape: placed(shape, x, y, z) })
  }

  // 1. Raised apron base + canvas mat (easedBoxData keeps edges smooth without adding box() calls)
  put('#222a3e', easedBoxData(apron * 2, deckY * 0.92, apron * 2), 0, deckY * 0.46, 0)
  put('#f0e9da', easedBoxData(half * 2 + 0.2, 0.1, half * 2 + 0.2), 0, deckY - 0.03, 0)

  // Crimson trim rail around the apron perimeter
  const trimSpan = apron * 2 + 0.08
  const trimX = rodData(trimSpan, 0.09, 0.09)
  const trimZ = rodData(0.09, 0.09, trimSpan)
  put('#d93b3b', trimX, 0, deckY - 0.14, apron + 0.02)
  put('#d93b3b', trimX, 0, deckY - 0.14, -apron - 0.02)
  put('#d93b3b', trimZ, apron + 0.02, deckY - 0.14, 0)
  put('#d93b3b', trimZ, -apron - 0.02, deckY - 0.14, 0)

  // Center ring medallion + outer fight circle on the canvas
  const medR = Math.max(1.5, half * 0.28)
  put('#d7e4ef', drumData(medR * 2, 0.018, medR * 2, 24), 0, deckY + 0.024, 0)
  put('#d93b3b', ringData(medR, 0.065, 24), 0, deckY + 0.03, 0)

  // South entry steps
  const stepShape = rodData(2.2, 0.14, 0.26)
  for (let s = 0; s < 3; s++) {
    put('#3c465c', stepShape, 0, 0.15 + s * 0.26, -apron - 0.62 + s * 0.24)
  }

  // 2. Four corner posts with padded turnbuckles & brass finials
  const corners: readonly [number, number, string][] = [
    [-half, -half, '#d93b3b'],
    [half, -half, '#2d7cd6'],
    [half, half, '#d93b3b'],
    [-half, half, '#2d7cd6'],
  ]
  const postH = ring.postHeight
  const postShape = rodData(0.22, postH, 0.22)
  const padShape = drumData(0.36, postH * 0.72, 0.36, 12)
  const capShape = eggData(0.26, 0.2, 0.26, 10)
  for (let i = 0; i < corners.length; i++) {
    const [cx, cz, hex] = corners[i]
    put('#2d3546', postShape, cx, deckY + postH * 0.5, cz)
    put(hex, padShape, cx, deckY + postH * 0.54, cz)
    put('#ebb844', capShape, cx, deckY + postH + 0.08, cz)
  }

  // 3. Three taut smooth rope strands around all 4 sides
  const ropeHexes = ['#2d7cd6', '#f7f2e7', '#d93b3b']
  const span = half * 2
  const ropeDia = 0.065
  const alongX = rodData(span, ropeDia, ropeDia)
  const alongZ = rodData(ropeDia, ropeDia, span)
  for (let r = 0; r < ring.ropesY.length; r++) {
    const ry = deckY + ring.ropesY[r]
    const hex = ropeHexes[r % ropeHexes.length]
    put(hex, alongX, 0, ry, half)
    put(hex, alongX, 0, ry, -half)
    put(hex, alongZ, half, ry, 0)
    put(hex, alongZ, -half, ry, 0)
  }

  // 4. Brass ring bell on corner stand + fighter stool
  const bellProfile: readonly (readonly [number, number])[] = [
    [0.01, 0.24], [0.16, 0.2], [0.23, 0.06], [0.26, 0], [0.01, 0],
  ]
  put('#2d3546', rodData(0.11, 1.04, 0.11), apron + 0.55, 0.52, -apron + 0.6)
  put('#ebb844', turnedData(bellProfile, 12), apron + 0.55, 1.04, -apron + 0.6)
  put('#a96b3f', drumData(0.46, 0.08, 0.46, 12), -apron - 0.65, 0.5, -apron + 0.9)
  put('#2d3546', rodData(0.12, 0.5, 0.12), -apron - 0.65, 0.25, -apron + 0.9)

  // 5. Overhead light truss (4 pillars + frame + shades)
  const trussH = ring.trussY
  const trussOffset = apron - 0.22
  const trussSpan = trussOffset * 2
  const pillarShape = rodData(0.15, trussH, 0.15)
  const trussX = rodData(trussSpan, 0.12, 0.12)
  const trussZ = rodData(0.12, 0.12, trussSpan)
  for (let i = 0; i < corners.length; i++) {
    const sx = corners[i][0] > 0 ? trussOffset : -trussOffset
    const sz = corners[i][1] > 0 ? trussOffset : -trussOffset
    put('#2d3546', pillarShape, sx, trussH * 0.5, sz)
  }
  put('#2d3546', trussX, 0, trussH, trussOffset)
  put('#2d3546', trussX, 0, trussH, -trussOffset)
  put('#2d3546', trussZ, trussOffset, trussH, 0)
  put('#2d3546', trussZ, -trussOffset, trussH, 0)
  put('#2d3546', rodData(trussSpan, 0.08, 0.08), 0, trussH, 0)
  put('#2d3546', rodData(0.08, 0.08, trussSpan), 0, trussH, 0)

  const stemShape = rodData(0.06, 0.32, 0.06)
  const shadeShape = drumData(0.72, 0.18, 0.72, 12)
  const bulbShape = eggData(0.5, 0.16, 0.5, 10)
  const lampOffsets: readonly [number, number][] = [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]
  for (let i = 0; i < lampOffsets.length; i++) {
    const [lx, lz] = lampOffsets[i]
    put('#2d3546', stemShape, lx, trussH - 0.16, lz)
    put('#2d3546', shadeShape, lx, trussH - 0.34, lz)
    put('#fff4cc', bulbShape, lx, trussH - 0.44, lz)
  }

  return pieces
}

/** Builds the complete 3D Jawbreaker Ring as ONE merged frozen mesh (1 draw call). */
export function buildBoxingRing(
  scene: Scene,
  wx = 0,
  wz = 0,
  namePrefix = 'boxing',
  canvasHalf: number = ring.canvasHalf,
  sharedMaterial?: StandardMaterial,
): BoxingRingVisual {
  const geo = makeGeometry(scene)
  const root = new TransformNode(`${namePrefix}-root`, scene)
  root.position.set(wx, 0, wz)
  const material = sharedMaterial ?? geo.paint(`${namePrefix}-mat`, '#ffffff')
  const mesh = geo.item(`${namePrefix}-ring`, boxingRingPieces(canvasHalf), 0, 0, 0, material)
  mesh.parent = root
  mesh.isPickable = false
  mesh.freezeWorldMatrix()
  return { root, meshes: [mesh] }
}

/** Places the Jawbreaker Ring landmark in the city on boxingLot as a single merged frozen mesh reusing `sharedMaterial`. */
export function buildCityBoxingRing(scene: Scene, sharedMaterial?: StandardMaterial): Mesh {
  const geo = makeGeometry(scene)
  const material = sharedMaterial ?? geo.paint('city-boxing-mat', '#ffffff')
  const mesh = geo.item('city-boxing-ring', boxingRingPieces(ring.canvasHalf), boxingRing.x, 0, boxingRing.z, material)
  mesh.isPickable = false
  mesh.receiveShadows = true
  mesh.freezeWorldMatrix()
  return mesh
}
