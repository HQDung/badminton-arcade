// The other side of the gate in 3D: the house that guards it, its garden and the empty
// street, ported from the approved sample. All of it is merged into a few still meshes
// and switched off while the walker is in the city.
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { cottage, lampGlobe, parkBench, streetLamp } from '../../../cityShapes'
import { doorShapes } from '../../../doorShapes'
import { makeGate, type Gate } from '../../../farGate'
import { bookShelf, flagstones, oldLamp, oldLampLight, plankDeck, rand, range } from '../../../gateShapes'
import type { makeGeometry } from '../../../geometry'
import { move } from '../../../itemShapes'
import { bellAt, deadTrees, emptyHouses, furniture, gardenLamps, gardenWalls, house, otherGate, otherX, porch, streetLamps } from '../../../otherSide'
import { bed, bellHook, boards, bulb, ceiling, deadTree, floorBoards, gardenWall, ground, mapTable, porchRoof, rug, tuft, wall, wallHigh, windowBars, windowGlass } from '../../../otherShapes'
import type { Piece } from '../../../peopleShapes'
import { forTheWorld, placed } from '../../../roundShapes'
import { hipRoof } from '../../../sceneryShapes'
import { adoptThings, refreshThings, warmShaders } from '../../../seeThrough'
import type { Guard } from '../gameplay/guard'
import { makeGuardArt } from './guardArt'
import { writeGuard, type GuardArt } from './guardArt.hot'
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
      if (done) return finished(value, await art)
    } while (performance.now() < until)
    budget = await pause()
  }
  return null
}

type Raised = Pick<OtherStage, 'setEnabled' | 'gate' | 'setHeld' | 'ring' | 'setReduced'> & { warm(more: readonly Mesh[]): Promise<void>; scenery(dt: number, seconds: number, eye: Vector3): boolean }
function finished(raised: Raised, art: GuardArt): OtherStage {
  let guard: Guard | null = null, lamps = -1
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
      const moved = raised.scenery(dt, seconds, eye)
      writeGuard(art, guard, dt)
      return moved || art.alive > 0 || guard !== null && (guard.phase === 'wave' || guard.carrying !== null || guard.me.down > 0 || !art.reduced && guard.posts.some(({ on }) => on))
    },
  }
}

type Box = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number]
const { outer, middleZ, innerDoorX, doorWide } = house
const middle = { x: (outer.x0 + outer.x1) / 2 - otherX, z: (outer.z0 + outer.z1) / 2 }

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
  const lit: Piece[] = [], pools: Pool[] = []
  let batch: Piece[] = [], boxes: Box[] = []
  const put = (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0, size = 1, into = batch) => { for (const piece of forTheWorld(() => move(make(), x, y, z, yaw, size))) into.push(piece) }
  // All of them one warm colour: a glowing paint takes none from the corners.
  const light = (make: () => readonly Piece[], x = 0, y = 0, z = 0, yaw = 0) => put(make, x, y, z, yaw, 1, lit)
  const pool = (x: number, z: number, wide: number, y = 0.045) => pools.push({ x, y, z, r: wide / 2 })
  const hides = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => boxes.push([otherX + x0, y0, z0, otherX + x1, y1, z1])
  const finish = (name: string) => {
    const mesh = keep(geometry.item(name, batch, otherX, 0, 0, white))
    adoptThings(scene, [mesh], Float32Array.from(boxes.flat()))
    batch = []
    boxes = []
  }

  // --- the ground, the street and the paths ---
  put(() => ground('#4d5a4c', -90, 90, -120, 40, 0.6))
  put(() => flagstones(-27, 27, -38, -31.4, ['#6b7072', '#5f6568', '#767a79', '#565d61'], 1.3, 0.06))
  yield
  put(() => flagstones(-2.2, 2.2, -50, -38.4, ['#6b7072', '#5f6568', '#767a79'], 1.3, 0.12))
  const path = ['#8a8275', '#7b7468', '#958c7d']
  put(() => [...flagstones(-1.7, 1.7, -30.6, -22.4, path, 0.95, 0.04), ...flagstones(-1.6, 1.6, -8.9, -1.4, path, 0.95, 0.04)])
  put(() => [...flagstones(-21, -7, -15.4, -12.8, ['#7b7468', '#6f6a62', '#8a8275'], 1.05, 0.2), ...flagstones(7, 21, -15.4, -12.8, ['#7b7468', '#6f6a62', '#8a8275'], 1.05, 0.2)])
  yield
  for (const i of range(210)) {
    const x = (rand(i * 7) - 0.5) * 52, z = -48 * rand(i * 11)
    const paved = (Math.abs(x) < 6.7 && z < -8.7 && z > -22) || Math.abs(x) < 1.9 || (z < -30 && z > -37.6)
    if (!paved) put(() => tuft(i), x, 0, z)
  }
  finish('other ground')
  yield

  // --- the house ---
  const door = { at: 0, w: doorWide, y0: 0, y1: 2.45 }, pane = (at: number) => ({ at, w: 1.24, y0: 1.14, y1: 2.3 }), hx = outer.x1 - otherX, deep = 0.24
  const across = (z: number, holes: Parameters<typeof wall>[4]) => { put(() => wall('x', -hx, hx, z, holes)); hides(-hx, 0, z - deep, hx, wallHigh, z + deep) }
  across(outer.z1, [door, pane(-4), pane(4)])
  across(outer.z0, [door, pane(-4), pane(4)])
  yield
  across(middleZ, [{ ...door, at: innerDoorX - otherX }])
  for (const x of [-hx, hx]) { put(() => wall('z', outer.z0, outer.z1, x, [pane(-16.4), pane(-11.4)])); hides(x - deep, 0, outer.z0, x + deep, wallHigh, outer.z1) }
  yield
  for (const x of [-4, 4]) for (const z of [outer.z0, outer.z1]) { light(() => windowGlass('x', x, z)); put(() => windowBars('x', x, z)) }
  for (const x of [-hx, hx]) for (const z of [-16.4, -11.4]) { light(() => windowGlass('z', z, x)); put(() => windowBars('z', z, x)) }
  put(() => boards(4, outer.z0 - 0.17, 4))
  put(floorBoards, middle.x, 0.03, middle.z)
  put(() => ground('#6b4a38', -hx, hx, outer.z0, outer.z1, 0.2), 0, 0.03)
  yield
  put(() => hipRoof(14.4, 11.7, 2.5, '#7d4a40'), middle.x, 3.27, middle.z)
  hides(-hx - 0.9, 3.1, outer.z0 - 0.9, hx + 0.9, 5.9, outer.z1 + 0.9)
  put(ceiling, middle.x, 0, middle.z)
  const porchZ = (porch.z0 + porch.z1) / 2 - 0.05
  put(() => plankDeck(8, 2.6, 7), 0, 0.12, porchZ)
  put(porchRoof, 0, 0.1, porchZ)
  hides(-4.3, 2.85, -22, 4.3, 3.2, outer.z0 + 0.1)
  put(bellHook, bellAt.x - otherX, 2, bellAt.z)
  yield
  const at = (r: { x0: number; x1: number; z0: number; z1: number }) => [(r.x0 + r.x1) / 2 - otherX, (r.z0 + r.z1) / 2] as const
  const furnish = (make: () => Piece[], r: (typeof furniture)[keyof typeof furniture], yaw: number, high: number) => { const [x, z] = at(r); put(make, x, 0.05, z, yaw); hides(r.x0 - otherX, 0, r.z0, r.x1 - otherX, high, r.z1) }
  furnish(bed, furniture.bed, 0, 1.25)
  furnish(mapTable, furniture.table, 0, 1.1)
  furnish(bookShelf, furniture.shelf, -Math.PI / 2, 1.95)
  put(rug, -0.2, 0.05, -16.3)
  put(rug, -1.6, 0.05, -11.3, 0, 0.8)
  for (const [x, z] of [[-3.6, -16.4], [2.8, -16.2], [-2.6, -11.2], [3.4, -11.2]]) { light(bulb, x, 2.62, z); pool(x, z, 7.4, 0.085) }
  finish('other house')
  yield

  // --- the garden ---
  gardenWalls.forEach(({ x, z, long, turned }, i) => {
    put(() => gardenWall(long, i * 6 + 3), x - otherX, 0, z, turned ? Math.PI / 2 : 0)
    const [a, b] = turned ? [0.25, long / 2] : [long / 2, 0.25]
    hides(x - otherX - a, 0, z - b, x - otherX + a, 1.05, z + b)
  })
  yield
  for (const { x, z, yaw } of gardenLamps) {
    put(oldLamp, x - otherX, 0, z, yaw)
    light(oldLampLight, x - otherX, 0, z, yaw)
    pool(x - otherX + Math.sin(yaw) * 0.4, z + 0.4, 9)
    hides(x - otherX - 0.25, 0, z - 0.25, x - otherX + 0.25, 3, z + 0.25)
  }
  for (const [x, z] of [[-4, -20.6], [4, -20.6], [-4, -7.6], [4, -7.6], [-7.8, -14], [7.8, -14]]) pool(x, z, 6)
  pool(0, otherGate.z - 1.4, 7, 0.17)
  yield
  for (const [i, { x, z }] of deadTrees.entries()) {
    put(() => deadTree(i * 3 + 1, 4 + rand(i) * 1.6), x - otherX, 0, z, i)
    hides(x - otherX - 0.8, 0, z - 0.8, x - otherX + 0.8, 4.6, z + 0.8)
    yield
  }
  finish('other garden')

  // --- the empty street, and roofs in the mist beyond it ---
  const walls = ['#8d8f86', '#7d8a88', '#94877a', '#86907f', '#84878c', '#8f867c', '#8a8f84', '#7f8890'], roofs = ['#59494a', '#4f4c55', '#5a4a44', '#54505a', '#4f4a50', '#584a48', '#54474a', '#4c4a55']
  for (const [i, { x, z, yaw }] of emptyHouses.entries()) {
    put(() => cottage(7.2, 6.6, walls[i], roofs[i], '#3a3336', '#4a4544', '#26343c'), x - otherX, 0, z, yaw)
    const [a, b] = Math.abs(Math.sin(yaw)) > 0.5 ? [3.7, 4] : [4, 3.7]
    hides(x - otherX - a, 0, z - b, x - otherX + a, 5, z + b)
    yield
  }
  for (const [i, [x, z, yaw]] of ([[-5.5, -58, 2.9], [6.5, -60, 3.4], [-17, -59, 3.1], [18, -58, 3], [-34, -36, 1.5], [34, -36, -1.6], [-36, -14, 1.6], [36, -12, -1.5], [-14, 14, 0.2], [2, 18, 0], [16, 14, -0.2]] as const).entries()) {
    put(() => cottage(7, 6.6 + rand(i) * 2, '#5f7272', '#3f4a50', '#2f3a3e', '#46585a', '#22343a'), x, 0, z, yaw, 1.1 + rand(i) * 0.4)
    yield
  }
  const leaned = (pieces: readonly Piece[], turn: [number, number, number]) => pieces.map(({ hex, shape }) => ({ hex, shape: placed(shape, 0, 0, 0, turn) }))
  for (const { x, z, lean, yaw } of streetLamps) {
    put(() => leaned(streetLamp('#3a4246', '#4b4a48'), [0, 0, lean]), x - otherX, 0, z, yaw)
    hides(x - otherX - 0.5, 0, z - 0.5, x - otherX + 0.5, 4, z + 0.5)
  }
  put(() => leaned(parkBench(1.6), [1.45, 0, 0]), -13, 0.42, -32, 0.5)
  finish('other street')
  yield

  // What each level held brings back: a street lamp, and the windows of a few houses.
  const glass = '#26343c', returned = geometry.paint('held lights', '#ffcf82', 1)
  returned.disableLighting = true
  returned.zOffset = -2
  const held = [{ lamp: 0, homes: [0, 1] }, { lamp: 1, homes: [4, 5] }, { lamp: 2, homes: [2, 3, 6, 7] }].map(({ lamp, homes }, i) => {
    const pieces: Piece[] = [], { x, z, lean, yaw } = streetLamps[lamp]
    put(() => leaned(lampGlobe('#ffffff'), [0, 0, lean]), x - otherX, 0, z, yaw, 1.02, pieces)
    for (const n of homes) { const home = emptyHouses[n]; put(() => cottage(7.2, 6.6, walls[n], roofs[n], '#3a3336', '#4a4544', glass).filter(({ hex }) => hex === glass), home.x - otherX, 0, home.z, home.yaw, 1, pieces) }
    const mesh = keep(geometry.item(`held ${i + 1}`, pieces, otherX, 0, 0, returned)), glow = keep(poolMesh(scene, geometry, [{ x: x - otherX, y: 0.05, z: z + (yaw ? 1 : -1), r: 5 }]))
    glow.name = `held pool ${i + 1}`
    adoptThings(scene, [mesh], new Float32Array(0))
    mesh.setEnabled(false)
    glow.setEnabled(false)
    return [mesh, glow]
  })
  yield

  const lights = keep(geometry.item('other lights', lit, otherX, 0, 0, glowing))
  adoptThings(scene, [lights], new Float32Array(0))
  const bell = keep(geometry.item('other bell', move(Object.values(doorShapes.bell).flat(), 0, 0, 0, 0, 1.15), bellAt.x, 2, bellAt.z, white))
  adoptThings(scene, [bell], new Float32Array(0))
  keep(poolMesh(scene, geometry, pools))
  yield
  const gate = makeGate(scene, geometry, otherGate, -1, 'city')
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
      gate.shimmer(seconds, eye.z)
      if (Math.abs(sky.position.x - eye.x) + Math.abs(sky.position.z - eye.z) > 0.001) sky.position.set(eye.x, 0, eye.z)
      // The arch wavers for whoever can see it.
      return swinging || !still && eye.z < otherGate.z && eye.z > -24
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
