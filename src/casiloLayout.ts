// Casilô — Bình Minh City's casino-inspired indoor games house.
// Pure plan geometry: exterior shell, four storeys, room bounds for all
// eleven furnished game areas, model catalogue, floor-directory data and
// camera limits. No DOM or Babylon imports. The Forma generator, the 3D
// viewer, the city adapter and the tests all read these same numbers.

export type CasiloRect = { x0: number; x1: number; z0: number; z1: number }
export type CasiloPoint = { x: number; z: number }
export type CasiloFloorId = 0 | 1 | 2 | 3

export type CasiloGameId =
  | 'xi-dach' | 'holdem' | 'tien-len' | 'chess' | 'xiangqi'
  | 'bowling' | 'pool' | 'darts' | 'dominoes' | 'carrom' | 'air-hockey'

export type CasiloFloorModelId = 'lobby' | 'floor-1' | 'floor-2' | 'floor-3'
export type CasiloModelId = 'exterior' | CasiloFloorModelId | CasiloGameId

export const casiloGameIds: readonly CasiloGameId[] = [
  'xi-dach', 'holdem', 'tien-len', 'chess', 'xiangqi',
  'bowling', 'pool', 'darts', 'dominoes', 'carrom', 'air-hockey',
]
export const casiloModelIds: readonly CasiloModelId[] = [
  'exterior', 'lobby', 'floor-1', 'floor-2', 'floor-3', ...casiloGameIds,
]
// Stations that have a playable bot and 1v1 session; the rest stay Coming soon.
export const casiloPlayableGames: readonly CasiloGameId[] = ['xi-dach', 'holdem', 'tien-len', 'bowling', 'xiangqi', 'chess']

// Shell dimensions in metres, shared by the Forma source and runtime.
// Local coordinates: x -14..14 east-west, z -7..7 south-north, +Y up;
// the entrance faces -Z. The doors and stairs are model-only in this phase.
export const casiloShell = {
  width: 28,
  depth: 14,
  wall: 0.4,
  levels: 4,
  door: { x: 0, width: 3.2, height: 2.8 },
} as const

// Owner-approved mainland parcel (option A): a clear 28 x 14 m lot
// opposite the cemetery, between four streets. The two column-C south
// free lots that it spans leave the free list; no street changes here.
export const casiloSite: CasiloRect = { x0: -136.5, x1: -108.5, z0: 12, z1: 26 }
export const casiloCentre: CasiloPoint = {
  x: (casiloSite.x0 + casiloSite.x1) / 2,
  z: (casiloSite.z0 + casiloSite.z1) / 2,
}
export const casiloSize = {
  width: casiloSite.x1 - casiloSite.x0,
  depth: casiloSite.z1 - casiloSite.z0,
}
export const casiloAreaM2 = casiloSize.width * casiloSize.depth
export const casiloLocal: CasiloRect = {
  x0: -casiloSize.width / 2, x1: casiloSize.width / 2,
  z0: -casiloSize.depth / 2, z1: casiloSize.depth / 2,
}

// Street stop in front of the south door, on the pavement clear of the road.
export const casiloStop: { x: number; z: number; bounds: CasiloRect } = {
  x: casiloCentre.x,
  z: casiloSite.z0 - 0.95,
  bounds: { x0: casiloCentre.x - 3.1, x1: casiloCentre.x + 3.1, z0: casiloSite.z0 - 1.45, z1: casiloSite.z0 - 0.2 },
}

export type CasiloFloor = {
  id: CasiloFloorId
  model: CasiloFloorModelId
  name: string
  floorY: number
  ceilingY: number
  clearHeight: number
  roof: boolean
}

// Exported Forma floors are baked at these heights; the ceiling slab above
// each storey is intact and the orbit camera stays below it.
export const casiloFloors: readonly CasiloFloor[] = [
  { id: 0, model: 'lobby', name: 'Sảnh Mơ', floorY: 0, ceilingY: 4.2, clearHeight: 4.2, roof: true },
  { id: 1, model: 'floor-1', name: 'Tầng Bạn', floorY: 4.5, ceilingY: 8.1, clearHeight: 3.6, roof: true },
  { id: 2, model: 'floor-2', name: 'Tầng Thẩm', floorY: 8.4, ceilingY: 12.0, clearHeight: 3.6, roof: true },
  { id: 3, model: 'floor-3', name: 'Tầng Động', floorY: 12.3, ceilingY: 15.9, clearHeight: 3.6, roof: true },
]
export const casiloRoofY = 16.06
export const casiloBuildingTopY = 18.7

// Blinking LED finishes on the exterior: the same names colour the Forma
// material, the Babylon fallback and the per-frame blink animation.
export type CasiloLedName = 'ledGold' | 'ledAmber' | 'ledWhite' | 'ledPink' | 'ledCyan' | 'ledRed' | 'ledGreen'
export const casiloLedNames: readonly CasiloLedName[] = [
  'ledGold', 'ledAmber', 'ledWhite', 'ledPink', 'ledCyan', 'ledRed', 'ledGreen',
]
export const casiloLedHex: Record<CasiloLedName, string> = {
  ledGold: '#ffd66b', ledAmber: '#ff9f2e', ledWhite: '#fff3d1', ledPink: '#ff4fa3',
  ledCyan: '#38e4ff', ledRed: '#ff334f', ledGreen: '#55ff9a',
}
// 0 slow glow, 1/2 opposite marquee pair, 3/4 opposite chaser pair, 5 double
// blink, 6 green breathing.
export const casiloLedModes: Record<CasiloLedName, number> = {
  ledGold: 0, ledAmber: 1, ledWhite: 2, ledPink: 3, ledCyan: 4, ledRed: 5, ledGreen: 6,
}
export const casiloLedMode = (name: string): number =>
  (casiloLedNames as readonly string[]).includes(name) ? casiloLedModes[name as CasiloLedName] : -1

export type CasiloRoomId =
  | 'lobby' | 'bar' | 'atrium' | 'lounge' | 'gallery' | 'landing'
  | CasiloGameId

export type CasiloRoom = {
  id: CasiloRoomId
  floor: CasiloFloorId
  rect: CasiloRect
  /** False for corridors and shared lobby circulation. */
  enclosed: boolean
}

const room = (id: CasiloRoomId, floor: CasiloFloorId, x0: number, x1: number, z0: number, z1: number, enclosed = true): CasiloRoom =>
  ({ id, floor, rect: { x0, x1, z0, z1 }, enclosed })

export const casiloRooms: readonly CasiloRoom[] = [
  // Ground floor: reception lobby, bar lounge, atrium and east gallery.
  room('lobby', 0, -4.4, 4.4, -6.8, -0.2),
  room('bar', 0, -13.8, -4.4, -6.8, -0.2),
  room('atrium', 0, -4.4, 4.4, -0.2, 6.8),
  room('lounge', 0, -13.8, -4.4, -0.2, 6.8),
  room('gallery', 0, 4.4, 13.8, -6.8, 6.8, false),
  // Upper floors share a south gallery corridor: game rooms open off it.
  room('gallery', 1, -13.8, 13.8, -6.8, -4.2, false),
  room('tien-len', 1, -13.8, -4.4, -4.2, 6.8),
  room('holdem', 1, -4.35, 4.35, -4.2, 6.8),
  room('xi-dach', 1, 4.4, 13.8, -4.2, 6.8),
  room('gallery', 2, -13.8, 13.8, -6.8, -4.2, false),
  room('chess', 2, -13.8, -4.4, -4.2, 6.8),
  room('xiangqi', 2, -4.35, 4.35, -4.2, 6.8),
  room('bowling', 2, 4.4, 13.8, -4.2, 6.8),
  // Third floor: a central gallery gives onto five compact activity rooms.
  room('gallery', 3, -13.8, 13.8, -0.9, 0.8, false),
  room('pool', 3, -13.8, -4.9, -6.8, -0.9),
  room('landing', 3, -4.85, 1.0, -6.8, -0.9, false),
  room('darts', 3, 1.0, 13.8, -6.8, -0.9),
  room('dominoes', 3, -13.8, -4.6, 0.8, 6.8),
  room('carrom', 3, -4.4, 4.6, 0.8, 6.8),
  room('air-hockey', 3, 4.8, 13.8, 0.8, 6.8),
]

export type CasiloGame = {
  id: CasiloGameId
  floor: CasiloFloorId
  room: CasiloRoomId
  /** Prop origin within the venue centre at floor level, metres. */
  station: CasiloPoint
  /** Rotation about +Y in radians: the prop's +Z front turns toward its door. */
  yaw: number
  /** Where a visitor stands to inspect the station from the gallery side. */
  viewSpot: CasiloPoint
  /** Collision half extents local x/z holding the whole prop incl. chairs. */
  half: { x: number; z: number }
  /** True once the station has a playable bot and 1v1 session (Xì dách first). */
  playable: boolean
  model: CasiloGameId
}

const game = (
  id: CasiloGameId, floor: CasiloFloorId, roomId: CasiloGameId,
  x: number, z: number, hx: number, hz: number, viewZ: number, yaw: number,
): CasiloGame => ({
  id, floor, room: roomId, station: { x, z }, yaw, viewSpot: { x, z: viewZ },
  half: { x: hx, z: hz }, playable: casiloPlayableGames.includes(id), model: id,
})

// Props are modelled with their front on +Z. Floors 1 and 2 open off a south
// gallery (doors at the south wall), and floor 3's north rooms also open
// south, so those props turn half a circle. Floor 3's south rooms (pool,
// darts) open from the gallery at their north, so their +Z front already
// faces the door.
const towardSouthDoor = Math.PI
export const casiloGames: readonly CasiloGame[] = [
  // Floor 1 — card salons: west Tiến lên, centre Hold'em, east Xì dách.
  game('tien-len', 1, 'tien-len', -9.1, 1.3, 1.5, 1.75, -2.6, towardSouthDoor),
  game('holdem', 1, 'holdem', 0, 1.3, 2.2, 1.7, -2.6, towardSouthDoor),
  game('xi-dach', 1, 'xi-dach', 9.1, 1.3, 1.9, 1.7, -2.6, towardSouthDoor),
  // Floor 2 — strategy and ten-pin: west chess, centre Cờ tướng, east bowling.
  game('chess', 2, 'chess', -9.1, 1.3, 1.1, 1.1, -2.6, towardSouthDoor),
  game('xiangqi', 2, 'xiangqi', 0, 1.3, 1.1, 1.2, -2.6, towardSouthDoor),
  game('bowling', 2, 'bowling', 9.1, 1.3, 3.4, 1.8, -2.6, towardSouthDoor),
  // Floor 3 — south row pool/landing/darts (doors face the gallery north),
  // north row dominoes/carrom/air hockey (doors face the gallery south).
  game('pool', 3, 'pool', -9.35, -3.85, 1.55, 1.15, -1.7, 0),
  game('darts', 3, 'darts', 7.4, -4.9, 1.9, 1.55, -1.7, 0),
  game('dominoes', 3, 'dominoes', -9.2, 3.8, 1.2, 1.2, 1.7, towardSouthDoor),
  game('carrom', 3, 'carrom', 0.1, 3.8, 1.1, 1.1, 1.7, towardSouthDoor),
  game('air-hockey', 3, 'air-hockey', 9.3, 3.8, 1.4, 1.1, 1.7, towardSouthDoor),
]

export const casiloGame = (id: CasiloGameId): CasiloGame =>
  casiloGames.find((entry) => entry.id === id)!
export const casiloGamesOnFloor = (floor: CasiloFloorId): readonly CasiloGame[] =>
  casiloGames.filter((entry) => entry.floor === floor)
export const casiloFloor = (floor: CasiloFloorId): CasiloFloor =>
  casiloFloors[floor]
export const casiloRoom = (id: CasiloRoomId, floor: CasiloFloorId): CasiloRoom =>
  casiloRooms.find((entry) => entry.id === id && entry.floor === floor)!

// World placement helpers for the city scene, derived from the parcel.
export const casiloWorldPoint = (local: CasiloPoint): CasiloPoint => ({
  x: casiloCentre.x + local.x,
  z: casiloCentre.z + local.z,
})
export const casiloStationWorld = (id: CasiloGameId): CasiloPoint =>
  casiloWorldPoint(casiloGame(id).station)

// Camera rule: under a roof the orbit camera stays below that storey's
// ceiling slab (same 0.4 m clearance the enterable rooms use).
export const casiloCameraCeiling = (floor: CasiloFloorId): number =>
  casiloFloors[floor].ceilingY - 0.4
export const casiloFloorFocusY = (floor: CasiloFloorId): number =>
  casiloFloors[floor].floorY + 1.15

export const casiloRectContains = (point: CasiloPoint, rect: CasiloRect, pad = 0): boolean => (
  point.x >= rect.x0 - pad && point.x <= rect.x1 + pad
  && point.z >= rect.z0 - pad && point.z <= rect.z1 + pad
)

export const casiloRoomAt = (point: CasiloPoint, floor: CasiloFloorId): CasiloRoom | undefined =>
  casiloRooms.find((entry) => entry.floor === floor && casiloRectContains(point, entry.rect))

// Directory rows shown in the viewer: one per floor, each with its games.
export const casiloDirectory = casiloFloors.map((floor) => ({
  floor: floor.id,
  name: floor.name,
  model: floor.model,
  floorY: floor.floorY,
  clearHeight: floor.clearHeight,
  rooms: casiloRooms.filter((entry) => entry.floor === floor.id),
  games: casiloGamesOnFloor(floor.id),
}))
