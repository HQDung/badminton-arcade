// Pure SVG annulus geometry for the 6-slice GTA V radial activity wheel.
// Zero DOM, React, or Babylon imports.

export type WheelSliceId = 'quickPlay' | 'race' | 'fishing' | 'map' | 'studio' | 'stamps'

export const WHEEL_SLICES: readonly WheelSliceId[] = [
  'quickPlay',
  'race',
  'fishing',
  'map',
  'studio',
  'stamps',
]

export type WheelSliceGeometry = {
  path: string
  labelX: number
  labelY: number
  startDeg: number
  endDeg: number
}

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

/**
 * Generates an SVG annular wedge path centered around 12 o'clock (-90 deg)
 * for index 0, advancing clockwise evenly across `total` slices.
 */
export function wheelSliceGeometry(
  index: number,
  total: number = WHEEL_SLICES.length,
  outerR = 112,
  innerR = 58,
  cx = 120,
  cy = 120,
): WheelSliceGeometry {
  const count = Math.max(2, Math.floor(total))
  const step = 360 / count
  const startDeg = -90 - step / 2 + index * step
  const endDeg = startDeg + step
  const largeArc = step > 180 ? 1 : 0

  const oStart = polar(cx, cy, outerR, startDeg)
  const oEnd = polar(cx, cy, outerR, endDeg)
  const iEnd = polar(cx, cy, innerR, endDeg)
  const iStart = polar(cx, cy, innerR, startDeg)
  const label = polar(cx, cy, (outerR + innerR) / 2, (startDeg + endDeg) / 2)

  const path = [
    `M${oStart.x.toFixed(1)},${oStart.y.toFixed(1)}`,
    `A${outerR},${outerR} 0 ${largeArc},1 ${oEnd.x.toFixed(1)},${oEnd.y.toFixed(1)}`,
    `L${iEnd.x.toFixed(1)},${iEnd.y.toFixed(1)}`,
    `A${innerR},${innerR} 0 ${largeArc},0 ${iStart.x.toFixed(1)},${iStart.y.toFixed(1)}`,
    'Z',
  ].join(' ')

  return { path, labelX: label.x, labelY: label.y, startDeg, endDeg }
}
