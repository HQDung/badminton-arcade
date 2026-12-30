// The old gate, on this side and on the other, and what stands beside it in the city.
// The deck and its rails are part of the city's own batch (gateDeckParts).
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { doorShapes, plantPieces, pot } from './doorShapes'
import { parkPlantIds, type ParkPlantId } from './friends'
import { farGate, gateBlocks, gateBridge, gateDeck, gatePots, gateShelf } from './gateLayout'
import { bookShelf, gateFeet, gateIron, gateLamp, gateLeaf, gateScale, leafAt, oldLamp, oldLampLight, plankDeck, ropeRail, shoot } from './gateShapes'
import type { makeGeometry } from './geometry'
import { move } from './itemShapes'
import type { Piece } from './peopleShapes'
import { forTheWorld } from './roundShapes'
import { adoptThings } from './seeThrough'
import type { Point } from './walkmap'

const ground = 0.062
const potSize = 0.55
type Geometry = ReturnType<typeof makeGeometry>
const still = (scene: Scene, meshes: Mesh[], things: readonly (readonly number[])[]) => {
  adoptThings(scene, meshes, Float32Array.from(things.flat()))
  for (const mesh of meshes) {
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    mesh.doNotSyncBoundingInfo = true
  }
}

export type Gate = {
  /** All three lamps: somebody is wanted over there. */
  setLit(on: boolean): void
  /** How many of the three still burn while the gate is being guarded. */
  setLamps(lit: 0 | 1 | 2 | 3): void
  /** Turns the iron leaves of the gate over there: `shut` from open to closed, `burst` from closed to flung open the other way. */
  swing(shut: number, burst: number): void
  meshes: Mesh[]
}
/** `front` is +1 when it faces +z. The arch is empty: what shows in it is up to gatePortal.ts. */
export function makeGate(scene: Scene, geometry: Geometry, at: Point, front: 1 | -1): Gate {
  const white = geometry.paint('gate stone', '#ffffff'), turn = front > 0 ? 0 : Math.PI
  const raise = (name: string, make: () => readonly Piece[], size = gateScale, y = ground - 0.03) =>
    geometry.item(name, forTheWorld(() => move([...make()], 0, 0, 0, turn, size)), at.x, y, at.z, white)
  // Only the gate over there is ever shut, so only its leaves hang on their own.
  const hung = front < 0, body = raise('gate', () => hung ? [...doorShapes.gate.stone, ...gateIron(false), ...doorShapes.gate.vines] : Object.values(doorShapes.gate).flat())
  const leaves = hung ? ([-1, 1] as const).map((s) => ({ s, mesh: geometry.item(`gate leaf ${s}`, forTheWorld(() => move(gateLeaf(), 0, 0, 0, 0, gateScale)), at.x + s * front * leafAt.x * gateScale, ground - 0.03, at.z + front * leafAt.z * gateScale, white) })) : []
  for (const { s, mesh } of leaves) mesh.rotation.y = turn + leafAt.open(s)
  const feet = raise('gate feet', gateFeet, 1, ground + 0.03)
  const [dark, bright] = [geometry.paint('gate lamp out', '#4e4b4e', 0.1), geometry.paint('gate lamp lit', '#ffcf7a', 1)]
  const lamps = ([0, 1, 2] as const).map((i) => {
    const mesh = raise(`gate light ${i}`, () => gateLamp(i))
    // Both paints need the see-through effect, and only one of them is on the mesh at a time.
    mesh.material = bright
    adoptThings(scene, [mesh], new Float32Array(0))
    mesh.material = dark
    return mesh
  })
  const meshes = [body, feet, ...lamps, ...leaves.map(({ mesh }) => mesh)]
  // The arch with its pillars, each stub of wall, and each leaf fade on their own.
  const boxes = gateBlocks(at, front).map(({ x0, x1, z0, z1 }, i) => [x0, 0, z0, x1, i % 3 === 1 ? 2.4 : 4.4, z1])
  still(scene, meshes, [[at.x - 3.4, 0, at.z - 0.78, at.x + 3.4, 7.2, at.z + 0.78], ...boxes.filter((_, i) => i % 3)])
  let swung = 0
  const show = (lit: number) => lamps.forEach((lamp, i) => { lamp.material = i >= 3 - lit ? bright : dark })
  return {
    setLit: (on) => show(on ? 3 : 0),
    setLamps: show,
    swing(shut, burst) {
      if (shut + burst === swung) return
      swung = shut + burst
      for (const { s, mesh } of leaves) {
        const open = leafAt.open(s), closed = s < 0 ? 0 : -Math.PI
        mesh.unfreezeWorldMatrix()
        mesh.rotation.y = turn + open + (closed - open) * shut - s * burst * 1.45
        mesh.freezeWorldMatrix()
        mesh.getBoundingInfo().update(mesh.getWorldMatrix())
      }
    },
    meshes,
  }
}

type Put = (pieces: readonly Piece[], x: number, y: number, z: number, yaw?: number, size?: number) => void
const bridgeLamps = [-1, 1].flatMap((s) => [-11, -25.4].map((z) => ({ x: farGate.x + s * 2.05, z, yaw: -s * Math.PI / 2 })))
/** The planks, posts, ropes and lamps of the bridge and the deck, for the city's own batch. */
export function gateDeckParts(put: Put): void {
  const { x } = farGate, long = (r: { z0: number; z1: number }) => r.z1 - r.z0, middle = (r: { z0: number; z1: number }) => (r.z0 + r.z1) / 2
  const bridge = { ...gateBridge, z0: gateDeck.z1, z1: gateBridge.z1 - 0.6 }
  put(plankDeck(3.5, long(bridge), 50), x, ground, middle(bridge))
  put(plankDeck(14.3, long(gateDeck), 80), x, ground, middle(gateDeck))
  for (const s of [-1, 1]) {
    put(ropeRail(16.4), x + s * 1.72, ground, -17.8)
    put(ropeRail(10.4), x + s * 7.02, ground, middle(gateDeck))
    put(ropeRail(5.2), x + s * 4.4, ground, -25.92, Math.PI / 2)
  }
  for (const lamp of bridgeLamps) put(oldLamp(), lamp.x, ground, lamp.z, lamp.yaw)
  put(ropeRail(13.9), x, ground, gateDeck.z0 - 0.08, Math.PI / 2)
}

/** The friends' shelf, and a pot for each plant of the park. */
export function makeGateDeck(scene: Scene, geometry: Geometry): { setPots(ids: readonly ParkPlantId[]): void } {
  const white = geometry.paint('gate things', '#ffffff')
  const put = (name: string, make: () => Piece[], x: number, y: number, z: number, turn = 0, size = 1) => geometry.item(name, forTheWorld(() => move(make(), 0, 0, 0, turn, size)), x, y, z, white)
  const base = put('gate shelf', () => [...move(bookShelf(), 0, 0, 0, 0, 0.72), ...gatePots.flatMap((at) => move(pot(), at.x - gateShelf.x, 0, at.z - gateShelf.z, 0, potSize))], gateShelf.x, ground, gateShelf.z)
  const pots = parkPlantIds.map((id, i) => {
    const at = gatePots[i], y = ground + 0.45 * potSize, turn = at.x < farGate.x ? 0.5 : -0.5
    return { id, plant: put(`gate plant ${id}`, () => plantPieces(id, false), at.x, y, at.z, turn, 0.45), young: put(`gate shoot ${id}`, shoot, at.x, y, at.z, i, 0.6) }
  })
  const lamps = put('gate bridge lamps', () => bridgeLamps.flatMap((lamp) => move(oldLampLight(), lamp.x - farGate.x, 0, lamp.z - farGate.z, lamp.yaw)), farGate.x, ground, farGate.z)
  lamps.material = geometry.paint('gate bridge lamps', '#ffd98a', 1)
  still(scene, [base, lamps, ...pots.flatMap(({ plant, young }) => [plant, young])], [
    [gateShelf.x - 0.58, 0, gateShelf.z - 0.2, gateShelf.x + 0.58, 1.5, gateShelf.z + 0.2],
    ...gatePots.map((at) => [at.x - 0.35, 0, at.z - 0.35, at.x + 0.35, 1.3, at.z + 0.35]),
  ])
  const setPots = (ids: readonly ParkPlantId[]) => {
    for (const { id, plant, young } of pots) {
      plant.setEnabled(ids.includes(id))
      young.setEnabled(!ids.includes(id))
    }
  }
  setPots([])
  return { setPots }
}
