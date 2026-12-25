// Robot racer for the Binh Minh Grand Prix track and driving rules.
//
// It drives the shipped loop headlessly the way a player would: many laps,
// several steering policies, and a dense sweep of every place the rules can
// put a chair (arc distance x lateral offset). Every helper it calls is the
// one the game calls (pointAt, driftLat, turnDelta, nextEdgeStuck, offStreet,
// rockObstacles, rockBlocks, sectorCheckpoints, sectorAt, finishEta), so a
// finding is a fact about the race, not about the robot.
//
// Pure logic only: no Babylon, no DOM, no clock reads except the harness's
// wall-clock timing.

import {
  driftLat,
  finishEta,
  grandPrixPath,
  nextEdgeStuck,
  offStreet,
  pointAt,
  rockBlocks,
  rockFreeAfterSplash,
  rockObstacles,
  sectorAt,
  sectorCheckpoints,
  slopeFactor,
  streetHalfWidth,
  trackLength,
  turnDelta,
  SEA_Y,
  type RockObstacle,
  type TrackPoint,
  type TrackSample,
} from '../track/grandPrix'
import { addFinding, createReport, type RobotReport } from '../../../robot'

// --- Constants the sweep is built on -------------------------------------
//
// Base race speed and the rumble/edge speed penalty mirror src/raceRules.ts
// (BASE_RACE_SPEED, RUMBLE_ZONE_WIDTH, RUMBLE_SPEED_FACTOR). They are the
// *speed* model, not the driving rules under test: the lateral rules, the
// edge rule, the boulders, the sectors and the ETA all come from grandPrix.
const baseSpeed = 9
const rumbleBand = 0.45
const rumbleSpeedFactor = 0.7
// The drive loop eases toward the target speed each frame (city.ts), the bots'
// time projection (finishEta) eases with its own step. Both are reproduced so
// the two can be compared on the same race.
const frameEase = 3.4
const etaEase = 3
const frameDt = 1 / 60
// A chair that cannot get off the edge line within this long is wedged.
const releaseCapSec = 2
// A lap slower than this means something stopped the racer for good.
const lapCapSec = 260
// Longest stretch without forward progress before the racer counts as wedged.
const wedgeCapSec = 6
// One full steer step (metres of lateral travel per second, at rest or racing).
// driftLat's steerRate default; the authority a player has in a corner.
const steerRate = 3.6

const scratchA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const scratchB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }

function yawAt(s: number, points: readonly TrackPoint[]): number {
  return pointAt(s, points, scratchA).yaw
}

function wrapS(s: number, length: number): number {
  return ((s % length) + length) % length
}

function signedWrapped(a: number, b: number, length: number): number {
  return wrapS(a - b + length / 2, length) - length / 2
}

// --- 1. Sectors ----------------------------------------------------------

// Every checkpoint the race can announce must sit on the loop, be read back as
// its own sector by sectorAt, and be crossed in order by a completed lap - for
// the shipped single section and for any split the HUD could ask for.
function sweepSectors(report: RobotReport, length: number): void {
  for (const sectors of [1, 2, 3, 4, 5, 7, 8, 12]) {
    report.trials++
    const checkpoints = sectorCheckpoints(grandPrixPath, sectors)
    if (checkpoints.length !== sectors) {
      addFinding(report, {
        robot: 'race',
        kind: 'sector-count',
        detail: `${sectors} sectors asked for, sectorCheckpoints returned ${checkpoints.length}`,
        meta: { sectors },
      })
      continue
    }
    for (const cp of checkpoints) {
      if (!Number.isFinite(cp.at) || cp.at < 0 || cp.at >= length) {
        addFinding(report, {
          robot: 'race',
          kind: 'checkpoint-unreachable',
          detail: `sector ${cp.sector}/${sectors} checkpoint at s=${cp.at.toFixed(2)} is outside the lap [0, ${length.toFixed(2)})`,
          meta: { sectors, at: cp.at },
        })
        continue
      }
      const p = pointAt(cp.at, grandPrixPath, scratchA)
      if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || !Number.isFinite(p.y)) {
        addFinding(report, {
          robot: 'race',
          kind: 'checkpoint-unreachable',
          detail: `sector ${cp.sector}/${sectors} checkpoint at s=${cp.at.toFixed(2)} has no track position`,
          meta: { sectors, at: cp.at },
        })
        continue
      }
      const at = sectorAt(cp.at, grandPrixPath, sectors)
      if (at !== cp.sector) {
        addFinding(report, {
          robot: 'race',
          kind: 'sector-mismatch',
          detail: `sectorAt(${cp.at.toFixed(2)}) reports sector ${at} but its checkpoint is sector ${cp.sector} of ${sectors}`,
          at: { x: p.x, z: p.z },
          meta: { sectors, at: cp.at },
        })
      }
    }
    // A lap must advance through every sector in order, then back to 0, and
    // never step backwards inside the lap.
    const step = length / 400
    let previous = sectorAt(0, grandPrixPath, sectors)
    const seen = new Set<number>([previous])
    for (let s = step; s <= length * 1.001; s += step) {
      const sector = sectorAt(s, grandPrixPath, sectors)
      seen.add(sector)
      if (sector < previous && s < length - 1e-9) {
        addFinding(report, {
          robot: 'race',
          kind: 'sector-regress',
          detail: `sectorAt goes backwards from ${previous} to ${sector} at s=${s.toFixed(2)} (${sectors} sectors)`,
          meta: { sectors, s },
        })
        break
      }
      previous = sector
    }
    if (seen.size !== sectors) {
      addFinding(report, {
        robot: 'race',
        kind: 'sector-unreachable',
        detail: `a full lap only enters ${seen.size} of ${sectors} sectors: ${[...seen].sort((a, b) => a - b).join(',')}`,
        meta: { sectors, entered: seen.size },
      })
    }
    // Out of bounds on both sides of the seam, past a whole lap, and not a
    // number at all: the HUD indexes arrays with this value.
    for (const s of [-1e-6, -0.5, -length - 3, length, length + 0.5, 3 * length + 7, Number.NaN, Infinity, -Infinity]) {
      const sector = sectorAt(s, grandPrixPath, sectors)
      if (!Number.isInteger(sector) || sector < 0 || sector >= sectors) {
        addFinding(report, {
          robot: 'race',
          kind: 'sector-out-of-range',
          detail: `sectorAt(${s}) returned ${sector}, outside 0..${sectors - 1}`,
          meta: { sectors, s },
        })
      }
    }
  }
}

// --- 2. Corner kick vs steering authority --------------------------------

// A corner whose kick outruns a full counter-steer throws the chair off the
// ribbon no matter what the player does. The kick and the steer both scale
// with the same pace factor in driftLat, so the test is kick >= authority.
function sweepCornerAuthority(report: RobotReport, length: number): void {
  report.trials++
  let worst = 0
  let worstAt = 0
  let worstSpeed = 0
  let worstDt = 0
  for (let s = 0; s < length; s += 0.5) {
    const before = yawAt(s, grandPrixPath)
    for (const speed of [6, 9, 12, 16]) {
      for (const dt of [1 / 144, 1 / 60, 1 / 30]) {
        const turn = turnDelta(before, yawAt(s + speed * dt, grandPrixPath))
        const kick = Math.abs(turn) * 0.18
        const authority = steerRate * dt
        const share = kick / authority
        if (share > worst) {
          worst = share
          worstAt = s
          worstSpeed = speed
          worstDt = dt
        }
      }
    }
  }
  if (worst >= 1) {
    const p = pointAt(worstAt, grandPrixPath, scratchA)
    addFinding(report, {
      robot: 'race',
      kind: 'line-unkeeable',
      detail: `corner at s=${worstAt.toFixed(1)} pushes ${(worst * 100).toFixed(0)}% of a full counter-steer per frame at ${worstSpeed} m/s, dt=${worstDt.toFixed(3)}: the chair leaves the line however the player steers`,
      at: { x: p.x, z: p.z },
      meta: { s: worstAt, speed: worstSpeed, dt: worstDt, share: worst },
    })
  }
}

// --- 3. Lateral offsets: the edge rule -----------------------------------

// One escape attempt from a lateral offset, exactly as the drive loop plays it
// out: while the edge rule holds the chair it cannot move forward, so the
// corner kick is zero and only the player's inward steer moves the offset.
function escapeEdge(startLat: number, inward: number, dt: number): { lat: number; frames: number; escaped: boolean } {
  let lat = startLat
  let stuck = nextEdgeStuck(lat, inward, false)
  let frames = 0
  const cap = Math.ceil(releaseCapSec / dt)
  while (stuck && frames < cap) {
    lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, driftLat(lat, 0, inward, dt, 0)))
    stuck = nextEdgeStuck(lat, inward, stuck)
    frames++
  }
  return { lat, frames, escaped: !stuck }
}

function sweepLateral(report: RobotReport, length: number): void {
  report.trials++
  // offStreet must be symmetric, and must say "on the street" at the line
  // itself: the line is drivable, only past it is off.
  for (let lat = -streetHalfWidth - 1; lat <= streetHalfWidth + 1; lat += 0.05) {
    if (offStreet(lat) !== offStreet(-lat)) {
      addFinding(report, {
        robot: 'race',
        kind: 'edge-asymmetric',
        detail: `offStreet(${lat.toFixed(2)}) is ${offStreet(lat)} but offStreet(${(-lat).toFixed(2)}) is ${offStreet(-lat)}`,
        meta: { lat },
      })
      break
    }
    const expected = Math.abs(lat) > streetHalfWidth
    if (offStreet(lat) !== expected) {
      addFinding(report, {
        robot: 'race',
        kind: 'edge-boundary',
        detail: `offStreet(${lat.toFixed(2)}) is ${offStreet(lat)}; the ribbon edge is at ${streetHalfWidth}`,
        meta: { lat },
      })
      break
    }
  }

  // Dense sweep: every arc distance x every lateral offset a chair can be at,
  // including well outside the street. Holding a full inward steer must always
  // bring it back inside - the edge rule may punish, never wedge.
  for (let s = 0; s < length; s += 2) {
    report.trials++
    const before = yawAt(s, grandPrixPath)
    for (let lat = -streetHalfWidth - 0.8; lat <= streetHalfWidth + 0.8 + 1e-9; lat += 0.1) {
      const inward = lat > 0 ? -1 : 1
      const escape = escapeEdge(lat, inward, 1 / 60)
      if (!escape.escaped) {
        const p = pointAt(s, grandPrixPath, scratchA)
        addFinding(report, {
          robot: 'race',
          kind: 'edge-unrecoverable',
          detail: `at s=${s.toFixed(1)} a chair held on lat=${lat.toFixed(2)} by an inward steer only reaches ${escape.lat.toFixed(2)} after ${(escape.frames / 60).toFixed(2)}s and is still stuck`,
          at: { x: p.x, z: p.z },
          meta: { s, lat, reached: escape.lat },
        })
        break
      }
      if (offStreet(escape.lat)) {
        const p = pointAt(s, grandPrixPath, scratchA)
        addFinding(report, {
          robot: 'race',
          kind: 'edge-released-outside',
          detail: `at s=${s.toFixed(1)} the edge rule releases the chair at lat=${escape.lat.toFixed(2)}, outside the ${streetHalfWidth} m street`,
          at: { x: p.x, z: p.z },
          meta: { s, lat, released: escape.lat },
        })
        break
      }
    }
    // A moving chair steering inward must actually come back, at every speed
    // and every real corner kick on this stretch.
    for (const speed of [3, 6, 9, 12, 16]) {
      const turn = turnDelta(before, yawAt(s + speed * frameDt, grandPrixPath))
      for (const dt of [1 / 144, 1 / 60, 1 / 30]) {
        for (const lat of [-streetHalfWidth, -streetHalfWidth / 2, -0.2, 0.2, streetHalfWidth / 2, streetHalfWidth]) {
          const inward = lat > 0 ? -1 : 1
          const next = driftLat(lat, turn, inward, dt, speed)
          if (Math.abs(next) >= Math.abs(lat) - 1e-9) {
            const p = pointAt(s, grandPrixPath, scratchA)
            addFinding(report, {
              robot: 'race',
              kind: 'edge-no-inward-pull',
              detail: `at s=${s.toFixed(1)}, ${speed} m/s, dt=${dt.toFixed(3)}: a full inward steer moves lat=${lat.toFixed(2)} to ${next.toFixed(2)} - the bend outruns the steering`,
              at: { x: p.x, z: p.z },
              meta: { s, lat, speed, dt, next },
            })
            break
          }
        }
      }
    }
  }
}

// --- 4. Boulders ---------------------------------------------------------

// Free lateral corridor at one arc distance: the contiguous bands of lateral
// offset a chair can occupy without touching a boulder. rockBlocks already
// allows for the chair's own half-width.
function freeBands(s: number, rocks: readonly RockObstacle[], length: number): Array<{ lo: number; hi: number }> {
  const bands: Array<{ lo: number; hi: number }> = []
  let lo = NaN
  let hi = NaN
  const step = 0.02
  for (let lat = -streetHalfWidth; lat <= streetHalfWidth + 1e-9; lat += step) {
    if (rockBlocks(s, lat, rocks, length)) {
      if (!Number.isNaN(lo)) {
        bands.push({ lo, hi })
        lo = NaN
      }
    } else {
      const value = Math.min(streetHalfWidth, lat)
      if (Number.isNaN(lo)) {
        lo = value
        hi = value
      } else {
        hi = value
      }
    }
  }
  if (!Number.isNaN(lo)) bands.push({ lo, hi })
  return bands
}

function sweepRocks(report: RobotReport, length: number): void {
  const rocks = rockObstacles()
  report.trials++
  if (rocks.length === 0) {
    addFinding(report, { robot: 'race', kind: 'rock-missing', detail: 'rockObstacles() placed no boulders on the loop' })
    return
  }
  // Boulders must keep out of the wet landing strip.
  for (const rock of rocks) {
    const justSplashed = pointAt(rock.s, grandPrixPath, scratchA).y < SEA_Y && pointAt(rock.s - rockFreeAfterSplash, grandPrixPath, scratchB).y >= SEA_Y
    if (justSplashed) {
      const p = pointAt(rock.s, grandPrixPath, scratchA)
      addFinding(report, {
        robot: 'race',
        kind: 'rock-after-splash',
        detail: `boulder at s=${rock.s.toFixed(1)} sits ${rockFreeAfterSplash} m or less after the water entry`,
        at: { x: p.x, z: p.z },
        meta: { s: rock.s },
      })
    }
    // Nothing may sit on the grid: the chair starts at s=0, lat=0, speed 0.
    const fromLine = signedWrapped(rock.s, 0, length)
    if (Math.abs(fromLine) < 1.0 + 1e-9) {
      addFinding(report, {
        robot: 'race',
        kind: 'rock-on-grid',
        detail: `boulder at s=${rock.s.toFixed(1)} is ${Math.abs(fromLine).toFixed(2)} m from the start line where the chair spawns at lat 0`,
        meta: { s: rock.s },
      })
    }
  }
  // Corridor sweep over the whole lap: wherever a boulder is, a chair must fit
  // past it on one side, and a chair on the centre line must be able to reach
  // that side within the metres of warning the HUD gives (raceView rockGuide
  // looks 16 m ahead).
  const lookahead = 16
  let narrowest = { s: 0, width: Infinity, bands: [] as Array<{ lo: number; hi: number }> }
  for (let s = 0; s < length; s += 0.5) {
    const bands = freeBands(s, rocks, length)
    const widest = bands.reduce((best, band) => Math.max(best, band.hi - band.lo), 0)
    if (widest < narrowest.width) narrowest = { s, width: widest, bands }
  }
  report.trials++
  // A chair is 0.9 m half-wide in rockBlocks' lateral window (rock half-width
  // plus chair half), so the free bands below are bands the chair's centre can
  // occupy without touching a boulder. A band narrower than the chair's own
  // 0.9 m of swing leaves the driver no line to hold: that is a wall. Wider
  // than the chair and the gap is drivable - the shipped rocks leave 1.5 m
  // either side of the centred ones.
  const minimumCorridor = 0.9
  if (narrowest.width < minimumCorridor) {
    const p = pointAt(narrowest.s, grandPrixPath, scratchA)
    addFinding(report, {
      robot: 'race',
      kind: 'rock-wall',
      detail: `at s=${narrowest.s.toFixed(1)} the widest gap past the boulders is ${narrowest.width.toFixed(2)} m (${narrowest.bands.map((b) => `${b.lo.toFixed(2)}..${b.hi.toFixed(2)}`).join(', ')})`,
      at: { x: p.x, z: p.z },
      meta: { s: narrowest.s, width: narrowest.width },
    })
  }
  // Reachability: from the centre line, can a chair still get to a free band
  // before it arrives? Lateral travel per metre driven is steerRate / speed.
  for (const rock of rocks) {
    report.trials++
    const approachSpeed = 12
    const travel = (lookahead * steerRate) / approachSpeed
    const targetS = rock.s
    const bands = freeBands(targetS, rocks, length)
    const reach = bands.filter((band) => (band.lo <= 0 && 0 <= band.hi) || Math.min(Math.abs(band.lo), Math.abs(band.hi)) <= travel)
    if (reach.length === 0) {
      const p = pointAt(targetS, grandPrixPath, scratchA)
      addFinding(report, {
        robot: 'race',
        kind: 'rock-unreachable',
        detail: `boulder at s=${targetS.toFixed(1)} lat=${rock.lat.toFixed(2)} leaves no gap within ${travel.toFixed(1)} m of lateral travel from the centre line`,
        at: { x: p.x, z: p.z },
        meta: { s: targetS, lat: rock.lat, travel },
      })
    }
  }
}

// --- 5. Full-lap policies -----------------------------------------------

export type RacePolicy = 'clean' | 'sloppy' | 'hugger'

export type LapResult = {
  policy: RacePolicy
  finished: boolean
  seconds: number
  laps: number
  sectorsCrossed: number
  stuckSeconds: number
  blockedSeconds: number
  longestWedgeSeconds: number
  worstLat: number
  /** Seconds per lap at the moment of finishing, or 0. */
  perLap: number
  /** Distinct lap indices floor(total / length) seen: the game's lap counter. */
  lapIndices: number
  /** Seconds spent on the rumble band (|lat| past the rumble edge). */
  rumbleSeconds: number
}

type DriveSetup = {
  policy: RacePolicy
  laps: number
  dt: number
  length: number
  rocks: readonly RockObstacle[]
  sectors: number
}

// The line each policy wants, ignoring boulders.
function policyLine(policy: RacePolicy, s: number): number {
  if (policy === 'hugger') return streetHalfWidth - 0.3
  if (policy === 'sloppy') return (streetHalfWidth - 0.3) * Math.sin(s / 26)
  return 0
}

// Boulder dodge: aim for the side of the rock with room for a chair, the way
// the HUD's rockGuide points. A centred rock sends the chair to whichever side
// it already leans.
function dodgeTarget(lat: number, s: number, rocks: readonly RockObstacle[], length: number, want: number): number {
  const limit = streetHalfWidth - 0.2
  for (const rock of rocks) {
    const ahead = signedWrapped(rock.s, wrapS(s, length), length)
    if (ahead <= -1.2 || ahead >= 16) continue
    let side: number
    if (rock.lat > 0.1) side = rock.lat - 1.05
    else if (rock.lat < -0.1) side = rock.lat + 1.05
    else side = lat >= 0 ? streetHalfWidth - 0.6 : -(streetHalfWidth - 0.6)
    // Never dodge across to a side the chair is already past.
    const target = Math.max(-limit, Math.min(limit, side))
    if (Math.abs(target - lat) < 0.15) continue
    return target
  }
  return want
}

function driveLap(setup: DriveSetup, startS: number, startSpeed: number, targetS?: number): LapResult {
  const { policy, laps, dt, length, rocks, sectors } = setup
  // `laps` sets the chequered flag; targetS lets a race be joined mid-lap, the
  // way finishEta's `total` argument starts part way round.
  const finishS = targetS ?? startS + laps * length
  const gain = policy === 'sloppy' ? 0.45 : 1.8
  let s = startS
  let lat = 0
  let speed = startSpeed
  let stuck = false
  let t = 0
  let stuckSeconds = 0
  let blockedSeconds = 0
  let wedgeSeconds = 0
  let longestWedge = 0
  let worstLat = 0
  let lastProgressS = startS
  let rumbleSeconds = 0
  // city.ts:3343 counts laps as floor(Math.max(0, total) / gpLength) and pushes
  // one lap time whenever that index grows. Track the same index here.
  const lapSeen = new Set<number>([Math.floor(Math.max(0, startS) / length)])
  const visited = new Set<number>([sectorAt(startS, grandPrixPath, sectors)])
  while (s < finishS && t < lapCapSec * (laps + 1)) {
    const wrapped = wrapS(s, length)
    const before = pointAt(s, grandPrixPath, scratchA).yaw
    const slope = slopeFactor(pointAt(s + 3, grandPrixPath, scratchB).y - pointAt(s, grandPrixPath, scratchA).y)
    let want = policyLine(policy, wrapped)
    want = dodgeTarget(lat, wrapped, rocks, length, want)
    const steer = Math.max(-1, Math.min(1, (want - lat) * gain))
    const rumble = Math.abs(lat) > streetHalfWidth - rumbleBand
    const target = baseSpeed * slope * (rumble ? rumbleSpeedFactor : 1)
    speed += (target - speed) * Math.min(1, dt * frameEase)
    if (stuck) speed = 0
    s += speed * dt
    const after = pointAt(s, grandPrixPath, scratchB).yaw
    lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, driftLat(lat, turnDelta(before, after), steer, dt, speed)))
    stuck = nextEdgeStuck(lat, steer, stuck)
    if (Math.abs(lat) > worstLat) worstLat = Math.abs(lat)
    const blocked = rockBlocks(wrapS(s, length), lat, rocks, length)
    if (stuck) stuckSeconds += dt
    if (blocked) blockedSeconds += dt
    if (rumble) rumbleSeconds += dt
    lapSeen.add(Math.floor(Math.max(0, s) / length))
    if (s - lastProgressS > 0.5) {
      lastProgressS = s
      wedgeSeconds = 0
    } else {
      wedgeSeconds += dt
      if (wedgeSeconds > longestWedge) longestWedge = wedgeSeconds
    }
    visited.add(sectorAt(wrapS(s, length), grandPrixPath, sectors))
    t += dt
  }
  const finished = s >= finishS - 1e-9
  return {
    policy,
    finished,
    seconds: t,
    laps: (s - startS) / length,
    sectorsCrossed: visited.size,
    stuckSeconds,
    blockedSeconds,
    longestWedgeSeconds: longestWedge,
    worstLat,
    perLap: finished ? t / laps : 0,
    lapIndices: lapSeen.size,
    rumbleSeconds,
  }
}

function reportLap(report: RobotReport, result: LapResult, startS: number, sectors: number): void {
  const { policy } = result
  if (!result.finished) {
    addFinding(report, {
      robot: 'race',
      kind: 'lap-never-finishes',
      detail: `${policy} policy drove ${result.laps.toFixed(2)} laps in ${result.seconds.toFixed(1)}s and never closed the lap`,
      meta: { policy, laps: result.laps, seconds: result.seconds },
    })
  }
  if (result.sectorsCrossed !== sectors && startS === 0) {
    addFinding(report, {
      robot: 'race',
      kind: 'checkpoint-missed',
      detail: `${policy} policy crossed only ${result.sectorsCrossed} of ${sectors} sector checkpoints on its lap`,
      meta: { policy, crossed: result.sectorsCrossed },
    })
  }
  if (result.longestWedgeSeconds > wedgeCapSec) {
    addFinding(report, {
      robot: 'race',
      kind: 'racer-wedged',
      detail: `${policy} policy made no forward progress for ${result.longestWedgeSeconds.toFixed(1)}s`,
      meta: { policy, seconds: result.longestWedgeSeconds },
    })
  }
}

/** The three policy races behind the lap sweep, for the report and the test. */
export function policyRuns(length = trackLength(), sectors = 4): LapResult[] {
  const rocks = rockObstacles()
  return (['clean', 'sloppy', 'hugger'] as const).map((policy) =>
    driveLap({ policy, laps: 3, dt: frameDt, length, rocks, sectors }, 0, 0),
  )
}

function sweepLaps(report: RobotReport, length: number, sectors: number): LapResult[] {
  const rocks = rockObstacles()
  const results: LapResult[] = []
  for (const sim of policyRuns(length, sectors)) {
    report.trials++
    reportLap(report, sim, 0, sectors)
    results.push(sim)
  }
  // The same race at half the frame rate must finish too: the drive loop is
  // not allowed to depend on the player's refresh rate.
  report.trials++
  const coarse = driveLap({ policy: 'clean', laps: 1, dt: 1 / 30, length, rocks, sectors }, 0, 0)
  reportLap(report, coarse, 0, sectors)
  return results
}

// --- 6. The finish-time projection ---------------------------------------

// finishEta projects a bot's finish from its live state. It has to match the
// race it projects: a centred driver, easing toward baseSpeed * slope every
// step. Compare it with the robot's own clean race, from the grid and from
// mid-lap.
function sweepEta(report: RobotReport, length: number, laps: number, cleanLap: LapResult | undefined): void {
  const rocks = rockObstacles()
  report.trials++
  const projection = finishEta(0, 0, laps * length, baseSpeed)
  if (!Number.isFinite(projection) || projection <= 0) {
    addFinding(report, {
      robot: 'race',
      kind: 'eta-invalid',
      detail: `finishEta from the grid returned ${projection} for ${laps} laps`,
      meta: { projection },
    })
    return
  }
  if (projection >= 600) {
    addFinding(report, {
      robot: 'race',
      kind: 'eta-capped',
      detail: `finishEta from the grid ran into its 600 s cap for ${laps} laps of a ${length.toFixed(0)} m loop`,
      meta: { projection },
    })
  }
  if (cleanLap && cleanLap.finished && cleanLap.laps > 0) {
    const simulated = (cleanLap.seconds / cleanLap.laps) * laps
    const tolerance = Math.max(2, simulated * 0.05)
    if (Math.abs(projection - simulated) > tolerance) {
      addFinding(report, {
        robot: 'race',
        kind: 'eta-disagrees',
        detail: `finishEta projects ${projection.toFixed(2)}s for ${laps} laps but the same clean race takes ${simulated.toFixed(2)}s (${(projection - simulated).toFixed(2)}s, tolerance ${tolerance.toFixed(2)}s)`,
        meta: { projection, simulated, laps },
      })
    }
  }
  // Mid-lap: from half way round at racing speed, the projection must still
  // match a race started from there.
  report.trials++
  const startS = length * 0.5
  const startSpeed = baseSpeed
  const midEta = finishEta(startS, startSpeed, length, baseSpeed)
  const midSim = driveLap({ policy: 'clean', laps: 1, dt: 0.25, length, rocks, sectors: 1 }, startS, startSpeed, length)
  if (midSim.finished) {
    const tolerance = Math.max(2, midSim.seconds * 0.05)
    if (Math.abs(midEta - midSim.seconds) > tolerance) {
      addFinding(report, {
        robot: 'race',
        kind: 'eta-disagrees',
        detail: `from mid-lap (s=${startS.toFixed(1)}, ${startSpeed} m/s) finishEta projects ${midEta.toFixed(2)}s but the race takes ${midSim.seconds.toFixed(2)}s`,
        meta: { eta: midEta, simulated: midSim.seconds },
      })
    }
  } else {
    addFinding(report, {
      robot: 'race',
      kind: 'lap-never-finishes',
      detail: `a clean race joined at s=${startS.toFixed(1)} never closed the lap (${midSim.laps.toFixed(2)} laps in ${midSim.seconds.toFixed(1)}s)`,
      meta: { startS, laps: midSim.laps },
    })
  }
}


// --- 7. The edge rule as a state machine ---------------------------------

// Being stuck on the edge line is only survivable if the correct input frees
// the chair. While stuck the drive loop forces the speed to zero
// (city.ts:3322), so driftLat's pace is pace = max(0.4, 0) = 0.4 for an inward
// steer and 0 for anything else - the escape is carried entirely by the 0.4
// floor in driftLat. Walk the whole (lat, steer, stuck) space and prove it.
function sweepEdgeStateMachine(report: RobotReport, length: number): void {
  const steers = [-1, -0.5, -0.1, 0, 0.1, 0.5, 1]
  let worstFullInwardFrames = 0
  let worstFullInwardLat = 0
  let weakestInwardFrames = 0
  for (let s = 0; s < length; s += length / 64) {
    report.trials++
    const p = pointAt(s, grandPrixPath, scratchA)
    for (let lat = -streetHalfWidth - 0.8; lat <= streetHalfWidth + 0.8 + 1e-9; lat += 0.05) {
      // Starting from rest, is the chair already stuck here?
      const stuckNow = nextEdgeStuck(lat, 0, false)
      for (const stuck of [stuckNow, true]) {
        for (const steer of steers) {
          let value = lat
          let state = stuck
          let frames = 0
          const cap = Math.ceil(releaseCapSec / frameDt) * 4
          while (state && frames < cap) {
            value = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, driftLat(value, 0, steer, frameDt, 0)))
            state = nextEdgeStuck(value, steer, state)
            frames++
          }
          const inward = Math.abs(lat) > 1e-9 && Math.sign(steer) === -Math.sign(lat) && steer !== 0
          if (inward && state) {
            // The correct input must always free the chair.
            addFinding(report, {
              robot: 'race',
              kind: 'edge-self-lock',
              detail: `stuck at s=${s.toFixed(1)}, lat=${lat.toFixed(2)}: an inward steer of ${steer} still leaves the chair stuck at ${value.toFixed(2)} after ${(frames / 60).toFixed(2)}s, with the speed forced to zero`,
              at: { x: p.x, z: p.z },
              meta: { s, lat, steer, reached: value },
            })
            break
          }
          if (inward && Math.abs(steer) === 1 && frames > worstFullInwardFrames) {
            worstFullInwardFrames = frames
            worstFullInwardLat = lat
          }
          if (inward && Math.abs(steer) === 0.1 && frames > weakestInwardFrames) weakestInwardFrames = frames
        }
      }
    }
  }
  // The documented no-op inputs (centred, or steering further out) must not be
  // a trap either: a chair stuck there has to keep answering an inward steer.
  // That is what the loop above already proves from the same state.
  report.trials++
  if (worstFullInwardFrames > Math.ceil(releaseCapSec / frameDt)) {
    addFinding(report, {
      robot: 'race',
      kind: 'edge-slow-release',
      detail: `a full inward steer from lat=${worstFullInwardLat.toFixed(2)} needs ${(worstFullInwardFrames / 60).toFixed(2)}s to free the chair (cap ${releaseCapSec}s)`,
      meta: { lat: worstFullInwardLat, seconds: worstFullInwardFrames / 60 },
    })
  }
  // A steer barely off centre is the one input a player can hold by accident,
  // so record how slowly it works rather than hiding it.
  edgeMeasurements = {
    fullInwardReleaseSeconds: worstFullInwardFrames / 60,
    fullInwardReleaseFromLat: worstFullInwardLat,
    weakInwardReleaseSeconds: weakestInwardFrames / 60,
  }
}

/** Edge-rule numbers from the last sweep, for the report. */
export type EdgeMeasurements = {
  fullInwardReleaseSeconds: number
  fullInwardReleaseFromLat: number
  weakInwardReleaseSeconds: number
}
export let edgeMeasurements: EdgeMeasurements = {
  fullInwardReleaseSeconds: 0,
  fullInwardReleaseFromLat: 0,
  weakInwardReleaseSeconds: 0,
}

// --- 8. The rumble band --------------------------------------------------

// The rumble band (raceRules: |lat| > halfWidth - 0.45) costs 0.7x forever and
// never counts as stuck. A player can rest there, but must be able to leave,
// and must still finish the race from there.
function sweepRumbleBand(report: RobotReport, length: number): void {
  report.trials++
  const bandEdge = streetHalfWidth - rumbleBand
  for (let lat = bandEdge; lat <= streetHalfWidth + 1e-9; lat += 0.02) {
    if (nextEdgeStuck(lat, 0, false)) {
      addFinding(report, {
        robot: 'race',
        kind: 'rumble-traps',
        detail: `a moving chair resting on the rumble band at lat=${lat.toFixed(2)} counts as stuck with no input at all`,
        meta: { lat },
      })
      return
    }
    // Leaving the band at racing speed: one steer step must cross the edge.
    let value = lat
    let frames = 0
    const speed = baseSpeed
    while (Math.abs(value) > bandEdge && frames < 240) {
      const steer = value > 0 ? -1 : 1
      value = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, driftLat(value, 0, steer, frameDt, speed)))
      frames++
    }
    if (frames >= 240) {
      addFinding(report, {
        robot: 'race',
        kind: 'rumble-traps',
        detail: `a chair at lat=${lat.toFixed(2)} on the rumble band cannot steer off it at ${speed} m/s`,
        meta: { lat },
      })
      return
    }
  }
}

// --- 9. The lap rule -----------------------------------------------------

// Lap completion lives in the drive loop (city.ts:3343): the lap index is
// floor(max(0, total) / gpLength) and a lap is logged whenever that index
// grows. So a race must walk the index one integer at a time - if total ever
// jumps a whole lap between frames the game drops that lap's time silently.
function sweepLapRule(report: RobotReport, length: number, laps: number, runs: readonly LapResult[]): void {
  for (const run of runs) {
    report.trials++
    if (!run.finished) continue
    if (run.lapIndices !== laps + 1) {
      addFinding(report, {
        robot: 'race',
        kind: 'lap-index-skipped',
        detail: `${run.policy} policy finished ${laps} laps but the game's lap counter saw ${run.lapIndices} distinct indices, not ${laps + 1}`,
        meta: { policy: run.policy, indices: run.lapIndices },
      })
    }
  }
  // Distance a chair covers per frame at the fastest race pace: the lap index
  // can only be safe while that stays under one lap.
  report.trials++
  const fastest = baseSpeed * 1.35 * 1.1
  const worstJump = fastest * (1 / 30)
  if (worstJump >= length) {
    addFinding(report, {
      robot: 'race',
      kind: 'lap-index-skipped',
      detail: `at the fastest pace and 30 fps a chair covers ${worstJump.toFixed(1)} m per frame, a whole ${length.toFixed(0)} m lap`,
      meta: { worstJump, length },
    })
  }
  // Every lap boundary must step back to sector 0 of any split, so the seam and
  // the sector grid agree. The step is probed a micrometre either side, not at
  // lap * length: that product rounds 1.1e-13 m short of the real boundary
  // (3 * 769.4136382318342 is 2308.2409146955024, the exact product
  // 2308.24091469550251076...), so the exact argument is genuinely still the
  // last sector and asking for sector 0 there would be asking the wrong
  // question. A micrometre is 250000x finer than the track is ever sampled.
  report.trials++
  for (const sectors of [1, 2, 3, 4, 6, 8]) {
    for (let lap = 1; lap <= laps; lap++) {
      const boundary = lap * length
      const after = sectorAt(boundary + 1e-6, grandPrixPath, sectors)
      const before = sectorAt(boundary - 1e-6, grandPrixPath, sectors)
      if (after !== 0 || before !== sectors - 1) {
        addFinding(report, {
          robot: 'race',
          kind: 'seam-sector',
          detail: `the lap ${lap} boundary at s=${boundary.toFixed(2)} reads sector ${before} just before and ${after} just after, not ${sectors - 1} then 0 (${sectors} sectors)`,
          meta: { lap, sectors, before, after },
        })
      }
    }
  }
}

// --- Entry point ---------------------------------------------------------

export function runRaceRobot(): RobotReport {
  const started = Date.now()
  const report = createReport('race')
  const length = trackLength()
  const sectors = 4
  sweepSectors(report, length)
  sweepCornerAuthority(report, length)
  sweepLateral(report, length)
  sweepRocks(report, length)
  const laps = sweepLaps(report, length, sectors)
  sweepEdgeStateMachine(report, length)
  sweepRumbleBand(report, length)
  sweepLapRule(report, length, 3, laps)
  sweepEta(report, length, 3, laps.find((lap) => lap.policy === 'clean'))
  report.elapsedMs = Date.now() - started
  return report
}
