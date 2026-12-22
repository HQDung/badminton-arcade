// What lies on the ground of the whole world, seen from above and drawn from
// the walk map's own numbers, for the city map and the corner radar. No DOM.
import { ARENA } from './grandPrix'
import { stadiumBack, stadiumFrontRim, stadiumHalfWidth, stadiumSideStart } from './stadiumLayout'
import {
  aisleEndZ, allotmentPlots, cemeteryBamboo, cemeteryBanyan, cemeteryBridge, cemeteryGateX, cemeteryGraves, cemeteryHallSolid,
  cemeteryIsland, cemeteryPond, cemeterySpots, cityBridge, cityBuildings, cityLand, cityNorthLand, cityNorthYard, cityPlayground,
  cityWestLand, coastalBalcony, festivalPier, festivalWalk, foodStalls, houseSolids, marketStalls, nursingHome, parkLake, pierDeck,
  plaza, shipDeck, stadiumLawn, shipGangway, type Point, type Rect,
} from './walkmap'

export type GroundKind =
  | 'paving' | 'grass' | 'water' | 'deck' | 'court' | 'soil' | 'night' | 'nightWalk' | 'thicket'
  | 'arena' | 'stands' | 'building' | 'home' | 'house' | 'roof' | 'shop' | 'stall' | 'food' | 'ship' | 'stone'
export type Ground = { kind: GroundKind; shape: readonly Point[] }

const box = ({ x0, x1, z0, z1 }: Rect): Point[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
const around = (x: number, z: number, hx: number, hz: number) => box({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })
const oval = (x: number, z: number, rx: number, rz: number) => Array.from({ length: 36 }, (_, i): Point => (
  { x: x + Math.cos(i * Math.PI / 18) * rx, z: z + Math.sin(i * Math.PI / 18) * rz }
))
const of = (kind: GroundKind, ...shapes: readonly (readonly Point[])[]): Ground[] => shapes.map((shape) => ({ kind, shape }))

const rim = stadiumFrontRim.map(([x, z]): Point => ({ x, z }))
const rear = stadiumHalfWidth - (stadiumSideStart - stadiumBack)
const stadium: Point[] = [
  ...rim, ...[...rim].reverse().map(({ x, z }) => ({ x: -x, z })),
  { x: -stadiumHalfWidth, z: stadiumSideStart }, { x: -rear, z: stadiumBack }, { x: rear, z: stadiumBack }, { x: stadiumHalfWidth, z: stadiumSideStart },
]
const { x0, x1, z0, z1 } = shipDeck
const bow = (x0 + x1) / 2

// Bottom to top.
export const cityGround: readonly Ground[] = [
  // The green quay the fishing walk crosses, between the channel and the plaza.
  ...of('grass', box({ x0: -26, x1: -20.6, z0: -12, z1: 41 })),
  ...of('paving', box(cityLand), box(cityNorthLand), box(cityWestLand), box(cityPlayground), box({ ...plaza, z0: aisleEndZ })),
  // Lawns: before the club, and behind the nursing home.
  ...of('grass', around(-9.3, 28.5, 6.4, 3.8), around(9.3, 28.5, 6.4, 3.8), box({ ...cityNorthYard, x1: nursingHome.x1 }), box(stadiumLawn)),
  ...of('water', box(parkLake)),
  ...of('court', around(-140, 55, 4, 4)),
  ...of('soil', ...allotmentPlots.map(box)),
  ...of('stands', oval(ARENA.x, ARENA.z, ARENA.foundationRx, ARENA.foundationRz)),
  ...of('arena', oval(ARENA.x, ARENA.z, ARENA.floorRx, ARENA.floorRz)),
  ...of('deck', box(cityBridge), box(festivalWalk), box(festivalPier), box(pierDeck), box(coastalBalcony), box(shipGangway), around(-90, 60, 4, 2)),
  ...of('ship', [{ x: x0, z: z0 }, { x: bow, z: z0 - 5 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]),
  ...of('building', stadium),
  ...of('home', box(nursingHome)),
  ...of('shop', ...cityBuildings.map(box)),
  ...of('house', ...houseSolids.map(box)),
  ...of('stall', ...marketStalls.map(box)),
  ...of('food', ...foodStalls.map(box)),
  ...of('night', box(cemeteryIsland)),
  ...of('nightWalk', around(cemeteryGateX, -37, 2, 19), oval(cemeteryPond.x, cemeteryPond.z, cemeteryPond.rx + 3, cemeteryPond.rz + 3),
    around(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z, 5, 4)),
  ...of('water', oval(cemeteryPond.x, cemeteryPond.z, cemeteryPond.rx, cemeteryPond.rz), around(cemeterySpots.ferry.x + 4, cemeterySpots.ferry.z - 3, 11, 4)),
  ...of('stone', ...cemeteryGraves.map(({ x, z }) => around(x, z, 1.2, 1.4))),
  ...of('thicket', box(cemeteryBamboo), oval(cemeteryBanyan.x, cemeteryBanyan.z, 5, 5), oval(cemeterySpots.grove.x, cemeterySpots.grove.z, 7, 7)),
  ...of('roof', box(cemeteryHallSolid), around(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z, 3, 2.4), around(cemeterySpots.bell.x, cemeterySpots.bell.z, 2.4, 2.4)),
  ...of('deck', box(cemeteryBridge)),
]
