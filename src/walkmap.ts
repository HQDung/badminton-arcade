import { phoCashierCounter, phoKitchen, phoRoom, phoTables, phoTrash } from './phoShift.ts'
// Pure walking rules for the lobby: where the player may stand, what blocks them, and how far the camera may back off.
import { parkLayout } from './parkLayout.ts'
import {
  enterLand, groundY, landRoute, leaveLand, onSafari, safariBoomX, safariBooth, safariBridge, safariCityFoot, safariDesk, safariGateX, safariIsland, safariObstaclesAlong,
  safariLanding, safariMiddleZ, safariOpen, settleOnLand, stepOnLand,
} from './safariLand.ts'
import { stadiumBack, stadiumShoulderZ, stadiumSideStart, stadiumDoorHalf, stadiumFoyerLimit, stadiumFront, stadiumHalfWidth, stadiumWallHalfDepth, stadiumWalls } from './stadiumLayout.ts'
import juiceStand from './assets/club/juice-stand.json' with { type: 'json' }
import { concertBridge, concertSolids, concertStageAnchor, concertStageLot } from './games/tuan-tour/layout.ts'
import { casiloSite, casiloStop } from './casiloLayout.ts'
import { flightSolids, flightStop } from './flightLayout.ts'
import { circusDoor, circusFront, circusSolids, insideCircus } from './circusLayout.ts'
import { boxingDoor, boxingSolids, boxingStopBounds } from './boxingLayout.ts'
import { ARENA, BEACH_RAMP, BEACH_RAMP_EMERGE_X, SEABED_RECT, SEABED_TOP, SEA_Y, arenaDistanceAt, arenaSurfaceAt, beachRampY, pointAt, startBeaconOffset, type TrackTerrain } from './games/wheelchair-race/index.ts'
import {
  craneFootprint, onWharf, wharfBridge, wharfDeck, wharfEntry, wharfJetty, wharfMouth, wharfSolids,
} from './wharfLayout.ts'

export { fishingSpot, nearFishingSpot } from './wharfLayout.ts'
import { playerRadius, pushOut, segmentHits, shortestWay } from './cornerWalk.ts'
import { houseCeiling, insideHouse, onOtherSide, otherGround, otherRoute, otherSolids, otherStep, settleOver, toTheGate } from './otherSide.ts'
export { playerRadius }
import { farGate, gateArea, gateArrival, gateBridge, gateEntry, gateFloor, gateMouth, gateSolids, gateThrough, onGatePier, outOnGatePier } from './gateLayout.ts'

const { sceneOrigin: juiceOrigin, walking: juiceWalking } = juiceStand
export type Rect = { x0: number; x1: number; z0: number; z1: number }
export type Point = { x: number; z: number }

const around = (x: number, z: number, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })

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
// --- Khu phố Bình Minh: the city district across the footbridge on the landward (west) side. ---
// The gate is a gap in the plaza's left rail: the player leaves the club under the "KHU PHỐ" arch.
// The bridge and the city's main avenue share this centre line.
export const festivalZ = 30.2
// The opening in the plaza rail, as wide as the bridge.
export const cityGate = { x: -(plaza.x1 - 0.18), z0: festivalZ - 1.3, z1: festivalZ + 1.3 }
export const cityBridge: Rect = { x0: -36.9, x1: -16.2, z0: festivalZ - 1.3, z1: festivalZ + 1.3 }
export const cityLanding: Rect = { x0: -40.4, x1: -36.6, z0: 25.2, z1: 33.4 }
export const cityStreet: Rect = { x0: -56, x1: -37.2, z0: 24.9, z1: 33.1 }
// The oval Grand Prix arena on the former apartment land between the
// first avenue (west) and the shop street (south). The plot runs right down to the sea on its north and east
// sides, so the stadium uses that extra coastal depth: the bowl is an
// ellipse stretching from the street gate to the shoreline, with tiered
// ring stands, a dome canopy over the west tiers, floodlights and an open
// sea-facing north stand. Its main gate sits square-on to the main street
// on its south side; the grid doubles as the finish line.
// The final approach returns from the sea through the east gap.
// The race stop covers the whole yard, shoreline
// esplanade included, so stepping into the arena shows the start button.
export const cityPlayground: Rect = { x0: -68.0, x1: -36.5, z0: 33.0, z1: 77.5 }
// Shore path along the east edge of the district linking the shop street
// to the arena's south-east gate. Without this strip in the walkable
// regions the route to the race stops dead behind the cafe, because the
// plan-view path threads land no region covers.
// Degrees round the bowl (0 = east, 90 = north) left open in the rim and the
// stands: the departing ribbon, the main gate and the arriving ribbon.
export function arenaGap(deg: number): boolean {
  return (deg >= 60 && deg <= 110) || (deg >= 240 && deg <= 290) || deg <= 20 || deg >= 330
}
export const cityStadiumApproach: Rect = { x0: -38.8, x1: -36.5, z0: 32.5, z1: 55.0 }
// Its south shore runs level with the west land's.
export const cityLand: Rect = { x0: -82.0, x1: -36.4, z0: -10.0, z1: 64.0 }
// Expansion shell (P2a): additive land west and north of the original district.
export const cityWestLand: Rect = { x0: -170.0, x1: -53.9, z0: -10.0, z1: 78.0 }
export const cityNorthLand: Rect = { x0: -82.0, x1: -36.4, z0: 64.0, z1: 78.0 }
// Planner bounding rect for city legs. The east edge reaches past the bridge
// gate (x=-18.8) and its portals (x=-17.6): city trips start from in-city
// points up to x=-18, and the obstacle prefilter must see the gate furniture.
// The south edge reaches the cemetery island, which sits across the channel.
export const cityRouteLand: Rect = { x0: -182.0, x1: -16.0, z0: -102.0, z1: 78.0 }
// Reserved cemetery island: a separate land parcel south of the west land
// across a narrow sea channel, reached only by the footbridge at its north
// edge (see cemeteryLand below).
export const cemeteryIsland: Rect = { x0: -109, x1: -33, z0: -100.0, z1: -16.0 }
export const cemeteryBridge: Rect = { x0: -73.3, x1: -68.7, z0: -17.0, z1: -9.0 }
export const cemeteryBridgeRails: Rect[] = [
  around(cemeteryBridge.x0 + 0.15, -13, 0.15, 4),
  around(cemeteryBridge.x1 - 0.15, -13, 0.15, 4),
]


// Terrain surface for the Grand Prix ribbon validator (grandPrix.ts):
// land plates at y=0, the arena disc, the flat seabed sand bed and the
// stepped beach ramp on the east shore. Everywhere else the sea floor
// sits below the sand bed. Land for the waterline-crossing rule means
// ground at or above sea level (plates, arena foundation, emerged ramp).
const trackLandRects: Rect[] = [cityLand, cityNorthLand, cityWestLand, cityPlayground, cemeteryIsland]
const inRect = (x: number, z: number, r: Rect) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
const rectDistTo = (x: number, z: number, r: Rect) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))
const emergedRampRect: Rect = { x0: BEACH_RAMP.x0, x1: BEACH_RAMP_EMERGE_X, z0: BEACH_RAMP.z0, z1: BEACH_RAMP.z1 }

export function trackGroundHeight(x: number, z: number): number {
  let g = SEABED_TOP - 0.225
  if (inRect(x, z, SEABED_RECT)) g = Math.max(g, SEABED_TOP)
  if (inRect(x, z, BEACH_RAMP)) g = Math.max(g, beachRampY(x))
  for (const r of trackLandRects) if (inRect(x, z, r)) g = Math.max(g, 0)
  g = Math.max(g, arenaSurfaceAt(x, z))
  return g
}

// Northern mountain island backdrop (walkway.ts landform (-6, 121),
// width 103 x depth 62): its emerged shelf edge is land for the
// waterline-crossing rule - the dive crosses ~2.5 m east of this edge
// in the corridor behind the island, never far out in open water.
const mountainIslandRect: Rect = { x0: -57.5, x1: 45.5, z0: 90, z1: 152 }

export const trackTerrain: TrackTerrain = {
  groundHeight: trackGroundHeight,
  isWaterColumn: (x, z) => trackGroundHeight(x, z) < SEA_Y,
  distanceToLand: (x, z) => {
    let d = Math.min(...trackLandRects.map((r) => rectDistTo(x, z, r)), rectDistTo(x, z, emergedRampRect), rectDistTo(x, z, mountainIslandRect))
    d = Math.min(d, arenaDistanceAt(x, z))
    return d
  },
}
// The lake on lot 6 (non-walkable water) and the small pier deck (walkable, extends west over water).
export const parkLake: Rect = { x0: -86.9, x1: -76.3, z0: 35.6, z1: 46.6 }
export const pierDeck: Rect = { x0: -178.0, x1: -170.0, z0: 38.0, z1: 44.0 }
export const pierRails: Rect[] = [
  { x0: -178.0, x1: -170.0, z0: 37.6, z1: 38.0 },
  { x0: -178.0, x1: -170.0, z0: 44.0, z1: 44.4 },
]
// Three homes in a row on their lot across the lane from the circus, facing the avenue.
export const cityHomesLot: Rect = { x0: -136.4, x1: -108.4, z0: 33.2, z1: 49.8 }
export const houseSolids: Rect[] = [around(-112.6, 43, 3, 2.5), around(-119.8, 43, 3, 2.5), around(-127, 43, 3, 2.5)]
// The lighthouse on its rocks, by the beach.
export const cityLighthouse: Point = { x: -156, z: 64 }
export const cityLighthouseSolid: Rect = around(cityLighthouse.x, cityLighthouse.z, 4, 6.4)
// Nghĩa trang Bình Minh: a walled Vietnamese burial island, read on one axis
// from the three-arch gate, round a lotus pond, to the ancestral house. Tiled
// graves fill both sides, an old banyan stands to the east and bamboo behind.
export const cemeteryLand: Rect = { x0: -107, x1: -35, z0: -58.0, z1: -18.0 }
// Every step of the island counts as the cemetery, right up to its walls and the
// strip outside them: the fog, the light, the ghosts and the HUD key off this.
export const cemeteryZone: Rect = cemeteryIsland
// The deep yard behind the ancestral house, where the quiet spirits are.
export const cemeteryDeep: Rect = { x0: -107, x1: -35, z0: -98.0, z1: -58.0 }
// The cemetery stop also covers the footbridge.
export const cemeteryStopZone: Rect = { x0: cemeteryZone.x0, x1: cemeteryZone.x1, z0: cemeteryZone.z0, z1: -9.0 }
export const cemeteryGateX = -71
export const cemeteryGateHalf = 3.0
// Just inside the gate: the route crosses the fence here, and the walkable
// island starts south of the bridge.
export const cemeteryGateIn: Point = { x: cemeteryGateX, z: -20.5 }
export const cemeteryBridgeFoot: Point = { x: cemeteryGateX, z: -8.0 }
// Tam quan: one wide arch between two narrow ones, so four piers to walk past.
export const cemeteryGate = { z: -18.6, half: 5.2 }
export const cemeteryGatePosts: Rect[] = [-4.7, -1.95, 1.95, 4.7].map((x) => around(cemeteryGateX + x, cemeteryGate.z, 0.5, 0.75))
// The low ochre wall round the island, open only behind the gate.
export const cemeteryFences: Rect[] = [
  { x0: -107, x1: cemeteryGateX - cemeteryGate.half, z0: -18.06, z1: -17.94 },
  { x0: cemeteryGateX + cemeteryGate.half, x1: -35, z0: -18.06, z1: -17.94 },
  // The back wall of the front plot, open behind the ancestral house.
  { x0: -107, x1: cemeteryGateX - 4, z0: -58.06, z1: -57.94 },
  { x0: cemeteryGateX + 4, x1: -35, z0: -58.06, z1: -57.94 },
  { x0: -107, x1: -35, z0: -98.06, z1: -97.94 },
  { x0: -107.06, x1: -106.94, z0: -98.0, z1: -18.0 },
  { x0: -35.06, x1: -34.94, z0: -98.0, z1: -18.0 },
]
// Where each quiet spirit is met.
export const cemeterySpots = {
  ferry: { x: cemeteryGateX + 20, z: -91 },
  bell: { x: cemeteryGateX - 20, z: -90 },
  pavilion: { x: cemeteryGateX, z: -76 },
  grove: { x: cemeteryGateX + 25, z: -72 },
  well: { x: cemeteryGateX - 24, z: -70 },
  fireflies: { x: cemeteryGateX - 30, z: -82 },
} as const
// The three grove lamps and the lamp adrift at the landing.
export const cemeteryGroveLamps: readonly Point[] = [[-3.2, 2.4], [3, 1.2], [-0.6, -3.4]]
  .map(([dx, dz]) => ({ x: cemeterySpots.grove.x + dx, z: cemeterySpots.grove.z + dz }))
export const cemeteryFerryLamp: Point = { x: cemeterySpots.ferry.x - 2.4, z: cemeterySpots.ferry.z + 1.4 }
// What stands between the places of the deep yard. Offsets from the gate's axis.
const deepAt = (list: readonly (readonly [number, number])[]): readonly Point[] => list.map(([dx, z]) => ({ x: cemeteryGateX + dx, z }))
export const cemeteryDeepDress = {
  burner: deepAt([[0, -66]])[0],
  // The kapok with red blossom closing the long view, and the willow by the water.
  kapok: deepAt([[1.5, -91]])[0],
  willow: deepAt([[30, -92.5]])[0],
  // A round moon gate across the way to the ferry.
  moonGate: { ...deepAt([[10, -83.5]])[0], half: 1.6, reach: 5 },
  stele: deepAt([[-28, -92]])[0],
  drum: deepAt([[-14.5, -91.5]])[0],
  horse: deepAt([[-6.4, -74.6]])[0],
  shrine: deepAt([[31.5, -85]])[0],
  deadTree: deepAt([[-31, -73]])[0],
  dogs: deepAt([[-3.4, -72.4], [3.4, -72.4]]),
  stupas: deepAt([[-9.5, -61.6], [-14.5, -62], [-19.5, -61.4], [-31.5, -62]]),
  graves: deepAt([[10, -62], [15, -61.8], [20, -62], [25, -61.8], [-33, -86], [-11, -73.5], [-15.5, -75]]),
  mounds: deepAt([[-7.5, -92.5], [-10.8, -93.5], [-4.6, -86.5], [-13, -86.8], [6.8, -88.5], [-24.5, -94.5]]),
  palms: deepAt([[-6.5, -60], [6.5, -60], [-33.5, -95.5], [33.5, -95.5], [33, -61], [-10, -95.5], [11, -95.5]]),
  frangipani: deepAt([[-26, -76.5], [13, -77], [-33, -78], [31, -65.5]]),
  bananas: deepAt([[-20, -73.5], [-28.5, -66.5], [33.5, -81], [6.5, -95.5]]),
} as const
export const cemeteryDeepSolids: Rect[] = [
  around(cemeteryDeepDress.burner.x, cemeteryDeepDress.burner.z, 0.75, 0.75),
  around(cemeteryDeepDress.kapok.x, cemeteryDeepDress.kapok.z, 1.1, 1.1),
  around(cemeteryDeepDress.willow.x, cemeteryDeepDress.willow.z, 0.5, 0.5),
  ...[-1, 1].map((side) => around(cemeteryDeepDress.moonGate.x + side * 3.3, cemeteryDeepDress.moonGate.z, 1.7, 0.25)),
  around(cemeteryDeepDress.stele.x, cemeteryDeepDress.stele.z, 0.9, 1.2),
  around(cemeteryDeepDress.drum.x, cemeteryDeepDress.drum.z, 0.8, 0.6),
  around(cemeteryDeepDress.horse.x, cemeteryDeepDress.horse.z, 0.5, 0.9),
  around(cemeteryDeepDress.shrine.x, cemeteryDeepDress.shrine.z, 1.3, 1.1),
  around(cemeteryDeepDress.deadTree.x, cemeteryDeepDress.deadTree.z, 0.5, 0.5),
  ...cemeteryDeepDress.dogs.map(({ x, z }) => around(x, z, 0.4, 0.5)),
  ...cemeteryDeepDress.mounds.map(({ x, z }) => around(x, z, 0.8, 0.9)),
  ...cemeteryDeepDress.stupas.map(({ x, z }) => around(x, z, 1, 1)),
  ...cemeteryDeepDress.graves.map(({ x, z }) => around(x, z, 1.2, 1.4)),
  // The bell's four posts, the well and the back wall of the pavilion.
  ...[-1.6, 1.6].flatMap((dx) => [-1.2, 1.2].map((dz) => around(cemeterySpots.bell.x + dx, cemeterySpots.bell.z + dz, 0.2, 0.2))),
  around(cemeterySpots.well.x, cemeterySpots.well.z, 1.2, 1.2),
  around(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z - 3.2, 3.6, 0.3),
]
// The lotus pond in the middle of the walk; three rects make it round enough.
export const cemeteryPond = { x: cemeteryGateX, z: -31.8, rx: 5.4, rz: 5.8 }
export const cemeteryPondSolids: Rect[] = [
  around(cemeteryPond.x, cemeteryPond.z, 5.5, 2.6), around(cemeteryPond.x, cemeteryPond.z, 4.4, 4.4),
  around(cemeteryPond.x, cemeteryPond.z, 2.7, 5.8),
]
// The ancestral house closing the axis, and the incense urn before its door.
export const cemeteryHall = { x: cemeteryGateX, z: -50.2 }
export const cemeteryHallSolid: Rect = { x0: cemeteryGateX - 8.1, x1: cemeteryGateX + 8.1, z0: -55.0, z1: -46.3 }
export const cemeteryUrn: Rect = around(cemeteryGateX, -43.6, 0.85, 0.6)
// Tiled headstones in low horseshoe walls, well clear of the walks.
export const cemeteryGraves: readonly Point[] = [
  ...[-31.5, -26, -20.5, -15.5].flatMap((dx) => [-42.5, -37.5, -32.5, -27.5]
    .filter((z) => !(dx === -15.5 && z < -28 && z > -40))
    .map((z) => ({ x: cemeteryGateX + dx, z }))),
  ...([[17.4, -27], [22.8, -27.4], [27.5, -30.6], [18.6, -31.8], [24, -34], [31, -24], [31, -36.5], [-14.4, -23], [14.4, -22.8], [-22, -22.6], [22, -22],
    [-29, -47.5], [-17.5, -47.5], [-18, -53], [-24, -53], [17.5, -48], [18, -53], [23, -52.5], [31, -44], [28, -40], [28, -22.4], [31, -30]] as const)
    .map(([dx, z]) => ({ x: cemeteryGateX + dx, z })),
]
export const cemeteryGraveSolids: Rect[] = cemeteryGraves.map(({ x, z }) => around(x, z, 1.2, 1.4))
// The old banyan with its red sash, and the little shrine beside it.
export const cemeteryBanyan: Point = { x: cemeteryGateX + 20.5, z: -42.6 }
export const cemeteryShrine: Point = { x: cemeteryGateX + 17, z: -39.8 }
// A stone lamp among the graves, and the headstone a child hides behind.
export const cemeteryGraveLamp: Point = { x: cemeteryGateX - 23.25, z: -35 }
export const cemeteryChild: Point = { x: cemeteryGateX - 13.4, z: -25 }
// Silk lanterns on bent iron posts; `side` points the arm toward the walk.
export const cemeteryLanterns: readonly { x: number; z: number; side: 1 | -1 }[] = ([
  [2.6, -22.6], [10.2, -30.5], [10.2, -37.4], [7.9, -44], [13, -49],
] as const).flatMap(([dx, z]) => [{ x: cemeteryGateX - dx, z, side: 1 as const }, { x: cemeteryGateX + dx, z, side: -1 as const }])
export const cemeteryPalms: readonly Point[] = ([[6.6, -21.4], [10.8, -45.8], [12.4, -52.6], [29, -48]] as const)
  .flatMap(([dx, z]) => [{ x: cemeteryGateX - dx, z }, { x: cemeteryGateX + dx, z }])
export const cemeteryFrangipani: readonly Point[] = ([[-11.2, -42.6], [11.4, -42.8], [-23, -47.5], [24, -20.8], [-33, -20.8]] as const)
  .map(([dx, z]) => ({ x: cemeteryGateX + dx, z }))
export const cemeteryBamboo: Rect = { x0: -105, x1: -97, z0: -56.5, z1: -49.0 }
export const cemeteryBananas: readonly Point[] = [{ x: -42, z: -51 }, { x: -45, z: -54 }, { x: -39, z: -48 }]
// Banks of mist lying across the walks ahead: broad pale puffs that fill the
// view from a distance and dissolve as the visitor comes within a few metres.
// Drawn and faded in city.ts; never solids.
export const cemeteryMistBanks: readonly { x: number; z: number; rx: number; rz: number }[] = [
  { x: -71, z: -30.0, rx: 5.0, rz: 2.0 },
  { x: -83, z: -46.0, rx: 6.0, rz: 2.2 },
  { x: -57, z: -47.0, rx: 6.0, rz: 2.2 },
  { x: -97, z: -44.0, rx: 6.0, rz: 2.2 },
  { x: -43, z: -44.0, rx: 6.0, rz: 2.2 },
  { x: -71, z: -55.5, rx: 8.0, rz: 2.0 },
]
// Low pools of ground mist over the lawns; they slide slowly with the wind.
export const cemeteryFogPools: readonly { x: number; z: number; rx: number; rz: number }[] = [
  { x: -89, z: -28.0, rx: 3.2, rz: 1.6 },
  { x: -53, z: -28.0, rx: 3.2, rz: 1.6 },
  { x: -89, z: -41.0, rx: 3.4, rz: 1.8 },
  { x: -53, z: -41.0, rx: 3.4, rz: 1.8 },
  { x: -71, z: -36.0, rx: 3.0, rz: 1.6 },
]
// A ring of cloud and mist wrapping the whole island, seen first from across
// the channel: wide soft puffs round the shore and a high plume over the far
// end, with the bridge mouth left open. Each puff carries its own width,
// height and weight (how solid it reads). Drawn as billboards in city.ts and
// kept drifting from anywhere in the city; never solids.
export type CemeteryShroudCloud = { x: number; z: number; y: number; w: number; h: number; weight: number }
export const cemeteryShroudClouds: readonly CemeteryShroudCloud[] = [
  // Channel shore, kept well away from the bridge so no white wall stands in front of it.
  { x: -104, z: -14.6, y: 2.6, w: 15, h: 7.4, weight: 0.95 },
  { x: -38, z: -14.6, y: 2.6, w: 15, h: 7.4, weight: 0.95 },
  // West flank.
  { x: -110.3, z: -21.5, y: 2.8, w: 14, h: 7.0, weight: 0.90 },
  { x: -111.6, z: -30.5, y: 4.0, w: 17, h: 8.4, weight: 0.85 },
  { x: -110.6, z: -39.5, y: 3.0, w: 16, h: 7.6, weight: 0.95 },
  { x: -111.8, z: -48.5, y: 4.5, w: 17, h: 8.2, weight: 0.85 },
  { x: -110.4, z: -56.5, y: 3.1, w: 15, h: 7.2, weight: 0.90 },
  // East flank.
  { x: -31.7, z: -21.5, y: 2.8, w: 14, h: 7.0, weight: 0.90 },
  { x: -30.4, z: -30.5, y: 4.0, w: 17, h: 8.4, weight: 0.85 },
  { x: -31.4, z: -39.5, y: 3.0, w: 16, h: 7.6, weight: 0.95 },
  { x: -30.2, z: -48.5, y: 4.5, w: 17, h: 8.2, weight: 0.85 },
  { x: -31.6, z: -56.5, y: 3.1, w: 15, h: 7.2, weight: 0.90 },
  // The flanks of the deep yard.
  { x: -110.6, z: -65.5, y: 3.0, w: 16, h: 7.6, weight: 0.9 },
  { x: -111.8, z: -75.0, y: 4.4, w: 17, h: 8.2, weight: 0.9 },
  { x: -110.4, z: -85.0, y: 3.1, w: 15, h: 7.4, weight: 0.9 },
  { x: -111.2, z: -95.0, y: 4.2, w: 16, h: 8, weight: 0.9 },
  { x: -31.4, z: -65.5, y: 3.0, w: 16, h: 7.6, weight: 0.9 },
  { x: -30.2, z: -75.0, y: 4.4, w: 17, h: 8.2, weight: 0.9 },
  { x: -31.6, z: -85.0, y: 3.1, w: 15, h: 7.4, weight: 0.9 },
  { x: -30.8, z: -95.0, y: 4.2, w: 16, h: 8, weight: 0.9 },
  // Seaward end, behind the deep yard.
  { x: -101.5, z: -101.5, y: 3.4, w: 16, h: 7.8, weight: 0.90 },
  { x: -90.5, z: -102.2, y: 4.7, w: 18, h: 8.6, weight: 0.85 },
  { x: -79.5, z: -101.4, y: 3.0, w: 15, h: 7.4, weight: 0.90 },
  { x: -68.5, z: -102.6, y: 5.2, w: 18, h: 8.6, weight: 0.85 },
  { x: -57.5, z: -101.5, y: 3.3, w: 15, h: 7.5, weight: 0.90 },
  { x: -46.5, z: -102.3, y: 4.8, w: 17, h: 8.4, weight: 0.85 },
  { x: -37.5, z: -101.2, y: 3.2, w: 14, h: 7.2, weight: 0.90 },
  // Light crowns and high wisps so the ring reads as a cloud bank, not a wall.
  { x: -106.5, z: -102.5, y: 5.6, w: 17, h: 8.0, weight: 0.80 },
  { x: -35.5, z: -102.5, y: 5.6, w: 17, h: 8.0, weight: 0.80 },
  { x: -71, z: -104.5, y: 6.6, w: 26, h: 9.5, weight: 0.80 },
  { x: -94, z: -100.8, y: 5.8, w: 15, h: 7.0, weight: 0.75 },
  { x: -48, z: -100.8, y: 5.9, w: 15, h: 7.0, weight: 0.75 },
  { x: -105.5, z: -17.6, y: 5.3, w: 13, h: 6.0, weight: 0.70 },
  { x: -36.5, z: -17.6, y: 5.3, w: 13, h: 6.0, weight: 0.70 },
]
// The green field for kites in the city's south-west corner.
export const cityKitePark: Rect = { x0: -168.8, x1: -143.6, z0: -3.6, z1: 25.6 }
// The park's new half, won from the sea south of the west land, clear of the gate's bridge.
export const parkSouth: Rect = { x0: -170, x1: -147.6, z0: -35, z1: -9.9 }
// Two storeys, a wide east facade toward the avenue, and a tall, bright lobby
// where the elders spend the day.
export const nursingHome = {
  x0: -97.6, x1: -78.5, z0: 13.0, z1: 25.4,
  doorZ: 20.9, doorHalf: 1.3, floors: 2, lobbyH: 4.2,
}
// (Cà phê Sóng was demolished to enlarge the race arena; its land is
// now part of the arena's south apron and entrance path.)
// (Chung cư Sông Xanh was demolished likewise: the arena moved onto its
// land, closer to the nursing home in the middle of the district.)
export const cityBuildings = [
  { id: 'grocery', x0: -52.4, x1: -45.2, z0: 13.0, z1: 24.9, height: 4.9 },
  { id: 'pho', ...phoRoom, height: 5.5 },
] as const
// A back lane behind the shops turns the district into a loop instead of a single corridor.
export const cityBackLane: Rect = { x0: -70.0, x1: -37.2, z0: 9.6, z1: 12.8 }
// The seaside yard behind the shops, out to the city's south-east corner.
export const citySeaYard: Rect = { x0: -56, x1: -37.2, z0: -9.4, z1: 9.6 }
export const cityEastLane: Rect = { x0: -37.6, x1: -36.5, z0: 6.0, z1: 25.6 }

// --- Enterable buildings ---
// Each shop and the nursing home is a hollow shell: walls with a door gap, and a walkable interior.
export const wallThickness = 0.3
export type CityDoor = { side: 'north' | 'south' | 'east' | 'west'; at: number; width: number }
export type CityEnterable = {
  id: 'grocery' | 'pho' | 'nursing'
  outer: Rect
  interior: Rect
  doorway: Rect
  walls: Rect[]
  door: CityDoor
}

const inset = (rect: Rect, by: number): Rect => ({ x0: rect.x0 + by, x1: rect.x1 - by, z0: rect.z0 + by, z1: rect.z1 - by })
const rectOf = (rect: { x0: number; x1: number; z0: number; z1: number }): Rect => ({ x0: rect.x0, x1: rect.x1, z0: rect.z0, z1: rect.z1 })

function wallsWithDoor(outer: Rect, door: CityDoor, thickness = wallThickness): Rect[] {
  const half = door.width / 2
  const walls: Rect[] = []
  for (const [x0, x1] of [[outer.x0, outer.x0 + thickness], [outer.x1 - thickness, outer.x1]] as const) {
    const side = x0 === outer.x0 ? 'west' : 'east'
    if (door.side === side) {
      walls.push({ x0, x1, z0: outer.z0, z1: door.at - half }, { x0, x1, z0: door.at + half, z1: outer.z1 })
    } else {
      walls.push({ x0, x1, z0: outer.z0, z1: outer.z1 })
    }
  }
  for (const [z0, z1] of [[outer.z0, outer.z0 + thickness], [outer.z1 - thickness, outer.z1]] as const) {
    const side = z0 === outer.z0 ? 'south' : 'north'
    if (door.side === side) {
      walls.push({ x0: outer.x0 + thickness, x1: door.at - half, z0, z1 }, { x0: door.at + half, x1: outer.x1 - thickness, z0, z1 })
    } else {
      walls.push({ x0: outer.x0 + thickness, x1: outer.x1 - thickness, z0, z1 })
    }
  }
  return walls
}

function enterable(id: CityEnterable['id'], outer: Rect, door: CityDoor): CityEnterable {
  const half = door.width / 2
  const doorway: Rect =
    door.side === 'north' ? { x0: door.at - half, x1: door.at + half, z0: outer.z1 - wallThickness - 0.01, z1: outer.z1 + 0.05 } :
    door.side === 'south' ? { x0: door.at - half, x1: door.at + half, z0: outer.z0 - 0.05, z1: outer.z0 + wallThickness + 0.01 } :
    door.side === 'east' ? { x0: outer.x1 - wallThickness - 0.01, x1: outer.x1 + 0.05, z0: door.at - half, z1: door.at + half } :
    { x0: outer.x0 - 0.05, x1: outer.x0 + wallThickness + 0.01, z0: door.at - half, z1: door.at + half }
  return { id, outer, interior: inset(outer, wallThickness), doorway, walls: wallsWithDoor(outer, door), door }
}

export const cityEnterables: CityEnterable[] = [
  enterable('grocery', rectOf(cityBuildings[0]), { side: 'north', at: -48.8, width: 1.9 }),
  enterable('pho', rectOf(cityBuildings[1]), { side: 'north', at: -41.5, width: 1.9 }),
  enterable('nursing', rectOf(nursingHome), { side: 'east', at: nursingHome.doorZ, width: nursingHome.doorHalf * 2 - 0.2 }),
]
// The apartment block was demolished for the arena; every other building is walls plus an open interior.
export const cityWalls: Rect[] = [...cityEnterables.flatMap(({ walls }) => walls)]
// Counters and the reception desk inside the enterable buildings, plus the
// nursing-home dining table, tea table and Bà Sáu's bench.
export const cityInteriorSolids: Rect[] = [
  around(-50.6, 20.8, 1.2, 0.36),
  around(-43.5, 20.8, 1.5, 0.36),
  around(-85.3, 20.9, 0.5, 2.1),
  around(-92.2, 15.2, 2.35, 0.75),
  around(-81.9, 23.6, 1.0, 0.85),
  around(-82, 16.2, 1.15, 0.4),
]
const phoServiceSolids: Rect[] = [
  ...cityEnterables.find(({ id }) => id === 'pho')!.walls,
  ...phoKitchen.map(({ x, z }) => around(x, z, 0.46, 0.67)),
  ...phoTables.map(({ x, z }) => around(x, z, 0.5, 0.43)),
  around(phoCashierCounter.x, phoCashierCounter.z, 0.34, 0.42),
  around(phoTrash.x, phoTrash.z, phoTrash.halfWidth, phoTrash.halfDepth),
]
// The garden south of the square is gone: its land is now a paved
// spectator plaza adjoining the square (see city.ts), and the old hedge
// border plus painted loop were removed with it. The export stays (empty)
// so the track-clearance tests keep referencing the same list.
export const cityGardenHedges: Rect[] = []
export const cityProps = {
  lamps: [
    { x: -40.1, z: 25.7 }, { x: -40.1, z: 33 }, { x: -49.0, z: 25.7 }, { x: -49.0, z: 33 },
  ],
  benches: [
    around(-46.5, 26.3, 1.0, 0.28), around(-47.6, 32.95, 1.0, 0.28),
    // Round the fountain.
    around(-75.5, 33.1, 0.9, 0.28), around(-75.5, 25.2, 0.9, 0.28),
    // By the lake and on the beach.
    around(-84.4, 34.3, 1.0, 0.28), around(-79, 34.3, 1.0, 0.28), around(-164, 47.5, 1.0, 0.28),
    // Sea-view benches on the shoreline esplanade behind the open north stand.
    around(-64, 76.6, 1.0, 0.28), around(-46, 76.6, 1.0, 0.28),
    // Beside the forecourt beds.
    around(-63.4, 39.4, 1.0, 0.28), around(-46.2, 39.4, 1.0, 0.28),
    // Looking out to sea from the yard behind the shops, past the end of the street.
    around(-38.4, -7.6, 1.0, 0.28), around(-42, -7.6, 1.0, 0.28),
  ],
  planters: [
    around(-45, 25.55, 0.8, 0.42), around(-66.5, 25.2, 0.8, 0.42),
    // Two rows lining the walk up to the arena gate.
    ...[34.4, 37].flatMap((z) => [around(-59.2, z, 0.9, 0.42), around(-50.8, z, 0.9, 0.42)]),
  ],
  // Trees stand only on the kite field and by the homes.
  trees: [[-165, 21.5, 0.9], [-147, 22, 0.75], [-165.5, 1, 0.8], [-146.5, 0.5, 0.9], [-133.5, 46.5, 0.8]]
    .map(([x, z, size]) => ({ x, z, size })),
  busStop: around(-39.3, 33.15, 1.35, 0.5),
  scooter: around(-44.6, 33.4, 0.42, 0.85),
  hydrant: around(-40.7, 25.5, 0.18, 0.18),
  flag: around(-73.9, 33.4, 0.16, 0.16),
  fountain: around(-71, festivalZ, 1.55, 1.55),
  noticeBoard: around(-66.6, 33.1, 1.15, 0.22),
  // Main gate on the south side of the arena, square-on to the main
  // street: walkers turn 90 degrees north off the street and enter
  // straight through it.
  playgroundGate: [around(-57.6, 40.6, 0.2, 0.2), around(-52.4, 40.6, 0.2, 0.2)],
  // Dome-canopy columns down the west side of the oval arena stands. The
  // north side stays open to the sea and carries the departing race ribbon,
  // so it has no columns or canopy.
  stadiumColumns: [120, 150, 180, 210, 240].map((deg) => {
    const th = (deg * Math.PI) / 180
    return around(ARENA.x + Math.cos(th) * (ARENA.foundationRx + 0.3), ARENA.z + Math.sin(th) * (ARENA.foundationRz + 0.3), 0.22, 0.22)
  }),
  // Tiered oval-stand footprints around the arena: approximate solids per
  // 15-degree segment, leaving gaps for the main gate (south), the arrival
  // line (east) and the departure/start line (north).
  // The crowd stands on the tiers; walkers keep to the bowl floor.
  arenaTiers: (() => {
    const tiers: Rect[] = []
    const rx = ARENA.floorRx + 1.6
    const rz = ARENA.floorRz + 1.6
    const halfAlong = 1.5
    const halfDepth = 0.7
    for (let deg = 0; deg < 360; deg += 15) {
      if (arenaGap(deg)) continue
      const th = ((deg + 7.5) * Math.PI) / 180
      const yaw = Math.atan2(-rz * Math.cos(th), -rx * Math.sin(th))
      const hx = Math.abs(Math.cos(yaw)) * halfAlong + Math.abs(Math.sin(yaw)) * halfDepth
      const hz = Math.abs(Math.sin(yaw)) * halfAlong + Math.abs(Math.cos(yaw)) * halfDepth
      tiers.push(around(ARENA.x + Math.cos(th) * rx, ARENA.z + Math.sin(th) * rz, hx, hz))
    }
    return tiers
  })(),
}
// Tall street furniture the Grand Prix chase camera must not pass through.
export const raceCameraBlockers: Rect[] = [
  ...cityProps.trees.map(({ x, z }) => around(x, z, 0.3, 0.3)),
  ...houseSolids,
]
export const cityStops = {
  nursing: { x: -77.95, z: 20.9, bounds: around(-78.5, 20.9, 0.7, 2.0) },
  race: { x: -52, z: 44, bounds: around(-52, 44, 4.0, 3.0) },
  grocery: { x: -48.8, z: 25.4, bounds: around(-48.8, 25.7, 1.1, 0.8) },
  pho: { x: -41.5, z: 25.4, bounds: around(-41.5, 25.7, 1.1, 0.8) },
  square: { x: -67.6, z: 31.4, bounds: around(-67.6, 30.4, 2.0, 2.2) },
  garden: { x: -156, z: 56.4, bounds: around(-156, 56, 4.5, 1.6) },
  park: { x: -156, z: 14, bounds: around(-156, 11, 11, 12) },
  // Bà Sáu sits on her bench, so the pin stays on the seat and the walker
  // stops on the lobby floor in front of it. The bounds reach that floor: they
  // used to stop 0.2 m past the bench, which is narrower than one walker step
  // (0.285 m), so a player walking up to her could pass straight over her zone
  // without the talk pill ever appearing.
  'ba-sau': { x: -82.2, z: 16.1, bounds: around(-82.2, 15.3, 1.1, 1.2) },
  'ong-tu': { x: -162, z: 8, bounds: around(-162, 8, 1.1, 1.1) },
  bin: { x: -149, z: 18, bounds: around(-149, 18, 1.75, 1.5) },
  'chi-che': { x: -46.0, z: 29.0, bounds: around(-46.0, 29.0, 7.5, 0.9) },
  // The bus stop pin and zone used to sit inside the shelter's collision box,
  // so the only standable points that resolved to 'bus' were the two
  // zero-width lines on the shelter's pushed-out boundary: the player had to
  // shove into the bench to see the pill, and one step short of it nothing at
  // all resolved (the next zone north is the arena yard). Both now sit on the
  // walkable kerb in front of the shelter.
  bus: { x: -39.3, z: 32.2, bounds: around(-39.3, 32.6, 1.4, 0.9) },
  'khu-dan-cu': { x: -122.4, z: 36.4, bounds: around(-122.4, 36, 13, 2.6) },
  'co-lan': { x: -116.2, z: 38.2, bounds: around(-116.2, 38.2, 0.9, 0.9) },
  'chu-bay': { x: -123.4, z: 38.2, bounds: around(-123.4, 38.2, 0.9, 0.9) },
  // The whole walled plot is the stop zone (like the race yard), so the fog
  // overlay and the whispers stay up anywhere inside the fence.
  'nghia-trang': { x: cemeteryGateX, z: -25.0, bounds: cemeteryStopZone },
  // The three corners inside the nursing-home lobby: dining, exercise, tea.
  'cu-an': { x: -92.2, z: 17.2, bounds: around(-92.2, 17.2, 2.0, 0.9) },
  'cu-tap': { x: -93.1, z: 22.3, bounds: around(-93.1, 22.3, 2.4, 1.5) },
  'cu-che': { x: -81.9, z: 21.7, bounds: around(-81.9, 21.7, 1.9, 0.7) },
  // The safari's landing over the water, so nobody walks past the ticket desk to the boom.
  safari: { ...safariDesk, bounds: { x0: safariLanding.x0 - 1, x1: safariLanding.x1 - 0.8, z0: safariBooth.z + safariBooth.halfZ, z1: safariLanding.z1 } },
  // The apron in front of the concert stage (Tuấn Tour), clear of the catwalk solid.
  'tuan-tour': { x: concertStageAnchor.x, z: concertStageLot.z0 + 1.05, bounds: around(concertStageAnchor.x, concertStageLot.z0 + 1.05, 2.4, 0.75) },
  // From the end of the carpet to the velvet of the circus tent. Whoever goes on is in (`insideCircus`).
  'rap-xiec': { ...circusDoor, bounds: { x0: circusDoor.x - 2.2, x1: circusDoor.x + 2.2, z0: circusDoor.z - 1.1, z1: circusFront + 1 } },
  // Before the pool of Flappy Bird.
  'flappy-bird': flightStop,
  // The pavement in front of Casilô's south door, on its approved parcel.
  casilo: casiloStop,
  // The apron steps in front of the Jawbreaker Ring on column C, row N2.
  boxing: { ...boxingDoor, bounds: boxingStopBounds },
}
export type CityStop = keyof typeof cityStops

// Where the map walks a visitor to. For the cemetery that is the city end of its
// footbridge: going in is left to them.
export function cityArrival(stop: CityStop): Point {
  return stop === 'nghia-trang' ? cemeteryBridgeFoot : cityStops[stop]
}
// On the island or its bridge already, so there is nowhere left to walk them.
export const atCemetery = ({ x, z }: Point): boolean => inRect(x, z, cemeteryStopZone)
// Bin's rendered patrol (city.ts pathWalker) stays inside his interaction
// bounds so the talk pill matches the figure on screen.
export const binPatrol = { x0: -150.4, z0: 19, x1: -147.8, z1: 17 }
export type CityZone = 'food' | 'shop' | 'play' | 'nature' | 'home' | 'sport'
// Zone per stop, shared by the place banner, the action bar and the map.
export const cityZones: Record<CityStop, CityZone> = {
  nursing: 'home', race: 'sport', grocery: 'shop', pho: 'food',
  square: 'play', garden: 'nature', park: 'nature',
  'ba-sau': 'home', 'ong-tu': 'play', bin: 'play', 'chi-che': 'food',
  bus: 'home',
  'khu-dan-cu': 'home',
  'co-lan': 'home', 'chu-bay': 'home', 'nghia-trang': 'nature',
  'cu-an': 'food', 'cu-tap': 'sport', 'cu-che': 'home', safari: 'nature',
  'tuan-tour': 'play', 'rap-xiec': 'play', 'flappy-bird': 'play',
  casilo: 'play',
  boxing: 'sport',
}

// Building footprints and street furniture the player can bump into in the city.
export const cityBuildingFootprints: Rect[] = [
  { x0: nursingHome.x0, x1: nursingHome.x1, z0: nursingHome.z0, z1: nursingHome.z1 },
  ...cityBuildings.map(({ x0, x1, z0, z1 }) => ({ x0, x1, z0, z1 })),
  casiloSite,
]
// --- Grand Prix gantry solids ----------------------------------------------
// The ribbon floats with no ground supports at all (deep girders under the
// deck carry it), so nothing stands in a street, square, lane or gate below.
// Only the two start-gantry posts block walkers.
const gpSolids: Rect[] = [-startBeaconOffset, startBeaconOffset].map((side) => {
  const start = pointAt(0)
  return around(start.x + Math.cos(start.yaw) * side, start.z - Math.sin(start.yaw) * side, 0.2, 0.2)
})

/** The garden round the kite field: beds of six plants, a pump, a path. */
// Nothing new grows on a person, on Bin's run or on the four trees already there.
export const parkPlan = parkLayout(cityKitePark, parkSouth, [
  ...(['bin', 'ong-tu', 'park'] as const).map((id) => cityStops[id]), ...cityProps.trees,
  ...[0, 0.25, 0.5, 0.75, 1].map((k) => ({ x: binPatrol.x0 + (binPatrol.x1 - binPatrol.x0) * k, z: binPatrol.z0 + (binPatrol.z1 - binPatrol.z0) * k })),
])

export const citySolids: Rect[] = [
  ...gateSolids, ...parkPlan.solids,
  ...cityWalls, ...cityInteriorSolids, ...cityGardenHedges,
  ...cityProps.lamps.map(({ x, z }) => around(x, z, 0.18, 0.18)),
  ...cityProps.benches, ...cityProps.planters,
  ...cityProps.trees.map(({ x, z }) => around(x, z, 0.24, 0.24)),
  cityProps.busStop, cityProps.scooter, cityProps.hydrant, cityProps.flag,
  cityProps.fountain, cityProps.noticeBoard,
  ...cityProps.playgroundGate, ...cityProps.stadiumColumns, ...cityProps.arenaTiers, ...gpSolids, ...concertSolids, ...circusSolids, ...flightSolids, ...boxingSolids,
  casiloSite,
  parkLake, cityLighthouseSolid, around(safariBooth.x, safariBooth.z, safariBooth.halfX, safariBooth.halfZ), ...pierRails, ...houseSolids, ...cemeteryFences, ...cemeteryBridgeRails,
  { x0: concertBridge.x0, x1: concertBridge.x0 + 0.36, z0: concertBridge.z0, z1: concertBridge.z1 },
  { x0: concertBridge.x1 - 0.36, x1: concertBridge.x1, z0: concertBridge.z0, z1: concertBridge.z1 },
  ...cemeteryGatePosts, ...cemeteryGraveSolids, ...cemeteryPondSolids, cemeteryHallSolid, cemeteryUrn, ...cemeteryDeepSolids,
  around(cemeteryBanyan.x, cemeteryBanyan.z, 1.7, 1.7), around(cemeteryShrine.x, cemeteryShrine.z, 0.7, 0.6), cemeteryBamboo,
  ...[...cemeteryBananas, ...cemeteryPalms, ...cemeteryFrangipani].map(({ x, z }) => around(x, z, 0.3, 0.3)),
  ...cemeteryLanterns.map(({ x, z }) => around(x, z, 0.16, 0.16)),
]

// Every stop the HUD can offer, smallest zone first so a bench or a counter
// inside a wide park keeps its own pill. Module scope so the per-frame
// proximity check never allocates an array.
const cityStopIds = (Object.keys(cityStops) as CityStop[]).sort((a, b) => {
  const area = (id: CityStop) => {
    const { bounds } = cityStops[id]
    return (bounds.x1 - bounds.x0) * (bounds.z1 - bounds.z0)
  }
  return area(a) - area(b)
})

export function nearbyCityStop(point: Point): CityStop | undefined {
  const { nursing } = cityStops
  if (point.x >= nursingHome.x1 - 0.6 && Math.hypot(point.x - nursing.x, point.z - nursing.z) <= 1.7) return 'nursing'
  // Named stops win over the wide stadium yard, so the bus
  // stop and the people standing about keep their own action pill.
  for (const id of cityStopIds) {
    if (id === 'nursing' || id === 'race') continue
    const { bounds } = cityStops[id]
    if (point.x >= bounds.x0 && point.x <= bounds.x1 && point.z >= bounds.z0 && point.z <= bounds.z1) return id
  }
  // Anywhere else inside the stadium yard counts as being at the race: stepping
  // through the gate shows the start button, not just one painted spot.
  if (point.x >= cityPlayground.x0 + 0.3 && point.x <= cityPlayground.x1 - 0.3
    && point.z >= cityPlayground.z0 + 0.3 && point.z <= cityPlayground.z1 - 0.3) return 'race'
  return undefined
}
const corners: Rect[] = [
  { x0: -sideClearance, x1: -5, z0: stadiumShoulderZ, z1: 21.45 },
  { x0: 5, x1: sideClearance, z0: stadiumShoulderZ, z1: 21.45 },
]
const cornerLimit = (x: number) => Math.max(stadiumShoulderZ,
  stadiumFoyerLimit(x, -(stadiumWallHalfDepth + playerRadius + 0.05)))
export const balconyOffset = plaza.x1 - 17
export const coastalBalcony: Rect = { x0: forecourt.x1 - 0.1, x1: 21.35 + balconyOffset, z0: -6.4, z1: 0.4 }
export const coastalLookout: Point = { x: 19.6 + balconyOffset, z: -3 }
export function setFestivalCrane(unlocked: boolean) {
  const index = solids.open.indexOf(craneFootprint)
  if (unlocked && index < 0) solids.open.push(craneFootprint)
  if (!unlocked && index >= 0) solids.open.splice(index, 1)
  // The pathfinder caches its portal nodes against the solids list.
  portalNodeCache = undefined
}
export const shipMooring = { x: 32.6, z: -3 }
export const shipGangway: Rect = { x0: 22.9, x1: 27.9, z0: -4.2, z1: -1.8 }
export const shipEntry: Point = { x: shipMooring.x, z: shipMooring.z + 3.4 }
export const shipNet = around(shipMooring.x, shipMooring.z, 3.11, 0.1)
export const shipDeck: Rect = { x0: 27.7, x1: 37.5, z0: -11.05, z1: 5.05 }
export const onShipDeck = ({ x, z }: Point) => x >= shipDeck.x0 && x <= shipDeck.x1 && z >= shipDeck.z0 && z <= shipDeck.z1
export const shipDeckY = 1.36
export const mooredShipHeightScale = 1.22
export const mooredShipWidthScale = 0.9
export const gangwayStartX = coastalBalcony.x1
export const gangwayEndX = shipMooring.x - 5.4
export const dockSurfaceY = 0.062
export const gangwaySlope = (shipDeckY - dockSurfaceY) / (gangwayEndX - gangwayStartX)

export function walkSurfaceY(x: number, z: number) {
  if (onOtherSide(x)) return otherGround(x, z)
  if (x < safariGateX) return groundY(x, z)
  if (x >= shipDeck.x0 && x <= shipDeck.x1 && z >= shipDeck.z0 && z <= shipDeck.z1) return shipDeckY
  if (x >= shipGangway.x0 && x <= shipGangway.x1 && z >= shipGangway.z0 && z <= shipGangway.z1) {
    return Math.min(shipDeckY, dockSurfaceY + Math.max(0, x - gangwayStartX) * gangwaySlope)
  }
  if (x >= coastalBalcony.x0 && x <= coastalBalcony.x1 && z >= coastalBalcony.z0 && z <= coastalBalcony.z1) return dockSurfaceY
  if ((x >= cemeteryBridge.x0 && x <= cemeteryBridge.x1 && z >= cemeteryBridge.z0 && z <= cemeteryBridge.z1) ||
    (x >= cityBridge.x0 && x <= cityBridge.x1 && z >= cityBridge.z0 && z <= cityBridge.z1) || onWharf({ x, z }) || onGatePier({ x, z })) return dockSurfaceY
  return 0
}

export const regions = { closed: [foyer], open: [foyer, passage, forecourt, ...sideAisles, ...corners, coastalBalcony, shipGangway, shipDeck, cityBridge, cityLanding, cityStreet, cityBackLane, citySeaYard, cityEastLane, cityPlayground, cityStadiumApproach, cityWestLand, parkSouth, cityNorthLand, cemeteryIsland, cemeteryBridge, safariLanding, safariBridge, safariIsland, pierDeck, concertBridge, concertStageLot, wharfBridge, wharfDeck, wharfJetty, gateBridge, gateFloor, gateThrough, ...cityEnterables.map(({ interior }) => interior), ...cityEnterables.map(({ doorway }) => doorway)] }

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
const lampSpots = [{ x: -5.65, z: 28.5 }, { x: 5.65, z: 29.1 }, { x: -14.8, z: 34 }, { x: 14.8, z: 34 }]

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
  // The first bed and the lamp beside it stand clear of the street from the bridge.
  flowerBeds: [around(-3.65, 32.4, 1.13, 0.75), around(3.61, 31, 1.09, 1.37),
    around(-5.1, 27.65, 0.94, 0.48), around(5.5, 27.64, 0.94, 0.53)],
  bike: around(-14.6, 25.65, 1.02, 0.69),
  trees: [
    { kind: 'conifer', x: -16.2, z: 23.1, size: 0.9 },
    { kind: 'slender', x: -17.1, z: 32.3, size: 1.29 },
    // Keep the two decorative background trees last.
    { kind: 'round', x: -16.5, z: plaza.z1 - 2, size: 2.6 }, { kind: 'round', x: 16.8, z: plaza.z1 - 2, size: 2.4 },
  ] as { kind: 'round' | 'conifer' | 'slender'; x: number; z: number; size: number }[],
}
// Tree trunks in the forecourt (the background ring behind the wall is decoration only).
const trunks = scenery.trees.slice(0, -2).map(({ x, z }) => around(x, z, 0.22, 0.22))

const structuralPosts = [...scenery.columns, ...scenery.posts, ...scenery.shelterPosts]

// Seaside terrace decorations.
export const terrace = {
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
    ...terrace.hedges, ...terrace.lanterns, ...terrace.carts, terrace.sign, terrace.rackets,
    ...terrace.stools, terrace.juiceSign,
    ...Object.values(courtyardStops).map(({ bounds }) => bounds), ...trunks, ...wharfSolids,
    ...citySolids, shipNet],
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
const perimeterBlockers: Rect[] = [
  { x0: plaza.x0, x1: plaza.x0 + 0.36, z0: aisleEndZ, z1: cityGate.z0 },
  { x0: plaza.x0, x1: plaza.x0 + 0.36, z0: cityGate.z1, z1: plaza.z1 },
  { x0: plaza.x1 - 0.36, x1: plaza.x1, z0: aisleEndZ, z1: wharfBridge.z0 },
  { x0: plaza.x1 - 0.36, x1: plaza.x1, z0: wharfBridge.z1, z1: 27.4 },
  { x0: plaza.x1 - 0.36, x1: plaza.x1, z0: 34.6, z1: plaza.z1 },
  { x0: 21.64 + balconyOffset, x1: 22 + balconyOffset, z0: 27.2, z1: 29.45 },
  { x0: 21.64 + balconyOffset, x1: 22 + balconyOffset, z0: 32.55, z1: 34.8 },
  { x0: plaza.x1 - 0.36, x1: 22 + balconyOffset, z0: 27.1, z1: 27.45 },
  { x0: plaza.x1 - 0.36, x1: 22 + balconyOffset, z0: 34.55, z1: 34.9 },
  { x0: plaza.x0, x1: -stadiumHalfWidth, z0: aisleEndZ - 0.1, z1: aisleEndZ + 0.1 },
  { x0: stadiumHalfWidth, x1: plaza.x1, z0: aisleEndZ - 0.1, z1: aisleEndZ + 0.1 },
  { x0: -stadiumHalfWidth - 0.2, x1: -stadiumHalfWidth, z0: aisleEndZ, z1: stadiumSideStart },
  { x0: stadiumHalfWidth, x1: stadiumHalfWidth + 0.2, z0: aisleEndZ, z1: stadiumSideStart },
  { x0: plaza.x0, x1: concertBridge.x0, z0: plaza.z1 - 0.36, z1: plaza.z1 },
  { x0: concertBridge.x1, x1: plaza.x1, z0: plaza.z1 - 0.36, z1: plaza.z1 },
]
export const blockers = {
  closed: [around(0, wallZ, doorHalf, stadiumWallHalfDepth)],
  open: [
    ...perimeterBlockers,
    ...structuralPosts, ...cameraTrees, ...wharfSolids, ...Object.values(courtyardStops).map(({ bounds }) => bounds),
    // The enterable shops and the nursing home block the camera with their
    // walls, not with the whole footprint: walking in through the door, the
    // camera follows the player into the lobby (cameraCeiling keeps it below
    // the lobby ceiling instead of climbing into the solid upper floors).
    ...cityWalls],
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

// Keeps a position inside the walkable area and out of every obstacle; sliding along edges falls out of the projection.
export function constrain(point: Point, open: boolean, phoService = false) {
  if (open && onOtherSide(point.x)) return settleOver(point)
  const key = open ? 'open' : 'closed'
  for (let pass = 0; pass < 3; pass++) {
    toRegion(point, regions[key])
    for (const rect of phoService ? phoServiceSolids : solids[key]) pushOut(point, rect)
  }
  toRegion(point, regions[key])
  if (open && point.x < safariGateX) settleOnLand(point)
  return point
}

// One step from where the walker stands. The safari's hills, water and trunks
// decide there, since rectangles cannot describe them.
export function walkStep(from: Point, x: number, z: number, open: boolean, phoService = false): Point {
  if (phoService) return constrain({ x, z }, open, true)
  if (open && onOtherSide(from.x)) return otherStep(x, z)
  if (!open || !onSafari(from.x, from.z)) return constrain({ x, z }, open)
  const next = { x: from.x, z: from.z }
  // Off the landing's east side is the city again.
  if (x > safariLanding.x1 - 0.4) return constrain({ x, z }, open)
  stepOnLand(next, x - from.x, z - from.z, false)
  return next
}

const courtyardEntry = { x: 0, z: forecourt.z0 + 0.03 }
const foyerEntry = { x: 0, z: 18.65 }
// Two points either side of the bridge gate: club at x > -18, city at x < -18.
// The bridge and its gate lie on one line; the walk keeps to it.
const cityPortalOut: Point = { x: -16.3, z: festivalZ }
const cityPortalIn: Point = { x: -18.6, z: festivalZ }
const cityStreetMouth: Point = { x: -38.4, z: festivalZ }

// Across the landing and the bridge, which lie on one line; the desk is off it.
function safariDeckRoute(from: Point, to: Point): Point[] {
  const line = (x: number): Point => ({ x: clamp(x, safariBridge.x0, safariCityFoot.x), z: safariMiddleZ })
  return [line(from.x), line(to.x), to]
}

// Within the district the street, square and garden form one route, so the bridge gets a straight run
// and the shops, fountain and hedges are avoided as ordinary solids.
function cityRoute(from: Point, to: Point): Point[] {
  // So is the gate at the end of its own bridge.
  const startPier = outOnGatePier(from), endPier = outOnGatePier(to)
  if (startPier && endPier) return avoidSolids(from, to, gateArea)
  if (startPier || endPier) {
    const land = startPier ? cityRoute(gateMouth, to) : cityRoute(from, gateMouth)
    const pier = startPier ? avoidSolids(from, gateEntry, gateArea) : avoidSolids(gateEntry, to, gateArea)
    if (!land.length || !pier.length) return []
    return startPier ? [...pier, gateMouth, ...land] : [...land, gateEntry, ...pier]
  }
  // Trips to/from the race arena chain along the main street to the
  // turn north, then straight through the main gate (square-on to the
  // street) onto the bowl floor. A straight visibility line to the
  // arena cuts across regions and solids no walker can pass, so the
  // portals keep every leg on walkable ground.
  // The yard and its esplanade.
  const inArenaZone = (point: Point) =>
    point.x >= cityPlayground.x0 && point.x <= -36 && point.z >= cityPlayground.z0 && point.z <= 77.5
  const turnNorth: Point = { x: -55, z: 29.5 }
  const gateIn: Point = { x: -55, z: 38.5 }
  if (inArenaZone(to) && !inArenaZone(from)) {
    // Only a trip off the bridge comes by the street mouth; from the west it
    // would be a run past the gate and back.
    const head = from.x > cityStreet.x1
      ? [...avoidSolids(from, cityStreetMouth, cityRouteLand), turnNorth]
      : avoidSolids(from, turnNorth, cityRouteLand)
    if (!head.length) return []
    const tail = avoidSolids(gateIn, to, cityPlayground)
    return tail.length ? [...head, gateIn, ...tail] : []
  }
  if (inArenaZone(from) && !inArenaZone(to)) {
    const head = avoidSolids(from, gateIn, cityPlayground)
    if (!head.length) return []
    if (to.x <= cityStreet.x1) {
      const tail = avoidSolids(turnNorth, to, cityRouteLand)
      return tail.length ? [...head, turnNorth, ...tail] : []
    }
    const tail = avoidSolids(cityStreetMouth, to, cityRouteLand)
    return tail.length ? [...head, turnNorth, cityStreetMouth, ...tail] : []
  }
  if (inArenaZone(from) && inArenaZone(to)) return avoidSolids(from, to, cityPlayground)
  // Trips to/from the safari go by the end of the avenue, and over the island by
  // its own ground.
  // The small pier next to its landing is the city's.
  const outWest = (point: Point) => point.x < safariGateX || (point.x < safariCityFoot.x && point.z < safariLanding.z1 + 0.8)
  if (outWest(from) || outWest(to)) {
    const head = outWest(from) ? [] : cityRoute(from, safariCityFoot)
    if (!outWest(from) && !head.length) return []
    const tail = outWest(to) ? [] : cityRoute(safariCityFoot, to)
    if (!outWest(to) && !tail.length) return []
    const start = outWest(from) ? from : safariCityFoot
    const end = outWest(to) ? to : safariCityFoot
    let middle: Point[]
    if (start.x < safariGateX && end.x < safariGateX) middle = landRoute(start, end)
    else if (start.x < safariGateX) {
      const out = leaveLand(start)
      middle = out.length ? [...out, ...safariDeckRoute(out[out.length - 1], end)] : []
    } else if (end.x < safariGateX) {
      const mouth = { x: safariGateX + 1, z: safariMiddleZ }
      middle = safariOpen() ? [...safariDeckRoute(start, mouth), ...enterLand(end)] : safariDeckRoute(start, { x: safariBoomX + 0.4, z: safariMiddleZ })
    } else middle = safariDeckRoute(start, end)
    return middle.length ? [...head, ...middle, ...tail] : []
  }
  // Trips to/from the cemetery island chain to the bridge foot on the west
  // land, then straight over the footbridge and through the cemetery gate.
  // The island is inside the routing bounds, but a plain visibility line
  // would cut across the sea channel the bridge exists to cross, so the
  // off-island legs stay inside the original north routing rect.
  const inCemeteryZone = (point: Point) => point.x >= cemeteryIsland.x0 && point.x <= cemeteryIsland.x1
    && point.z >= cemeteryIsland.z0 && point.z <= cemeteryIsland.z1
  const onBridge = (point: Point) => point.x > cityStreet.x1
  const bridgeNorth: Point = { x: cemeteryGateX, z: -6 }
  const northRouteLand: Rect = { ...cityRouteLand, z0: cityWestLand.z0 }
  if (inCemeteryZone(to) && !inCemeteryZone(from)) {
    const head = onBridge(from)
      ? [...avoidSolids(from, cityStreetMouth, cityRouteLand), ...avoidSolids(cityStreetMouth, bridgeNorth, northRouteLand)]
      : avoidSolids(from, bridgeNorth, northRouteLand)
    const tail = avoidSolids(cemeteryGateIn, to, cemeteryIsland)
    return head.length && tail.length ? [...head, cemeteryGateIn, ...tail] : []
  }
  if (inCemeteryZone(from) && !inCemeteryZone(to)) {
    const head = avoidSolids(from, cemeteryGateIn, cemeteryIsland)
    const tail = onBridge(to)
      ? [...avoidSolids(bridgeNorth, cityStreetMouth, northRouteLand), ...avoidSolids(cityStreetMouth, to, cityRouteLand)]
      : avoidSolids(bridgeNorth, to, northRouteLand)
    return head.length && tail.length ? [...head, bridgeNorth, ...tail] : []
  }
  if (inCemeteryZone(from) && inCemeteryZone(to)) return avoidSolids(from, to, cemeteryIsland)
  const startBridge = onBridge(from)
  const endBridge = onBridge(to)
  if (startBridge && endBridge) return avoidSolids(from, to, cityRouteLand)
  if (startBridge) {
    const head = avoidSolids(from, cityStreetMouth, cityRouteLand)
    if (!head.length) return []
    const street = avoidSolids(cityStreetMouth, to, cityRouteLand)
    return street.length ? [...head, ...street] : []
  }
  if (endBridge) {
    const street = avoidSolids(from, cityStreetMouth, cityRouteLand)
    if (!street.length) return []
    const head = avoidSolids(cityStreetMouth, to, cityRouteLand)
    return head.length ? [...street, ...head] : []
  }
  return avoidSolids(from, to, cityRouteLand)
}

// Scratch for the region intervals of one segment. route() asks this question
// tens of thousands of times per solve, so the answer must not allocate or sort:
// a segment touches at most one interval per walkable region. `regions` is
// exported, so the scratch grows to match it rather than silently dropping the
// intervals past a length it captured at load.
let intervalStart = new Float64Array(0)
let intervalEnd = new Float64Array(0)

// True when every point of the segment from->to lies inside the union of the
// walkable regions. Wall strips, rail lines and water gaps belong to no region,
// so a segment that leaves walkable ground fails here even when it misses every
// solid - exactly the walks the constrained walker cannot follow.
// Coverage is the longest prefix [0, covered] the intervals can reach, by
// repeatedly taking the furthest end among the intervals that start inside it:
// the same answer as sorting them and merging, without the sort.
export function segmentOnWalkableGround(from: Point, to: Point): boolean {
  // A position that is not a number describes no walk. The sorted version read
  // it as a failed segment; a NaN component must not slip through as "the axis
  // that does not move is inside".
  if (!Number.isFinite(from.x) || !Number.isFinite(from.z) || !Number.isFinite(to.x) || !Number.isFinite(to.z)) return false
  const minX = Math.min(from.x, to.x)
  const maxX = Math.max(from.x, to.x)
  const minZ = Math.min(from.z, to.z)
  const maxZ = Math.max(from.z, to.z)
  const dx = to.x - from.x
  const dz = to.z - from.z
  const list = regions.open
  if (intervalStart.length < list.length) {
    intervalStart = new Float64Array(list.length)
    intervalEnd = new Float64Array(list.length)
  }
  let count = 0
  for (let i = 0; i < list.length; i++) {
    const rect = list[i]
    if (rect.x1 < minX || rect.x0 > maxX || rect.z1 < minZ || rect.z0 > maxZ) continue
    let t0 = 0
    let t1 = 1
    if (dx < -1e-9 || dx > 1e-9) {
      const a = (rect.x0 - from.x) / dx
      const b = (rect.x1 - from.x) / dx
      t0 = Math.max(t0, Math.min(a, b))
      t1 = Math.min(t1, Math.max(a, b))
    } else if (from.x < rect.x0 || from.x > rect.x1) continue
    if (dz < -1e-9 || dz > 1e-9) {
      const a = (rect.z0 - from.z) / dz
      const b = (rect.z1 - from.z) / dz
      t0 = Math.max(t0, Math.min(a, b))
      t1 = Math.min(t1, Math.max(a, b))
    } else if (from.z < rect.z0 || from.z > rect.z1) continue
    if (t0 > t1) continue
    intervalStart[count] = t0
    intervalEnd[count] = t1
    count++
  }
  let covered = 0
  for (;;) {
    let reach = covered
    for (let i = 0; i < count; i++) {
      if (intervalStart[i] > covered + 1e-6) continue
      if (intervalEnd[i] > reach) reach = intervalEnd[i]
    }
    if (reach <= covered) return covered >= 1 - 1e-6
    covered = reach
    if (covered >= 1 - 1e-6) return true
  }
}

// Centres of every pairwise overlap between walkable regions. Region junctions
// without nearby obstacles (the back-lane mouths, the pier-bridge overlap) offer
// no corner nodes, so the pathfinder gets these portals to turn through.
const regionPortals: Point[] = (() => {
  const portals: Point[] = []
  const list = regions.open
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      const x0 = Math.max(a.x0, b.x0)
      const x1 = Math.min(a.x1, b.x1)
      const z0 = Math.max(a.z0, b.z0)
      const z1 = Math.min(a.z1, b.z1)
      if (x1 - x0 <= 1e-6 || z1 - z0 <= 1e-6) continue
      portals.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 })
    }
  }
  return portals
})()

// The portal nodes depend only on the walkable regions and the solids, and the
// solids change with setFestivalCrane() alone: snap them once instead of
// re-snapping every portal on every leg of every route.
let portalNodeCache: Point[] | undefined

function portalNodes(): Point[] {
  if (!portalNodeCache) {
    const nodes: Point[] = []
    for (const portal of regionPortals) {
      // No rect filter here: portals outside the leg bounding box still anchor
      // detours, and region coverage in clear() rejects any hop off the ground.
      const point = constrain({ x: portal.x, z: portal.z }, true)
      if (point.x === portal.x && point.z === portal.z) nodes.push(point)
    }
    portalNodeCache = nodes
  }
  return portalNodeCache
}

// The corners a walk can turn at within one rectangle. Nothing in them moves, so
// they are worked out once, and which corner sees which is remembered as it is asked.
type Corners = { obstacles: Rect[]; nodes: Point[]; sees: Int8Array }
const cornerCache = new Map<string, Corners>()
function cornersIn(rect: Rect, phoService = false): Corners {
  const blockers = phoService ? phoServiceSolids : solids.open
  const key = `${rect.x0},${rect.x1},${rect.z0},${rect.z1},${blockers.length},${phoService}`
  const known = cornerCache.get(key)
  if (known) return known
  const padding = playerRadius + 0.035
  const obstacles = blockers.filter((b) => b.z1 + padding >= rect.z0 && b.z0 - padding <= rect.z1
    && b.x1 + padding >= rect.x0 && b.x0 - padding <= rect.x1)
  const nodes: Point[] = []
  for (const b of obstacles) {
    for (const x of [b.x0 - padding, b.x1 + padding]) {
      if (x < rect.x0 || x > rect.x1) continue
      for (const z of [b.z0 - padding, b.z1 + padding]) {
        if (z < rect.z0 || z > rect.z1) continue
        const point = constrain({ x, z }, true, phoService)
        if (point.x === x && point.z === z) nodes.push(point)
      }
    }
  }
  if (!phoService) nodes.push(...portalNodes())
  const corners = { obstacles, nodes, sees: new Int8Array(nodes.length * nodes.length) }
  cornerCache.set(key, corners)
  return corners
}

function clearLeg(a: Point, b: Point, obstacles: readonly Rect[]): boolean {
  const minX = Math.min(a.x, b.x) - playerRadius
  const maxX = Math.max(a.x, b.x) + playerRadius
  const minZ = Math.min(a.z, b.z) - playerRadius
  const maxZ = Math.max(a.z, b.z) + playerRadius
  const delta = { x: b.x - a.x, z: b.z - a.z }
  for (let i = 0; i < obstacles.length; i++) {
    const obstacle = obstacles[i]
    if (obstacle.x1 < minX || obstacle.x0 > maxX || obstacle.z1 < minZ || obstacle.z0 > maxZ) continue
    const hit = segmentHits(a, delta, obstacle, playerRadius - 0.001)
    // A leg that starts inside the halo reports 0, and 0 has always read as
    // clear here: a player wedged against furniture keeps a way out instead of
    // being told there is no route at all. Keep the escape.
    if (hit !== undefined && hit !== 0) return false
  }
  return segmentOnWalkableGround(a, b)
}

// Shortest visible path around the expanded obstacle corners within either walkable rectangle.
function avoidSolids(from: Point, to: Point, rect: Rect, phoService = false): Point[] {
  const { obstacles, nodes, sees } = cornersIn(rect, phoService)
  return shortestWay(from, to, nodes, sees, (a, b) => clearLeg(a, b, obstacles))
}

export function route(from: Point, to: Point, open: boolean, phoService = false): Point[] {
  if (phoService) return avoidSolids(constrain({ ...from }, true, true), constrain({ ...to }, true, true), phoRoom, true)
  if (!open) return [to]
  // From one world to the other the way leads to the gate, and through it.
  if (onOtherSide(from.x)) return onOtherSide(to.x) ? otherRoute(from, to) : toTheGate(from)
  if (onOtherSide(to.x)) return [...route(from, gateArrival, open), { x: farGate.x, z: farGate.z - 0.3 }]
  const path = routeWalkable(
    constrain({ x: from.x, z: from.z }, true),
    constrain({ x: to.x, z: to.z }, true),
  )
  // The legs reuse shared points: the two gate posts are module constants and
  // the portal nodes are cached across calls. Hand out fresh waypoints so a
  // caller that edits one cannot move the world for every later route.
  for (let i = 0; i < path.length; i++) path[i] = { x: path[i].x, z: path[i].z }
  return path
}

function routeWalkable(from: Point, to: Point): Point[] {
  // Water crossings are routed through the two ends of each bridge.
  const startWharf = onWharf(from)
  const endWharf = onWharf(to)
  if (startWharf || endWharf) {
    const jettyMouth = { x: wharfJetty.x0 + 0.05, z: wharfEntry.z }
    const onDeck = (point: Point) => point.x >= wharfDeck.x0 && point.x <= wharfDeck.x1
    const inner = (point: Point) => onDeck(point) ? point : point.x < wharfDeck.x0 ? wharfEntry : jettyMouth
    const approach = startWharf ? [] : routeWalkable(from, wharfMouth)
    const departure = endWharf ? [] : routeWalkable(wharfMouth, to)
    const a = startWharf ? inner(from) : wharfEntry
    const b = endWharf ? inner(to) : wharfEntry
    const deck = avoidSolids(a, b, wharfDeck)
    if ((!startWharf && !approach.length) || (!endWharf && !departure.length) || !deck.length) return []
    return [...approach, ...(from === a ? [] : [a]), ...deck, ...(endWharf ? (to === b ? [] : [to]) : [wharfMouth, ...departure])]
  }
  const onConcert = (point: Point) => point.z > forecourt.z1 &&
    point.z <= concertStageLot.z1 && point.x >= concertStageLot.x0 && point.x <= concertStageLot.x1
  const startConcert = onConcert(from)
  const endConcert = onConcert(to)
  if (startConcert || endConcert) {
    const shore = { x: 0, z: forecourt.z1 }
    const platform = { x: 0, z: concertStageLot.z0 + 0.2 }
    if (startConcert && endConcert) return avoidSolids(from, to, concertStageLot)
    const land = startConcert ? routeWalkable(shore, to) : routeWalkable(from, shore)
    const sea = startConcert ? avoidSolids(from, platform, concertStageLot) : avoidSolids(platform, to, concertStageLot)
    if (!land.length || !sea.length) return []
    return startConcert ? [...sea, shore, ...land] : [...land, platform, ...sea]
  }
  // The city is across the footbridge: every trip between club and city passes the gate portal.
  const inCity = (point: Point) => point.x < -18
  const startCity = inCity(from)
  const endCity = inCity(to)
  if (startCity || endCity) {
    if (startCity && endCity) return cityRoute(from, to)
    if (startCity) {
      const leg = cityRoute(from, cityPortalIn)
      if (!leg.length) return []
      const tail = routeWalkable(cityPortalOut, to)
      if (!tail.length) return []
      return [...leg, ...tail]
    }
    const leg = routeWalkable(from, cityPortalOut)
    if (!leg.length) return []
    const tail = cityRoute(cityPortalIn, to)
    if (!tail.length) return []
    return [...leg, cityPortalIn, ...tail]
  }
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
    const shore = routeWalkable(reachesDock ? pier : from, leavesDock ? pier : to)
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
    const through = routeWalkable(innerStart, innerEnd)
    if (!through.length) return []
    return [...(startBalcony ? [portal] : []), ...through, ...(endBalcony ? [to] : [])]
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
    const through = routeWalkable(exit, entry)
    if (!through.length) return []
    return [...(startCorner ? [exit] : []), ...through, ...(endCorner ? [to] : [])]
  }
  if (startSide || endSide) {
    if (startSide && startSide === endSide) return avoidSolids(from, to, startSide)
    const entry = (r: Rect) => ({ x: (r.x0 + r.x1) / 2, z: 21.05 })
    const sideExit = startSide ? entry(startSide) : from
    const sideEntry = endSide ? entry(endSide) : to
    const through = routeWalkable(sideExit, sideEntry)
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

export function advanceWalkRoute(at: Point, walk: { waypoints: Point[]; blockedFor: number }, seconds: number, open: boolean, speedMultiplier = 1, phoService = false) {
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
    const next = walkStep(at, at.x + dx / left * step, at.z + dz / left * step, open, phoService)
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

// The player radius leaves a gap outside the camera margin at shared posts.
// Largest fraction of the segment that keeps the camera clear of obstacles.
export function clipCamera(from: Point, delta: Point, open: boolean, sealed = false, extra: readonly Rect[] = []) {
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
  for (const rect of [...(sealed ? [...list, doorPane] : list), ...extra]) {
    const enter = segmentHits(from, delta, rect, cameraMargin)
    if (enter !== undefined && enter > 0) best = Math.min(best, enter)
  }
  return best < 1 ? Math.max(0, best - 0.002) : 1
}

export const kamehamehaMargin = 0.08
const safariBoothRect: Rect = around(safariBooth.x, safariBooth.z, safariBooth.halfX, safariBooth.halfZ)
const safariBoomRect: Rect = { x0: safariBoomX - 0.15, x1: safariBoomX + 0.15, z0: safariBridge.z0, z1: safariBridge.z1 }

/**
 * Pure deterministic ray clip for Goku's Kamehameha beam in world XZ.
 * Uses a slim 0.08 m beam margin so beams pass cleanly through doorways
 * while stopping at walls, pillars, trees, stalls, buildings, and other-side solids.
 * Excludes leafy cameraTrees canopies (waist-high trunks are already in solids.open).
 */
export function clipKamehameha(
  from: Point,
  dirX: number,
  dirZ: number,
  maxReach: number,
  open: boolean,
  extra: readonly Rect[] = [],
): { distance: number; hit: boolean } {
  if (!(maxReach > 0)) return { distance: 0, hit: false }
  const len = Math.hypot(dirX, dirZ)
  if (len < 1e-9) return { distance: maxReach, hit: false }
  const nx = dirX / len
  const nz = dirZ / len
  const delta: Point = { x: nx * maxReach, z: nz * maxReach }
  let best = 1
  let hit = false
  const checkRect = (rect: Rect) => {
    const enter = segmentHits(from, delta, rect, kamehamehaMargin)
    if (enter !== undefined && enter >= 0 && enter < best) {
      best = enter
      hit = true
    }
  }
  const checkWalls = () => {
    for (const { x, z, sin, cos, bounds } of wallBlockers) {
      const startX = from.x - x
      const startZ = from.z - z
      const enter = segmentHits(
        { x: cos * startX - sin * startZ, z: sin * startX + cos * startZ },
        { x: cos * delta.x - sin * delta.z, z: sin * delta.x + cos * delta.z },
        bounds, kamehamehaMargin,
      )
      if (enter !== undefined && enter >= 0 && enter < best) {
        best = enter
        hit = true
      }
    }
  }
  if (open && onOtherSide(from.x)) {
    for (const rect of otherSolids) checkRect(rect)
  } else if (open) {
    checkWalls()
    for (const rect of perimeterBlockers) checkRect(rect)
    for (const rect of solids.open) checkRect(rect)
    if (onSafari(from.x, from.z)) {
      checkRect(safariBoothRect)
      if (!safariOpen()) checkRect(safariBoomRect)
      const obstacles = safariObstaclesAlong(from.x, from.z, from.x + delta.x, from.z + delta.z)
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i]
        checkRect(around(obs.x, obs.z, obs.r, obs.r))
      }
    }
  } else {
    checkWalls()
    for (const rect of blockers.closed) checkRect(rect)
    for (const rect of solids.closed) checkRect(rect)
  }
  for (const rect of extra) checkRect(rect)
  return { distance: hit ? best * maxReach : maxReach, hit }
}

// Player is still in the foyer, not yet in the doorway.
export const insideFoyer = (x: number, z: number) =>
  x >= foyer.x0 && x <= foyer.x1 && z >= foyer.z0 && z <= stadiumFoyerLimit(x, 0.4)

// Highest camera height at a spot: under the canopy the camera must not climb over its roof.
export function cameraCeiling(x: number, z: number, open: boolean) {
  if (!open) return Infinity
  if (onOtherSide(x)) return insideHouse(x, z) ? houseCeiling(x) - 0.35 : Infinity
  const under = (rect: Rect) => x > rect.x0 - 0.4 && x < rect.x1 + 0.4 && z > rect.z0 - 0.4 && z < rect.z1 + 0.4
  if (under(shelter)) return 2.55
  if (under(roof)) return roofHeight - 0.4
  // In the shops and the nursing-home lobby the camera stays under the lobby
  // ceiling, so it never climbs into the solid upper floors and loses the room.
  for (const { interior, doorway } of cityEnterables) {
    if (under(interior) || under(doorway)) return nursingHome.lobbyH - 0.35
  }
  return Infinity
}

// Whether the walker is in a room with a roof over it. The camera then comes
// closer and stays under the ceiling (`cameraCeiling`), so the room keeps its
// roof. Every building in `cityEnterables` counts by itself.
export function inRoofedRoom(x: number, z: number) {
  if (onOtherSide(x)) return insideHouse(x, z)
  const within = (rect: Rect) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1
  for (const { interior, doorway } of cityEnterables) if (within(interior) || within(doorway)) return true
  return false
}

export const lobbyWalkPace = 1.4
export const lobbySprintPace = 2

export function outdoorWalkPace(point: Point, _open?: boolean) {
  return !inRoofedRoom(point.x, point.z) && !insideCircus(point) && !onShipDeck(point) &&
    !onSafari(point.x, point.z) && !onOtherSide(point.x) ? lobbyWalkPace : 1
}

export function resolveLobbyWalkPace(point: Point, open: boolean, sprint: boolean, freeWalk = true) {
  const base = outdoorWalkPace(point, open)
  return freeWalk && sprint && base > 1 ? lobbySprintPace : base
}

// The doorway of the enterable city building whose interior holds the point:
// with the player inside, the camera clips against that door (the same sealed
// pane the club foyer uses) so it never drifts out and stares at the wall.
export function cityDoorwayAt(x: number, z: number): Rect | undefined {
  for (const entry of cityEnterables) {
    const room = entry.interior
    if (x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1) return entry.doorway
  }
  return undefined
}

// True when the straight walk from->to stays on walkable ground and clear of
// every wall and solid. Room enclosures are handled by ground coverage itself:
// a join that leaves a shop through its doorway crosses the doorway region and
// passes, while a join through a wall crosses ground no region covers and fails.
export function isWalkSegmentClear(from: Point, to: Point): boolean {
  if (!segmentOnWalkableGround(from, to)) return false
  const delta = { x: to.x - from.x, z: to.z - from.z }
  const margin = playerRadius - 0.001
  for (const { x, z, sin, cos, bounds } of wallBlockers) {
    const startX = from.x - x
    const startZ = from.z - z
    if (segmentHits(
      { x: cos * startX - sin * startZ, z: sin * startX + cos * startZ },
      { x: cos * delta.x - sin * delta.z, z: sin * delta.x + cos * delta.z },
      bounds,
      margin,
    ) !== undefined) return false
  }
  for (const obstacle of solids.open) {
    if (segmentHits(from, delta, obstacle, margin) !== undefined) return false
  }
  return true
}
