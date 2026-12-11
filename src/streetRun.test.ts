import { describe, expect, it } from 'vitest'
import { laneLimit, levelProgress, pieceAt, pieceIndexAt, piecesBetween, runSpeed, skyHeight, streetRunLevelLength } from './streetRun'

describe('street run layout', () => {
  it('starts in a garden and then builds streets and bridges', () => {
    const garden = pieceAt(0)
    expect(garden.kind).toBe('garden')
    expect(garden.z0).toBe(0)
    expect(garden.width).toBeGreaterThan(pieceAt(1).width)
    const kinds = Array.from({ length: 12 }, (_, i) => pieceAt(i).kind)
    expect(kinds).toContain('street')
    expect(kinds).toContain('bridge')
    expect(kinds.filter((k) => k === 'garden')).toHaveLength(1)
  })

  it('lays pieces end to end with no gap or overlap', () => {
    for (let i = 0; i < 40; i++) {
      expect(pieceAt(i).z1).toBeCloseTo(pieceAt(i + 1).z0, 6)
      expect(pieceAt(i).z1).toBeGreaterThan(pieceAt(i).z0)
    }
  })

  it('runs the street in the sky so the city stays visible below', () => {
    expect(skyHeight).toBeGreaterThan(10)
    for (let i = 0; i < 20; i++) expect(pieceAt(i).height).toBe(skyHeight)
  })

  it('repeats the same cycle forever', () => {
    const a = pieceAt(3)
    const b = pieceAt(3 + 5)
    expect(b.kind).toBe(a.kind)
    expect(b.z1 - b.z0).toBeCloseTo(a.z1 - a.z0, 6)
  })

  it('finds the piece that holds a distance', () => {
    for (const z of [0, 5, 23.9, 24, 25, 60, 140, 500.5]) {
      const piece = pieceAt(pieceIndexAt(z))
      expect(z).toBeGreaterThanOrEqual(piece.z0)
      expect(z).toBeLessThanOrEqual(piece.z1)
    }
  })

  it('lists the pieces needed for a stretch of road', () => {
    const indexes = piecesBetween(0, 120)
    expect(indexes[0]).toBe(0)
    expect(indexes[indexes.length - 1]).toBe(pieceIndexAt(120))
    expect(indexes.every((i, n) => n === 0 || i === indexes[n - 1] + 1)).toBe(true)
  })

  it('raises the level every 100 m and speeds up a little', () => {
    expect(levelProgress(0)).toEqual({ level: 1, fraction: 0, nextAt: streetRunLevelLength })
    expect(levelProgress(50).level).toBe(1)
    expect(levelProgress(50).fraction).toBeCloseTo(0.5, 6)
    expect(levelProgress(100).level).toBe(2)
    expect(levelProgress(250).level).toBe(3)
    expect(runSpeed(0)).toBe(10)
    expect(runSpeed(900)).toBeGreaterThan(runSpeed(0))
    expect(runSpeed(100000)).toBeLessThanOrEqual(16)
  })

  it('keeps the car on the deck', () => {
    expect(laneLimit(pieceAt(0))).toBeGreaterThan(1)
    expect(laneLimit(pieceAt(0))).toBeLessThan(pieceAt(0).width / 2)
    expect(laneLimit({ index: 9, kind: 'bridge', z0: 0, z1: 1, width: 1, height: 0 })).toBe(0.5)
  })
})
