// 3D boxing ring builder shared by the city landmark (walkway.ts) and the active
// match scene (boxingStage.ts). Follows docs/LOOK.md: one flat light
// (geometry.paint), smooth drum/rod/turned/egg shapes, at most 3 eased boxes.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { boxingRing, ring } from '../../../boxingLayout'
import { makeGeometry } from '../../../geometry'
import { drumData, eggData, ringData, rodData, turnedData } from '../../../roundShapes'

export type BoxingRingVisual = {
  root: TransformNode
  meshes: Mesh[]
}

/** Builds the complete 3D Jawbreaker Ring at `(wx, wz)`. `canvasHalf` defaults to the city landmark size and expands for the match arena. */
export function buildBoxingRing(
  scene: Scene,
  wx = 0,
  wz = 0,
  namePrefix = 'boxing',
  canvasHalf: number = ring.canvasHalf,
): BoxingRingVisual {
  const geo = makeGeometry(scene)
  const root = new TransformNode(`${namePrefix}-root`, scene)
  root.position.set(wx, 0, wz)
  const meshes: Mesh[] = []
  const add = (m: Mesh) => {
    m.parent = root
    m.isPickable = false
    meshes.push(m)
    return m
  }

  const apronMat = geo.paint(`${namePrefix}-apron`, '#222a3e')
  const trimMat = geo.paint(`${namePrefix}-trim`, '#d93b3b')
  const canvasMat = geo.paint(`${namePrefix}-canvas`, '#f0e9da')
  const innerMat = geo.paint(`${namePrefix}-inner`, '#d7e4ef')
  const redMat = geo.paint(`${namePrefix}-red`, '#d93b3b')
  const blueMat = geo.paint(`${namePrefix}-blue`, '#2d7cd6')
  const whiteMat = geo.paint(`${namePrefix}-white`, '#f7f2e7')
  const darkMetal = geo.paint(`${namePrefix}-metal`, '#2d3546')
  const stepMat = geo.paint(`${namePrefix}-step`, '#3c465c')
  const brassMat = geo.paint(`${namePrefix}-brass`, '#ebb844')
  const lampMat = geo.paint(`${namePrefix}-lamp`, '#fff4cc', 0.92)
  const woodMat = geo.paint(`${namePrefix}-wood`, '#a96b3f')

  const half = canvasHalf
  const apron = canvasHalf + (ring.apronHalf - ring.canvasHalf)
  const deckY = ring.deckY

  // 1. Raised apron base + canvas mat (only 2 box calls in this file)
  add(geo.box(`${namePrefix}-base`, 0, deckY * 0.46, 0, apron * 2, deckY * 0.92, apron * 2, apronMat))
  add(geo.box(`${namePrefix}-deck`, 0, deckY - 0.03, 0, half * 2 + 0.2, 0.1, half * 2 + 0.2, canvasMat))

  // Crimson trim rail around the apron perimeter (rodData(width, height, depth))
  const trimSpan = apron * 2 + 0.08
  add(geo.shaped(`${namePrefix}-trim-n`, 0, deckY - 0.14, apron + 0.02, rodData(trimSpan, 0.09, 0.09), trimMat))
  add(geo.shaped(`${namePrefix}-trim-s`, 0, deckY - 0.14, -apron - 0.02, rodData(trimSpan, 0.09, 0.09), trimMat))
  add(geo.shaped(`${namePrefix}-trim-e`, apron + 0.02, deckY - 0.14, 0, rodData(0.09, 0.09, trimSpan), trimMat))
  add(geo.shaped(`${namePrefix}-trim-w`, -apron - 0.02, deckY - 0.14, 0, rodData(0.09, 0.09, trimSpan), trimMat))

  // Center ring medallion + outer fight circle on the canvas
  const medR = Math.max(1.5, half * 0.28)
  add(geo.shaped(`${namePrefix}-center-disk`, 0, deckY + 0.024, 0, drumData(medR * 2, 0.018, medR * 2, 28), innerMat))
  add(geo.shaped(`${namePrefix}-center-ring`, 0, deckY + 0.03, 0, ringData(medR, 0.065, 28), trimMat))

  // South entry steps leading up onto the apron (well inside spareLot)
  for (let s = 0; s < 3; s++) {
    const sy = 0.15 + s * 0.26
    const sz = -apron - 0.62 + s * 0.24
    add(geo.shaped(`${namePrefix}-step-${s}`, 0, sy, sz, rodData(2.2, 0.14, 0.26), stepMat))
  }

  // 2. Four corner posts with padded turnbuckles & brass finials
  const corners: readonly [number, number, typeof redMat][] = [
    [-half, -half, redMat],
    [half, -half, blueMat],
    [half, half, redMat],
    [-half, half, blueMat],
  ]
  for (let i = 0; i < corners.length; i++) {
    const [cx, cz, cMat] = corners[i]
    const postH = ring.postHeight
    add(geo.shaped(`${namePrefix}-post-${i}`, cx, deckY + postH * 0.5, cz, rodData(0.22, postH, 0.22), darkMetal))
    // Padded corner cushion
    add(geo.shaped(`${namePrefix}-pad-${i}`, cx, deckY + postH * 0.54, cz, drumData(0.36, postH * 0.72, 0.36, 14), cMat))
    // Smooth brass finial cap
    add(geo.shaped(`${namePrefix}-cap-${i}`, cx, deckY + postH + 0.08, cz, eggData(0.26, 0.2, 0.26), brassMat))
  }

  // 3. Three taut smooth rope strands around all 4 sides
  const ropeMats = [blueMat, whiteMat, redMat]
  const span = half * 2
  const ropeDia = 0.065
  for (let r = 0; r < ring.ropesY.length; r++) {
    const ry = deckY + ring.ropesY[r]
    const mat = ropeMats[r % ropeMats.length]
    const alongX = rodData(span, ropeDia, ropeDia)
    const alongZ = rodData(ropeDia, ropeDia, span)
    add(geo.shaped(`${namePrefix}-rope-n-${r}`, 0, ry, half, alongX, mat))
    add(geo.shaped(`${namePrefix}-rope-s-${r}`, 0, ry, -half, alongX, mat))
    add(geo.shaped(`${namePrefix}-rope-e-${r}`, half, ry, 0, alongZ, mat))
    add(geo.shaped(`${namePrefix}-rope-w-${r}`, -half, ry, 0, alongZ, mat))
  }

  // 4. Brass ring bell on a corner stand + wooden fighter stool
  const bellProfile: readonly (readonly [number, number])[] = [
    [0.01, 0.24], [0.16, 0.2], [0.23, 0.06], [0.26, 0], [0.01, 0],
  ]
  add(geo.shaped(`${namePrefix}-bell-post`, apron + 0.55, 0.52, -apron + 0.6, rodData(0.11, 1.04, 0.11), darkMetal))
  add(geo.shaped(`${namePrefix}-bell`, apron + 0.55, 1.04, -apron + 0.6, turnedData(bellProfile, 14), brassMat))
  add(geo.shaped(`${namePrefix}-stool-top`, -apron - 0.65, 0.5, -apron + 0.9, drumData(0.46, 0.08, 0.46, 14), woodMat))
  add(geo.shaped(`${namePrefix}-stool-leg`, -apron - 0.65, 0.25, -apron + 0.9, rodData(0.12, 0.5, 0.12), darkMetal))

  // 5. Overhead light truss (4 slender corner pillars + 4 cross beams + 4 hanging lamps)
  const trussH = ring.trussY
  const trussOffset = apron - 0.22
  const trussSpan = trussOffset * 2
  const trussX = rodData(trussSpan, 0.12, 0.12)
  const trussZ = rodData(0.12, 0.12, trussSpan)
  for (let i = 0; i < corners.length; i++) {
    const sx = corners[i][0] > 0 ? trussOffset : -trussOffset
    const sz = corners[i][1] > 0 ? trussOffset : -trussOffset
    add(geo.shaped(`${namePrefix}-pillar-${i}`, sx, trussH * 0.5, sz, rodData(0.15, trussH, 0.15), darkMetal))
  }
  add(geo.shaped(`${namePrefix}-beam-n`, 0, trussH, trussOffset, trussX, darkMetal))
  add(geo.shaped(`${namePrefix}-beam-s`, 0, trussH, -trussOffset, trussX, darkMetal))
  add(geo.shaped(`${namePrefix}-beam-e`, trussOffset, trussH, 0, trussZ, darkMetal))
  add(geo.shaped(`${namePrefix}-beam-w`, -trussOffset, trussH, 0, trussZ, darkMetal))

  // Cross-rig + central chandelier ring lamp
  add(geo.shaped(`${namePrefix}-cross-x`, 0, trussH, 0, rodData(trussSpan, 0.08, 0.08), darkMetal))
  add(geo.shaped(`${namePrefix}-cross-z`, 0, trussH, 0, rodData(0.08, 0.08, trussSpan), darkMetal))
  const lampOffsets: readonly [number, number][] = [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]
  for (let i = 0; i < lampOffsets.length; i++) {
    const [lx, lz] = lampOffsets[i]
    add(geo.shaped(`${namePrefix}-lamp-stem-${i}`, lx, trussH - 0.16, lz, rodData(0.06, 0.32, 0.06), darkMetal))
    add(geo.shaped(`${namePrefix}-lamp-shade-${i}`, lx, trussH - 0.34, lz, drumData(0.72, 0.18, 0.72, 14), darkMetal))
    add(geo.shaped(`${namePrefix}-lamp-bulb-${i}`, lx, trussH - 0.44, lz, eggData(0.5, 0.16, 0.5), lampMat))
  }

  return { root, meshes }
}

/** Places the Jawbreaker Ring landmark in the city on boxingLot (spareLot). */
export function buildCityBoxingRing(scene: Scene): BoxingRingVisual {
  return buildBoxingRing(scene, boxingRing.x, boxingRing.z, 'city-boxing')
}
