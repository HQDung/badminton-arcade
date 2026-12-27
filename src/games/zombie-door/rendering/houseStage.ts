// The first map beyond the gate: the house that guards it, its garden and the empty street,
// ported from the approved sample. All of it is merged into a few still meshes.
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { column } from '../../../buildingShapes'
import { cottage, fountain, lampGlobe, parkBench, planter, streetLamp } from '../../../cityShapes'
import { cafeChair } from '../../../clubShapes'
import { bookShelf, flagstones, oldLamp, oldLampLight, plankDeck, rand, range } from '../../../gateShapes'
import { bar, move, spun } from '../../../itemShapes'
import { benches, deadTrees, emptyHouses, flowerBeds, furniture, gardenFountain, gardenLamps, gardenWalls, hallColumns, hedges, house, houseCeiling, lanes, layouts, otherGate, otherX, porch, porchColumns, streetLamps, walls } from '../../../otherSide'
import {
  bed, boards, bulb, candleFlames, ceiling, chandelier, chimney, deadTree, floorBoards, flowerBed, gardenWall, ground, longTable, mapTable, placeFlame, placeLamp, porchFrame, rug, steps, tuft, wall, wardrobe, wildHedge, windowBars, windowGlass,
} from '../../../otherShapes'
import type { Piece } from '../../../peopleShapes'
import { placed } from '../../../roundShapes'
import { hipRoof } from '../../../sceneryShapes'
import { adoptThings, refreshThings } from '../../../seeThrough'
import { airs } from './otherAir'
import { makeKit, poolMesh, skyMesh, type Geometry, type Raised } from './stageKit'

const { outer, hall, wide, wingHigh, hallHigh } = house
const middle = (outer.z0 + outer.z1) / 2

export function* housePieces(scene: Scene, geometry: Geometry, root: TransformNode): Generator<void, Raised> {
  const { areas } = layouts[1]
  const { put, of, light, pool, hides, finish, keep, meshes, lights } = makeKit(scene, geometry, root, layouts[1].areas, 'other')

  // --- the ground, the street and the paths ---
  put(() => ground('#4d5a4c', -130, 130, -150, 50))
  const slabs = ['#6b7072', '#5f6568', '#767a79', '#565d61'], path = ['#8a8275', '#7b7468', '#958c7d'], worn = ['#7b7468', '#6f6a62', '#8a8275']
  for (const x of range(4)) { put(() => flagstones(-38 + x * 19, -19 + x * 19, -73.4, -64.6, slabs, 1.4, 0.06)); yield }
  for (const [x0, x1, z0, z1, hexes, gaps] of [
    [-2.4, 2.4, -92, -73.8, slabs, 0.12], [-2.2, 2.2, -64.4, -34.6, path, 0.04], [-12.2, -7.8, -75, -73.6, path, 0.04], [7.8, 12.2, -75, -73.6, path, 0.04], [-12.2, -7.8, -64.4, -30.2, path, 0.05], [7.8, 12.2, -64.4, -30.2, path, 0.05],
    [-2, 2, -13.6, -1.4, path, 0.04], [-12, -8, -13.6, -6, path, 0.04], [8, 12, -13.6, -6, path, 0.04], [-8, -2.2, -8.4, -6, worn, 0.2], [2.2, 8, -8.4, -6, worn, 0.2],
  ] as const) { put(() => flagstones(x0, x1, z0, z1, hexes, 1.05, gaps)); yield }
  for (const i of range(420)) {
    const x = (rand(i * 7) - 0.5) * 76, z = -64 * rand(i * 11), paved = Math.abs(x) < wide + 0.6 && z < outer.z1 + 0.6 && z > porch.z0 - 0.4 || lanes.some((lane) => Math.abs(x - lane) < 2.4)
    if (!paved) put(() => tuft(i), x, 0, z, 0, 1.2)
  }
  finish('other ground')
  yield

  // --- the house ---
  const span = ({ along, from, to, fixed }: (typeof walls)[number], thick: number) => along === 'x' ? [from, fixed - thick, to, fixed + thick] as const : [fixed - thick, from, fixed + thick, to] as const
  for (const [i, w] of walls.entries()) {
    put(() => wall(w))
    const [x0, z0, x1, z1] = span(w, 0.3)
    hides(x0, 0, z0, x1, w.high, z1)
    const middleOf = (at: number) => w.along === 'x' ? [at, w.fixed + (w.fixed < middle ? 1 : -1)] as const : [w.fixed - Math.sign(w.fixed), at] as const
    for (const [k, window] of w.windows.entries()) {
      const [x, z] = middleOf(window.at)
      put(() => [...windowBars(w, window), ...windowGlass(w, window, '#26343c', 0.04)])
      light(() => windowGlass(w, window), 0, 0, 0, 0, of(x, z))
      if (w.along === 'x' && w.fixed === outer.z0 && window.y0 < 2 && (i + k) % 3 === 1) put(() => boards(window, w.fixed - 0.22, i * 3 + k))
    }
    yield
  }
  for (const [x, w] of [[0, hall * 2], [-(wide + hall) / 2, wide - hall], [(wide + hall) / 2, wide - hall]]) {
    const deep = outer.z1 - outer.z0
    put(() => floorBoards(w, deep, x), x, 0.03, middle)
    put(() => ceiling(w, deep), x, houseCeiling(otherX + x), middle)
    yield
  }
  put(() => ground('#6b4a38', -wide, wide, outer.z0, outer.z1), 0, 0.03)
  for (const s of [-1, 1]) {
    // Its inner edge ends in the wall of the hall: any further and the tiles stick out into the room.
    put(() => hipRoof(wide - hall + 0.9, outer.z1 - outer.z0 + 2, 3.6, '#7d4a40'), s * ((wide + hall) / 2 + 0.45), wingHigh + 0.02, middle)
    put(() => chimney(4.4), s * 12, wingHigh + 1.2, -20)
    hides(s < 0 ? -wide - 1 : hall + 0.3, wingHigh - 0.15, outer.z0 - 1.1, s < 0 ? -hall - 0.3 : wide + 1, 11.6, outer.z1 + 1.1)
    yield
  }
  put(() => hipRoof(hall * 2 + 2, outer.z1 - outer.z0 + 2.2, 4.4, '#70423a'), 0, hallHigh + 0.02, middle)
  hides(-hall - 1.1, hallHigh - 0.15, outer.z0 - 1.2, hall + 1.1, 13.6, outer.z1 + 1.2)
  yield
  // The great porch.
  const porchZ = (porch.z0 + porch.z1) / 2, porchHigh = 4.9
  put(() => plankDeck(14, porch.z1 - porch.z0, 7), 0, 0.12, porchZ)
  put(() => steps(9), 0, 0, porch.z0)
  for (const { x, z } of porchColumns) put(() => column(0.27, porchHigh - 0.1, '#cdbb97', '#a8987a'), x - otherX, 0.12, z)
  put(() => porchFrame(14, porch.z1 - porch.z0 - 0.2), 0, porchHigh, porchZ + 0.05)
  put(() => hipRoof(15.2, porch.z1 - porch.z0 + 0.5, 1.5, '#7d4a40'), 0, porchHigh + 0.68, porchZ - 0.25)
  hides(-7.7, 0.2, porch.z0 - 0.6, 7.7, 7.4, outer.z0 - 0.31)
  yield
  // What stands in its rooms.
  const at = (r: { x0: number; x1: number; z0: number; z1: number }) => [(r.x0 + r.x1) / 2 - otherX, (r.z0 + r.z1) / 2] as const
  const furnish = (make: () => Piece[], r: (typeof furniture)[keyof typeof furniture], yaw: number, high: number, size = 1) => { const [x, z] = at(r); put(make, x, 0.05, z, yaw, size); hides(r.x0 - otherX, 0, r.z0, r.x1 - otherX, high, r.z1) }
  furnish(bed, furniture.bed, Math.PI, 1.6, 1.36)
  furnish(() => wardrobe(2.1, 2.7, 0.8), furniture.wardrobe, Math.PI / 2, 2.9)
  furnish(mapTable, furniture.table, 0, 1.2, 1.3)
  furnish(() => [...move(bookShelf(), -0.78, 0, 0), ...move(bookShelf(), 0.78, 0, 0)], furniture.shelf, 0, 2)
  furnish(() => longTable(4, 1.5), furniture.dining, Math.PI / 2, 1.2)
  furnish(() => wardrobe(2.5, 1.05, 0.9), furniture.counter, -Math.PI / 2, 1.2)
  furnish(() => planter(4.2, 1.1), furniture.plants, Math.PI / 2, 1.2)
  furnish(() => planter(2.7, 0.8), furniture.pots, 0, 1.1)
  yield
  const [diningX, diningZ] = at(furniture.dining)
  for (const i of range(3)) put(() => cafeChair('#7d5a5a', '#4a3a30'), diningX + 1.15, 0.05, diningZ + (i - 1) * 1.3, Math.PI / 2, 1.15)
  for (const lane of lanes) for (const z of [-26, -18]) put(rug, lane, 0.055, z, 0, 1.4)
  for (const { x, z } of hallColumns) {
    put(() => column(0.28, houseCeiling(otherX) - 0.1, '#cdbb97', '#a8987a'), x - otherX, 0.05, z)
    hides(x - otherX - 0.5, 0, z - 0.5, x - otherX + 0.5, 7.4, z + 0.5)
  }
  yield
  // Its lights: candles in the hall, a lamp or two in every room.
  for (const z of [-26, -18]) { put(() => chandelier(1.25, 1.15), 0, 6.25, z); light(() => candleFlames(1.25), 0, 6.25, z); pool(0, z, 9.5, 0.09) }
  for (const s of [-1, 1]) for (const [x, z] of [[7.4, -26], [12.6, -26], [7.4, -18], [12.6, -18]]) {
    put(() => [bar('#2c2e34', [[0, 0.24, 0, 0.014], [0, houseCeiling(otherX + x) - 3.35, 0, 0.014]], { sides: 5 }), spun('#4a4440', [[0, 0.3], [0.05, 0.3], [0.3, 0.12], [0.31, 0.1], [0, 0.2]], 0, 0, 0, 18)], s * x, 3.4, z)
    light(bulb, s * x, 3.38, z)
    pool(s * x, z, 7, 0.085)
  }
  finish('other house')
  yield

  // --- the garden ---
  gardenWalls.forEach(({ x, z, long, turned }, i) => {
    put(() => gardenWall(long, i * 6 + 3), x - otherX, 0, z, turned ? Math.PI / 2 : 0, 1)
    const [a, b] = turned ? [0.25, long / 2] : [long / 2, 0.25]
    hides(x - otherX - a, 0, z - b, x - otherX + a, 1.05, z + b)
  })
  yield
  for (const [i, { x, z, long, turned }] of hedges.entries()) { put(() => wildHedge(long, i * 9), x - otherX, 0, z, turned ? Math.PI / 2 : 0); yield }
  for (const [i, { x, z, long, turned }] of flowerBeds.entries()) { put(() => flowerBed(long, i * 9 + 4), x - otherX, 0, z, turned ? Math.PI / 2 : 0); yield }
  put(() => fountain('#8d8a80', '#7a776e', '#9a978c', '#3f5a58').stone, gardenFountain.x - otherX, 0, gardenFountain.z, 0, 1.36)
  hides(gardenFountain.x - otherX - 2.3, 0, gardenFountain.z - 2.3, gardenFountain.x - otherX + 2.3, 2.1, gardenFountain.z + 2.3)
  for (const { x, z, yaw } of benches) put(() => parkBench(1.6, '#7a5d42', '#3a3a3e'), x - otherX, 0, z, yaw)
  for (const { x, z, yaw } of gardenLamps) {
    put(oldLamp, x - otherX, 0, z, yaw)
    light(oldLampLight, x - otherX, 0, z, yaw)
    pool(x - otherX + Math.sin(yaw) * 0.4, z + 0.4, 9)
    hides(x - otherX - 0.25, 0, z - 0.25, x - otherX + 0.25, 3, z + 0.25)
  }
  yield
  // The lantern of each place, that is put out when it is lost.
  for (const { lamp } of areas) {
    const x = lamp.x - otherX
    put(placeLamp, x, 0.03, lamp.z)
    light(placeFlame, x, 0.03, lamp.z)
    pool(x, lamp.z, 11, Math.abs(x) < wide && lamp.z > outer.z0 ? 0.095 : 0.05)
    hides(x - 0.4, 0, lamp.z - 0.4, x + 0.4, 2.9, lamp.z + 0.4)
  }
  // Light falls out of the windows and the doors.
  for (const [x, z] of [[-10, -31.4], [10, -31.4], [-16.6, -26], [16.6, -26], [-16.6, -18], [16.6, -18], [-10, -12.6], [10, -12.6], [0, -12.4]]) pool(x, z, 6.4)
  for (const x of [-4.4, 0, 4.4]) pool(x, -32.4, 6, 0.17)
  pool(0, otherGate.z - 1.4, 7, 0.17)
  yield
  for (const [i, { x, z }] of deadTrees.entries()) {
    put(() => deadTree(i * 3 + 1, 5 + rand(i) * 2.6), x - otherX, 0, z, i)
    hides(x - otherX - 0.8, 0, z - 0.8, x - otherX + 0.8, 6.4, z + 0.8)
    yield
  }
  finish('other garden')

  // --- the empty street, and roofs in the mist beyond it ---
  const paints = ['#8d8f86', '#7d8a88', '#94877a', '#86907f', '#84878c', '#8f867c', '#8a8f84', '#7f8890'], roofs = ['#59494a', '#4f4c55', '#5a4a44', '#54505a', '#4f4a50', '#584a48', '#54474a', '#4c4a55']
  for (const [i, { x, z, yaw }] of emptyHouses.entries()) {
    put(() => cottage(7.2, 6.6, paints[i], roofs[i], '#3a3336', '#4a4544', '#26343c'), x - otherX, 0, z, yaw)
    const [a, b] = Math.abs(Math.sin(yaw)) > 0.5 ? [3.7, 4] : [4, 3.7]
    hides(x - otherX - a, 0, z - b, x - otherX + a, 5, z + b)
    yield
  }
  for (const [i, [x, z, yaw]] of ([[-6, -96, 2.9], [9, -98, 3.4], [-22, -97, 3.1], [24, -96, 3], [-40, -88, 2.7], [42, -86, -2.6], [-60, -66, 1.5], [60, -64, -1.6], [-58, -40, 1.6], [58, -42, -1.5], [-52, -8, 1.5], [54, -10, -1.4], [-20, 16, 0.2], [2, 20, 0], [24, 16, -0.2]] as const).entries()) {
    put(() => cottage(7, 6.6 + rand(i) * 2, '#5f7272', '#3f4a50', '#2f3a3e', '#46585a', '#22343a'), x, 0, z, yaw, 1.1 + rand(i) * 0.4)
    yield
  }
  const leaned = (pieces: readonly Piece[], turn: [number, number, number]) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, turn) }))
  for (const { x, z, lean, yaw } of streetLamps) {
    put(() => leaned(streetLamp('#3a4246', '#4b4a48'), [0, 0, lean]), x - otherX, 0, z, yaw)
    hides(x - otherX - 0.5, 0, z - 0.5, x - otherX + 0.5, 4, z + 0.5)
  }
  put(() => leaned(parkBench(1.6), [1.45, 0, 0]), -17, 0.42, -65.4, 0.5)
  finish('other street')
  yield

  // What each level held brings back: a street lamp, and the windows of a few houses.
  const glass = '#26343c', returned = geometry.paint('held lights', '#ffcf82', 1)
  returned.disableLighting = true
  returned.zOffset = -2
  const held = [{ lamp: 0, homes: [0, 1] }, { lamp: 1, homes: [4, 5] }, { lamp: 2, homes: [2, 3, 6, 7] }].map(({ lamp, homes }, i) => {
    const pieces: Piece[] = [], { x, z, lean, yaw } = streetLamps[lamp]
    put(() => leaned(lampGlobe('#ffffff'), [0, 0, lean]), x - otherX, 0, z, yaw, 1.02, pieces)
    for (const n of homes) { const home = emptyHouses[n]; put(() => cottage(7.2, 6.6, paints[n], roofs[n], '#3a3336', '#4a4544', glass).filter(({ hex }) => hex === glass), home.x - otherX, 0, home.z, home.yaw, 1, pieces) }
    const mesh = keep(geometry.item(`held ${i + 1}`, pieces, otherX, 0, 0, returned)), glow = keep(poolMesh(scene, geometry, `held pool ${i + 1}`, [{ x: x - otherX, y: 0.05, z: z + (yaw ? 1 : -1), r: 5 }]))
    adoptThings(scene, [mesh], new Float32Array(0))
    mesh.setEnabled(false)
    glow.setEnabled(false)
    return [mesh, glow]
  })
  yield

  const burning = lights()
  yield
  const sky = skyMesh(scene, geometry, 'other sky', airs[1].sky)
  meshes.push(sky)

  return {
    root, meshes, sky,
    setHeld(levels) {
      held.forEach((group, i) => { for (const mesh of group) mesh.setEnabled(i < levels) })
      refreshThings(scene)
    },
    setPlace(area, on) { for (const mesh of burning[area]) mesh.setEnabled(on) },
  }
}
