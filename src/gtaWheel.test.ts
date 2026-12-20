import { describe, expect, it } from 'vitest'
import { WHEEL_SLICES, wheelSliceGeometry } from './gtaWheel'

const PATH_RE = /^M(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?) A(\d+),(\d+) 0 ([01]),1 (-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?) L(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?) A(\d+),(\d+) 0 ([01]),0 (-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?) Z$/

function parseAnnulus(path: string) {
  const m = PATH_RE.exec(path)
  expect(m, path).not.toBeNull()
  const [, ox0, oy0, orx, ory, oLarge, ox1, oy1, ix1, iy1, irx, iry, iLarge, ix0, iy0] = m!
  return {
    oStart: { x: Number(ox0), y: Number(oy0) },
    oEnd: { x: Number(ox1), y: Number(oy1) },
    iEnd: { x: Number(ix1), y: Number(iy1) },
    iStart: { x: Number(ix0), y: Number(iy0) },
    outerR: Number(orx),
    outerRy: Number(ory),
    innerR: Number(irx),
    innerRy: Number(iry),
    oLarge: Number(oLarge),
    iLarge: Number(iLarge),
  }
}

describe('gtaWheel geometry', () => {
  it('defines six unique slices starting at quickPlay', () => {
    expect(WHEEL_SLICES).toEqual(['quickPlay', 'race', 'fishing', 'map', 'studio', 'stamps'])
    expect(new Set(WHEEL_SLICES).size).toBe(6)
  })

  it('places slice 0 centered at 12 o’clock and tiles 360 degrees seamlessly at exact radii', () => {
    const outerR = 112
    const innerR = 58
    const cx = 120
    const cy = 120
    const all = WHEEL_SLICES.map((_, i) => wheelSliceGeometry(i, WHEEL_SLICES.length, outerR, innerR, cx, cy))
    expect(all[0].startDeg).toBeCloseTo(-120)
    expect(all[0].endDeg).toBeCloseTo(-60)
    expect(all[0].labelX).toBeCloseTo(cx)
    expect(all[0].labelY).toBeLessThan(cy)
    expect(all[5].endDeg - all[0].startDeg).toBeCloseTo(360)

    const parsed = all.map((slice) => parseAnnulus(slice.path))
    for (let i = 0; i < parsed.length; i++) {
      const p = parsed[i]
      expect(p.outerR).toBe(outerR)
      expect(p.outerRy).toBe(outerR)
      expect(p.innerR).toBe(innerR)
      expect(p.innerRy).toBe(innerR)
      expect(p.oLarge).toBe(0)
      expect(p.iLarge).toBe(0)
      expect(Math.hypot(p.oStart.x - cx, p.oStart.y - cy)).toBeCloseTo(outerR, 0)
      expect(Math.hypot(p.oEnd.x - cx, p.oEnd.y - cy)).toBeCloseTo(outerR, 0)
      expect(Math.hypot(p.iStart.x - cx, p.iStart.y - cy)).toBeCloseTo(innerR, 0)
      expect(Math.hypot(p.iEnd.x - cx, p.iEnd.y - cy)).toBeCloseTo(innerR, 0)

      const next = parsed[(i + 1) % parsed.length]
      expect(p.oEnd.x).toBeCloseTo(next.oStart.x, 1)
      expect(p.oEnd.y).toBeCloseTo(next.oStart.y, 1)
      expect(p.iEnd.x).toBeCloseTo(next.iStart.x, 1)
      expect(p.iEnd.y).toBeCloseTo(next.iStart.y, 1)
    }
  })
})
