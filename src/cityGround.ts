// What lies on the ground of the whole world, seen from above and drawn from
// the walk map's own numbers, for the city map and the corner radar. No DOM.
import { tentOutline } from './circusLayout'
import { flightPool } from './flightLayout'
import { boxingOutline } from './boxingLayout'
import { cityAvenues, cityBeach, cityLanes, cityLots, cityRoundabout, clubLink, clubSpine } from './cityPlan'
import { casiloSite } from './casiloLayout'
import { concertBridge, concertStageLot, concertSolids, concertStageBounds } from './games/tuan-tour/layout'
import { ARENA } from './games/wheelchair-race'
import { creekLines, habitatOutline, habitats, roadLine, safariBridge, safariLanding, safariOutline } from './safariLand'
import { stadiumBack, stadiumFrontRim, stadiumHalfWidth, stadiumSideStart } from './stadiumLayout'
import {
  aisleEndZ, cemeteryBamboo, cemeteryBanyan, cemeteryBridge, cemeteryGateX, cemeteryGraves, cemeteryHallSolid,
  cemeteryIsland, cemeteryPond, cemeterySpots, cityBridge, cityBuildings, cityLand, cityNorthLand, cityPlayground,
  cityWestLand, parkSouth, cityKitePark, coastalBalcony, houseSolids, nursingHome, parkLake, parkPlan, pierDeck,
  plaza, shipDeck, shipGangway, type Point, type Rect,
} from './walkmap'

import { gateBridge, gateDeck } from './gateLayout'
import { baitHut, wharfBridge, wharfDeck, wharfJetty } from './wharfLayout'

export type GroundKind =
  | 'street' | 'beach' | 'play' | 'shopping' | 'care' | 'living' | 'seaside' | 'free' | 'paving' | 'grass' | 'water' | 'deck' | 'night' | 'nightWalk' | 'thicket'
  | 'arena' | 'stands' | 'building' | 'home' | 'house' | 'roof' | 'shop' | 'ship' | 'stone'
  | 'safari' | 'habitat' | 'creek' | 'track' | 'stage'
// A habitat brings its own colour.
export type Ground = { kind: GroundKind; shape: readonly Point[]; color?: string }

const box = ({ x0, x1, z0, z1 }: Rect): Point[] => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]
const around = (x: number, z: number, hx: number, hz: number) => box({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })
const oval = (x: number, z: number, rx: number, rz: number) => Array.from({ length: 36 }, (_, i): Point => (
  { x: x + Math.cos(i * Math.PI / 18) * rx, z: z + Math.sin(i * Math.PI / 18) * rz }
))
// The inner edge of a ring, walked back the other way.
const inside = (ring: readonly Point[], wide = 1.5) => {
  const x = ring.reduce((sum, p) => sum + p.x, 0) / ring.length, z = ring.reduce((sum, p) => sum + p.z, 0) / ring.length
  return [...ring, ring[0]].map((p): Point => {
    const away = Math.hypot(p.x - x, p.z - z), k = (away - wide) / away
    return { x: x + (p.x - x) * k, z: z + (p.z - z) * k }
  }).reverse()
}
const of = (kind: GroundKind, ...shapes: readonly (readonly Point[])[]): Ground[] => shapes.map((shape) => ({ kind, shape }))

const rim = stadiumFrontRim.map(([x, z]): Point => ({ x, z }))
const rear = stadiumHalfWidth - (stadiumSideStart - stadiumBack)
const stadium: Point[] = [
  ...rim, ...[...rim].reverse().map(({ x, z }) => ({ x: -x, z })),
  { x: -stadiumHalfWidth, z: stadiumSideStart }, { x: -rear, z: stadiumBack }, { x: rear, z: stadiumBack }, { x: stadiumHalfWidth, z: stadiumSideStart },
]
const { x0, x1, z0, z1 } = shipDeck
const bow = (x0 + x1) / 2

// The safari's road, as one ribbon: out along one side and back along the other.
const lap = roadLine(9)
const side = (off: number) => lap.map((p, i): Point => {
  const a = lap[(i + lap.length - 1) % lap.length]
  const b = lap[(i + 1) % lap.length]
  const long = Math.hypot(b.x - a.x, b.z - a.z)
  return { x: p.x - (b.z - a.z) / long * off, z: p.z + (b.x - a.x) / long * off }
})
const [outer, inner] = [side(3.6), side(-3.6)]

// A creek as a ribbon, from its spring to its mouth.
const river = (line: readonly Point[]): Point[] => {
  const bank = (off: number) => line.map((p, i): Point => {
    const a = line[Math.max(0, i - 1)]
    const b = line[Math.min(line.length - 1, i + 1)]
    const long = Math.hypot(b.x - a.x, b.z - a.z)
    return { x: p.x - (b.z - a.z) / long * off, z: p.z + (b.x - a.x) / long * off }
  })
  return [...bank(3.2), ...bank(-3.2).reverse()]
}

const areaKind = { play: 'play', shop: 'shopping', care: 'care', home: 'living', sea: 'seaside' } as const

// Bottom to top.
export const cityGround: readonly Ground[] = [
  // The green quay under the bridge, between the channel and the plaza.
  ...of('grass', box({ x0: -26, x1: -20.6, z0: -12, z1: 41 })),
  ...of('paving', box(cityLand), box(cityNorthLand), box(cityWestLand), box(cityPlayground), box({ ...plaza, z0: aisleEndZ })),
  // The lots, each in the colour of its area; the free ones stay blank.
  ...cityLots.map(({ rect, area, free }): Ground => ({ kind: free ? 'free' : areaKind[area], shape: box(rect) })),
  // The park's new half.
  ...of('grass', [{ x: parkSouth.x0, z: parkSouth.z0 }, { x: parkSouth.x1, z: parkSouth.z0 }, { x: parkSouth.x1, z: cityKitePark.z0 }, { x: parkSouth.x0, z: cityKitePark.z0 }]),
  ...of('beach', box({ ...cityBeach, x0: -170 })),
  ...of('building', tentOutline(), boxingOutline()),
  ...of('street', ...cityLanes.map(box), ...cityAvenues.map(box), oval(cityRoundabout.x, cityRoundabout.z, cityRoundabout.r, cityRoundabout.r)),
  // Lawns before the club.
  ...of('grass', around(-9.3, 28.5, 6.4, 3.8), around(9.3, 28.5, 6.4, 3.8)),
  ...of('street', box(clubSpine), box(clubLink)),
  ...of('water', box(parkLake), flightPool()),
  // The garden in the kite park: the stone path, five beds and the lotus pond.
  ...of('paving', [...parkPlan.path, parkPlan.path[0], ...inside(parkPlan.path)]),
  ...Object.entries(parkPlan.beds).flatMap(([id, bed]) => of(id === 'sen' ? 'water' : 'thicket', oval(bed.x, bed.z, bed.rx, bed.rz))),
  ...of('stands', oval(ARENA.x, ARENA.z, ARENA.foundationRx, ARENA.foundationRz)),
  ...of('arena', oval(ARENA.x, ARENA.z, ARENA.floorRx, ARENA.floorRz)),
  ...of('deck', box(cityBridge), ...[concertBridge, concertStageLot].map(box), box(wharfBridge), box(wharfDeck), box(wharfJetty), ...[gateBridge, gateDeck].map(box), box(pierDeck), box(coastalBalcony), box(shipGangway)),
  ...of('ship', [{ x: x0, z: z0 }, { x: bow, z: z0 - 5 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]),
  ...of('building', stadium, ...concertSolids.map(box), [{ x: casiloSite.x0, z: casiloSite.z0 }, { x: casiloSite.x1, z: casiloSite.z0 }, { x: casiloSite.x1, z: casiloSite.z1 }, { x: casiloSite.x0, z: casiloSite.z1 }]),
  ...of('stage', box(concertStageBounds)),
  ...of('home', box(nursingHome)),
  ...of('shop', ...cityBuildings.map(box), box(baitHut)),
  ...of('house', ...houseSolids.map(box)),
  ...of('night', box(cemeteryIsland)),
  ...of('nightWalk', around(cemeteryGateX, -37, 2, 19), oval(cemeteryPond.x, cemeteryPond.z, cemeteryPond.rx + 3, cemeteryPond.rz + 3),
    around(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z, 5, 4)),
  ...of('water', oval(cemeteryPond.x, cemeteryPond.z, cemeteryPond.rx, cemeteryPond.rz), around(cemeterySpots.ferry.x + 4, cemeterySpots.ferry.z - 3, 11, 4)),
  ...of('stone', ...cemeteryGraves.map(({ x, z }) => around(x, z, 1.2, 1.4))),
  ...of('thicket', box(cemeteryBamboo), oval(cemeteryBanyan.x, cemeteryBanyan.z, 5, 5), oval(cemeterySpots.grove.x, cemeterySpots.grove.z, 7, 7)),
  ...of('roof', box(cemeteryHallSolid), around(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z, 3, 2.4), around(cemeterySpots.bell.x, cemeterySpots.bell.z, 2.4, 2.4)),
  ...of('deck', box(cemeteryBridge)),
  ...of('safari', safariOutline()),
  ...habitats.map(({ id, color }): Ground => ({ kind: 'habitat', shape: habitatOutline(id), color })),
  ...of('creek', ...creekLines(9).map(river)),
  ...of('track', [...outer, outer[0], inner[0], ...[...inner].reverse()]),
  ...of('deck', box(safariBridge), box(safariLanding)),
]
