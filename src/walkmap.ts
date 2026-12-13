// Pure walking rules for the lobby: where the player may stand, what blocks them, and how far the camera may back off.
import { stadiumBack, stadiumShoulderZ, stadiumSideStart, stadiumDoorHalf, stadiumFoyerLimit, stadiumFront, stadiumHalfWidth, stadiumWallHalfDepth, stadiumWalls } from './stadiumLayout'
import { sceneOrigin as juiceOrigin, walking as juiceWalking } from './assets/club/juice-stand.json'

export type Rect = { x0: number; x1: number; z0: number; z1: number }
export type Point = { x: number; z: number }

const around = (x: number, z: number, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })

export const playerRadius = 0.3
export const walkSpeed = 2.85
export const cameraMargin = 0.25
export const gateZ = 7.04
export const singlesGate = { x: 0, z: gateZ + 0.48 }
export const wallZ = stadiumFront
export const doorHalf = stadiumDoorHalf
export const startInside: Point = { x: 0, z: 10.3 }
export const startOutside: Point = { x: 0, z: 32 }
export const roofHeight = 3.65
export const plaza = { x0: -19, x1: 19, z0: 19.5, z1: 39.5 }
export const roof: Rect = { x0: -2.15, x1: 2.15, z0: wallZ, z1: 22.8 }
export const shelter: Rect = { x0: 8.35, x1: 11.7, z0: 22.65, z1: 24.45 }

// The front corners reach the chamfered walls; the long aisles stay outside the straight sides.
const foyer: Rect = { x0: -8.2, x1: 8.2, z0: gateZ + 0.45, z1: 18.7 }
const passage: Rect = { x0: -1, x1: 1, z0: 18.6, z1: 19.95 }
const forecourt: Rect = { x0: plaza.x0 + 0.65, x1: plaza.x1 - 0.65, z0: wallZ + stadiumWallHalfDepth + playerRadius, z1: plaza.z1 - 0.65 }
const sideClearance = stadiumHalfWidth + stadiumWallHalfDepth + playerRadius + 0.05
export const aisleEndZ = stadiumBack - 0.75
export const sideAisles: Rect[] = [
  { x0: forecourt.x0, x1: -sideClearance, z0: aisleEndZ + 0.5, z1: 21.45 },
  { x0: sideClearance, x1: forecourt.x1, z0: aisleEndZ + 0.5, z1: 21.45 },
]
const corners: Rect[] = [
  { x0: -sideClearance, x1: -5, z0: stadiumShoulderZ, z1: 21.45 },
  { x0: 5, x1: sideClearance, z0: stadiumShoulderZ, z1: 21.45 },
]
const cornerLimit = (x: number) => Math.max(stadiumShoulderZ,
  stadiumFoyerLimit(x, -(stadiumWallHalfDepth + playerRadius + 0.05)))
export const balconyOffset = plaza.x1 - 17
export const coastalBalcony: Rect = { x0: forecourt.x1 - 0.1, x1: 21.35 + balconyOffset, z0: 27.6, z1: 34.4 }
export const coastalLookout: Point = { x: 19.6 + balconyOffset, z: 31.0 }
export const festivalZ = 30.2
export const festivalWalk: Rect = { x0: -25.2, x1: -18.1, z0: festivalZ - 1.3, z1: festivalZ + 1.3 }
export const festivalPier: Rect = { x0: -30.75, x1: -25.1, z0: 25.45, z1: 34.95 }
export const fishingSpot: Point = { x: -29.45, z: festivalZ }
export const festivalProps = [
  around(-18, 28.62, 0.28, 0.225), around(-18, 31.78, 0.28, 0.225),
  around(-30.28, 26.8, 0.32, 0.30), around(-29.35, 27.61, 0.29, 0.38),
  around(-27.1, 33.315, 1.05, 0.615),
]
const craneFootprint = around(-29.8, 33.4, 0.8, 0.54)
export function setFestivalCrane(unlocked: boolean) {
  const index = solids.open.indexOf(craneFootprint)
  if (unlocked && index < 0) solids.open.push(craneFootprint)
  if (!unlocked && index >= 0) solids.open.splice(index, 1)
}
export const nearFishingSpot = ({ x, z }: Point) => Math.hypot(x - fishingSpot.x, z - fishingSpot.z) < 1.25
export const shipMooring = { x: 32.6, z: 31 }
export const shipGangway: Rect = { x0: 22.9, x1: 27.9, z0: 29.8, z1: 32.2 }
export const shipEntry: Point = { x: shipMooring.x, z: shipMooring.z + 3.4 }
export const shipNet = around(shipMooring.x, shipMooring.z, 3.11, 0.1)
export const shipDeck: Rect = { x0: 27.7, x1: 37.5, z0: 22, z1: 40 }
export const onShipDeck = ({ x, z }: Point) => x >= shipDeck.x0 && x <= shipDeck.x1 && z >= shipDeck.z0 && z <= shipDeck.z1
export const shipDeckY = 1.36
export const mooredShipHeightScale = 1.22
export const gangwayStartX = coastalBalcony.x1
export const gangwayEndX = shipMooring.x - 5.4
export const dockSurfaceY = 0.062
export const gangwaySlope = (shipDeckY - dockSurfaceY) / (gangwayEndX - gangwayStartX)

export function walkSurfaceY(x: number, z: number) {
  if (x >= shipDeck.x0 && x <= shipDeck.x1 && z >= shipDeck.z0 && z <= shipDeck.z1) return shipDeckY
  if (x >= shipGangway.x0 && x <= shipGangway.x1 && z >= shipGangway.z0 && z <= shipGangway.z1) {
    return Math.min(shipDeckY, dockSurfaceY + Math.max(0, x - gangwayStartX) * gangwaySlope)
  }
  if (x >= coastalBalcony.x0 && x <= coastalBalcony.x1 && z >= coastalBalcony.z0 && z <= coastalBalcony.z1) return dockSurfaceY
  if ((x >= festivalWalk.x0 && x <= festivalWalk.x1 && z >= festivalWalk.z0 && z <= festivalWalk.z1) ||
    (x >= festivalPier.x0 && x <= festivalPier.x1 && z >= festivalPier.z0 && z <= festivalPier.z1)) return dockSurfaceY
  return 0
}

export const regions = { closed: [foyer], open: [foyer, passage, forecourt, ...sideAisles, ...corners, festivalWalk, festivalPier, coastalBalcony, shipGangway, shipDeck] }

const [juiceX, , juiceZ] = juiceOrigin
export const stalls = {
  juice: {
    x: juiceX, z: juiceWalking.approachZ, counterZ: juiceZ,
    bounds: around(juiceX, juiceZ, juiceWalking.obstacleHalfWidth, juiceWalking.obstacleHalfDepth),
  },
  strings: { x: 3.33, z: 23.1, counterZ: 21.82, bounds: around(3.33, 21.82, 1.15, 0.57) },
} satisfies Record<string, Point & { counterZ: number; bounds: Rect }>
export type Stall = keyof typeof stalls
export const clubStops = {
  records: { x: -7.75, z: 23.65, bounds: around(-7.75, 22.6, 0.87, 0.28) },
  replay: { x: 10.08, z: 24.25, bounds: around(10.08, 22.05, 1.18, 0.3) },
}
export type ClubStop = keyof typeof clubStops
export type CourtyardStop = Stall | ClubStop
export const courtyardStops = { ...stalls, ...clubStops }
export const courtyardStopIds = Object.keys(courtyardStops) as CourtyardStop[]
const lampSpots = [{ x: -5.65, z: 29.1 }, { x: 5.65, z: 29.1 }, { x: -14.8, z: 34 }, { x: 14.8, z: 34 }]

export const scenery = {
  columns: [around(-3.2, 13.6, 0.26, 0.26), around(3.2, 13.6, 0.26, 0.26)],
  benches: [around(-5.8, 12.4, 1.1, 0.3), around(5.8, 12.4, 1.1, 0.3), around(-7.85, 28.1, 1.1, 0.29), around(7.85, 28.1, 1.1, 0.29), around(10.08, 23.05, 1.1, 0.29)],
  chairs: [-1, 1].flatMap((side) => [15.5, 16.5].map((z) => around(side * 6.9, z, 0.25, 0.25))),
  leaves: [around(-1.28, 18.5, 0.06, 0.65), around(1.28, 18.5, 0.06, 0.65)],
  posts: [-1, 1].map((side) => around(side * (roof.x1 - 0.35), roof.z1 - 0.23, 0.16, 0.16)),
  shelterPosts: [shelter.x0 + 0.2, shelter.x1 - 0.2].flatMap((x) =>
    [shelter.z0 + 0.2, shelter.z1 - 0.2].map((z) => around(x, z, 0.12, 0.12))),
  lamps: lampSpots.map(({ x, z }) => around(x, z, 0.18, 0.18)),
  planters: [around(-8.85, 25.25, 0.87, 1.14), around(8.7, 27.0, 1.12, 0.66)],
  flowerBeds: [around(-3.65, 31.25, 1.13, 1.34), around(3.61, 31, 1.09, 1.37),
    around(-5.1, 27.65, 0.94, 0.48), around(5.5, 27.64, 0.94, 0.53)],
  bike: around(-14.6, 25.65, 1.02, 0.69),
  trees: [
    { kind: 'round', x: -8.85, z: 25.25, size: 1.18 },
    { kind: 'round', x: -11.1, z: 31.8, size: 0.9 },
    { kind: 'conifer', x: -16.7, z: 28.1, size: 1 },
    { kind: 'conifer', x: -16.2, z: 23.1, size: 0.9 },
    { kind: 'slender', x: -17.1, z: 32.3, size: 1.29 },
    // Keep the two decorative background trees last.
    { kind: 'round', x: -16.5, z: 40.4, size: 2.6 }, { kind: 'round', x: 16.8, z: 40.4, size: 2.4 },
  ] as { kind: 'round' | 'conifer' | 'slender'; x: number; z: number; size: number }[],
}
// Tree trunks in the forecourt (the background ring behind the wall is decoration only).
const trunks = scenery.trees.slice(0, -2).map(({ x, z }) => around(x, z, 0.22, 0.22))

const structuralPosts = [...scenery.columns, ...scenery.posts, ...scenery.shelterPosts]

// Seaside terrace badminton court on the plaza's ocean side: the painted surface is walkable,
// everything else (net, hedges, lanterns, carts, sign, racket stand) is solid.
export const terrace = {
  court: around(0, 36.3, 5.09, 2.32),
  net: around(0, 36.3, 0.08, 2.45),
  hedges: [around(-3.65, 33.55, 1.75, 0.18), around(3.65, 33.55, 1.75, 0.18)],
  lanterns: [around(-5.75, 33.55, 0.26, 0.26), around(5.75, 33.55, 0.26, 0.26)],
  carts: [around(8.4, 35.2, 1.2, 0.6), around(-9.0, 35.6, 1.2, 0.6)],
  sign: around(6.25, 32.85, 0.32, 0.22),
  rackets: around(2.4, 33.2, 0.55, 0.12),
  stools: [around(7.8, 34.0, 0.22, 0.22), around(9.0, 34.0, 0.22, 0.22), around(-9.6, 34.4, 0.22, 0.22), around(-8.4, 34.4, 0.22, 0.22)],
  juiceSign: around(-7.4, 34.3, 0.2, 0.2),
}

export const solids = {
  closed: [],
  open: [...structuralPosts, ...scenery.benches, ...scenery.chairs, ...scenery.leaves,
    ...scenery.lamps, ...scenery.planters, ...scenery.flowerBeds, scenery.bike,
    terrace.net, ...terrace.hedges, ...terrace.lanterns, ...terrace.carts, terrace.sign, terrace.rackets,
    ...terrace.stools, terrace.juiceSign,
    ...Object.values(courtyardStops).map(({ bounds }) => bounds), ...trunks, ...festivalProps, shipNet],
}

// The arena walls are clipped in their local coordinates, including both pairs of chamfers.
// Keep the follow camera in front of nearby crowns while the walker can pass under them.
const crownHalf = { round: 1.10, conifer: 0.90, slender: 0.62 }
const cameraTrees = scenery.trees.slice(0, -2).map(({ kind, size, x, z }) =>
  around(x, z, crownHalf[kind] * size, crownHalf[kind] * size))
const wallBlockers = stadiumWalls.map(({ x, z, yaw, length }) => ({
  x, z, sin: Math.sin(yaw), cos: Math.cos(yaw),
  bounds: around(0, 0, length / 2 + 0.06, stadiumWallHalfDepth),
}))
export const blockers = {
  closed: [around(0, wallZ, doorHalf, stadiumWallHalfDepth)],
  open: [
    { x0: plaza.x0, x1: plaza.x0 + 0.36, z0: aisleEndZ, z1: festivalWalk.z0 },
    { x0: plaza.x0, x1: plaza.x0 + 0.36, z0: festivalWalk.z1, z1: plaza.z1 },
    { x0: plaza.x1 - 0.36, x1: plaza.x1, z0: aisleEndZ, z1: 27.4 },
    { x0: plaza.x1 - 0.36, x1: plaza.x1, z0: 34.6, z1: plaza.z1 },
    { x0: 21.64 + balconyOffset, x1: 22 + balconyOffset, z0: 27.2, z1: 29.45 },
    { x0: 21.64 + balconyOffset, x1: 22 + balconyOffset, z0: 32.55, z1: 34.8 },
    { x0: plaza.x1 - 0.36, x1: 22 + balconyOffset, z0: 27.1, z1: 27.45 },
    { x0: plaza.x1 - 0.36, x1: 22 + balconyOffset, z0: 34.55, z1: 34.9 },
    { x0: plaza.x0, x1: -stadiumHalfWidth, z0: aisleEndZ - 0.1, z1: aisleEndZ + 0.1 },
    { x0: stadiumHalfWidth, x1: plaza.x1, z0: aisleEndZ - 0.1, z1: aisleEndZ + 0.1 },
    { x0: -stadiumHalfWidth - 0.2, x1: -stadiumHalfWidth, z0: aisleEndZ, z1: stadiumSideStart },
    { x0: stadiumHalfWidth, x1: stadiumHalfWidth + 0.2, z0: aisleEndZ, z1: stadiumSideStart },
    around(0, plaza.z1 - 0.18, plaza.x1, 0.18),
    ...structuralPosts, ...cameraTrees, ...festivalProps, ...Object.values(courtyardStops).map(({ bounds }) => bounds)],
}
// An invisible pane in the doorway: with the player inside, the camera must not drift out through the door and stare at the lintel.
export const doorPane: Rect = { x0: -doorHalf, x1: doorHalf, z0: wallZ - 0.15, z1: wallZ + 0.15 }

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

function toRegion(point: Point, list: Rect[]) {
  let bestX = point.x
  let bestZ = point.z
  let distance = Infinity
  for (const rect of list) {
    const x = clamp(point.x, rect.x0, rect.x1)
    let z = clamp(point.z, rect.z0, rect.z1)
    if (rect === foyer) z = Math.min(z, stadiumFoyerLimit(x, stadiumWallHalfDepth + playerRadius))
    if (corners.includes(rect)) z = Math.max(z, cornerLimit(x))
    const d = (x - point.x) ** 2 + (z - point.z) ** 2
    if (d < distance) {
      distance = d
      bestX = x
      bestZ = z
    }
  }
  point.x = bestX
  point.z = bestZ
}

function pushOut(point: Point, rect: Rect) {
  const x0 = rect.x0 - playerRadius
  const x1 = rect.x1 + playerRadius
  const z0 = rect.z0 - playerRadius
  const z1 = rect.z1 + playerRadius
  if (point.x <= x0 || point.x >= x1 || point.z <= z0 || point.z >= z1) return
  const out = [[point.x - x0, 0], [x1 - point.x, 1], [point.z - z0, 2], [z1 - point.z, 3]].sort((a, b) => a[0] - b[0])[0][1]
  if (out === 0) point.x = x0
  else if (out === 1) point.x = x1
  else if (out === 2) point.z = z0
  else point.z = z1
}

// Keeps a position inside the walkable area and out of every obstacle; sliding along edges falls out of the projection.
export function constrain(point: Point, open: boolean) {
  const key = open ? 'open' : 'closed'
  for (let pass = 0; pass < 3; pass++) {
    toRegion(point, regions[key])
    for (const rect of solids[key]) pushOut(point, rect)
  }
  toRegion(point, regions[key])
  return point
}

const courtyardEntry = { x: 0, z: forecourt.z0 + 0.03 }
const foyerEntry = { x: 0, z: 18.65 }

// Shortest visible path around the expanded obstacle corners within either walkable rectangle.
function avoidSolids(from: Point, to: Point, rect: Rect): Point[] {
  const padding = playerRadius + 0.035
  const obstacles = solids.open.filter((b) => b.z1 + padding >= rect.z0 && b.z0 - padding <= rect.z1)
  const clear = (a: Point, b: Point) => obstacles.every((obstacle) =>
    !segmentHits(a, { x: b.x - a.x, z: b.z - a.z }, obstacle, playerRadius - 0.001))
  if (clear(from, to)) return [to]

  const nodes = [from, to]
  for (const b of obstacles) {
    for (const x of [b.x0 - padding, b.x1 + padding]) {
      for (const z of [b.z0 - padding, b.z1 + padding]) {
        if (x < rect.x0 || x > rect.x1 || z < rect.z0 || z > rect.z1) continue
        const point = constrain({ x, z }, true)
        if (point.x === x && point.z === z) nodes.push(point)
      }
    }
  }
  const distances = nodes.map(() => Infinity)
  distances[0] = 0
  const previous = nodes.map(() => 0)
  const visited = new Set<number>()
  while (visited.size < nodes.length) {
    let current = -1
    let best = Infinity
    distances.forEach((distance, i) => {
      if (distance < best && !visited.has(i)) {
        current = i
        best = distance
      }
    })
    if (current < 0) return []
    if (current === 1) break
    visited.add(current)
    nodes.forEach((node, i) => {
      if (visited.has(i)) return
      const a = nodes[current]
      const distance = best + Math.hypot(node.x - a.x, node.z - a.z)
      if (distance >= distances[i] || !clear(a, node)) return
      distances[i] = distance
      previous[i] = current
    })
  }
  const path = [to]
  for (let index = previous[1]; index !== 0; index = previous[index]) path.unshift(nodes[index])
  return path
}

export function route(from: Point, to: Point, open: boolean): Point[] {
  if (!open) return [to]
  const onBoardingSide = (point: Point) => point.x > coastalBalcony.x1
  const leavesDock = onBoardingSide(to)
  const reachesDock = onBoardingSide(from)
  if (leavesDock || reachesDock) {
    const fromDeck = onShipDeck(from)
    const toDeck = onShipDeck(to)
    if (fromDeck && toDeck) return avoidSolids(from, to, shipDeck)
    if (leavesDock && reachesDock && !fromDeck && !toDeck) return [to]
    const pier: Point = { x: coastalBalcony.x1, z: shipMooring.z }
    const boarding: Point = { x: shipDeck.x0, z: shipMooring.z }
    const offShip = fromDeck ? avoidSolids(from, boarding, shipDeck) : [boarding]
    const ontoShip = toDeck ? avoidSolids(boarding, to, shipDeck) : [to]
    if (leavesDock && reachesDock) return [...offShip, ...ontoShip]
    const shore = route(reachesDock ? pier : from, leavesDock ? pier : to, open)
    if (!shore.length) return []
    return leavesDock ? [...shore, boarding, ...ontoShip] : [...offShip, pier, ...shore]
  }
  const onBalcony = (point: Point) => point.x > forecourt.x1 && point.z >= coastalBalcony.z0 && point.z <= coastalBalcony.z1
  const startBalcony = onBalcony(from)
  const endBalcony = onBalcony(to)
  if (startBalcony || endBalcony) {
    if (startBalcony && endBalcony) return [to]
    const portal: Point = { x: forecourt.x1 - 0.35, z: clamp(endBalcony ? to.z : from.z, coastalBalcony.z0 + 0.5, coastalBalcony.z1 - 0.5) }
    const innerStart = startBalcony ? portal : from
    const innerEnd = endBalcony ? portal : to
    const through = route(innerStart, innerEnd, open)
    if (!through.length) return []
    return [...(startBalcony ? [portal] : []), ...through, ...(endBalcony ? [to] : [])]
  }
  const startFestival = from.x < forecourt.x0 && from.z >= festivalPier.z0 && from.z <= festivalPier.z1
  const endFestival = to.x < forecourt.x0 && to.z >= festivalPier.z0 && to.z <= festivalPier.z1
  if (startFestival || endFestival) {
    const shore = { x: forecourt.x0 + 0.4, z: festivalZ }
    const approach = { x: -15.3, z: festivalZ }
    const pier = { x: -25.4, z: festivalZ }
    const pierRoute = (point: Point) => point.x < festivalPier.x1 ? avoidSolids(pier, point, festivalPier) : [point]
    if (startFestival && endFestival) {
      if (from.x < festivalPier.x1 && to.x < festivalPier.x1) return avoidSolids(from, to, festivalPier)
      return [...(from.x < festivalPier.x1 ? avoidSolids(from, pier, festivalPier) : []), ...pierRoute(to)]
    }
    if (startFestival) return [...(from.x < festivalPier.x1 ? avoidSolids(from, pier, festivalPier) : []), shore, approach, ...route(approach, to, open)]
    return [...route(from, approach, open), shore, ...(to.x < festivalPier.x1 ? [pier] : []), ...pierRoute(to)]
  }
  const sideAisle = (point: Point) => point.z < forecourt.z0 && sideAisles.find((r) => point.x >= r.x0 && point.x <= r.x1)
  const startSide = sideAisle(from)
  const endSide = sideAisle(to)
  const inCorner = (point: Point) => point.z < forecourt.z0 && corners.some((r) =>
    point.x >= r.x0 && point.x <= r.x1 && point.z >= cornerLimit(point.x)
      && Math.abs(point.x) < sideClearance)
  const startCorner = inCorner(from)
  const endCorner = inCorner(to)
  if (startCorner || endCorner) {
    if (startCorner && endSide && Math.sign(from.x) === Math.sign(to.x)) {
      const join = { x: Math.sign(from.x) * sideClearance, z: from.z }
      const through = avoidSolids(join, to, endSide)
      return through.length ? [join, ...through] : []
    }
    if (endCorner && startSide && Math.sign(from.x) === Math.sign(to.x)) {
      const join = { x: Math.sign(to.x) * sideClearance, z: to.z }
      const through = avoidSolids(from, join, startSide)
      return through.length ? [...through, to] : []
    }
    const exit = startCorner ? { x: from.x, z: 20.05 } : from
    const entry = endCorner ? { x: to.x, z: 20.05 } : to
    const through = route(exit, entry, open)
    if (!through.length) return []
    return [...(startCorner ? [exit] : []), ...through, ...(endCorner ? [to] : [])]
  }
  if (startSide || endSide) {
    if (startSide && startSide === endSide) return avoidSolids(from, to, startSide)
    const entry = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: 21.05 })
    const sideExit = startSide ? entry(startSide) : from
    const sideEntry = endSide ? entry(endSide) : to
    const through = route(sideExit, sideEntry, open)
    if (!through.length) return []
    return [...(startSide ? [sideExit] : []), ...through, ...(endSide ? [to] : [])]
  }
  const area = (point: Point) => point.z <= foyer.z1 ? foyer : point.z >= forecourt.z0 ? forecourt : passage
  const start = area(from)
  const end = area(to)
  if (start === end) return start === passage ? [to] : avoidSolids(from, to, start)

  const portal = (area: Rect) => area === foyer ? foyerEntry : courtyardEntry
  const departure = start === passage ? [] : avoidSolids(from, portal(start), start)
  const arrival = end === passage ? [to] : avoidSolids(portal(end), to, end)
  if ((start !== passage && !departure.length) || !arrival.length) return []
  return end === passage ? [...departure, ...arrival] : [...departure, portal(end), ...arrival]
}

export function routeToStall(from: Point, stall: Stall) {
  return route(from, stalls[stall], true)
}

export function nearbyStop(point: Point) {
  return courtyardStopIds.find((id) => {
    const { x, z, bounds } = courtyardStops[id]
    return point.z >= bounds.z1 && Math.hypot(point.x - x, point.z - z) <= 1.22
  })
}

export function nearbyStall(point: Point) {
  const stop = nearbyStop(point)
  return stop === 'juice' || stop === 'strings' ? stop : undefined
}

export function advanceWalkRoute(at: Point, walk: { waypoints: Point[]; blockedFor: number }, seconds: number, open: boolean, speedMultiplier = 1) {
  let remaining = Math.min(seconds, 1) * speedMultiplier
  let distance = 0
  let heading: number | undefined
  // Catch up on slow frames using collision steps no larger than the original 100 ms step.
  while (remaining > 0.000001 && walk.waypoints.length > 0) {
    const target = walk.waypoints[0]
    const dx = target.x - at.x
    const dz = target.z - at.z
    const left = Math.hypot(dx, dz)
    if (left <= 0.001) {
      walk.waypoints.shift()
      continue
    }
    const duration = Math.min(remaining, 0.1, left / walkSpeed)
    const step = duration * walkSpeed
    const next = constrain({ x: at.x + dx / left * step, z: at.z + dz / left * step }, open)
    const traveled = Math.hypot(next.x - at.x, next.z - at.z)
    at.x = next.x
    at.z = next.z
    distance += traveled
    heading = Math.atan2(-dx, -dz)
    remaining -= duration
    if (Math.hypot(target.x - at.x, target.z - at.z) <= 0.001) walk.waypoints.shift()
    walk.blockedFor = traveled < step * 0.25 ? walk.blockedFor + duration : 0
    if (walk.blockedFor >= 0.4) walk.waypoints.length = 0
  }
  return { distance, heading }
}

function segmentHits(from: Point, delta: Point, rect: Rect, margin: number) {
  let enter = 0
  let exit = 1
  for (const [origin, step, low, high] of [[from.x, delta.x, rect.x0, rect.x1], [from.z, delta.z, rect.z0, rect.z1]]) {
    const lo = low - margin
    const hi = high + margin
    if (Math.abs(step) < 1e-9) {
      if (origin < lo || origin > hi) return undefined
    } else {
      const a = (lo - origin) / step
      const b = (hi - origin) / step
      enter = Math.max(enter, Math.min(a, b))
      exit = Math.min(exit, Math.max(a, b))
    }
  }
  return enter < exit ? enter : undefined
}

// The player radius leaves a gap outside the camera margin at shared posts.
// Largest fraction of the segment that keeps the camera clear of obstacles.
export function clipCamera(from: Point, delta: Point, open: boolean, sealed = false) {
  let best = 1
  const list = blockers[open ? 'open' : 'closed']
  for (const { x, z, sin, cos, bounds } of wallBlockers) {
    const startX = from.x - x
    const startZ = from.z - z
    const enter = segmentHits(
      { x: cos * startX - sin * startZ, z: sin * startX + cos * startZ },
      { x: cos * delta.x - sin * delta.z, z: sin * delta.x + cos * delta.z }, bounds, cameraMargin,
    )
    if (enter !== undefined && enter > 0) best = Math.min(best, enter)
  }
  for (const rect of sealed ? [...list, doorPane] : list) {
    const enter = segmentHits(from, delta, rect, cameraMargin)
    if (enter !== undefined && enter > 0) best = Math.min(best, enter)
  }
  return best < 1 ? Math.max(0, best - 0.002) : 1
}

// Player is still in the foyer, not yet in the doorway.
export const insideFoyer = (x: number, z: number) =>
  x >= foyer.x0 && x <= foyer.x1 && z >= foyer.z0 && z <= stadiumFoyerLimit(x, 0.4)

// Highest camera height at a spot: under the canopy the camera must not climb over its roof.
export function cameraCeiling(x: number, z: number, open: boolean) {
  if (!open) return Infinity
  const under = (rect: Rect) => x > rect.x0 - 0.4 && x < rect.x1 + 0.4 && z > rect.z0 - 0.4 && z < rect.z1 + 0.4
  if (under(shelter)) return 2.55
  return under(roof) ? roofHeight - 0.4 : Infinity
}
