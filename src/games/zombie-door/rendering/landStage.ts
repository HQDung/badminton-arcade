import { lead } from '../../../otherMaps'
// The later maps beyond the gate: the flooded park at noon, the cemetery island at night and the
// dry safari at sundown. Each is open land with what stands on it, under a sky of its own.
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { flagstones, rand, range } from '../../../gateShapes'
import { boulder, lakeDuck, move } from '../../../itemShapes'
import { moreWays } from '../../../moreWays'
import { allWays, blocksOf, otherX, layouts, type OpenMap } from '../../../otherSide'
import type { Thing } from '../../../otherMaps'
import { ground } from '../../../otherShapes'
import { floraPieces } from '../../../safariShapes'
import type { Piece } from '../../../peopleShapes'
import { conifer, roundTree, slenderTree, tuft } from '../../../sceneryShapes'
import { bar, pebble, spun } from '../../../itemShapes'
import { classroom, fruitBoat, schoolFlag, windmill } from '../../../laterShapes'
import { grave, lotus, pad, stoneLamp, stupa, mushroom } from '../../cemetery/rendering/cemeteryShapes'
import { damPieces } from './damStage'
import { guardThings } from './guardThings'
import { airs, lastAirs } from './otherAir'
import { makeKit, moreGuarded, skyMesh, type Geometry, type Raised } from './stageKit'

type Land = OpenMap
/** The ground, its patches, the way's stones, and the hills beyond. */
const looks: Record<Land, { earth: string; way: readonly string[]; far: readonly string[] }> = {
  0: { earth: '#6b9a62', way: ['#cdbf9c', '#c2b48f', '#d6c9a8'], far: ['#547f63', '#608c6d', '#4a745a'] },
  3: { earth: '#6fa05a', way: ['#cdb98f', '#c2ae84', '#d6c49c'], far: ['#4f8a52', '#5c9a5c', '#46804c'] },
  4: { earth: '#454f5c', way: ['#77728a', '#6d687f', '#817c94'], far: ['#2f3a4a', '#374356', '#29323f'] },
  5: { earth: '#c9a05c', way: ['#a87f48', '#9c7442', '#b48a52'], far: ['#b07a48', '#bd8a55', '#a06c40'] },
  6: { earth: '#86b34e', way: ['#d9c58e', '#cdb882', '#e3d09c'], far: ['#6fa05a', '#7fb066', '#649252'] },
  7: { earth: '#b98d6a', way: ['#a89a92', '#9c8e86', '#b4a69e'], far: ['#7a6a5a', '#867564', '#6e5f50'] },
  8: { earth: '#7f9a72', way: ['#a9774c', '#9c6c44', '#b58256'], far: ['#4f7a68', '#5c8a76', '#466c5c'] },
  9: { earth: '#e3bd74', way: ['#c9985a', '#bd8c50', '#d4a566'], far: ['#d9a862', '#e6b872', '#c99756'] },
  10: { earth: '#a9b368', way: ['#cdb98a', '#c1ac7c', '#d8c698'], far: ['#7fa35c', '#8fb268', '#719654'] },
  11: { earth: '#527f52', way: ['#a98a62', '#9c7e58', '#b5966c'], far: ['#33603c', '#3f7046', '#2b5434'] },
}
const acacia = (): Piece[] => [
  bar('#7a5a3c', [[0, 0, 0, 0.2], [0.14, 1.6, 0, 0.13], [-0.5, 3, 0.1, 0.07]], { sides: 9, smooth: 3 }), bar('#7a5a3c', [[0.12, 1.5, 0, 0.1], [0.8, 2.9, -0.1, 0.06]], { sides: 8 }),
  ...([[-0.6, 3.15, 0.1, 2.3], [0.85, 3.05, -0.1, 1.9], [0.15, 3.5, 0.15, 1.7]] as const).map(([x, y, z, wide], i) => pebble(['#7f8f3e', '#8a9a44', '#98a850'][i], x, y, z, wide, 0.42, wide * 0.8, undefined, 16)),
]
const torii = (): Piece[] => [spun('#a8443c', [[0, 0], [0.2, 0], [0.16, 0.2], [0.14, 3.2], [0, 3.2]], 0, 0, 0, 12)]
/** A thick stand of bamboo: two clumps grown into one. */
const grove = (): Piece[] => [...move(floraPieces.tre(), -0.25, 0, 0, 0, 1.45), ...move(floraPieces.tre(), 0.45, 0, 0.3, 2.2, 1.15)]
/** Where tall bamboo grows out of the ground: what stays when it comes down, tied with a rope. */
const culmFoot = (): Piece[] => [...Array.from({ length: 5 }, (_, i) => bar(i % 2 ? '#8fae4a' : '#a4bd58', [[Math.cos(i * 1.26) * 0.27, 0, Math.sin(i * 1.26) * 0.27, 0.12], [Math.cos(i * 1.26) * 0.27, 0.45 + i % 3 * 0.14, Math.sin(i * 1.26) * 0.27, 0.11]], { sides: 10, smooth: 0 })), spun('#d9b25a', [[0.36, 0.24], [0.43, 0.3], [0.36, 0.36]], 0, 0, 0, 20)]
/** A great old tree of the jungle, with vines that hang to where a zombie lets go. */
const giant = (): Piece[] => [...move(floraPieces.rung(), 0, 0, 0, 0, 1.4), ...Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2, x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5; return bar('#4c7a3a', [[x * 0.8, 7.4, z * 0.8, 0.05], [x, 5, z, 0.045], [x * 1.05, 2.2 + i % 3 * 0.5, z * 1.05, 0.03]], { sides: 6, smooth: 3 }) })]
function standing(land: Land, { kind, half }: Pick<Thing, 'kind' | 'half'>, i: number): { pieces: Piece[]; high: number } {
  if (kind === 'bamboo') return { pieces: grove(), high: 9 }
  if (kind === 'culm') return { pieces: culmFoot(), high: 0.6 }
  if (kind === 'giant') return { pieces: giant(), high: 10.5 }
  if (kind === 'palm') return { pieces: floraPieces.cau(), high: 4.4 }
  if (kind === 'cactus') return { pieces: floraPieces.xrong(), high: 2.6 }
  if (kind === 'mill') return { pieces: windmill(), high: 6.3 }
  if (kind === 'hut') return { pieces: classroom(), high: 3.9 }
  if (kind === 'boat') return { pieces: fruitBoat(i), high: 1 }
  if (kind === 'post' && land === 7) return { pieces: schoolFlag(), high: 5.8 }
  if (kind === 'rock') return { pieces: boulder(half * 2.1, half * 1.6, half * 1.8, land === 5 || land === 9 ? '#a98963' : '#8d9a90', i + 1), high: half * 1.6 }
  if (kind === 'post') return { pieces: torii(), high: 3.2 }
  if (kind === 'grave') return { pieces: move(grave('#9a93a2', '#8a8494', '#566a58', '#b8b2c4', '#8c4a48', '#d9b25a', '#5a6a7a', '#4a5666'), 0, 0, 0, 0, 0.52), high: 1.2 }
  if (land === 5) return { pieces: acacia(), high: 3.8 }
  return { pieces: [roundTree, slenderTree, conifer][i % 3](), high: 3.6 }
}

export function* landPieces(map: Land, scene: Scene, geometry: Geometry, root: TransformNode): Generator<void, Raised> {
  const { areas, things, water, stones, bed } = layouts[map], look = looks[map], kit = makeKit(scene, geometry, root, areas, `land${map}`, true), { put, guard, light, pool, hides, finish } = kit

  // --- the ground, the water on it and the ways across ---
  put(() => ground(look.earth, -70, 70, -125, 45))
  for (const { x0, x1, z0, z1 } of water) {
    put(() => ground('#4f97a6', x0 - otherX, x1 - otherX, z0, z1), 0, 0.008)
    for (let i = 0; i < (map === 9 ? 0 : 34); i++) {
      const x = x0 - otherX + 1 + rand(i * 3) * (x1 - x0 - 2), z = z0 + 1 + rand(i * 5) * (z1 - z0 - 2)
      if (Math.abs(x - 4) < 4) continue
      put(() => i % 6 === 5 ? lakeDuck() : [...pad(i % 2 ? '#3f7f4a' : '#4c8f52'), ...(i % 4 ? [] : lotus('#f2a7c3', '#f8cdd9', '#e8c35a'))], x, i % 6 === 5 ? 0.05 : 0.012, z, rand(i) * 6, i % 6 === 5 ? 1 : 0.55)
    }
    // Stones along the bank, but where a way goes in.
    for (let x = x0 - otherX; x <= x1 - otherX; x += 2.2) for (const z of [z0, z1]) if (Math.abs(x - 4) > 4) put(() => boulder(1, 0.4, 0.8, '#8d9a90', Math.round(x + z)), x, 0, z)
  }
  finish(`land${map} ground`)
  yield
  const paths: { mesh: Mesh; ways: number[] }[] = []
  for (const [w, way] of allWays(map).entries()) {
    for (let i = 1; i < way.length - 1; i++) {
      const a = way[i - 1], b = way[i], long = Math.hypot(b.x - a.x, b.z - a.z), mid = (a.z + b.z) / 2
      // The way through the lake is waded, not paved.
      if (water.some((r) => (a.x + b.x) / 2 > r.x0 && (a.x + b.x) / 2 < r.x1 && mid > r.z0 && mid < r.z1)) continue
      put(() => flagstones(-1.6, 1.6, -0.3, long + 0.3, look.way as string[], 1.1, 0.03), a.x - otherX, 0.014 + w * 0.002 + i * 0.0003, a.z, Math.atan2(b.x - a.x, b.z - a.z))
    }
    yield
    // It runs on out to the edge of the ground.
    const a = lead(way), b = way[0], long = Math.hypot(b.x - a.x, b.z - a.z)
    put(() => flagstones(-2.2, 2.2, -0.3, long + 0.3, look.way as string[], 1.3, 0.03), a.x - otherX, 0.012 + w * 0.0003, a.z, Math.atan2(b.x - a.x, b.z - a.z))
    paths.push({ mesh: finish(`land${map} path ${w}`), ways: [w] })
    yield
  }

  // --- what stands on it ---
  for (const [i, thing] of things.entries()) {
    const { pieces, high } = standing(map, thing, i), x = thing.x - otherX, wide = thing.kind === 'tree' ? 1.5 : thing.kind === 'giant' ? 2.8 : thing.kind === 'bamboo' ? 1.9 : thing.half + 0.3
    put(() => pieces, x, 0, thing.z, thing.kind === 'grave' ? (x < 0 ? 0.25 : -0.25) : thing.kind === 'hut' ? 0 : thing.kind === 'mill' ? rand(i) - 0.5 : rand(i) * 6)
    hides(x - wide, 0, thing.z - wide, x + wide, high, thing.z + wide)
    if (i % 6 === 5) yield
  }
  finish(`land${map} standing`)
  yield
  // What grows where a way lies that no zombie of the level comes by. None on a map where every way is always open.
  const blocks: { mesh: Mesh; way: number }[] = []
  for (const way of new Set(blocksOf(map).map((block) => block.way))) {
    blocksOf(map).forEach((block, i) => {
      if (block.way !== way || block.long !== undefined) return
      const { pieces, high } = standing(map, block, i), x = block.x - otherX, wide = block.kind === 'tree' ? 1.5 : block.half + 0.3
      put(() => pieces, x, 0, block.z, block.kind === 'grave' ? (x < 0 ? 0.25 : -0.25) : rand(i) * 6)
      hides(x - wide, 0, block.z - wide, x + wide, high, block.z + wide)
    })
    blocks.push({ mesh: finish(`land${map} block ${way}`), way })
    yield
  }
  // Grass, and whatever grows low.
  for (let i = 0; i < (map ? 150 : 60); i++) {
    const x = -37 + rand(i * 7) * 74, z = -77 + rand(i * 11) * 75
    if (water.some((r) => x + otherX > r.x0 && x + otherX < r.x1 && z > r.z0 && z < r.z1)) continue
    put(() => tuft(map === 5 || map === 9 ? ['#d6b45c', '#b8923f', '#e6c878'] : map === 4 ? ['#5d7468', '#48604f', '#728a78'] : ['#94b94e', '#58873c', '#c6cf63']), x, 0, z, rand(i) * 6, 1.3 + rand(i * 2))
    if (i % 30 === 29) yield
  }
  for (const [i, { x, z }] of stones.entries()) {
    const lantern = stoneLamp('#9a95a6', '#b6b1c0', '#4a4656')
    put(() => [...lantern.stone, ...lantern.glow], x - otherX, 0, z, i)
    hides(x - otherX - 0.6, 0, z - 0.6, x - otherX + 0.6, 2, z + 0.6)
  }
  // Ferns under the bamboo and in the jungle, and mushrooms where it is damp.
  if (map === 10 || map === 11) for (let i = 0; i < 70; i++) {
    const x = -36 + rand(i * 13) * 72, z = -76 + rand(i * 17) * 72
    put(() => i % 5 ? floraPieces.duongxi() : mushroom(0.3, ['#c8574a', '#e0a850'][i % 2], '#efe3c6'), x, 0, z, rand(i) * 6, i % 5 ? 0.5 + rand(i * 3) * 0.4 : 1.1)
    if (i % 12 === 11) yield
  }
  // Fallen bamboo leaves, a drift under every grove.
  if (map === 10) for (const [i, { x, z }] of things.entries()) {
    put(() => Array.from({ length: 9 }, (_, k) => { const a = k * 2.4, far = 1.2 + rand(i * 9 + k) * 2.4; return pebble(['#d9c06a', '#c4a850', '#e6d38a'][k % 3], Math.sin(a) * far, 0.03, Math.cos(a) * far, 0.5, 0.04, 0.16, [0, k * 1.7, 0], 6) }), x - otherX, 0, z, i)
    if (i % 12 === 11) yield
  }
  // Drifts of flowers over the meadow.
  if (map === 6) for (let i = 0; i < 90; i++) {
    const x = -36 + rand(i * 13) * 72, z = -76 + rand(i * 17) * 72
    put(() => [-0.3, 0, 0.3].map((d, k) => pebble(['#f2a7c3', '#f8d45a', '#f6f0e2'][i % 3], d, 0.22 + k % 2 * 0.08, d * (k - 1), 0.2, 0.14, 0.2, undefined, 8)), x, 0, z, rand(i) * 6)
    if (i % 30 === 29) yield
  }
  if (map === 4) {
    put(() => stupa(5, '#a86a54', '#566a58', '#9a95a6', '#e2cda4', '#5a6a7a', '#d9b25a', '#2a2438'), -13, 0, 5, 0, 2)
    put(() => stupa(4, '#a86a54', '#566a58', '#9a95a6', '#e2cda4', '#5a6a7a', '#d9b25a', '#2a2438'), 13, 0, 5, 0, 1.6)
    put(() => [bar('#a8443c', [[-4.2, 3.2, 0, 0.16], [4.2, 3.2, 0, 0.16]], { sides: 8 }), bar('#8c3a34', [[-3.9, 2.6, 0, 0.1], [3.9, 2.6, 0, 0.1]], { sides: 8 })], 0, 0, -36)
  }
  for (const { lamp } of areas) {
    const x = lamp.x - otherX
    guard(guardThings[map], x, lamp.z, map === 4 ? 0.09 : 0.05)
  }
  // The camp where one wakes: a pale tent.
  if (map === 5) put(() => [spun('#efe3c6', [[0, 0], [1.6, 0], [0.12, 2], [0, 2.05]], 0, 0, 0, 10), bar('#7a5a3c', [[0, 1.9, 0, 0.04], [0, 2.4, 0, 0.03]], { sides: 6 })], bed.x - otherX + 6, 0, 0.6)
  finish(`land${map} things`)
  yield
  // The last level: what the storm has already torn down, lying about under a sky of its own.
  const last: Mesh[] = []
  if (map === 10) {
    for (let i = 0; i < 58; i++) {
      const x = -34 + rand(i * 19) * 68, z = -70 + rand(i * 23) * 62
      if ([...areas, ...moreWays[map].map(({ area }) => area)].some(({ lamp }) => Math.hypot(lamp.x - otherX - x, lamp.z - z) < 5)) continue
      const long = 4.5 + rand(i * 7) * 4
      put(() => [bar(i % 2 ? '#c6d877' : '#e0cd7c', [[0, 0.13, -long / 2, 0.16], [0.14, 0.15, 0, 0.14], [0, 0.12, long / 2, 0.09]], { sides: 9, smooth: 2 }), ...Array.from({ length: 5 }, (_, k) => pebble(['#7fae4a', '#b8b04a'][k % 2], (k % 2 - 0.5) * 0.9, 0.14, long / 2 - k * 0.4, 0.85, 0.09, 0.3, [0, k * 1.1, 0], 8))], x, 0, z, rand(i * 3) * 6)
      if (i % 12 === 11) yield
    }
    last.push(finish(`land${map} torn`))
    yield
  }

  // --- the land's edge: hills, and a belt of growth before them ---
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * Math.PI * 2, x = Math.sin(a) * (54 + rand(i) * 8), z = -38 + Math.cos(a) * (62 + rand(i * 2) * 8)
    put(() => [pebble(look.far[i % 3], 0, 0, 0, 16, 5 + rand(i * 3) * 6, 14, undefined, 14)], x, 0, z, a)
    if (map) put(() => map === 9 ? (i % 3 ? [] : floraPieces.xrong()) : map === 10 ? grove() : map === 5 ? acacia() : [roundTree, slenderTree, conifer][i % 3](), x * 0.82, 0, -38 + (z + 38) * 0.82, a, 1.3)
    if (i % 8 === 7) yield
  }
  finish(`land${map} beyond`)
  yield
  const further = moreGuarded(scene, geometry, root, map, map === 4 ? 0.09 : 0.05), guarded = [...kit.guarded(), ...further.guarded], burning = kit.lights()
  yield
  const dam = map === 3 ? yield* damPieces(kit, geometry) : undefined
  const sky = skyMesh(scene, geometry, `land${map} sky`, airs[map].sky)
  kit.meshes.push(sky, ...further.meshes)
  const air = lastAirs[map]
  if (air) {
    // Just inside the other one, and carried along by it.
    const over = skyMesh(scene, geometry, `land${map} last sky`, air.sky)
    over.scaling.setAll(0.97)
    over.parent = sky
    kit.meshes.push(over)
    last.push(over)
  }
  return { root, meshes: kit.meshes, sky, paths, blocks, guarded, dam, last, setPlace(area, on) { for (const mesh of burning[area]) mesh.setEnabled(on) } }
}
