// The old gate, on this side and on the other, and what stands beside it in the city.
// The deck and its rails are part of the city's own batch (gateDeckParts).
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { doorShapes, plantPieces, pot } from './doorShapes'
import { parkPlantIds, type ParkPlantId } from './friends'
import { farGate, gateBlocks, gateBridge, gateDeck, gatePots, gateShelf } from './gateLayout'
import { archMist, bookShelf, gateFeet, gateLamp, gateScale, oldLamp, oldLampLight, plankDeck, ropeRail, shoot } from './gateShapes'
import type { makeGeometry } from './geometry'
import { move } from './itemShapes'
import type { Piece } from './peopleShapes'
import { forTheWorld } from './roundShapes'
import { adoptThings } from './seeThrough'
import type { Point } from './walkmap'

const ground = 0.062
const potSize = 0.55
const views = {
  city: new URL('./assets/door/ui/through-city.webp', import.meta.url).href,
  other: new URL('./assets/door/ui/through-other.webp', import.meta.url).href,
}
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
  /** Lets what shows in the arch waver, and hides it from behind. Runs every frame. */
  shimmer(seconds: number, cameraZ: number): void
  meshes: Mesh[]
}
/** `front` is +1 when it faces +z; `view` is what wavers in the arch, like a mirage. */
export function makeGate(scene: Scene, geometry: Geometry, at: Point, front: 1 | -1, view: 'city' | 'other'): Gate {
  const white = geometry.paint('gate stone', '#ffffff'), turn = front > 0 ? 0 : Math.PI
  const raise = (name: string, make: () => readonly Piece[], size = gateScale, y = ground - 0.03) =>
    geometry.item(name, forTheWorld(() => move([...make()], 0, 0, 0, turn, size)), at.x, y, at.z, white)
  const body = raise('gate', () => Object.values(doorShapes.gate).flat())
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
  const meshes = [body, feet, ...lamps]
  // The arch with its pillars, each stub of wall, and each leaf fade on their own.
  const boxes = gateBlocks(at, front).map(({ x0, x1, z0, z1 }, i) => [x0, 0, z0, x1, i % 3 === 1 ? 2.4 : 4.4, z1])
  still(scene, meshes, [[at.x - 3.4, 0, at.z - 0.78, at.x + 3.4, 7.2, at.z + 0.78], ...boxes.filter((_, i) => i % 3)])
  // Two thin veils of one blurred picture that never quite lie on one another. They are light,
  // not a wall, so they stay out of the see-through effect.
  const veils = [0.34, 0.2].map((most, i) => {
    const paint = geometry.paint(`mirage ${i}`, '#000000'), picture = new Texture(views[view], scene), shape = archMist(most)
    picture.wrapU = picture.wrapV = Texture.CLAMP_ADDRESSMODE
    paint.disableLighting = true
    paint.fogEnabled = false
    paint.backFaceCulling = false
    paint.emissiveTexture = picture
    const mesh = geometry.shaped(`mirage ${i}`, at.x, ground, at.z - front * (0.1 - i * 0.12), shape, paint)
    mesh.setVerticesData('color', shape.colors)
    mesh.hasVertexAlpha = true
    mesh.isPickable = false
    mesh.rotation.y = turn
    mesh.scaling.setAll(gateScale)
    mesh.freezeWorldMatrix()
    return { mesh, picture }
  })
  const show = (lit: number) => lamps.forEach((lamp, i) => { lamp.material = i >= 3 - lit ? bright : dark })
  return {
    setLit: (on) => show(on ? 3 : 0),
    setLamps: show,
    shimmer(seconds, cameraZ) {
      const seen = (cameraZ - at.z) * front > 0
      for (let i = 0; i < 2; i++) {
        const { mesh, picture } = veils[i], t = seconds * (i ? 0.53 : 0.37) + i * 2.1
        if (mesh.isEnabled(false) !== seen) mesh.setEnabled(seen)
        picture.uOffset = Math.sin(t) * (i ? 0.028 : 0.01)
        picture.vOffset = Math.sin(t * 1.31 + 1) * (i ? 0.018 : 0.007)
      }
    },
    meshes: [...meshes, ...veils.map(({ mesh }) => mesh)],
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
