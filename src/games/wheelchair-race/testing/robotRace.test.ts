// The race robot drives the whole Grand Prix surface: every sector split, the
// edge rule as a state machine, the rumble band, every boulder, three full-lap
// steering policies over three laps, the game's lap counter, and the finish
// projection. Findings go through the shared harness.
import { describe, expect, it } from 'vitest'
import { edgeMeasurements, policyRuns, runRaceRobot } from './robotRace'
import { expectCleanRobot, reportSummary } from '../../../robot'
import { grandPrixPath, pointAt, rockBlocks, rockObstacles, sectorAt, sectorCheckpoints, streetHalfWidth, trackLength } from '../track/grandPrix'

// One sweep for the whole file: the run is the expensive part and it is the
// same robot either way.
let cached: ReturnType<typeof runRaceRobot> | undefined
function raceReport() {
  cached ??= runRaceRobot()
  return cached
}

describe('race robot', () => {
  it('drives the grand prix track and driving rules', () => {
    const report = raceReport()
    // CI budget: the whole sweep must stay far inside a minute.
    expect(report.elapsedMs).toBeLessThan(20000)
    // Guard against a sweep that quietly stopped sweeping.
    expect(report.trials).toBeGreaterThan(400)
    expectCleanRobot(report)
    console.log(reportSummary(report))
  }, 60000)

  it('walks a lap index through every lap and finishes each policy race', () => {
    const length = trackLength()
    const runs = policyRuns()
    expect(runs.map((run) => run.policy)).toEqual(['clean', 'sloppy', 'hugger'])
    for (const run of runs) {
      expect(run.finished, `${run.policy} finished`).toBe(true)
      expect(run.laps).toBeCloseTo(3, 2)
      expect(run.lapIndices, `${run.policy} lap indices`).toBe(4)
      expect(run.sectorsCrossed, `${run.policy} sectors`).toBe(4)
      expect(run.stuckSeconds).toBe(0)
      expect(run.perLap).toBeGreaterThan(60)
      expect(run.perLap).toBeLessThan(130)
      expect(run.worstLat).toBeLessThanOrEqual(streetHalfWidth)
    }
    const [clean, sloppy, hugger] = runs
    // The clean line is the fastest; a wall hugger spends the race on the
    // rumble band and pays for it, but still finishes.
    expect(clean.perLap).toBeLessThan(sloppy.perLap)
    expect(hugger.perLap).toBeGreaterThan(clean.perLap * 1.2)
    expect(hugger.rumbleSeconds).toBeGreaterThan(200)
    expect(clean.rumbleSeconds).toBe(0)
    // Three laps, not one: the second and third lap cost the same as the first.
    expect(clean.seconds).toBeCloseTo(3 * clean.perLap, 1)
    expect(length).toBeGreaterThan(700)
  })

  it('frees a chair stuck on the edge with a correct inward steer', () => {
    raceReport()
    expect(edgeMeasurements.fullInwardReleaseSeconds).toBeGreaterThan(0)
    expect(edgeMeasurements.fullInwardReleaseSeconds).toBeLessThan(2)
    // Even a barely-off-centre steer frees it, just slowly.
    expect(edgeMeasurements.weakInwardReleaseSeconds).toBeLessThan(6)
  })

  it('reports a sector for every checkpoint distance of every split', () => {
    for (const sectors of [1, 2, 3, 4, 5, 7, 8, 12]) {
      const checkpoints = sectorCheckpoints(grandPrixPath, sectors)
      expect(checkpoints).toHaveLength(sectors)
      for (const checkpoint of checkpoints) {
        expect(sectorAt(checkpoint.at, grandPrixPath, sectors), `sector ${checkpoint.sector} of ${sectors}`).toBe(checkpoint.sector)
        const p = pointAt(checkpoint.at, grandPrixPath)
        expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true)
      }
    }
    // Junk in must never become an invalid index for the HUD.
    for (const s of [Number.NaN, Infinity, -Infinity]) {
      expect(sectorAt(s, grandPrixPath, 4)).toBe(0)
    }
  })

  it('leaves a drivable gap past every boulder', () => {
    const length = trackLength()
    const rocks = rockObstacles()
    for (const rock of rocks) {
      let widest = 0
      let lo = NaN
      for (let lat = -streetHalfWidth; lat <= streetHalfWidth + 1e-9; lat += 0.02) {
        if (!rockBlocks(rock.s, lat, rocks, length)) {
          if (Number.isNaN(lo)) lo = lat
          widest = Math.max(widest, lat - lo)
        } else {
          lo = NaN
        }
      }
      expect(widest, `boulder at s=${rock.s.toFixed(1)}`).toBeGreaterThan(0.9)
    }
  })
})
