import { describe, expect, it } from 'vitest'
import {
  CITY_WORLD_BOUNDS,
  districtForState,
  GRAND_PRIX_BOUNDS,
  playerHeadingDeg,
  projectCityPoint,
  projectCityRect,
  projectGrandPrixTrack,
  projectRacerProgress,
  radarWindowFor,
  sampleGrandPrixTrack,
} from './gtaMap'
import { cityStops } from './walkmap'

describe('gtaMap projection', () => {
  it('projects north-up with east increasing x and north decreasing y', () => {
    const sw = projectCityPoint({ x: CITY_WORLD_BOUNDS.x0, z: CITY_WORLD_BOUNDS.z0 }, 300, 186)
    const ne = projectCityPoint({ x: CITY_WORLD_BOUNDS.x1, z: CITY_WORLD_BOUNDS.z1 }, 300, 186)
    expect(sw.x).toBeCloseTo(0)
    expect(sw.y).toBeCloseTo(186)
    expect(ne.x).toBeCloseTo(300)
    expect(ne.y).toBeCloseTo(0)

    const rect = projectCityRect({ x0: -60, x1: -40, z0: 20, z1: 40 }, 300, 186)
    expect(rect.w).toBeGreaterThan(0)
    expect(rect.h).toBeGreaterThan(0)
  })

  it('keeps all 23 city stops strictly inside the full map frame', () => {
    const entries = Object.entries(cityStops)
    expect(entries).toHaveLength(23)
    for (const [id, stop] of entries) {
      const p = projectCityPoint(stop, 300, 186)
      expect(p.x, `${id}.x`).toBeGreaterThan(0)
      expect(p.x, `${id}.x`).toBeLessThan(300)
      expect(p.y, `${id}.y`).toBeGreaterThan(0)
      expect(p.y, `${id}.y`).toBeLessThan(186)
    }
  })

  it('centers the local radar window on the player with exact half-extents', () => {
    const win = radarWindowFor({ x: -45, z: 29 }, 42, 25)
    expect((win.x0 + win.x1) / 2).toBeCloseTo(-45)
    expect((win.z0 + win.z1) / 2).toBeCloseTo(29)
    expect(win.x1 - win.x0).toBeCloseTo(84)
    expect(win.z1 - win.z0).toBeCloseTo(50)
  })

  it('maps Babylon yaw forward=(sin, cos) to compass degrees', () => {
    expect(playerHeadingDeg(0)).toBeCloseTo(0)
    expect(playerHeadingDeg(Math.PI / 2)).toBeCloseTo(90)
    expect(playerHeadingDeg(Math.PI)).toBeCloseTo(180)
    expect(playerHeadingDeg(-Math.PI / 2)).toBeCloseTo(270)
    expect(playerHeadingDeg(Math.PI * 2)).toBeCloseTo(0)
  })
})

describe('grand prix track radar projection', () => {
  it('samples a closed track inside GRAND_PRIX_BOUNDS', () => {
    const pts = sampleGrandPrixTrack(64)
    expect(pts).toHaveLength(64)
    for (const pt of pts) {
      expect(pt.x).toBeGreaterThan(GRAND_PRIX_BOUNDS.x0)
      expect(pt.x).toBeLessThan(GRAND_PRIX_BOUNDS.x1)
      expect(pt.z).toBeGreaterThan(GRAND_PRIX_BOUNDS.z0)
      expect(pt.z).toBeLessThan(GRAND_PRIX_BOUNDS.z1)
    }
    const proj = projectGrandPrixTrack(118, 70)
    const coords = proj.points.split(' ')
    expect(coords).toHaveLength(120)
    for (const pair of coords) {
      const [px, py] = pair.split(',').map(Number)
      expect(px).toBeGreaterThan(0)
      expect(px).toBeLessThan(118)
      expect(py).toBeGreaterThan(0)
      expect(py).toBeLessThan(70)
    }
    expect(Number.isFinite(proj.start.x)).toBe(true)
    expect(Number.isFinite(proj.start.y)).toBe(true)
  })

  it('wraps racer progress safely for negative, >1, and non-finite inputs', () => {
    const zero = projectRacerProgress(0, 118, 70)
    const one = projectRacerProgress(1, 118, 70)
    expect(one.x).toBeCloseTo(zero.x)
    expect(one.y).toBeCloseTo(zero.y)

    const wrapPos = projectRacerProgress(1.25, 118, 70)
    const quarter = projectRacerProgress(0.25, 118, 70)
    expect(wrapPos.x).toBeCloseTo(quarter.x)
    expect(wrapPos.y).toBeCloseTo(quarter.y)

    const wrapNeg = projectRacerProgress(-0.1, 118, 70)
    const ninety = projectRacerProgress(0.9, 118, 70)
    expect(wrapNeg.x).toBeCloseTo(ninety.x)
    expect(wrapNeg.y).toBeCloseTo(ninety.y)

    const bad = projectRacerProgress(Number.NaN, 118, 70)
    expect(bad.x).toBeCloseTo(zero.x)
    expect(bad.y).toBeCloseTo(zero.y)
  })

  it('wraps multi-lap race progress onto each lap instead of crawling one lap over the race', () => {
    const start = projectRacerProgress(0, 118, 70, 1)
    const lap2Done1 = projectRacerProgress(0.5, 118, 70, 2)
    expect(Math.hypot(lap2Done1.x - start.x, lap2Done1.y - start.y)).toBeLessThan(0.1)

    const halfLap = projectRacerProgress(0.5, 118, 70, 1)
    for (const p of [0.25, 0.75]) {
      const pos = projectRacerProgress(p, 118, 70, 2)
      expect(Math.hypot(pos.x - halfLap.x, pos.y - halfLap.y)).toBeLessThan(0.1)
    }

    for (const p of [1 / 3, 2 / 3]) {
      const pos = projectRacerProgress(p, 118, 70, 3)
      expect(Math.hypot(pos.x - start.x, pos.y - start.y)).toBeLessThan(0.1)
    }

    for (const badLaps of [0, -2, Number.NaN]) {
      const pos = projectRacerProgress(0.5, 118, 70, badLaps)
      expect(Math.hypot(pos.x - halfLap.x, pos.y - halfLap.y)).toBeLessThan(0.1)
    }
  })
})

describe('districtForState', () => {
  it('resolves all seven districts from player location and stop flags', () => {
    expect(districtForState({ stop: null, inHall: false, onDeck: true, pos: { x: 32, z: 30 } })).toBe('ship')
    expect(districtForState({ stop: null, inHall: true, onDeck: false, pos: { x: 0, z: 10 } })).toBe('club')
    expect(districtForState({ stop: 'race', inHall: false, onDeck: false, pos: { x: -52, z: 44 } })).toBe('arena')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: 0, z: 32 } })).toBe('plaza')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: -120, z: 28 } })).toBe('west')
    expect(districtForState({ stop: null, inHall: false, onDeck: false, pos: { x: -58, z: 29 } })).toBe('square')
    expect(districtForState({ stop: 'pho', inHall: false, onDeck: false, pos: { x: -41, z: 26 } })).toBe('street')
  })
})
