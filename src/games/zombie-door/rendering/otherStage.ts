// The other side of the gate in 3D: the house that guards it, its garden and the empty
// street, ported from the approved sample. All of it is merged into a few still meshes
// and switched off while the walker is in the city.
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { column } from '../../../buildingShapes'
import { cottage, fountain, lampGlobe, parkBench, planter, streetLamp } from '../../../cityShapes'
import { cafeChair } from '../../../clubShapes'
import { doorShapes } from '../../../doorShapes'
import { makeGate, type Gate } from '../../../farGate'
import { bookShelf, flagstones, oldLamp, oldLampLight, plankDeck, rand, range } from '../../../gateShapes'
import type { makeGeometry } from '../../../geometry'
import { bar, move, spun } from '../../../itemShapes'
import { areaAt, areas, bellAt, benches, deadTrees, emptyHouses, flowerBeds, furniture, gardenFountain, gardenLamps, gardenWalls, hallColumns, hedges, house, houseCeiling, otherGate, otherOnly, otherX, porch, porchColumns, streetLamps, walls } from '../../../otherSide'
import {
  bed, bellHook, boards, bulb, candleFlames, ceiling, chandelier, chimney, deadTree, floorBoards, flowerBed, gardenWall, ground, longTable, mapTable, placeFlame, placeLamp, porchFrame, rug, steps, tuft, wall, wardrobe, wildHedge, windowBars, windowGlass,
} from '../../../otherShapes'
import type { Piece } from '../../../peopleShapes'
import { forTheWorld, placed } from '../../../roundShapes'
import { hipRoof } from '../../../sceneryShapes'
import { adoptThings, refreshThings, warmShaders } from '../../../seeThrough'
import type { Guard } from '../gameplay/guard'
import { holdCrowd, makeGuardArt } from './guardArt'
import { placeBurns, writeGuard, type GuardArt } from './guardArt.hot'
import { seen } from './otherAir'

type Geometry = ReturnType<typeof makeGeometry>
export type OtherStage = {
  setEnabled(on: boolean): void
  /** Builds its shaders while the visitor is still on the way. */
  warm(): Promise<void>
  /** Runs every frame over there; true when there is something new to draw. */
  step(dt: number, seconds: number, eye: Vector3, x: number, z: number): boolean
  /** Whom and what to draw: the fight as it stands, or null for an empty house. */
  show(g: Guard | null): void
  /** Every level held brings some light back to the street. */
  setHeld(levels: number): void
  /** The bell swings. */
  ring(): void
  setReduced(on: boolean): void
  gate: Gate
}

/** Raised a few milliseconds at a time: `pause` says how long the next slice may take, or null when the lobby is gone. */
export async function raiseOtherStage(scene: Scene, geometry: Geometry, pause: () => Promise<number | null>): Promise<OtherStage | null> {
  const root = new TransformNode('other side', scene)
  root.setEnabled(false)
  const art = makeGuardArt(scene, geometry, root), pieces = stagePieces(scene, geometry, root)
  let budget = await pause()
  while (budget !== null) {
    const until = performance.now() + budget
    do {
      const { done, value } = pieces.next()
      if (done) {
        const stage = finished(value, await art)
        // The city's eye never sees any of it.
        for (const mesh of root.getChildMeshes()) mesh.layerMask = otherOnly
        return stage
      }
    } while (performance.now() < until)
    budget = await pause()
  }
  return null
}

type Raised = Pick<OtherStage, 'setEnabled' | 'gate' | 'setHeld' | 'ring' | 'setReduced'> & { setPlace(area: number, on: boolean): void; warm(more: readonly Mesh[]): Promise<void>; scenery(dt: number, seconds: number, eye: Vector3): boolean }
function finished(raised: Raised, art: GuardArt): OtherStage {
  let guard: Guard | null = null, lamps = -1
  const burns = areas.map(() => true)
  return {
    ...raised,
    warm: () => raised.warm(art.all.map(({ mesh }) => mesh)),
    show(g) { guard = g },
    setReduced(on) {
      art.reduced = on
      raised.setReduced(on)
    },
    step(dt, seconds, eye) {
      const lit = guard ? guard.lamps : 3
      if (lit !== lamps) raised.gate.setLamps(Math.max(0, Math.min(3, lamps = lit)) as 0 | 1 | 2 | 3)
      let moved = raised.scenery(dt, seconds, eye)
      for (let i = 0; i < burns.length; i++) {
        const on = !guard || placeBurns(guard, i, art.reduced)
        if (on === burns[i]) continue
        raised.setPlace(i, burns[i] = on)
        moved = true
      }
      if (guard) holdCrowd(art, guard.posts.length)
      writeGuard(art, guard, dt)
      return moved || art.alive > 0 || guard !== null && (guard.phase === 'wave' || guard.carrying !== null || guard.me.down > 0 || !art.reduced && guard.posts.some(({ on }) => on))
    },
  }
}

type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number]
const { outer, middleZ, hall, wide, wingHigh, hallHigh } = house
const middle = (outer.z0 + outer.z1) / 2

function* stagePieces(scene: Scene, geometry: Geometry, root: TransformNode): Generator<void, Raised> {
  const meshes: Mesh[] = []
  const keep = (mesh: Mesh) => {
    mesh.parent = root
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    mesh.doNotSyncBoundingInfo = true
    meshes.push(mesh)
    return mesh
  }
  const white = geometry.paint('other side', '#ffffff'), glowing = geometry.paint('other lights', '#ffcf82', 1)
  glowing.disableLighting = true
  // Every place is counted from the middle of the gate, so the numbers read like the sample's.
  // Lights and pools of each place to hold, and last those of nowhere in particular.
  const lit: Piece[][] = [...areas.map(() => []), []], pools: Pool[][] = lit.map(() => []), of = (x: number, z: number) => { const at = areaAt(otherX + x, z); return at < 0 ? areas.length : at }
  let batch: Piece[] = [], boxes: Box[] = []
  const put = (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, size = 1, into = batch) => { for (const piece of forTheWorld(() => move(make(), x, y, z, yaw, size))) into.push(piece) }
  // All of them one warm colour: a glowing paint takes none from the corners.
  const light = (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, area = of(x, z)) => put(make, x, y, z, yaw, 1, lit[area])
  const pool = (x: number, z: number, across: number, y = 0.045) => pools[of(x, z)].push({ x, y, z, r: across / 2 })
  const hides = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => boxes.push([otherX + x0, y0, z0, otherX + x1, y1, z1])
  const finish = (name: string) => {
    const mesh = keep(geometry.item(name, batch, otherX, 0, 0, white))
    adoptThings(scene, [mesh], Float32Array.from(boxes.flat()))
    batch = []
    boxes = []
  }

  // --- the ground, the street and the paths ---
  put(() => ground('#4d5a4c', -130, 130, -150, 50))
  const slabs = ['#6b7072', '#5f6568', '#767a79', '#565d61'], path = ['#8a8275', '#7b7468', '#958c7d'], worn = ['#7b7468', '#6f6a62', '#8a8275']
  for (const x of range(4)) { put(() => flagstones(-38 + x * 19, -19 + x * 19, -73.4, -64.6, slabs, 1.4, 0.06)); yield }
  for (const [x0, x1, z0, z1, hexes, gaps] of [
    [-2.4, 2.4, -92, -73.8, slabs, 0.12], [-2.2, 2.2, -64.4, -56, path, 0.04], [-6.6, 6.6, -55.6, -48.4, path, 0.05], [-2.2, 2.2, -48.2, -39, path, 0.04], [-2, 2, -13.6, -1.4, path, 0.04],
    [-34, -20, -47.4, -44.6, worn, 0.2], [20, 34, -47.4, -44.6, worn, 0.2], [-24.8, -22, -44, -10, worn, 0.22], [22, 24.8, -44, -10, worn, 0.22], [-21.6, -17.4, -30.2, -27.8, worn, 0.12], [17.4, 21.6, -30.2, -27.8, worn, 0.12], [-21.6, -2.4, -9.4, -7, worn, 0.2], [2.4, 21.6, -9.4, -7, worn, 0.2],
  ] as const) { put(() => flagstones(x0, x1, z0, z1, hexes, 1.05, gaps)); yield }
  for (const i of range(420)) {
    const x = (rand(i * 7) - 0.5) * 76, z = -64 * rand(i * 11), paved = Math.abs(x) < wide + 0.6 && z < outer.z1 + 0.6 && z > porch.z0 - 0.4 || Math.abs(x) < 2.4 || Math.abs(Math.abs(x) - 23.4) < 1.6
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
    put(() => chimney(4.4), s * 13.4, 6.6, -20)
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
  put(bellHook, bellAt.x - otherX, 2, bellAt.z)
  put(() => [bar('#2c2e34', [[0, 2.9, 0, 0.012], [0, porchHigh, 0, 0.012]])], bellAt.x - otherX, 0, bellAt.z)
  yield
  // What stands in its rooms.
  const at = (r: { x0: number; x1: number; z0: number; z1: number }) => [(r.x0 + r.x1) / 2 - otherX, (r.z0 + r.z1) / 2] as const
  const furnish = (make: () => Piece[], r: (typeof furniture)[keyof typeof furniture], yaw: number, high: number, size = 1) => { const [x, z] = at(r); put(make, x, 0.05, z, yaw, size); hides(r.x0 - otherX, 0, r.z0, r.x1 - otherX, high, r.z1) }
  furnish(bed, furniture.bed, Math.PI, 1.6, 1.36)
  furnish(() => wardrobe(2.1, 2.7, 0.8), furniture.wardrobe, Math.PI / 2, 2.9)
  furnish(mapTable, furniture.table, 0, 1.2, 1.3)
  furnish(() => [...move(bookShelf(), -0.78, 0, 0), ...move(bookShelf(), 0.78, 0, 0)], furniture.shelf, 0, 2)
  furnish(() => longTable(4.8, 1.5), furniture.dining, 0, 1.2)
  furnish(() => wardrobe(2.5, 1.05, 0.9), furniture.counter, -Math.PI / 2, 1.2)
  furnish(() => planter(4.2, 1.1), furniture.plants, Math.PI / 2, 1.2)
  furnish(() => planter(2.7, 0.8), furniture.pots, 0, 1.1)
  yield
  const [diningX, diningZ] = at(furniture.dining)
  for (const i of range(3)) put(() => cafeChair('#7d5a5a', '#4a3a30'), diningX + (i - 1) * 1.5, 0.05, diningZ - 1.15, Math.PI, 1.15)
  put(rug, 0, 0.055, -29, 0, 1.5)
  put(rug, 0, 0.055, -19, 0, 1.5)
  put(rug, -11, 0.055, -29, 0, 1.6)
  put(rug, -11.6, 0.055, -18.4, 0, 1.4)
  put(rug, 11, 0.055, -18.6, 0, 1.4)
  for (const { x, z } of hallColumns) {
    put(() => column(0.28, houseCeiling(otherX) - 0.1, '#cdbb97', '#a8987a'), x - otherX, 0.05, z)
    hides(x - otherX - 0.5, 0, z - 0.5, x - otherX + 0.5, 7.4, z + 0.5)
  }
  yield
  // Its lights: candles in the hall, a lamp or two in every room.
  for (const z of [-29, -19]) { put(() => chandelier(1.25, 1.15), 0, 6.25, z); light(() => candleFlames(1.25), 0, 6.25, z); pool(0, z, 9.5, 0.09) }
  for (const s of [-1, 1]) for (const [x, z] of [[8.6, -29], [13.6, -29], [8.6, -18.6], [13.6, -18.6]]) {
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
  hides(-2.3, 0, gardenFountain.z - 2.3, 2.3, 2.1, gardenFountain.z + 2.3)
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
  for (const [x, z] of [[-11, -35.4], [11, -35.4], [-18.6, -21.4], [18.6, -21.4], [-18.6, -29], [18.6, -29], [-7, -12.6], [7, -12.6], [-14.6, -12.6], [14.6, -12.6], [0, -12.4]]) pool(x, z, 6.4)
  for (const x of [-4.4, 0, 4.4]) pool(x, -36.4, 6, 0.17)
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
    const mesh = keep(geometry.item(`held ${i + 1}`, pieces, otherX, 0, 0, returned)), glow = keep(poolMesh(scene, geometry, [{ x: x - otherX, y: 0.05, z: z + (yaw ? 1 : -1), r: 5 }]))
    glow.name = `held pool ${i + 1}`
    adoptThings(scene, [mesh], new Float32Array(0))
    mesh.setEnabled(false)
    glow.setEnabled(false)
    return [mesh, glow]
  })
  yield

  const burning = lit.map((pieces, i) => {
    const lights = keep(geometry.item(`other lights ${i}`, pieces, otherX, 0, 0, glowing)), glow = keep(poolMesh(scene, geometry, pools[i]))
    glow.name = `other pools ${i}`
    adoptThings(scene, [lights], new Float32Array(0))
    return [lights, glow]
  })
  const bell = keep(geometry.item('other bell', move(Object.values(doorShapes.bell).flat(), 0, 0, 0, 0, 1.15), bellAt.x, 2, bellAt.z, white))
  adoptThings(scene, [bell], new Float32Array(0))
  yield
  const gate = makeGate(scene, geometry, otherGate, -1)
  for (const mesh of gate.meshes) { mesh.parent = root; meshes.push(mesh) }
  gate.setLamps(3)
  const sky = skyMesh(scene, geometry)
  sky.parent = root
  sky.isPickable = false
  meshes.push(sky)

  let rung = 9, still = false
  const bellTop = 0.58
  return {
    gate,
    setHeld(levels) {
      held.forEach((group, i) => { for (const mesh of group) mesh.setEnabled(i < levels) })
      refreshThings(scene)
    },
    setPlace(area, on) { for (const mesh of burning[area]) mesh.setEnabled(on) },
    setReduced(on) { still = on },
    ring() { rung = 0 },
    setEnabled(on) {
      if (root.isEnabled(false) === on) return
      root.setEnabled(on)
      refreshThings(scene)
    },
    warm: (more) => warmShaders(scene, [...meshes, ...more]),
    scenery(dt, seconds, eye) {
      const swinging = rung < 3
      if (still) seconds = 0
      if (swinging) {
        rung += dt
        const a = rung < 3 ? Math.sin(rung * 9) * 0.42 * Math.exp(-rung * 1.3) : 0
        // It hangs from its top.
        bell.unfreezeWorldMatrix()
        bell.rotation.x = a
        bell.position.set(bellAt.x, 2 + bellTop * (1 - Math.cos(a)), bellAt.z - bellTop * Math.sin(a))
        if (rung >= 3) bell.freezeWorldMatrix()
      }
      if (Math.abs(sky.position.x - eye.x) + Math.abs(sky.position.z - eye.z) > 0.001) sky.position.set(eye.x, 0, eye.z)
      return swinging
    },
  }
}

type Pool = { x: number; y: number; z: number; r: number }
/** Lamplight on the ground: discs that are clear at their edge. */
function poolMesh(scene: Scene, geometry: Geometry, pools: readonly Pool[]) {
  const paint = geometry.paint('other pools', '#ffb765', 1), sides = 28, rings = [[0, 0.6], [0.22, 0.46], [0.45, 0.27], [0.72, 0.09], [1, 0]] as const
  paint.disableLighting = true
  paint.fogEnabled = false
  paint.zOffset = -2
  paint.backFaceCulling = false
  const data = new VertexData(), positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  for (const { x, y, z, r } of pools) {
    const base = positions.length / 3
    rings.forEach(([far, alpha], k) => range(sides).forEach((i) => {
      const a = i / sides * Math.PI * 2
      positions.push(x + Math.cos(a) * r * far, y, z + Math.sin(a) * r * far)
      normals.push(0, 1, 0)
      colors.push(1, 1, 1, alpha)
      if (!k) return
      const [p, q, s, t] = [base + (k - 1) * sides + i, base + (k - 1) * sides + (i + 1) % sides, base + k * sides + i, base + k * sides + (i + 1) % sides]
      indices.push(p, q, s, q, t, s)
    }))
  }
  Object.assign(data, { positions, normals, colors, indices })
  const mesh = new Mesh('other pools', scene)
  data.applyToMesh(mesh)
  mesh.hasVertexAlpha = true
  mesh.position.x = otherX
  mesh.material = paint
  return mesh
}

const heights: readonly (readonly [number, string])[] = [[1, '#0e1628'], [0.8, '#182a3c'], [0.58, '#2b4c58'], [0.4, '#476f70'], [-1, '#476f70']]
/** The green dusk overhead, painted corner by corner. The mist reaches well above the roofs, so nothing
 * far away shows its outline; the stars and the moon are for whoever looks up. */
function skyMesh(scene: Scene, geometry: Geometry) {
  const paint = geometry.paint('other sky', '#ffffff', 1), r = seen * 0.94, positions: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = []
  paint.disableLighting = true
  paint.fogEnabled = false
  paint.backFaceCulling = false
  const corner = (x: number, y: number, z: number, { r: red, g, b }: { r: number; g: number; b: number }) => { positions.push(x, y, z); normals.push(0, 1, 0); colors.push(red, g, b, 1) }
  const tone = (up: number) => {
    const k = Math.max(1, heights.findIndex(([y]) => up >= y)), [high, a] = heights[k - 1], [low, b] = heights[k]
    return Color3.Lerp(Color3.FromHexString(b), Color3.FromHexString(a), (up - low) / (high - low))
  }
  const rows = 40, sides = 32
  for (const row of range(rows + 1)) {
    const up = Math.PI * (0.5 - row / rows * 0.62), color = tone(up / (Math.PI / 2))
    for (const i of range(sides)) {
      const a = i / sides * Math.PI * 2
      corner(Math.cos(a) * Math.cos(up) * r, Math.sin(up) * r, Math.sin(a) * Math.cos(up) * r, color)
      if (row) indices.push((row - 1) * sides + i, (row - 1) * sides + (i + 1) % sides, row * sides + i, (row - 1) * sides + (i + 1) % sides, row * sides + (i + 1) % sides, row * sides + i)
    }
  }
  /** A small round thing in the sky, `a` round and `up` above the edge of the land. */
  const disc = (a: number, up: number, wide: number, far: number, color: Color3, edge = color) => {
    const base = positions.length / 3, at = [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)], side = [-Math.sin(a), 0, Math.cos(a)], over = [-Math.cos(a) * Math.sin(up), Math.cos(up), -Math.sin(a) * Math.sin(up)], n = wide > 2 ? 32 : 6
    corner(at[0] * far, at[1] * far, at[2] * far, color)
    for (const i of range(n)) {
      const t = i / n * Math.PI * 2, u = Math.cos(t) * wide, v = Math.sin(t) * wide
      corner(at[0] * far + side[0] * u + over[0] * v, at[1] * far + side[1] * u + over[1] * v, at[2] * far + side[2] * u + over[2] * v, edge)
      indices.push(base, base + 1 + i, base + 1 + (i + 1) % n)
    }
  }
  for (const i of range(160)) {
    const up = (0.56 + rand(i * 3) * 0.42) * Math.PI / 2
    disc(rand(i * 2) * Math.PI * 2, up, 0.22 + rand(i) * 0.2, r * 0.985, Color3.Lerp(tone(up / (Math.PI / 2)), Color3.FromHexString('#d9e6d2'), 0.25 + rand(i) * 0.5))
  }
  {
    const a = -Math.PI / 2, up = 0.98, back = tone(up / (Math.PI / 2))
    disc(a + 0.2, up, 24, r * 0.98, Color3.Lerp(back, Color3.FromHexString('#dfeacb'), 0.34), back)
    disc(a + 0.2, up, 3.6, r * 0.97, Color3.FromHexString('#e9efd2'))
  }
  const data = new VertexData(), mesh = new Mesh('other sky', scene)
  Object.assign(data, { positions, normals, colors, indices })
  data.applyToMesh(mesh)
  mesh.material = paint
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}
