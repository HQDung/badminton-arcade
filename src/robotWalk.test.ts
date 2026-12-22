import { describe, expect, it } from 'vitest'
import { expectCleanRobot, findingLines, reportSummary } from './robot'
import {
  anchorOrigins,
  arrivedWithin,
  cityStopIds,
  minZoneSpan,
  runWalkRobot,
  standAt,
  stopPin,
  walkStep,
  walkTrip,
  zoneHasStandingRoom,
} from './robotWalk'
import { cityEnterables, cityStops, nearbyCityStop, startOutside } from './walkmap'

// The robot pathfinds 775 trips (ten anchors to every stop, both directions of
// every stop-to-stop GPS line, every interior round trip, out of every doorway),
// walks ~24k standable grid cells and roams 26 anchors. It takes ~15 s on an
// idle machine, and vitest runs it beside the rest of the suite, so this bar is
// deliberately generous: it catches a route() that has gone an order of
// magnitude slower, not a busy laptop. The test timeout below is the hang guard.
const robotBudgetMs = 180_000

describe('robot walker', () => {
  it(
    'a player can walk everywhere the city offers',
    () => {
      const report = runWalkRobot()
      for (const phase of report.phases) {
        console.log(`  walk/${phase.name}: ${phase.trials} trials, ${phase.ms} ms`)
      }
      console.log(`  ${reportSummary(report)}`)
      if (report.findings.length > 0) console.log(findingLines(report.findings, 20).join('\n'))
      expect(report.elapsedMs).toBeLessThan(robotBudgetMs)
      expectCleanRobot(report)
    },
    robotBudgetMs + 10_000,
  )

  it('covers the whole slice, not one happy path', () => {
    // The coverage contract: these counts are what "the whole surface" means
    // for this slice, so narrowing a sweep has to change this test on purpose.
    expect(cityStopIds.length).toBeGreaterThanOrEqual(23)
    expect(anchorOrigins.length).toBeGreaterThanOrEqual(10)
    expect(cityStopIds.length * (cityStopIds.length - 1)).toBe(506)
    expect(cityEnterables.length).toBe(3)
  })

  it('drives the walker at one collision step, like the render loop', () => {
    // advanceWalkRoute() never travels more than 0.1 s per collision step, so a
    // 0.1 s call lands exactly where 1/60 s frames land: the robot can step in
    // 0.1 s slices for the same path with six times less work.
    const from = standAt(startOutside)
    const to = standAt(stopPin('nursing'))
    const coarse = walkTrip(from, to)
    const perFrame = walkTrip(from, to, 60 * 40, 1 / 60)
    expect(coarse.stalled).toBe(false)
    expect(coarse.remaining).toBeLessThan(arrivedWithin)
    expect(Math.hypot(coarse.at.x - perFrame.at.x, coarse.at.z - perFrame.at.z)).toBeLessThan(1e-9)
    expect(walkStep).toBeCloseTo(0.285, 6)
  })

  it('a stop pill zone must hold a standing player', () => {
    // The bar: a square one-and-a-bit walker steps wide, on ground the walker is
    // never pushed out of, resolving back to the same stop. The bus stop used to
    // fail this at 0.00 m - its whole zone sat inside the shelter's collision
    // box, so the only points that resolved to 'bus' were the two zero-width
    // lines on the shelter's pushed-out boundary - and Ba Sau at 0.20 m, which
    // is narrower than one walker step, so a player could walk past the pill.
    expect(minZoneSpan).toBeGreaterThan(walkStep)
    for (const id of cityStopIds) {
      expect(zoneHasStandingRoom(id).ok, `${id} pill zone`).toBe(true)
      expect(nearbyCityStop(standAt(stopPin(id))), `${id} pin`).toBe(id)
    }
    // The two stops that were broken now leave a player a zone to stand in, and
    // the bus kerb keeps resolving to the stop all the way to the race yard.
    expect(cityStops.bus.bounds.z1 - cityStops.bus.bounds.z0).toBeGreaterThan(walkStep * 2)
    expect(cityStops['ba-sau'].bounds.z1 - cityStops['ba-sau'].bounds.z0).toBeGreaterThan(walkStep * 2)
    for (const z of [32.9, 33.0, 33.2, 33.4]) {
      expect(nearbyCityStop({ x: cityStops.bus.x, z }), `bus kerb z=${z}`).toBe('bus')
    }
  })
})
