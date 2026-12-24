// Robot walker: drives the city on foot the way a player does and reports
// everywhere a player cannot get to.
//
// Pure rules only (walkmap + the GPS routing in gtaMap), so it runs headless and
// fast. It covers the whole walking surface:
//   - every stop reached from a ring of spread-out anchors, arriving inside the
//     stop's own bounds so the action pill shows the stop that was asked for;
//   - a round trip from the plaza into the middle of every enterable interior
//     and back out through its doorway;
//   - every stop-to-stop GPS line, leg by leg, then walked end to end;
//   - a coarser sweep of the safari island (sweepSafari);
//   - a connectivity sweep of the standable grid seeded from startOutside;
//   - a seeded random roam looking for places where a player wedges.
//
// One walk step is `walkStep` = walkSpeed * 0.1: advanceWalkRoute() never moves
// further than 0.1 s of travel per collision step, so driving it with seconds =
// 0.1 reproduces the 1/60 s frame loop exactly (the fixed-horizon cap is what
// makes the two identical) with six times less work.
import { habitats, safariGateX, safariIsland, safariLand, safariMiddleZ, settleOnLand } from './safariLand'
import { addFinding, createReport, pointLabel, type RobotReport } from './robot'
import {
  advanceWalkRoute,
  cityEnterables,
  cityStops,
  constrain,
  isWalkSegmentClear,
  nearbyCityStop,
  regions,
  route,
  startOutside,
  walkSpeed,
  walkStep as stepFrom,
  type CityStop,
  type Point,
  type Rect,
} from './walkmap'
import { clearCityGpsRouteCache, resolveCityGpsRoute } from './gtaMap'

/** Longest distance one collision step of advanceWalkRoute can cover. */
export const walkStep = walkSpeed * 0.1
/** A walk counts as arrived when it is inside one step of the goal. */
export const arrivedWithin = walkStep * 1.2
/** A pill zone narrower than this cannot hold a player for one step. */
export const minZoneSpan = walkStep * 1.4

export type Trip = {
  waypoints: number
  at: Point
  remaining: number
  stalled: boolean
}

/**
 * Walks `from` to `to` along route(), the same way a tap-and-go trip does.
 * Advance in 0.1 s collision steps: identical to the render loop's 1/60 s
 * frames, because every collision step is capped at 0.1 s either way.
 */
export function walkTrip(from: Point, to: Point, maxSteps = 2400, dt = 0.1): Trip {
  const start = constrain({ x: from.x, z: from.z }, true)
  const target = constrain({ x: to.x, z: to.z }, true)
  const at = { x: start.x, z: start.z }
  const waypoints = route(start, target, true)
  if (waypoints.length === 0) {
    return { waypoints: 0, at, remaining: Math.hypot(target.x - start.x, target.z - start.z), stalled: true }
  }
  const walk = { waypoints: waypoints.map((p) => ({ x: p.x, z: p.z })), blockedFor: 0 }
  let steps = 0
  while (walk.waypoints.length > 0 && steps < maxSteps) {
    advanceWalkRoute(at, walk, dt, true, 1)
    steps++
  }
  return {
    waypoints: waypoints.length,
    at,
    remaining: Math.hypot(target.x - at.x, target.z - at.z),
    // advanceWalkRoute drops the rest of the route once it has been blocked for
    // 0.4 s, which is how a trip dies against a wall it cannot pass.
    stalled: walk.blockedFor >= 0.4,
  }
}

/** Follows a waypoint list with the walker, without pathfinding a new route. */
export function walkPolyline(from: Point, waypoints: readonly Point[], maxSteps = 2400): Trip {
  const at = { x: from.x, z: from.z }
  if (waypoints.length === 0) return { waypoints: 0, at, remaining: 0, stalled: true }
  const walk = { waypoints: waypoints.map((p) => ({ x: p.x, z: p.z })), blockedFor: 0 }
  let steps = 0
  while (walk.waypoints.length > 0 && steps < maxSteps) {
    advanceWalkRoute(at, walk, 0.1, true, 1)
    steps++
  }
  const last = waypoints[waypoints.length - 1]
  return {
    waypoints: waypoints.length,
    at,
    remaining: Math.hypot(last.x - at.x, last.z - at.z),
    stalled: walk.blockedFor >= 0.4,
  }
}

/** Where a player actually stands at a stop: the stop pin, snapped to walkable ground. */
export function standAt(point: Point): Point {
  return constrain({ x: point.x, z: point.z }, true)
}

export function stopPin(id: CityStop): Point {
  return { x: cityStops[id].x, z: cityStops[id].z }
}

export const cityStopIds = Object.keys(cityStops) as CityStop[]

/**
 * Spread-out places a player starts a walk from: the plaza, the club foyer, a
 * shop and the nursing-home lobby, the moored ship, the fishing pier, the main
 * street, the arena floor, the far-west neighbourhood and the pier deck.
 */
export const anchorOrigins: ReadonlyArray<{ label: string; point: Point }> = [
  { label: 'plaza', point: startOutside },
  { label: 'foyer', point: { x: 0, z: 10.3 } },
  { label: 'grocery', point: { x: (cityEnterables[0].interior.x0 + cityEnterables[0].interior.x1) / 2, z: (cityEnterables[0].interior.z0 + cityEnterables[0].interior.z1) / 2 } },
  { label: 'nursing', point: { x: (cityEnterables[2].interior.x0 + cityEnterables[2].interior.x1) / 2, z: (cityEnterables[2].interior.z0 + cityEnterables[2].interior.z1) / 2 } },
  { label: 'ship-deck', point: { x: 32.6, z: 31 } },
  { label: 'fishing-pier', point: { x: -29.45, z: 30.2 } },
  { label: 'main-street', point: { x: -45, z: 29 } },
  { label: 'arena-floor', point: { x: -55, z: 45 } },
  { label: 'west-neighbourhood', point: { x: -101, z: 29 } },
  { label: 'pier-deck', point: { x: -174, z: 41 } },
]

function inBounds(point: Point, bounds: Rect): boolean {
  return point.x >= bounds.x0 && point.x <= bounds.x1 && point.z >= bounds.z0 && point.z <= bounds.z1
}

/** True when this exact point is standable ground (constrain() leaves it alone). */
function isStandable(point: Point): boolean {
  const snapped = constrain({ x: point.x, z: point.z }, true)
  return Math.abs(snapped.x - point.x) < 1e-9 && Math.abs(snapped.z - point.z) < 1e-9
}

/**
 * The pill zone of a stop is only usable when a player can stand inside it, so
 * a square one walker step wide must fit in the bounds, resolve back to that
 * stop, and sit on ground the walker never has to be pushed out of.
 */
export function zoneHasStandingRoom(id: CityStop): { ok: boolean; at?: Point; widest: number } {
  const bounds = cityStops[id].bounds
  const halfX = Math.min(minZoneSpan / 2, (bounds.x1 - bounds.x0) / 2)
  const halfZ = Math.min(minZoneSpan / 2, (bounds.z1 - bounds.z0) / 2)
  let widest = 0
  for (let x = bounds.x0 + halfX; x <= bounds.x1 - halfX + 1e-9; x += 0.05) {
    for (let z = bounds.z0 + halfZ; z <= bounds.z1 - halfZ + 1e-9; z += 0.05) {
      const centre = { x, z }
      const corners: Point[] = [
        centre,
        { x: x - halfX, z: z - halfZ }, { x: x + halfX, z: z - halfZ },
        { x: x - halfX, z: z + halfZ }, { x: x + halfX, z: z + halfZ },
      ]
      let free = true
      for (const corner of corners) {
        if (!isStandable(corner) || nearbyCityStop(corner) !== id) { free = false; break }
      }
      if (!free) continue
      const span = Math.min(halfX, halfZ) * 2
      if (span > widest) { widest = span; return { ok: true, at: centre, widest: span } }
    }
  }
  return { ok: false, widest }
}

/** The stop zone narrow side: how deep a player can stand inside it. */
function zoneDepth(id: CityStop): number {
  const bounds = cityStops[id].bounds
  const columns: number[] = []
  for (let z = bounds.z0; z <= bounds.z1 + 1e-9; z += 0.025) {
    const point = { x: cityStops[id].x, z }
    if (!isStandable(point) || nearbyCityStop(point) !== id) continue
    columns.push(z)
  }
  let best = 0
  let run = 0
  let previous = Infinity
  for (const z of columns) {
    run = z - previous <= 0.03 ? run + (z - previous) : 0
    previous = z
    if (run > best) best = run
  }
  const rows: number[] = []
  for (let x = bounds.x0; x <= bounds.x1 + 1e-9; x += 0.025) {
    const point = { x, z: cityStops[id].z }
    if (!isStandable(point) || nearbyCityStop(point) !== id) continue
    rows.push(x)
  }
  let bestRow = 0
  run = 0
  previous = Infinity
  for (const x of rows) {
    run = x - previous <= 0.03 ? run + (x - previous) : 0
    previous = x
    if (run > bestRow) bestRow = run
  }
  return Math.min(best, bestRow)
}

/** Every stop reaches from every anchor, and lands inside the asked-for stop. */
export function sweepStopArrivals(report: RobotReport): void {
  for (const anchor of anchorOrigins) {
    const origin = standAt(anchor.point)
    for (const id of cityStopIds) {
      report.trials++
      const pin = stopPin(id)
      const trip = walkTrip(origin, pin)
      const resolved = nearbyCityStop(trip.at)
      if (trip.waypoints === 0) {
        addFinding(report, {
          robot: report.robot, kind: 'no-route',
          detail: `${anchor.label} ${pointLabel(origin)} -> ${id}: route() found no way through`,
          at: origin, to: pin, meta: { stop: id },
        })
        continue
      }
      if (trip.stalled) {
        addFinding(report, {
          robot: report.robot, kind: 'trip-stalled',
          detail: `${anchor.label} -> ${id}: walker blocked, stopped at ${pointLabel(trip.at)} (${trip.remaining.toFixed(2)} m short)`,
          at: trip.at, to: pin, meta: { stop: id, remaining: Number(trip.remaining.toFixed(2)) },
        })
        continue
      }
      if (trip.remaining > arrivedWithin) {
        addFinding(report, {
          robot: report.robot, kind: 'short-arrival',
          detail: `${anchor.label} -> ${id}: stopped ${trip.remaining.toFixed(2)} m short at ${pointLabel(trip.at)}`,
          at: trip.at, to: pin, meta: { stop: id, remaining: Number(trip.remaining.toFixed(2)) },
        })
        continue
      }
      if (resolved !== id) {
        addFinding(report, {
          robot: report.robot, kind: 'stop-not-shown',
          detail: `${anchor.label} -> ${id}: arrived at ${pointLabel(trip.at)}, nearbyCityStop() says ${String(resolved)}`,
          at: trip.at, to: pin, meta: { stop: id, resolved: String(resolved) },
        })
      }
      if (!inBounds(trip.at, cityStops[id].bounds)) {
        addFinding(report, {
          robot: report.robot, kind: 'arrival-outside-bounds',
          detail: `${anchor.label} -> ${id}: arrival ${pointLabel(trip.at)} is outside the stop's own bounds`,
          at: trip.at, to: pin, meta: { stop: id },
        })
      }
      // And the way home: every stop must lead back to where the walk started.
      report.trials++
      const home = walkTrip(trip.at, origin)
      if (home.stalled || home.remaining > arrivedWithin) {
        addFinding(report, {
          robot: report.robot, kind: 'return-blocked',
          detail: `${id} -> ${anchor.label}: walking back stopped at ${pointLabel(home.at)}, ${home.remaining.toFixed(2)} m short${home.stalled ? ' (blocked)' : ''}`,
          at: home.at, to: origin, meta: { stop: id, from: anchor.label },
        })
      }
    }
  }
  // Every anchor against every other anchor, the cross-city matrix: ship to
  // pier deck, foyer to the far-west neighbourhood, shop to arena and back.
  for (const from of anchorOrigins) {
    for (const to of anchorOrigins) {
      if (from === to) continue
      report.trials++
      const origin = standAt(from.point)
      const target = standAt(to.point)
      const trip = walkTrip(origin, target)
      if (trip.waypoints === 0 || trip.stalled || trip.remaining > arrivedWithin) {
        addFinding(report, {
          robot: report.robot, kind: 'anchor-unreachable',
          detail: `${from.label} ${pointLabel(origin)} -> ${to.label} ${pointLabel(target)}: ${trip.waypoints === 0 ? 'no route' : `stopped at ${pointLabel(trip.at)}, ${trip.remaining.toFixed(2)} m short${trip.stalled ? ' (blocked)' : ''}`}`,
          at: trip.at, to: target, meta: { from: from.label, to: to.label },
        })
      }
    }
  }
}

/** Every stop's own pill zone must be a place a player can actually stand. */
export function sweepStopZones(report: RobotReport): void {
  for (const id of cityStopIds) {
    report.trials++
    const pin = stopPin(id)
    const standing = standAt(pin)
    if (nearbyCityStop(standing) !== id) {
      addFinding(report, {
        robot: report.robot, kind: 'stop-unreachable',
        detail: `${id}: the walker standing at the pin resolves to ${String(nearbyCityStop(standing))}, not ${id}`,
        at: standing, to: pin, meta: { stop: id },
      })
    }
    const room = zoneHasStandingRoom(id)
    if (!room.ok) {
      addFinding(report, {
        robot: report.robot, kind: 'stop-zone-thin',
        detail: `${id}: no ${minZoneSpan.toFixed(2)} m square of standable ground resolves to this stop inside its bounds (depth ${zoneDepth(id).toFixed(2)} m, one walker step is ${walkStep.toFixed(3)} m) - a player can walk past the pill`,
        at: standing, to: pin,
        meta: {
          stop: id,
          standableSpan: Number(room.widest.toFixed(2)),
          depth: Number(zoneDepth(id).toFixed(2)),
          bounds: `${cityStops[id].bounds.x0.toFixed(2)},${cityStops[id].bounds.z0.toFixed(2)}..${cityStops[id].bounds.x1.toFixed(2)},${cityStops[id].bounds.z1.toFixed(2)}`,
        },
      })
    }
  }
}

/** In through the door to the middle of every shop and back out to the plaza. */
export function sweepInteriors(report: RobotReport): void {
  const plaza = standAt(startOutside)
  for (let i = 0; i < cityEnterables.length; i++) {
    const entry = cityEnterables[i]
    const centre = {
      x: (entry.interior.x0 + entry.interior.x1) / 2,
      z: (entry.interior.z0 + entry.interior.z1) / 2,
    }
    report.trials += 2
    const inward = walkTrip(plaza, centre)
    if (inward.stalled || inward.remaining > arrivedWithin) {
      addFinding(report, {
        robot: report.robot, kind: 'interior-unreachable',
        detail: `${entry.id}: walking in from the plaza stopped at ${pointLabel(inward.at)}, ${inward.remaining.toFixed(2)} m short${inward.stalled ? ' (blocked)' : ''}`,
        at: inward.at, to: centre, meta: { interior: entry.id, remaining: Number(inward.remaining.toFixed(2)) },
      })
      continue
    }
    const outward = walkTrip(centre, plaza)
    if (outward.stalled || outward.remaining > arrivedWithin) {
      addFinding(report, {
        robot: report.robot, kind: 'interior-trap',
        detail: `${entry.id}: walking back out stopped at ${pointLabel(outward.at)}, ${outward.remaining.toFixed(2)} m short${outward.stalled ? ' (blocked)' : ''}`,
        at: outward.at, to: plaza, meta: { interior: entry.id, remaining: Number(outward.remaining.toFixed(2)) },
      })
    }
  }
  // Shops are enterable from wherever the player already is, not just the plaza.
  for (const anchor of anchorOrigins) {
    const origin = standAt(anchor.point)
    for (const entry of cityEnterables) {
      report.trials++
      const centre = {
        x: (entry.interior.x0 + entry.interior.x1) / 2,
        z: (entry.interior.z0 + entry.interior.z1) / 2,
      }
      const trip = walkTrip(origin, centre)
      if (trip.waypoints === 0 || trip.stalled || trip.remaining > arrivedWithin) {
        addFinding(report, {
          robot: report.robot, kind: 'interior-unreachable',
          detail: `${anchor.label} -> ${entry.id}: ${trip.waypoints === 0 ? 'no route' : `stopped at ${pointLabel(trip.at)}, ${trip.remaining.toFixed(2)} m short${trip.stalled ? ' (blocked)' : ''}`}`,
          at: trip.at, to: centre, meta: { interior: entry.id, from: anchor.label },
        })
      }
    }
  }
  // The doorway itself traps nobody: from the wall opening, every stop is reachable.
  for (const entry of cityEnterables) {
    const doorway = { x: (entry.doorway.x0 + entry.doorway.x1) / 2, z: (entry.doorway.z0 + entry.doorway.z1) / 2 }
    const inDoor = standAt(doorway)
    for (const id of cityStopIds) {
      report.trials++
      const trip = walkTrip(inDoor, stopPin(id))
      if (trip.waypoints === 0 || trip.stalled || trip.remaining > arrivedWithin) {
        addFinding(report, {
          robot: report.robot, kind: 'doorway-blocked',
          detail: `${entry.id} doorway ${pointLabel(inDoor)} -> ${id}: ${trip.waypoints === 0 ? 'no route' : `stopped at ${pointLabel(trip.at)} (${trip.remaining.toFixed(2)} m short)`}`,
          at: trip.at, to: stopPin(id), meta: { interior: entry.id, stop: id },
        })
      }
    }
  }
}

/**
 * Every stop-to-stop GPS line, leg by leg with isWalkSegmentClear(), then
 * walked end to end. The origin is the player standing at the stop (the pin
 * snapped to walkable ground): both call sites of resolveCityGpsRoute - the
 * radar and the pause map - pass the player's own position, never a raw pin.
 */
export function sweepGpsRoutes(report: RobotReport): void {
  for (const from of cityStopIds) {
    const origin = standAt(stopPin(from))
    for (const to of cityStopIds) {
      if (from === to) continue
      report.trials++
      const pin = stopPin(to)
      const goal = standAt(pin)
      clearCityGpsRouteCache()
      const path = resolveCityGpsRoute(origin, pin)
      if (path.length < 2) {
        addFinding(report, {
          robot: report.robot, kind: 'gps-no-line',
          detail: `${from} -> ${to}: resolveCityGpsRoute() drew no line (${path.length} point${path.length === 1 ? '' : 's'})`,
          at: origin, to: pin, meta: { from, to },
        })
        continue
      }
      let blocked = -1
      for (let i = 0; i + 1 < path.length; i++) {
        if (!isWalkSegmentClear(path[i], path[i + 1])) { blocked = i; break }
      }
      if (blocked >= 0) {
        addFinding(report, {
          robot: report.robot, kind: 'gps-leg-blocked',
          detail: `${from} -> ${to}: leg ${blocked}/${path.length - 1} ${pointLabel(path[blocked])} -> ${pointLabel(path[blocked + 1])} crosses a wall or solid`,
          at: path[blocked], to: path[blocked + 1], meta: { from, to, leg: blocked },
        })
        continue
      }
      if (Math.hypot(path[0].x - origin.x, path[0].z - origin.z) > 1e-6) {
        addFinding(report, {
          robot: report.robot, kind: 'gps-wrong-start',
          detail: `${from} -> ${to}: line starts at ${pointLabel(path[0])}, not at the player ${pointLabel(origin)}`,
          at: path[0], to: origin, meta: { from, to },
        })
      }
      const walked = walkPolyline(origin, path.slice(1))
      const resolved = nearbyCityStop(walked.at)
      if (walked.stalled || walked.remaining > arrivedWithin || resolved !== to) {
        addFinding(report, {
          robot: report.robot, kind: 'gps-dead-end',
          detail: `${from} -> ${to}: following the line stops at ${pointLabel(walked.at)} (${walked.remaining.toFixed(2)} m from the line end, nearbyCityStop() says ${String(resolved)})${walked.stalled ? ', blocked on the way' : ''}`,
          at: walked.at, to: pin, meta: { from, to, resolved: String(resolved) },
        })
        continue
      }
      // The line must still land in the stop: a hop the tip refused leaves the
      // player short of the pill and the walk reads as a failure to arrive.
      if (Math.hypot(walked.at.x - goal.x, walked.at.z - goal.z) > arrivedWithin && nearbyCityStop(walked.at) !== to) {
        addFinding(report, {
          robot: report.robot, kind: 'gps-short-goal',
          detail: `${from} -> ${to}: line ends ${Math.hypot(walked.at.x - goal.x, walked.at.z - goal.z).toFixed(2)} m from the stop`,
          at: walked.at, to: goal, meta: { from, to },
        })
      }
    }
  }
  clearCityGpsRouteCache()
}

/**
 * The safari island is open country without doorways and many times the city, so
 * it is swept on a 4 m grid: from the end of its bridge, one walking step at a
 * time. Its road, habitats and huts must be reached, and no patch larger than a
 * clearing may be cut off (a ledge or a rock in the lake may be).
 */
export function sweepSafari(report: RobotReport) {
  const grid = 4
  const step = 0.25
  const cells = new Map<number, Point>()
  const key = (ix: number, iz: number) => ix * 1000 + iz
  const { x0, x1, z0, z1 } = safariIsland
  const wide = Math.floor((x1 - 2 - x0) / grid)
  const deep = Math.floor((z1 - z0) / grid)
  for (let ix = 0; ix <= wide; ix++) {
    for (let iz = 0; iz <= deep; iz++) {
      const at = { x: x0 + ix * grid, z: z0 + iz * grid }
      const settled = { ...at }
      settleOnLand(settled)
      if (Math.hypot(settled.x - at.x, settled.z - at.z) < 0.01) cells.set(key(ix, iz), at)
    }
  }
  const walk = (from: Point, to: Point) => {
    let at = { ...from }
    for (let i = 0; i < 40; i++) {
      const left = Math.hypot(to.x - at.x, to.z - at.z)
      if (left < 0.4) return true
      const k = Math.min(1, step / left)
      at = stepFrom(at, at.x + (to.x - at.x) * k, at.z + (to.z - at.z) * k, true)
    }
    return false
  }
  const mouth = { x: safariGateX - 5, z: safariMiddleZ }
  const reached = new Set<number>()
  const queue: number[] = []
  for (const [id, cell] of cells) if (Math.hypot(cell.x - mouth.x, cell.z - mouth.z) < 5 && walk(mouth, cell)) { reached.add(id); queue.push(id) }
  for (let head = 0; head < queue.length; head++) {
    const here = cells.get(queue[head])!
    for (const [dx, dz] of gridDirs) {
      const next = queue[head] + key(dx, dz)
      const cell = cells.get(next)
      if (!cell || reached.has(next) || !walk(here, cell)) continue
      reached.add(next)
      queue.push(next)
    }
  }
  report.trials += cells.size
  const near = (at: Point) => {
    const ix = Math.round((at.x - x0) / grid)
    const iz = Math.round((at.z - z0) / grid)
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (reached.has(key(ix + a, iz + b))) return true
    return false
  }
  // The middle of the lake is water.
  const places = [...habitats.filter(({ id }) => id !== 'ho').map(({ id, x, z }) => ({ name: id as string, x, z })), ...safariLand().road.filter((_, i) => i % 6 === 0).map(({ x, z }) => ({ name: 'road', x, z }))]
  for (const place of places) {
    if (near(place)) continue
    addFinding(report, { robot: report.robot, kind: 'unreachable-ground', detail: `safari ${place.name} ${pointLabel(place)} cannot be walked to from the bridge`, at: place, meta: { place: place.name } })
  }
  const seen = new Set<number>(reached)
  let largest = 0
  for (const [id, cell] of cells) {
    if (seen.has(id)) continue
    seen.add(id)
    const patch = [id]
    for (let head = 0; head < patch.length; head++) {
      for (const [dx, dz] of gridDirs) {
        const next = patch[head] + key(dx, dz)
        if (cells.has(next) && !seen.has(next)) { seen.add(next); patch.push(next) }
      }
    }
    largest = Math.max(largest, patch.length)
    if (patch.length > 20) addFinding(report, { robot: report.robot, kind: 'unreachable-ground', detail: `safari: ${patch.length * grid * grid} m2 at ${pointLabel(cell)} is cut off`, at: cell, meta: { cells: patch.length } })
  }
  return { cells: cells.size, reached: reached.size, largest }
}

const gridDirs = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const

/**
 * Can the walker get from one standable grid cell to the neighbour? Steps are
 * 0.2 m, like the collision steps advanceWalkRoute takes, so the walker can
 * thread the 0.36 m doorway strips that a straight 1 m hop would cross.
 */
export function canWalkBetween(a: Point, b: Point, subStep = 0.2): boolean {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const distance = Math.hypot(dx, dz)
  if (distance < 1e-9) return true
  const count = Math.max(1, Math.ceil(distance / subStep))
  const per = distance / count
  const at = { x: a.x, z: a.z }
  for (let i = 1; i <= count; i++) {
    const fromX = at.x
    const fromZ = at.z
    at.x = a.x + (dx * i) / count
    at.z = a.z + (dz * i) / count
    constrain(at, true)
    if (Math.hypot(at.x - fromX, at.z - fromZ) < per * 0.2) return false
  }
  return Math.hypot(at.x - b.x, at.z - b.z) <= 0.2
}

export type ConnectivitySweep = {
  gridStep: number
  standable: number
  reachable: number
  unreachable: Array<{ point: Point; count: number; box: Rect }>
}

/** Every standable cell of the grid, and whether startOutside can reach it. */
export function sweepConnectivity(report: RobotReport, gridStep = 1, offsetX = 0, offsetZ = 0): ConnectivitySweep {
  let minX = Infinity
  let maxX = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  for (const rect of regions.open) {
    // The safari island has a sweep of its own.
    if (rect.x0 < minX) minX = Math.max(rect.x0, safariGateX)
    if (rect.x1 > maxX) maxX = rect.x1
    if (rect.z0 < minZ) minZ = rect.z0
    if (rect.z1 > maxZ) maxZ = rect.z1
  }
  const cells = new Map<string, { ix: number; iz: number; x: number; z: number }>()
  const key = (ix: number, iz: number) => `${ix},${iz}`
  for (let ix = Math.ceil((minX - offsetX) / gridStep); ix * gridStep + offsetX <= maxX; ix++) {
    const x = ix * gridStep + offsetX
    for (let iz = Math.ceil((minZ - offsetZ) / gridStep); iz * gridStep + offsetZ <= maxZ; iz++) {
      const z = iz * gridStep + offsetZ
      if (isStandable({ x, z })) cells.set(key(ix, iz), { ix, iz, x, z })
    }
  }
  let seed = ''
  let seedDistance = Infinity
  for (const [cellKey, cell] of cells) {
    const distance = Math.hypot(cell.x - startOutside.x, cell.z - startOutside.z)
    if (distance < seedDistance) { seedDistance = distance; seed = cellKey }
  }
  const reached = new Set<string>()
  if (seed) {
    reached.add(seed)
    const queue: string[] = [seed]
    let head = 0
    while (head < queue.length) {
      const current = cells.get(queue[head++])!
      for (const [dx, dz] of gridDirs) {
        const neighbourKey = key(current.ix + dx, current.iz + dz)
        if (reached.has(neighbourKey)) continue
        const neighbour = cells.get(neighbourKey)
        if (!neighbour) continue
        if (!canWalkBetween(current, neighbour)) continue
        reached.add(neighbourKey)
        queue.push(neighbourKey)
      }
    }
  }
  const stranded = new Map<string, { ix: number; iz: number; x: number; z: number }>()
  for (const [cellKey, cell] of cells) if (!reached.has(cellKey)) stranded.set(cellKey, cell)
  const seen = new Set<string>()
  const clusters: ConnectivitySweep['unreachable'] = []
  for (const [cellKey] of stranded) {
    if (seen.has(cellKey)) continue
    const stack = [cellKey]
    seen.add(cellKey)
    let count = 0
    let sample: Point = { x: 0, z: 0 }
    const box: Rect = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }
    while (stack.length > 0) {
      const currentKey = stack.pop()!
      const cell = stranded.get(currentKey)!
      if (count === 0) sample = { x: cell.x, z: cell.z }
      count++
      if (cell.x < box.x0) box.x0 = cell.x
      if (cell.x > box.x1) box.x1 = cell.x
      if (cell.z < box.z0) box.z0 = cell.z
      if (cell.z > box.z1) box.z1 = cell.z
      for (const [dx, dz] of gridDirs) {
        const neighbourKey = key(cell.ix + dx, cell.iz + dz)
        if (stranded.has(neighbourKey) && !seen.has(neighbourKey)) {
          seen.add(neighbourKey)
          stack.push(neighbourKey)
        }
      }
    }
    clusters.push({ point: sample, count, box })
  }
  clusters.sort((a, b) => b.count - a.count)
  report.trials += cells.size
  for (const cluster of clusters.slice(0, 20)) {
    addFinding(report, {
      robot: report.robot, kind: 'unreachable-ground',
      detail: `${cluster.count} standable cell${cluster.count === 1 ? '' : 's'} at ${pointLabel(cluster.point)} (x ${cluster.box.x0.toFixed(1)}..${cluster.box.x1.toFixed(1)}, z ${cluster.box.z0.toFixed(1)}..${cluster.box.z1.toFixed(1)}) cannot be walked to from startOutside`,
      at: cluster.point, meta: { cells: cluster.count, gridStep },
    })
  }
  return { gridStep, standable: cells.size, reachable: reached.size, unreachable: clusters }
}

/** A point from which none of the eight directions moves the player. */
export function isWedged(point: Point): boolean {
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4
    const next = constrain({ x: point.x + Math.cos(angle) * walkStep, z: point.z + Math.sin(angle) * walkStep }, true)
    if (Math.hypot(next.x - point.x, next.z - point.z) >= 0.04) return false
  }
  return true
}

function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Roams from many anchors with the game's own direct walk (one constrained
 * step, plus the axis slide the render loop falls back to), looking for a spot
 * the player cannot move out of.
 */
export function sweepRoam(report: RobotReport, stepsPerAnchor = 600, seed = 20240517): void {
  const random = seededRandom(seed)
  const anchors: Point[] = [
    ...cityStopIds.map((id) => standAt(stopPin(id))),
    ...cityEnterables.map((entry) => ({
      x: (entry.interior.x0 + entry.interior.x1) / 2,
      z: (entry.interior.z0 + entry.interior.z1) / 2,
    })),
    startOutside,
  ]
  for (let a = 0; a < anchors.length; a++) {
    const at = { x: anchors[a].x, z: anchors[a].z }
    let heading = random() * Math.PI * 2
    let lastX = at.x
    let lastZ = at.z
    for (let step = 1; step <= stepsPerAnchor; step++) {
      report.trials++
      if (isWedged(at)) {
        addFinding(report, {
          robot: report.robot, kind: 'wedged',
          detail: `roam ${a} step ${step}: no direction moves the player at ${pointLabel(at)}`,
          at: { x: at.x, z: at.z }, meta: { anchor: a, step },
        })
        break
      }
      // Fire-and-forget wander: long holds in one direction, turns on a wall.
      if (step % 17 === 0) heading += (random() - 0.5) * 1.9
      const dx = Math.cos(heading)
      const dz = Math.sin(heading)
      const next = constrain({ x: at.x + dx * walkStep, z: at.z + dz * walkStep }, true)
      let best = next
      if (Math.hypot(next.x - at.x, next.z - at.z) < walkStep * 0.15) {
        const slideX = constrain({ x: at.x + dx * walkStep, z: at.z }, true)
        const slideZ = constrain({ x: at.x, z: at.z + dz * walkStep }, true)
        const movedX = Math.hypot(slideX.x - at.x, slideX.z - at.z)
        const movedZ = Math.hypot(slideZ.x - at.x, slideZ.z - at.z)
        if (Math.max(movedX, movedZ) > Math.hypot(next.x - at.x, next.z - at.z)) {
          best = movedX >= movedZ ? slideX : slideZ
        }
      }
      const moved = Math.hypot(best.x - at.x, best.z - at.z)
      at.x = best.x
      at.z = best.z
      if (moved < walkStep * 0.15) heading = random() * Math.PI * 2
      if (step % 80 === 0) {
        if (Math.hypot(at.x - lastX, at.z - lastZ) < walkStep * 2 && isWedged(at)) {
          addFinding(report, {
            robot: report.robot, kind: 'roam-cornered',
            detail: `roam ${a}: pinned at ${pointLabel(at)} for 8 s with no way out`,
            at: { x: at.x, z: at.z }, meta: { anchor: a, step },
          })
          break
        }
        lastX = at.x
        lastZ = at.z
      }
    }
  }
}

export type WalkReport = RobotReport & { phases: Array<{ name: string; ms: number; trials: number }> }

/** The whole walking sweep. */
export function runWalkRobot(): WalkReport {
  const started = Date.now()
  const report: WalkReport = { ...createReport('walk'), phases: [] }
  const phase = (name: string, run: () => void) => {
    const before = Date.now()
    const trialsBefore = report.trials
    run()
    report.phases.push({ name, ms: Date.now() - before, trials: report.trials - trialsBefore })
  }
  phase('stop-zones', () => sweepStopZones(report))
  phase('stop-arrivals', () => sweepStopArrivals(report))
  phase('interiors', () => sweepInteriors(report))
  phase('gps-routes', () => sweepGpsRoutes(report))
  phase('connectivity', () => {
    sweepConnectivity(report, 1, 0, 0)
    sweepConnectivity(report, 1, 0.5, 0.5)
  })
  phase('safari', () => { sweepSafari(report) })
  phase('roam', () => sweepRoam(report))
  report.elapsedMs = Date.now() - started
  return report
}
