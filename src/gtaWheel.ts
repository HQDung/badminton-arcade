// Pure SVG annulus geometry and action dispatch for the 6-slice GTA V radial activity wheel.
// Zero DOM, React, or Babylon imports.
import { canCompleteLobbyWalk, canOpenFishing, type ShellChrome } from './shellUi'

export type WheelSliceId = 'quickPlay' | 'race' | 'fishing' | 'map' | 'studio' | 'stamps'

export const WHEEL_SLICES: readonly WheelSliceId[] = [
  'quickPlay',
  'race',
  'fishing',
  'map',
  'studio',
  'stamps',
]

export type WheelSliceActions = {
  closeWheel: () => void
  getChrome: () => ShellChrome
  isStudioOpen?: () => boolean
  atQuickPlay: boolean
  startQuickPlayNow: () => void
  walkToQuickPlay: (onArrive: (arrived: boolean) => void) => void
  atRace: boolean
  openRaceEntry: () => void
  walkToRace: (onArrive: (arrived: boolean) => void) => void
  atFishingSpot: boolean
  openFishingNow: () => void
  walkToFishing: (onArrive: (arrived: boolean) => void) => void
  openMap: () => void
  openStudio: () => void
  openStamps: () => void
}

export function dispatchWheelSlice(slice: WheelSliceId, actions: WheelSliceActions): void {
  const studioOpen = () => actions.isStudioOpen?.() ?? false
  actions.closeWheel()
  switch (slice) {
    case 'quickPlay':
      if (actions.atQuickPlay) {
        actions.startQuickPlayNow()
      } else {
        actions.walkToQuickPlay((arrived) => {
          if (arrived && canCompleteLobbyWalk(actions.getChrome(), studioOpen())) actions.startQuickPlayNow()
        })
      }
      return
    case 'race':
      if (actions.atRace) {
        actions.openRaceEntry()
      } else {
        actions.walkToRace((arrived) => {
          if (arrived && canCompleteLobbyWalk(actions.getChrome(), studioOpen())) actions.openRaceEntry()
        })
      }
      return
    case 'fishing':
      if (actions.atFishingSpot) {
        if (!studioOpen() && canOpenFishing(actions.getChrome(), { closingWheel: true })) actions.openFishingNow()
      } else {
        actions.walkToFishing((arrived) => {
          if (arrived && !studioOpen() && canOpenFishing(actions.getChrome())) actions.openFishingNow()
        })
      }
      return
    case 'map':
      actions.openMap()
      return
    case 'studio':
      actions.openStudio()
      return
    case 'stamps':
      actions.openStamps()
      return
    default: {
      const _exhaustive: never = slice
      return _exhaustive
    }
  }
}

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
