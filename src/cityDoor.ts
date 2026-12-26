// The door on its pier off the footbridge: free standing, half open, with the other
// side showing through it. A pot stands beside it for each plant of the park.
import type { Scene } from '@babylonjs/core/scene'
import { doorLamps, doorOutline, doorShapes, leafHinge, plantPieces, pot, zombieJoints } from './doorShapes'
import { parkPlantIds, type ParkPlantId } from './friends'
import type { makeGeometry } from './geometry'
import { bar, move, plate } from './itemShapes'
import { movedPieces, type Piece } from './peopleShapes'
import { cutData, forTheWorld, type Spot } from './roundShapes'
import { adoptThings } from './seeThrough'
import { farGate as cityDoor, gatePots as cityDoorPots, gateShelf as cityDoorShelf } from './gateLayout'

const ground = 0.062
const potSize = 0.55

/** What is seen through the door: dusk, far roofs, a lawn. Each lies a little nearer. */
const beyond: readonly (readonly [hex: string, z: number, outline: readonly Spot[]])[] = [
  ['#5f9aa0', -0.05, doorOutline()],
  ['#467a80', 0, [[-0.92, 0.07], [0.92, 0.07], [0.92, 1.1], [0.6, 1.1], [0.38, 1.45], [0.12, 1.1], [-0.2, 1.1], [-0.2, 1.5], [-0.5, 1.75], [-0.8, 1.5], [-0.92, 1.5]]],
  ['#3a6a58', 0.03, [[-0.92, 0.07], [0.92, 0.07], [0.92, 0.5], [0, 0.62], [-0.92, 0.45]]],
]
/** Somebody on the way, seen small through the door. */
const guest = (): Piece[] => {
  const turn: Record<string, [number, number, number]> = { armL: [-1.15, 0, 0], armR: [-1.45, 0, 0], legL: [-0.35, 0, 0], legR: [0.25, 0, 0], head: [0.1, 0.1, -0.16], weed: [0.1, 0.1, -0.16] }
  return move(Object.entries(doorShapes.zombie).flatMap(([part, pieces]) => {
    const [x, y, z] = zombieJoints[part as keyof typeof zombieJoints]
    return movedPieces([...pieces], x, y, z, turn[part])
  }), 0.12, 0.08, 0.1, 0.1, 0.66)
}
/** A low shelf of books: one for every place friends live. */
const shelf = (): Piece[] => {
  const books = ['#e0584d', '#5f8f8a', '#ffd45c', '#7a6a8f', '#94b94e', '#f4efe3', '#c9793e']
  return [
    ...[-0.5, 0.5].map((x) => plate('#8a5a3b', x, 0.55, 0, 0.08, 1.1, 0.36)), ...[0.08, 0.56, 1.1].map((y) => plate('#a06c42', 0, y, 0, 1.08, 0.07, 0.38)), plate('#7a4e30', 0, 0.58, -0.16, 1, 1.04, 0.04),
    ...[0.12, 0.6].flatMap((y, row) => books.map((hex, i) => plate(books[(i * 3 + row) % 7], -0.39 + i * 0.125, y + 0.16 + (i % 3) * 0.015, 0.02, 0.1, 0.32 + (i % 3) * 0.03, 0.24))),
    // The friends' book lies open on top.
    ...[-1, 1].map((s) => bar('#fffaf0', [[s * 0.01, 1.16, 0, 0.012, 0.15], [s * 0.12, 1.19, 0, 0.02, 0.15], [s * 0.25, 1.165, 0, 0.012, 0.15]], { sides: 8, square: 3, smooth: 3 })), plate('#e0584d', 0, 1.145, 0, 0.56, 0.02, 0.34),
  ]
}
const shoot = (): Piece[] => [bar('#57a548', [[0, 0, 0, 0.04], [0.02, 0.5, 0, 0.03]]), ...Array.from({ length: 6 }, (_, i) => {
  const a = i * 2.39996, y = 0.1 + i * 0.09, long = 0.44
  return bar(['#3f8a3c', '#57a548', '#6fba52'][i % 3], [[0, y, 0, 0.02, 0.02], [Math.sin(a) * long * 0.5, y + long * 0.5, Math.cos(a) * long * 0.5, 0.1, 0.025], [Math.sin(a) * long, y + long * 0.25, Math.cos(a) * long, 0.02, 0.02]], { sides: 10, smooth: 4 })
})]

export type CityDoor = {
  /** Whoever came along stands in the pots; the others are shoots. */
  setPots(ids: readonly ParkPlantId[]): void
  /** The lamps over the door: a level waits. */
  setLit(on: boolean): void
}

export function makeCityDoor(scene: Scene, geometry: ReturnType<typeof makeGeometry>): CityDoor {
  const { x, z } = cityDoor, white = geometry.paint('door paint', '#ffffff')
  const stand = (name: string, make: () => Piece[], px = x, pz = z) => geometry.item(name, forTheWorld(make), px, ground, pz, white)
  const still = stand('door', () => [
    ...doorShapes.door.frame, ...move([...doorShapes.door.leaf], leafHinge.x, 0, leafHinge.z, leafHinge.open),
    ...move(shelf(), cityDoorShelf.x - x, 0, cityDoorShelf.z - z), ...cityDoorPots.flatMap((at) => move(pot(), at.x - x, 0, at.z - z, 0, potSize)),
  ])
  const inside = [stand('door guest', guest), ...beyond.map(([hex, deep, outline], i) => geometry.shaped('door view', x, ground, z + deep, cutData(outline as Spot[], i ? 0.01 : 0.03), geometry.paint(`door view ${hex}`, hex, 1))),
    // From behind it is a plain board: the other side shows only through the front.
    geometry.shaped('door back', x, ground, z - 0.12, cutData(doorOutline(), 0.05, 0, true), geometry.paint('door back', '#ff8a66'))]
  const [dark, bright] = [geometry.paint('door lamps out', '#c9a893', 0.2), geometry.paint('door lamps lit', '#ffe9a8', 1)]
  const lamps = geometry.item('door lamps', forTheWorld(() => doorLamps('#ffffff')), x, ground, z, dark)
  const pots = parkPlantIds.map((id, i) => {
    const at = cityDoorPots[i], y = ground + 0.45 * potSize
    const put = (name: string, make: () => Piece[], size: number, turn: number) => {
      const mesh = geometry.item(name, forTheWorld(() => move(make(), 0, 0, 0, turn, size)), at.x, y, at.z, white)
      mesh.isPickable = false
      return mesh
    }
    return { id, plant: put(`door plant ${id}`, () => plantPieces(id, false), 0.45, 0.3 - i * 0.12), shoot: put(`door shoot ${id}`, shoot, 0.6, i) }
  })
  const all = [still, ...inside, lamps, ...pots.flatMap(({ plant, shoot: young }) => [plant, young])]
  // The arch, the leaf, the shelf and each pot fade on their own: as one thing they
  // would take in whoever stands at the door. Both lamp paints need the effect, and
  // only one of them is on the mesh at a time.
  const things = Float32Array.from([
    [x - 1.35, 0, z - 0.25, x + 1.35, 2.75, z + 0.25], [x - 2.7, 0, z + 0.25, x - 1.1, 2.4, z + 1.05],
    [cityDoorShelf.x - 0.56, 0, cityDoorShelf.z - 0.2, cityDoorShelf.x + 0.56, 1.4, cityDoorShelf.z + 0.2],
    ...cityDoorPots.map((at) => [at.x - 0.35, 0, at.z - 0.35, at.x + 0.35, 1.3, at.z + 0.35]),
  ].flat())
  lamps.material = bright
  adoptThings(scene, [lamps], new Float32Array(0))
  lamps.material = dark
  adoptThings(scene, all, things)
  for (const mesh of all) {
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    mesh.doNotSyncBoundingInfo = true
  }
  const door: CityDoor = {
    setPots(ids) {
      for (const { id, plant, shoot: young } of pots) {
        plant.setEnabled(ids.includes(id))
        young.setEnabled(!ids.includes(id))
      }
    },
    setLit(on) { lamps.material = on ? bright : dark },
  }
  door.setPots([])
  return door
}
