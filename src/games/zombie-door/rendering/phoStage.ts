// The second map beyond the gate: the pho street at dusk. Shop houses shut it in, two alleys
// meet before the gate, a side alley comes in below them, and silk lanterns hang over all.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { cottage, crate, planter } from '../../../cityShapes'
import { flagstones, range } from '../../../gateShapes'
import { move, parasol, pottedPlant, scooter, steam, stool } from '../../../itemShapes'
import { allWays, blocksOf, brothFlood, cart, lanternStrings, layouts, otherX, phoThings, shopRows, type PhoThing } from '../../../otherSide'
import { bambooFence, ground } from '../../../otherShapes'
import type { Piece } from '../../../peopleShapes'
import { lanternString, phoCart, phoTable, shopHigh, shopHouse } from '../../../phoShapes'
import { bicycle } from '../../../sceneryShapes'
import { adoptThings } from '../../../seeThrough'
import { guardThings } from './guardThings'
import { airs } from './otherAir'
import type { Point } from '../../../walkmap'
import { makeKit, moreGuarded, skyMesh, type Geometry, type Raised } from './stageKit'

const turns = { south: Math.PI, north: 0, east: Math.PI / 2, west: -Math.PI / 2 } as const
const things: Record<PhoThing['kind'], { make: (n: number) => Piece[]; high: number }> = {
  table: { make: () => [...phoTable(), ...range(3).flatMap((i) => { const a = i * 2.1 + 0.5; return move(stool(0.19, 0.4, '#b23c34', '#d8534a'), Math.sin(a) * 0.82, 0, Math.cos(a) * 0.82) })], high: 0.9 },
  parasol: { make: (n) => parasol(1.35, 2.7, n % 2 ? '#d98a3c' : '#c8453c'), high: 2.8 },
  scooter: { make: (n) => scooter(['#5c9a92', '#c8574a', '#d9b050'][n % 3]), high: 1.2 },
  bicycle: { make: () => bicycle('#4c8f86'), high: 1.1 },
  pot: { make: (n) => pottedPlant(0.3, 1.1 + n % 3 * 0.15, n % 2 ? '#b06a4a' : '#5c8a86'), high: 1.4 },
  planter: { make: () => planter(1.5, 0.5), high: 0.9 },
  crates: { make: () => [...crate(0.62, 0.44), ...move(crate(0.52, 0.38, '#8a6a48'), 0.04, 0.45, 0, 0.3)], high: 0.9 },
}

export function* phoPieces(scene: Scene, geometry: Geometry, root: TransformNode): Generator<void, Raised> {
  const { areas } = layouts[2], kit = makeKit(scene, geometry, root, areas, 'pho', true), { put, guard, light, pool, hides, finish, keep } = kit

  // --- the ground: warm paving, and dark flags along the ways they take ---
  put(() => ground('#a68a6c', -60, 60, -120, 40))
  const warm = ['#b0937a', '#a48870', '#b89d80'], dark = ['#6a5f66', '#5f555d', '#756a70']
  for (const [x0, x1, z0, z1] of [[-38, 38, -78, -40], [-38, 38, -40, -10], [-38, 38, -10, 1.8]]) {
    for (let z = z0; z < z1; z += 8) { put(() => flagstones(x0, x1, z, Math.min(z1, z + 8), warm, 1.5, 0.05), 0, -0.012); yield }
  }
  finish('pho ground')
  // Stretches by who takes them: two of the ways meet before the gate.
  const taken = new Map<string, { a: Point; b: Point; by: number[] }>()
  for (const [w, way] of allWays(2).entries()) for (let i = 1; i < way.length - 2; i++) {
    const a = way[i - 1], b = way[i], key = `${a.x} ${a.z} ${b.x} ${b.z}`, known = taken.get(key)
    if (known) known.by.push(w)
    else taken.set(key, { a, b, by: [w] })
  }
  const stretches = [...taken.values()], paths: { mesh: Mesh; ways: number[] }[] = []
  for (const by of new Set(stretches.map((one) => one.by.join()))) {
    for (const [i, { a, b, by: who }] of stretches.entries()) if (who.join() === by) {
      put(() => flagstones(-1.7, 1.7, 0, Math.hypot(b.x - a.x, b.z - a.z), dark, 1.1, 0.03), a.x - otherX, 0.004 + (i + 1) * 0.0012, a.z, Math.atan2(b.x - a.x, b.z - a.z))
      yield
    }
    paths.push({ mesh: finish(`pho path ${by}`), ways: by.split(',').map(Number) })
  }
  yield

  // --- the shop houses, row by row ---
  let n = 0
  for (const [r, { faces, at, from, to, deep }] of shopRows.entries()) {
    const many = Math.max(1, Math.round((to - from) / 5.2)), wide = (to - from) / many, across = faces === 'north' || faces === 'south'
    for (let i = 0; i < many; i++, n++) {
      const seed = n * 5 + r, middle = from + (i + 0.5) * wide, x = across ? middle : at, z = across ? at : middle
      const { still, lit } = shopHouse(wide, deep, seed)
      put(() => still, x, 0, z, turns[faces])
      // The row behind the gate goes away as a whole, its windows too.
      if (r === shopRows.length - 1) put(() => lit, x, 0, z, turns[faces])
      else light(() => lit, x, 0, z, turns[faces])
      const out = 1.5, high = shopHigh(seed) + 1.6
      if (faces === 'east') hides(at - deep, 0, z - wide / 2, at + out, high, z + wide / 2)
      else if (faces === 'west') hides(at - out, 0, z - wide / 2, at + deep, high, z + wide / 2)
      else if (faces === 'north') hides(x - wide / 2, 0, at - deep, x + wide / 2, high, at + out)
      else hides(x - wide / 2, 0, at - out, x + wide / 2, high, at + deep)
      // Light falls out of whichever shop is open.
      if (seed % 3 !== 1 && i % 2 === 0) { const s = Math.sin(turns[faces]), c = Math.cos(turns[faces]); pool(x + s * 1.5, z + c * 1.5, 4.6, 0.05) }
      yield
    }
    if (r === 1 || r === 5 || r === shopRows.length - 2) { finish(`pho houses ${r}`); yield }
  }
  // The last row stands behind the gate.
  const behind = finish('pho houses')
  yield

  // --- what stands in the street ---
  for (const { lamp } of areas) {
    const x = lamp.x - otherX
    guard(guardThings[2], x, lamp.z, 0.055)
  }
  phoThings.forEach(({ kind, x, z, yaw, half }, i) => {
    const { make, high } = things[kind], wide = kind === 'parasol' ? 1.4 : half + 0.3
    put(() => make(i), x - otherX, 0.03, z, yaw)
    hides(x - otherX - wide, 0, z - wide, x - otherX + wide, high, z + wide)
  })
  yield
  const cx = (cart.x0 + cart.x1) / 2 - otherX, cz = (cart.z0 + cart.z1) / 2
  put(phoCart, cx, 0.03, cz)
  hides(cx - 1.5, 0, cz - 1.7, cx + 1.5, 3, cz + 1)
  light(() => steam('#ffffff', 0.7), cx + 0.62, 1.78, cz)
  pool(cx, cz - 1, 8, 0.06)
  pool(brothFlood.x, -2.4, 7, 0.17)
  yield

  // --- the fences across an alley no zombie comes by ---
  const blocks = layouts[2].ways.map((_, way) => {
    for (const { way: of, x, z, long = 0, half, turned } of blocksOf(2)) if (of === way) {
      put(() => bambooFence(long), x - otherX, 0, z, turned ? Math.PI / 2 : 0)
      const [a, b] = turned ? [half, long / 2] : [long / 2, half]
      hides(x - otherX - a, 0, z - b, x - otherX + a, 1.8, z + b)
    }
    return { mesh: finish(`pho block ${way}`), way }
  })
  yield

  // --- lanterns overhead ---
  const red: Piece[] = [], high = 6.1
  lanternStrings.forEach(({ from, to }, i) => {
    const long = Math.hypot(to.x - from.x, to.z - from.z), x = (from.x + to.x) / 2 - otherX, z = (from.z + to.z) / 2, yaw = Math.atan2(-(to.z - from.z), to.x - from.x), silk = lanternString(long, high, i)
    put(() => silk.still, x, 0, z, yaw)
    put(() => silk.red, x, 0, z, yaw, 1, red)
    light(() => silk.gold, x, 0, z, yaw)
    pool(x, z, 7.5)
  })
  finish('pho street')
  const silk = keep(geometry.item('pho silk', red, otherX, 0, 0, kit.shining('pho silk', '#ee5a40')))
  adoptThings(scene, [silk], new Float32Array(0))
  yield

  // --- roofs in the haze behind the first rows ---
  const far = ['#9a6a64', '#a5746a', '#8f625f']
  for (const [i, [x, z, yaw]] of ([[-34, -88, 0.6], [-18, -92, 0.2], [2, -94, 0], [20, -91, -0.2], [46, -74, -1.6], [47, -50, -1.5], [46, -28, -1.6], [46, -8, -1.7], [-46, -62, 1.5], [-45, -42, 1.6], [-46, -17, 1.6], [-26, 12, Math.PI], [-8, 16, 3], [10, 15, 3.2], [26, 13, 3.3]] as const).entries()) {
    put(() => cottage(7.5, 7, far[i % 3], '#7d4a50', '#5d4048', '#7a5450', '#ffcf82'), x, 0, z, yaw, 1.7 + i % 3 * 0.25)
    yield
  }
  finish('pho beyond')
  yield
  const further = moreGuarded(scene, geometry, root, 2, 0.055), guarded = [...kit.guarded(), ...further.guarded], burning = kit.lights()
  kit.meshes.push(...further.meshes)
  yield
  const sky = skyMesh(scene, geometry, 'pho sky', airs[2].sky)
  kit.meshes.push(sky)
  return { root, meshes: kit.meshes, sky, behind, paths, blocks, guarded, setPlace(area, on) { for (const mesh of burning[area]) mesh.setEnabled(on) } }
}
