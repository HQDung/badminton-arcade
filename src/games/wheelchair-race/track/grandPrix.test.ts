import { describe, expect, it } from 'vitest'
import {
  approachYaw, raceCameraEase, boostHeld, chaseCamY, countdownSeconds, createRaceClock, driftLat, finishEta, formatBestTime, formatRaceClock, grandPrixPath, shiftRaceClock, nextEdgeStuck, offStreet, parseBestTime, pitchAt, pointAt, raceCamBack, raceCamClearance, raceCamHeight, raceChaseBack, raceChaseLookDrop, raceFov, raceFovCap, raceFovKickMax, raceFovMax, racePrize, racePrizeFor, raceRecorded, raceReward, raceStickControls, rollAt, rockBlocks, rockObstacles, sectorAt,
  seaSurfaceAlpha, sectorCheckpoints, serializeBestTime, slopeFactor, SEA_Y, streetHalfWidth, trackLength, turnDelta, type TrackPoint,
} from './grandPrix'

const fixture: readonly TrackPoint[] = [
  { x: 0, z: 0, y: 0 },
  { x: 0, z: 10, y: 0 },
  { x: -10, z: 10, y: 0 },
  { x: -10, z: 0, y: 0 },
]

describe('grand prix track', () => {
  it('is a long closed loop between 400 and 1100 metres', () => {
    // The behind-the-mountain detour (east corridor + north-east
    // hairpin) added ~220 m over the old shore-hugging descent.
    const length = trackLength()
    expect(length).toBeGreaterThanOrEqual(400)
    expect(length).toBeLessThanOrEqual(1100)
  })

  it('wraps and never clamps at the loop ends', () => {
    const length = trackLength()
    const a = pointAt(12)
    const b = pointAt(12 + length)
    const c = pointAt(12 - length)
    expect(b.x).toBeCloseTo(a.x, 6)
    expect(b.z).toBeCloseTo(a.z, 6)
    expect(c.z).toBeCloseTo(a.z, 6)
    // The driven line is corner-cut smoothed, so its start sits just inside
    // the raw start vertex rather than exactly on it.
    expect(Math.hypot(pointAt(0).x - grandPrixPath[0].x, pointAt(0).z - grandPrixPath[0].z)).toBeLessThan(3.5)
    expect(pointAt(0).y).toBeLessThan(0.5)
  })

  it('interpolates elevation between waypoints', () => {
    const climb: readonly TrackPoint[] = [{ x: 0, z: 0, y: 0 }, { x: 0, z: 10, y: 6 }, { x: 0, z: 20, y: 0 }]
    const mid = pointAt(5, climb)
    expect(mid.y).toBeGreaterThan(0)
    expect(mid.y).toBeLessThan(6)
    const summit = pointAt(Math.hypot(6, 10), climb)
    expect(summit.y).toBeCloseTo(6, 5)
  })

  it('turns the yaw through the hairpin', () => {
    // Halfway along the second leg the car heads in -x, so yaw is -pi/2.
    const sample = pointAt(15, fixture)
    expect(sample.yaw).toBeCloseTo(-Math.PI / 2, 5)
    // First leg heads +z, so yaw is 0.
    expect(pointAt(3, fixture).yaw).toBeCloseTo(0, 5)
  })

  it('lands exactly on the far waypoint at a segment boundary', () => {
    const corners: readonly TrackPoint[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 10 },
      { x: -6, y: 8, z: 10 },
      { x: -6, y: 8, z: 0 },
    ]
    expect(trackLength(corners)).toBe(40)
    const second = pointAt(10, corners)
    expect(second.x).toBe(0)
    expect(second.y).toBe(0)
    expect(second.z).toBe(10)
    expect(second.yaw).toBe(0)
    const third = pointAt(20, corners)
    expect(third.x).toBe(-6)
    expect(third.y).toBe(8)
    expect(third.z).toBe(10)
    expect(third.yaw).toBe(-Math.PI / 2)
    const fourth = pointAt(30, corners)
    expect(fourth.x).toBe(-6)
    expect(fourth.y).toBe(8)
    expect(fourth.z).toBe(0)
    expect(fourth.yaw).toBe(Math.PI)
    const closed = pointAt(40, corners)
    const start = pointAt(0, corners)
    expect(closed.x).toBe(start.x)
    expect(closed.y).toBe(start.y)
    expect(closed.z).toBe(start.z)
    expect(closed.yaw).toBe(start.yaw)
  })

  it('steps over repeated waypoints without stalling on zero-length segments', () => {
    const held: readonly TrackPoint[] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 3, z: 4 },
      { x: 0, y: 3, z: 4 },
      { x: 0, y: 0, z: 4 },
    ]
    expect(trackLength(held)).toBe(12)
    const start = pointAt(0, held)
    expect(start.x).toBe(0)
    expect(start.y).toBe(0)
    expect(start.z).toBe(0)
    expect(start.yaw).toBe(0)
    const top = pointAt(5, held)
    expect(top.x).toBe(0)
    expect(top.y).toBe(3)
    expect(top.z).toBe(4)
    const past = pointAt(6.5, held)
    expect(past.x).toBe(0)
    expect(past.y).toBe(1.5)
    expect(past.z).toBe(4)
    const closed = pointAt(12, held)
    expect(closed.x).toBe(0)
    expect(closed.y).toBe(0)
    expect(closed.z).toBe(0)
  })

  it('holds a single waypoint still', () => {
    const lone: readonly TrackPoint[] = [{ x: 5, y: 1, z: -3 }]
    const sample = pointAt(7, lone)
    expect(sample.x).toBe(5)
    expect(sample.y).toBe(1)
    expect(sample.z).toBe(-3)
    expect(sample.yaw).toBe(0)
  })

  it('rounds the shipped loop corners so no step snaps the heading', () => {
    // The raw waypoints have sharp vertices; the driven line cuts them into
    // wide arcs, so heading changes spread over many samples instead of
    // jumping a whole corner in one step.
    const length = trackLength()
    let prev = pointAt(0).yaw
    let worst = 0
    for (let s = 2; s < length; s += 2) {
      const yaw = pointAt(s).yaw
      worst = Math.max(worst, Math.abs(turnDelta(prev, yaw)))
      prev = yaw
    }
    // Worst remaining step is the tight start/finish bend itself; the raw
    // vertex snap there was ~1.5 rad. Chair heading is eased on top of this.
    expect(worst).toBeLessThan(0.75)
  })

  it('runs as a single section with no sector splits', () => {
    const checkpoints = sectorCheckpoints()
    expect(checkpoints).toEqual([{ sector: 0, at: 0 }])
    const length = trackLength()
    expect(sectorAt(0)).toBe(0)
    expect(sectorAt(length * 0.3)).toBe(0)
    expect(sectorAt(length * 0.9)).toBe(0)
    expect(sectorAt(length * 1.1)).toBe(0)
  })

  it('speeds up downhill and slows uphill', () => {
    expect(slopeFactor(0)).toBe(1)
    expect(slopeFactor(-1)).toBeGreaterThan(1)
    expect(slopeFactor(1)).toBeLessThan(1)
    expect(slopeFactor(-100)).toBe(1.5)
    expect(slopeFactor(100)).toBe(0.6)
  })

  it('pays by place', () => {
    expect(racePrize(1)).toBe(30)
    expect(racePrize(2)).toBe(15)
    expect(racePrize(3)).toBe(5)
    expect(racePrize(9)).toBe(2)
  })

  it('adds collected coins to the prize', () => {
    expect(raceReward(1, 0)).toBe(30)
    expect(raceReward(1, 7)).toBe(37)
    expect(raceReward(9, -2)).toBe(2)
  })

  it('flags a lateral offset past the street edge as off the street', () => {
    expect(streetHalfWidth).toBe(3.4)
    expect(offStreet(0)).toBe(false)
    expect(offStreet(streetHalfWidth - 0.01)).toBe(false)
    expect(offStreet(-(streetHalfWidth - 0.01))).toBe(false)
    expect(offStreet(streetHalfWidth)).toBe(false)
    expect(offStreet(streetHalfWidth + 0.01)).toBe(true)
    expect(offStreet(-streetHalfWidth - 0.01)).toBe(true)
    expect(offStreet(0.9, 0.8)).toBe(true)
  })

  it('wraps the turn between tangents to the shortest angle', () => {
    expect(turnDelta(0, 0)).toBeCloseTo(0, 6)
    expect(turnDelta(0, -Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 6)
    expect(turnDelta(-3, 3)).toBeCloseTo(6 - 2 * Math.PI, 6)
  })

  it('drifts to the outside of a bend unless the racer steers into it', () => {
    // A left turn has a negative turn delta and pushes the racer to its right (+lat).
    expect(driftLat(0, -Math.PI / 2, 0, 0.016)).toBeGreaterThan(0)
    expect(driftLat(0, Math.PI / 2, 0, 0.016)).toBeLessThan(0)
    // A straight keeps the lane.
    expect(driftLat(0.4, 0, 0, 0.016)).toBeCloseTo(0.4, 6)
    // Steering left pulls back against a left bend.
    expect(driftLat(0, -Math.PI / 2, -1, 0.5)).toBeLessThan(driftLat(0, -Math.PI / 2, 0, 0.5))
  })

  it('cannot slide sideways while the chair is still', () => {
    expect(driftLat(0, 0, 1, 0.5, 0)).toBe(0)
    expect(driftLat(0.2, -Math.PI / 2, -1, 0.5, 0)).toBeCloseTo(0.2, 6)
  })

  it('sticks the chair on the edge line until the player steers back well inside', () => {
    expect(nextEdgeStuck(0, 0, false)).toBe(false)
    expect(nextEdgeStuck(streetHalfWidth - 0.1, 1, false)).toBe(false)
    // Touching the line sticks it, whatever the steer at that moment.
    expect(nextEdgeStuck(streetHalfWidth, 0, false)).toBe(true)
    expect(nextEdgeStuck(streetHalfWidth, 1, false)).toBe(true)
    expect(nextEdgeStuck(-streetHalfWidth, -1, false)).toBe(true)
    // While stuck, only steering back in past the inner band releases it:
    // no steer, steering outward, or still near the edge all stay stuck.
    expect(nextEdgeStuck(streetHalfWidth - 0.3, -1, true)).toBe(true)
    expect(nextEdgeStuck(0.5, 0, true)).toBe(true)
    expect(nextEdgeStuck(0.5, 1, true)).toBe(true)
    expect(nextEdgeStuck(0.5, -1, true)).toBe(false)
    expect(nextEdgeStuck(-0.5, 1, true)).toBe(false)
  })

  it('lets a stopped chair on the edge steer back in', () => {
    // Speed is zero (stopped on the line) but an inward steer still pulls
    // the lateral offset back inside, ready to pull away again.
    expect(driftLat(streetHalfWidth, 0, -1, 0.5, 0)).toBeLessThan(streetHalfWidth)
    expect(driftLat(-streetHalfWidth, 0, 1, 0.5, 0)).toBeGreaterThan(-streetHalfWidth)
    expect(driftLat(streetHalfWidth - 0.3, 0, -1, 0.5, 0)).toBeLessThan(streetHalfWidth - 0.3)
    // Steering outward on the line does not move a stopped chair.
    expect(driftLat(streetHalfWidth, 0, 1, 0.5, 0)).toBeCloseTo(streetHalfWidth, 6)
  })

  it('leaves the water entry clear of boulders', () => {
    for (const { s } of rockObstacles()) {
      const justSplashed = pointAt(s).y < SEA_Y && pointAt(s - 20).y >= SEA_Y
      expect(justSplashed, `rock at s=${s.toFixed(0)}`).toBe(false)
    }
  })

  it('keeps both wind lanes and center clear of boulders across the kite glide corridor to water', () => {
    const rocks = rockObstacles()
    const length = trackLength()
    let seaEntryS = -1
    for (let s = 480; s <= 600; s += 0.25) {
      if (pointAt(s).y < SEA_Y) {
        seaEntryS = s
        break
      }
    }
    expect(seaEntryS).toBeGreaterThan(520)
    const startS = Math.max(0, seaEntryS - 23)
    for (let s = startS; s <= seaEntryS; s += 0.5) {
      for (const lat of [-1.4, 0, 1.4]) {
        expect(rockBlocks(s, lat, rocks, length), `blocked at s=${s.toFixed(2)} lat=${lat}`).toBe(false)
      }
    }
    // Specifically verify the old conflicting spot (546.28m, lat -1.25) is clear.
    expect(rockBlocks(546.28, -1.25, rocks, length)).toBe(false)
  })

  it('scatters boulders along the lap and stops the chair that hits one', () => {
    const rocks = rockObstacles()
    const length = trackLength()
    expect(rocks.length).toBeGreaterThanOrEqual(8)
    for (const [i, rock] of rocks.entries()) {
      expect(rock.s).toBeGreaterThan(length * 0.03)
      expect(rock.s).toBeLessThan(length * 0.97)
      expect(Math.abs(rock.lat)).toBeLessThanOrEqual(1.35)
      if (i > 0) expect(rock.s).toBeGreaterThan(rocks[i - 1].s)
    }
    expect(rocks.some((r) => r.lat === 0)).toBe(true)
    // Dead ahead of a rock at its distance: blocked. Beside it: clear.
    const first = rocks[0]
    expect(rockBlocks(first.s, first.lat, rocks, length)).toBe(true)
    expect(rockBlocks(first.s, first.lat + 1.2, rocks, length)).toBe(false)
    // Well before or past it longitudinally: clear.
    expect(rockBlocks(first.s - 5, first.lat, rocks, length)).toBe(false)
    expect(rockBlocks(first.s + 5, first.lat, rocks, length)).toBe(false)
    // Wrap-aware at the lap seam.
    expect(rockBlocks(0.5, 0, [{ s: length - 0.5, lat: 0 }], length)).toBe(true)
  })

  it('eases the chase heading toward the track heading without snapping', () => {
    expect(approachYaw(0, 1, 0)).toBe(0)
    // One frame moves only part of the way, and it converges.
    const stepped = approachYaw(0, 1, 1 / 60)
    expect(stepped).toBeGreaterThan(0)
    expect(stepped).toBeLessThan(0.2)
    expect(approachYaw(stepped, 1, 2)).toBeCloseTo(1, 3)
    // The shortest way round, not the long way across the wrap.
    expect(approachYaw(Math.PI - 0.1, -Math.PI + 0.1, 1 / 60)).toBeGreaterThan(Math.PI - 0.1)
  })

  it('does not end the race at the first corner or when steering from the start', () => {
    const dt = 1 / 60
    // Holding a direction from the start line must not throw the chair off
    // before it has speed: the lateral move scales with speed.
    let lat = 0
    let speed = 0
    for (let frame = 0; frame < 30; frame++) {
      speed += (12 - speed) * Math.min(1, dt * 3)
      lat = driftLat(lat, 0, 1, dt, speed)
    }
    expect(offStreet(lat)).toBe(false)
    // A hairpin is a nudge, not a knockout: under a third of a metre.
    expect(Math.abs(driftLat(0, -1.41, 0, dt))).toBeLessThan(0.3)
    // Untouched, the racer survives the opening corners for a while.
    lat = 0
    speed = 0
    let s = -6
    let crashed = false
    for (let frame = 0; frame < 60 * 10 && !crashed; frame++) {
      speed += (12 - speed) * Math.min(1, dt * 3)
      const before = pointAt(s).yaw
      s += speed * dt
      lat = driftLat(lat, turnDelta(before, pointAt(s).yaw), 0, dt, speed)
      if (offStreet(lat)) crashed = true
    }
    expect(crashed).toBe(false)
  })

  it('projects the bots finish time from their live state', () => {
    expect(finishEta(100, 11.2, 100, 11.2)).toBe(0)
    const eta = finishEta(0, 11.2, 100, 11.2, fixture)
    expect(eta).toBeGreaterThan(8)
    expect(eta).toBeLessThan(10)
    expect(finishEta(0, 11.2, 100, 8)).toBeGreaterThan(eta)
  })

  it('drifts past the edge when nobody steers (the game sticks at the edge instead of ending)', () => {
    let lat = 0
    let s = 0
    let crashed = false
    const dt = 1 / 60
    for (let frame = 0; frame < 60 * 300 && !crashed; frame++) {
      const before = pointAt(s).yaw
      s += 12 * dt
      lat = driftLat(lat, turnDelta(before, pointAt(s).yaw), 0, dt)
      if (offStreet(lat)) crashed = true
    }
    expect(crashed).toBe(true)
  })

  it('can stay on the street by counter-steering into the bends', () => {
    let lat = 0
    let s = 0
    let crashed = false
    const dt = 1 / 60
    for (let frame = 0; frame < 60 * 120 && !crashed; frame++) {
      const before = pointAt(s).yaw
      s += 12 * dt
      const steer = Math.max(-1, Math.min(1, -lat * 2))
      lat = driftLat(lat, turnDelta(before, pointAt(s).yaw), steer, dt)
      if (offStreet(lat)) crashed = true
    }
    expect(crashed).toBe(false)
  }, 20000)

  it('round-trips the best time and rejects junk', () => {
    const best = { lap: 61.2, total: 123.4 }
    const parsed = parseBestTime(serializeBestTime(best))
    expect(parsed?.lap).toBeCloseTo(61.2, 5)
    expect(parsed?.total).toBeCloseTo(123.4, 5)
    expect(parseBestTime(null)).toBeNull()
    expect(parseBestTime('nope')).toBeNull()
    expect(parseBestTime('{"lap":"x"}')).toBeNull()
    expect(parseBestTime('{"lap":-5,"total":10}')).toEqual({ lap: 0, total: 10 })
  })

  it('starts on the ground and climbs into a roller-coaster sky loop', () => {
    expect(grandPrixPath[0].y).toBe(0)
    const length = trackLength()
    const ys: number[] = []
    for (let s = 0; s < length; s += 2) ys.push(pointAt(s).y)
    expect(Math.max(...ys)).toBeGreaterThanOrEqual(18)
    // Gradual climb: well into the sky by the first quarter of the lap.
    expect(pointAt(length * 0.25).y).toBeGreaterThanOrEqual(10)
    // No wall: every 2 m sample changes height gently (the short launch
    // ramp out of the garden is the steepest pitch on the lap).
    for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i] - ys[i - 1])).toBeLessThanOrEqual(1)
    // Up and down like a roller coaster: hysteresis extrema in the sky. Count
    // a peak/valley only after the deck has moved 3 m against it.
    let reversals = 0
    let mode: 'up' | 'down' = 'up'
    let best = ys[0]
    for (const y of ys.slice(1)) {
      if (mode === 'up') {
        best = Math.max(best, y)
        if (y < best - 3 && best > 6) { reversals += 1; mode = 'down'; best = y }
      } else {
        best = Math.min(best, y)
        if (y > best + 3 && best > 6) { reversals += 1; mode = 'up'; best = y }
      }
    }
    expect(reversals).toBeGreaterThanOrEqual(4)
    // The deck comes back down to the start line at the end of the lap.
    expect(pointAt(length - 3).y).toBeLessThan(2)
  })

  it('plunges below sea level onto a seabed stretch and climbs back out', () => {
    const length = trackLength()
    const ys: number[] = []
    for (let s = 0; s < length; s += 2) ys.push(pointAt(s).y)
    // The seabed run sits well below the surface, for a sustained stretch.
    expect(Math.min(...ys)).toBeLessThan(SEA_Y - 3)
    const under = ys.filter((y) => y < SEA_Y).length
    expect(under * 2).toBeGreaterThan(40)
    // And it surfaces again before the stadium finish.
    expect(pointAt(length - 3).y).toBeGreaterThan(SEA_Y)
  })

  it('reports deck pitch on climbs and descents', () => {
    const climb: readonly TrackPoint[] = [{ x: 0, z: 0, y: 0 }, { x: 0, z: 20, y: 6 }, { x: 0, z: 40, y: 0 }]
    expect(pitchAt(5, fixture)).toBeCloseTo(0, 5)
    expect(pitchAt(8, climb)).toBeGreaterThan(0.2)
    expect(pitchAt(32, climb)).toBeLessThan(-0.2)
  })

  it('formats a best time for the entry card', () => {
    expect(formatBestTime(null)).toBe('')
    expect(formatBestTime({ lap: 61.2, total: 123.4 })).toContain('Vòng 1:01.2')
  })
})

describe('Grand Prix result rewards', () => {
  it('pays nothing for a quit or a failed walkway build and records no 0-second lap', () => {
    // Quit from the HUD and the walkway-failed fallback both answer aborted.
    expect(racePrizeFor({ seconds: 0, place: 1, aborted: true })).toBe(0)
    expect(racePrizeFor({ seconds: 0, place: 1, total: 3 })).toBe(0)
    expect(raceRecorded({ seconds: 0, place: 1, aborted: true })).toBe(false)
    expect(raceRecorded({ seconds: 0, place: 1 })).toBe(false)
    // A real finish still pays the place prize plus the coins picked up.
    expect(racePrizeFor({ seconds: 42.5, place: 1, coins: 7 })).toBe(37)
    expect(racePrizeFor({ seconds: 42.5, place: 2, coins: 3 })).toBe(18)
    expect(racePrizeFor({ seconds: 42.5, place: 3 })).toBe(5)
    expect(raceRecorded({ seconds: 42.5, place: 1 })).toBe(true)
  })
})

describe("chase camera height over crests", () => {
  it("chases from far enough to see the chair and the road", () => {
    expect(raceCamBack).toBeGreaterThanOrEqual(6)
    expect(raceCamHeight).toBeGreaterThanOrEqual(3)
  })

  it("stays above the highest deck point between camera and chair all lap", () => {
    const length = trackLength()
    for (let s = 0; s < length; s += 7) {
      const chairY = pointAt(s).y + 0.09
      let peak = -Infinity
      for (let back = 0; back <= raceCamBack; back++) peak = Math.max(peak, pointAt(s - back).y)
      expect(chaseCamY(s, raceCamBack, chairY)).toBeGreaterThanOrEqual(peak + raceCamClearance - 1e-6)
      expect(chaseCamY(s, raceCamBack, chairY)).toBeGreaterThanOrEqual(chairY + raceCamHeight - 1e-6)
    }
  })

  it("rides at chair height plus the offset on flat sections", () => {
    const flat: readonly TrackPoint[] = [
      { x: 0, z: 0, y: 2 }, { x: 10, z: 0, y: 2 }, { x: 10, z: 10, y: 2 }, { x: 0, z: 10, y: 2 },
    ]
    expect(chaseCamY(3, raceCamBack, 2.09, flat)).toBeCloseTo(2.09 + raceCamHeight)
  })

  it("lifts over a crest the chair has just crossed", () => {
    const crested: readonly TrackPoint[] = [
      { x: 0, z: 0, y: 0 }, { x: 10, z: 0, y: 10 }, { x: 20, z: 0, y: 0 }, { x: 10, z: 10, y: 0 },
    ]
    // Chair climbing toward the 10 m peak, cockpit camera just behind it:
    // the camera must still clear the highest deck between it and the chair.
    const s = 13
    const chairY = pointAt(s, crested).y + 0.09
    let peak = -Infinity
    for (let back = 0; back <= raceCamBack; back += 0.25) peak = Math.max(peak, pointAt(s - back, crested).y)
    expect(chaseCamY(s, raceCamBack, chairY, crested)).toBeGreaterThanOrEqual(peak + raceCamClearance - 1e-6)
  })
})

describe("Grand Prix start countdown", () => {
  it("counts 3, 2, 1 and releases the chair at zero", () => {
    expect(countdownSeconds(3000)).toBe(3)
    expect(countdownSeconds(2999)).toBe(3)
    expect(countdownSeconds(2001)).toBe(3)
    expect(countdownSeconds(2000)).toBe(2)
    expect(countdownSeconds(1)).toBe(1)
    expect(countdownSeconds(0)).toBe(0)
    expect(countdownSeconds(-5)).toBe(0)
  })
})

describe("Grand Prix touch stick", () => {
  it("steers analog sideways and boosts only when pushed fully up", () => {
    expect(raceStickControls(0, 0)).toEqual({ steer: 0, boost: false })
    expect(raceStickControls(-0.5, 0.2)).toEqual({ steer: -0.5, boost: false })
    expect(raceStickControls(0.7, 0.79)).toEqual({ steer: 0.7, boost: false })
    expect(raceStickControls(0.2, 0.8)).toEqual({ steer: 0.2, boost: true })
    expect(raceStickControls(0, 1)).toEqual({ steer: 0, boost: true })
    expect(raceStickControls(2, -3)).toEqual({ steer: 1, boost: false })
    expect(raceStickControls(Number.NaN, Number.NaN)).toEqual({ steer: 0, boost: false })
  })

  it("keeps boost on while either the keyboard or the pad is held", () => {
    expect(boostHeld(false, false)).toBe(false)
    expect(boostHeld(true, false)).toBe(true)
    expect(boostHeld(false, true)).toBe(true)
    expect(boostHeld(true, true)).toBe(true)
  })
})

describe('sea surface while racing', () => {
  it('never covers the chair, going in or climbing out', () => {
    for (let s = 0; s < trackLength(); s += 1) {
      const chairY = pointAt(s).y + 0.09
      const camY = chaseCamY(s, raceCamBack, chairY)
      const covered = chairY < SEA_Y && camY >= SEA_Y && seaSurfaceAlpha(chairY, camY) > 0
      expect(covered, `s=${s}`).toBe(false)
    }
  }, 20_000) // a sweep of the whole lap: slow when the suite is busy

  it('stays opaque above water', () => {
    expect(seaSurfaceAlpha(0.3, 3.5)).toBe(1)
  })
})

describe('stunt run into the sea', () => {
  const samples = () => {
    const out = []
    for (let s = 0; s < trackLength(); s += 0.5) {
      const chairY = pointAt(s).y + 0.09
      out.push({ s, chairY, roll: rollAt(s) })
    }
    return out
  }

  it('banks both ways, then turns upside down', () => {
    const rolls = samples().map((p) => p.roll)
    expect(Math.min(...rolls)).toBeLessThan(-0.6)
    expect(rolls.some((r) => r > 0.6 && r < 0.8)).toBe(true)
    expect(rolls.some((r) => Math.abs(r - Math.PI) < 0.2)).toBe(true)
  })

  it('takes its time over the two banks', () => {
    const banked = samples().filter((p) => Math.abs(p.roll) > 0.05 && Math.abs(p.roll) <= 0.8)
    const lean = (sign: number) => banked.filter((p) => Math.sign(p.roll) === sign && p.roll * sign > 0.4).length * 0.5
    expect(lean(-1)).toBeGreaterThan(15)
    expect(lean(1)).toBeGreaterThan(15)
  })

  it('never snaps', () => {
    const all = samples()
    for (let i = 1; i < all.length; i++) {
      const turn = Math.atan2(Math.sin(all[i].roll - all[i - 1].roll), Math.cos(all[i].roll - all[i - 1].roll))
      expect(Math.abs(turn), `s=${all[i].s}`).toBeLessThan(0.06) // half a metre of travel
    }
  })

  it('keeps chair and camera out of the water while rolled', () => {
    for (const p of samples()) {
      if (Math.abs(Math.sin(p.roll / 2)) < 0.02) continue
      const height = chaseCamY(p.s, raceCamBack, p.chairY) - p.chairY
      expect(p.chairY, `chair s=${p.s}`).toBeGreaterThan(SEA_Y)
      expect(p.chairY + height * Math.cos(p.roll), `camera s=${p.s}`).toBeGreaterThan(SEA_Y)
    }
  })
})

describe("Grand Prix field of view", () => {
  // The walking camera's portrait formula at 390x844 and a small 360x640 phone.
  const walkFovFor = (aspect: number) => Math.max(0.89, 2 * Math.atan(0.57 / aspect))

  it("caps the swollen portrait view while racing and stays under the hard limit", () => {
    const walk = walkFovFor(390 / 844)
    expect(walk).toBeGreaterThan(1.7)
    expect(raceFov(walk)).toBeLessThanOrEqual(raceFovMax)
    expect(raceFov(walk)).toBeCloseTo(raceFovCap)
    expect(raceFov(walk, raceFovKickMax)).toBeLessThanOrEqual(raceFovMax)
    expect(raceFov(walkFovFor(360 / 640))).toBeLessThanOrEqual(raceFovMax)
    expect(raceFov(walkFovFor(360 / 640))).toBeLessThan(1.0)
  })

  it("leaves landscape walking and racing identical", () => {
    const landscape = walkFovFor(844 / 390)
    expect(landscape).toBe(0.89)
    expect(raceFov(landscape)).toBe(landscape)
    // Even a 1.6 landscape tablet stays well inside the limit and unchanged.
    const tablet = walkFovFor(1280 / 800)
    expect(tablet).toBeLessThan(raceFovCap)
    expect(raceFov(tablet)).toBe(tablet)
  })

  it("frames narrow portrait and short landscape while retaining standard landscape distance", () => {
    expect(raceChaseBack(390 / 844)).toBeCloseTo(raceCamBack * 1.32)
    expect(raceChaseBack(360 / 640)).toBeGreaterThan(raceCamBack)
    expect(raceChaseBack(1280 / 800)).toBe(raceCamBack)
    expect(raceChaseBack(844 / 390)).toBeCloseTo(raceCamBack * 1.40)
    expect(raceChaseBack(4)).toBeCloseTo(raceCamBack * 1.40)
    expect(raceChaseLookDrop(390 / 844)).toBe(0)
    expect(raceChaseLookDrop(844 / 390)).toBeCloseTo(2.2)
  })

  it("bounds the boost kick to the small allowed window", () => {
    expect(raceFov(0.9, 0)).toBe(0.9)
    expect(raceFov(0.9, 0.02)).toBeCloseTo(0.92)
    expect(raceFov(0.9, 99)).toBeCloseTo(0.9 + raceFovKickMax)
    expect(raceFov(0.9, -1)).toBe(0.9)
  })
})

describe("race pause clock", () => {
  it("shifts the running deadlines by the paused span without inventing time", () => {
    const clock = createRaceClock()
    clock.raceStartAt = 10_000
    clock.lapStartAt = 10_000
    clock.lastFrameAt = 12_000
    clock.boostUntil = 12_400
    clock.pausedAt = 13_000
    const span = shiftRaceClock(clock, clock.pausedAt, 13_750)
    expect(span).toBe(750)
    expect(clock).toMatchObject({ raceStartAt: 10_750, lapStartAt: 10_750, lastFrameAt: 13_750, boostUntil: 13_150, countdownUntil: 0, pausedAt: 13_000 })
    // The caller clears pausedAt; a second call with 0 shifts nothing.
    clock.pausedAt = 0
    expect(shiftRaceClock(clock, clock.pausedAt, 14_000)).toBe(0)
    expect(clock.raceStartAt).toBe(10_750)
  })

  it("moves the countdown instead of the race start during the lights", () => {
    const clock = createRaceClock()
    clock.raceStartAt = 10_000
    clock.lapStartAt = 10_000
    clock.countdownUntil = 13_000
    clock.lastFrameAt = 11_000
    clock.boostUntil = 0
    expect(shiftRaceClock(clock, 11_000, 12_250)).toBe(1250)
    expect(clock.countdownUntil).toBe(14_250)
    expect(clock.raceStartAt).toBe(10_000)
    expect(clock.lapStartAt).toBe(11_250)
    expect(clock.lastFrameAt).toBe(12_250)
    expect(clock.boostUntil).toBe(0)
  })

  it("formats race clocks as m:ss.s", () => {
    expect(formatRaceClock(0)).toBe("0:00.0")
    expect(formatRaceClock(61.2)).toBe("1:01.2")
    expect(formatRaceClock(123.5)).toBe("2:03.5")
    expect(formatRaceClock(59.96)).toBe("1:00.0")
    expect(formatRaceClock(59.94)).toBe("0:59.9")
    expect(formatRaceClock(119.99)).toBe("2:00.0")
    expect(formatRaceClock(-3)).toBe("0:00.0")
    expect(formatRaceClock(Number.NaN)).toBe("0:00.0")
  })
})

it('race camera blends both transitions and snaps with reduced motion', () => {
  for (const duration of [700, 500]) {
    expect(raceCameraEase(-1, duration, false)).toBe(0)
    expect(raceCameraEase(duration / 4, duration, false)).toBeCloseTo(0.15625)
    expect(raceCameraEase(duration / 2, duration, false)).toBe(0.5)
    expect(raceCameraEase(duration + 1, duration, false)).toBe(1)
    expect(raceCameraEase(0, duration, true)).toBe(1)
  }
})
