// The pictures of the zombie game's level map (see README.md): one long scene, clouds, stones and the player.
import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import * as C from '../../src/games/cemetery/rendering/cemeteryShapes'
import { parkBench, cheCart, cottage, planter, streetLamp, lampGlobe, fountain, mailbox } from '../../src/cityShapes'
import { cafeChair, hedge, marketCart } from '../../src/clubShapes'
import { flatWorld } from '../../src/flatTone'
import { bookShelf, rand } from '../../src/gateShapes'
import { makeGeometry } from '../../src/geometry'
import { bar, lakeDuck, move, pebble, phoBowl, pottedPlant, rowBoat, scooter, spun, stool, parasol, boulder } from '../../src/itemShapes'
import { classroom, fruitBoat, schoolFlag, windmill } from '../../src/laterShapes'
import { bed, deadTree, floorBoards, flowerBed, longTable, mapTable, placeLamp, rug, wall, wardrobe } from '../../src/otherShapes'
import { wholeParkPlant } from '../../src/parkPlantShapes'
import { personPieces, type Piece } from '../../src/peopleShapes'
import { forTheWorld } from '../../src/roundShapes'
import { floraPieces, lionRockPieces, lookout, safariGate } from '../../src/safariShapes'
import { bicycle, conifer, hipRoof, flower, roundTree, slenderTree, tuft } from '../../src/sceneryShapes'
import { along as on, bands, high as H, levelMaps, spots as pos } from '../../src/games/zombie-door/ui/levelPath'

const LV = levelMaps.map((map) => map.levels)
const canvas = document.querySelector('canvas')!, engine = new Engine(canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false })
flatWorld()
const M = 30, UP = Math.sin(52 * Math.PI / 180), TALL = Math.cos(52 * Math.PI / 180), G = M * UP
const wx = (px: number) => (px - 195) / M, wz = (py: number) => -(H - py) / G
type P = readonly Piece[]
const all: Piece[] = [], flat: Piece[] = [], glows: [number, number, number, string][] = []
const put = (make: () => P, x: number, z: number, yaw = 0, size = 1, y = 0) => { all.push(...forTheWorld(() => move(make(), x, y, z, yaw, size))) }
const lay = (make: () => P, x: number, z: number, yaw = 0, size = 1, y = 0) => { flat.push(...forTheWorld(() => move(make(), x, y, z, yaw, size))) }
const glow = (x: number, y: number, z: number, r: number, hex: string) => glows.push([195 + x * M, H + z * G - y * M * TALL, r, hex])
const road: [number, number][] = []
for (let n = 1; n < pos.length - 1; n++) for (let i = 0; i < 24; i++) { const [x, y] = on(n, i / 24); road.push([wx(x), wz(y)]) }
const nodes = pos.slice(1).map(([x, y]: number[]) => [wx(x), wz(y)])
const clear = (x: number, z: number, r: number) => road.every(([a, b]) => Math.hypot(a - x, b - z) > r) && nodes.every(([a, b]: number[]) => Math.hypot(a - x, b - z) > r + 0.5)
/** Flat ground between two heights of the map, with a wavy far edge. */
function strip(hex: string, py0: number, py1: number, y: number, wave: number, seed: number, x0 = -8, x1 = 8, both = false): Piece {
  const s = { positions: [] as number[], normals: [] as number[], indices: [] as number[], uvs: [] as number[] }, n = 60
  for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, w = (Math.sin(x * 0.9 + seed) + Math.sin(x * 2.1 + seed * 2) * 0.4) * wave
    s.positions.push(x, y, wz(py0) + w, x, y, wz(py1) - (both ? w : 0)); s.normals.push(0, 1, 0, 0, 1, 0); s.uvs.push(0, 0, 0, 0)
    if (i) { const a = i * 2; s.indices.push(a - 2, a - 1, a, a - 1, a + 1, a, a - 2, a, a - 1, a - 1, a, a + 1) } }
  return { hex, shape: s as never }
}
const slab = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number): Piece => pebble(hex, x, y, z, w, h, d, undefined, 9)
const scatter = (k: number, count: number, gap: number, seed: number, make: (i: number, x: number, z: number) => void, edge = 6.2) => {
  for (let i = 0, made = 0; made < count && i < count * 14; i++) {
    const x = (rand(seed + i) * 2 - 1) * edge, z = wz(Math.max(bands[k][0], k === 10 ? 60 : 0) + 24 + rand(seed + i + 400) * (bands[k][1] - bands[k][0] - 44))
    if (!clear(x, z, gap)) continue
    make(i, x, z); made++
  } }

// ---- grounds, bottom to top
const b = bands
lay(() => [strip('#8fb465', b[0][1] + 40, b[0][0] - 40, 0, 0.2, 1)], 0, 0)
lay(() => [strip('#c9a67c', b[1][1] + 8, b[1][0] - 40, 0.02, 0.1, 2)], 0, 0)
lay(() => [strip('#7fb06a', b[2][1] + 6, b[2][0] - 40, 0.04, 0.45, 3)], 0, 0)
lay(() => [strip('#6d9068', b[3][1] + 4, b[3][0] - 40, 0.06, 0.5, 4)], 0, 0)
lay(() => [strip('#dcb672', b[4][1] + 4, b[4][0] - 40, 0.08, 0.55, 5)], 0, 0)
lay(() => [strip('#8fbb55', b[5][1] + 4, b[5][0] - 40, 0.1, 0.5, 6)], 0, 0)
lay(() => [strip('#bd9270', b[6][1] + 4, b[6][0] - 40, 0.12, 0.45, 7)], 0, 0)
lay(() => [strip('#8aa77c', b[7][1] + 4, b[7][0] - 40, 0.14, 0.5, 8)], 0, 0)
lay(() => [strip('#e3bd74', b[8][1] + 4, b[8][0] - 40, 0.16, 0.5, 10)], 0, 0)
lay(() => [strip('#8fb163', b[9][1] + 4, b[9][0] - 40, 0.18, 0.5, 11)], 0, 0)
lay(() => [strip('#4f7d4f', b[10][1] + 4, b[10][0] - 200, 0.2, 0.5, 12)], 0, 0)

// ---- 1. the house, opened from above, a room for each level
{
  const half = 5.5, front = wz(pos[1][1] + 62), back = wz(pos[3][1] - 66), cut = [1, 2].map((n) => { const [x, y] = on(n, 0.5); return [wx(x), wz(y)] })
  const out = wx(on(3, 0.3)[0]), lines = [[wx(pos[1][0]), front], ...cut, [out, back]]
  for (let r = 0; r < 3; r++) { const z0 = lines[r][1], z1 = lines[r + 1][1]; lay(() => floorBoards(half * 2, z0 - z1, r * 7), 0, (z0 + z1) / 2, 0, 1, 0.05) }
  const glass = (at: number) => ({ at, wide: 1.1, y0: 0.85, y1: 2 })
  lines.forEach(([x, z], i) => { const high = i === 3 ? 2.7 : i ? 1.25 : 0.95
    for (const [a, c] of [[-half, x - 1.2], [x + 1.2, half]]) all.push(...wall({ along: 'x', from: a, to: c, fixed: z, high, doors: [], windows: i === 3 ? [-4.4, -2.6, 0.2, 2.2, 4.2].filter((at) => at - 0.7 > a && at + 0.7 < c).map(glass) : [] }, '#f3e3c3'))
    for (const [a, c] of [[-half - 0.2, x - 1.25], [x + 1.25, half + 0.2]]) all.push(bar('#9c5a45', [[a, high + 0.04, z, 0.2, 0.07], [c, high + 0.04, z, 0.2, 0.07]], { sides: 8, smooth: 0 })) })
  for (const s of [-1, 1]) { all.push(...wall({ along: 'z', from: back, to: front, fixed: s * half, high: 1.25, doors: [], windows: [] }, '#ead7b3')); all.push(bar('#9c5a45', [[s * half, 1.29, front + 0.2, 0.2, 0.07], [s * half, 1.29, back - 0.2, 0.2, 0.07]], { sides: 8, smooth: 0 })) }
  const mid = (r: number) => (lines[r][1] + lines[r + 1][1]) / 2, far = (r: number) => lines[r + 1][1]
  lay(rug, -3, mid(0) + 0.3, 0, 0.95, 0.12); put(mapTable, -3.6, mid(0) - 0.7, 0.15, 1); put(() => pottedPlant(0.32, 1.2), 4.7, far(0) + 0.8); put(() => pottedPlant(0.28, 0.9, '#5c9a92'), -4.8, front - 0.7); put(placeLamp, 4.7, front - 0.9, 0, 0.8); glow(4.7, 1.7, front - 0.9, 70, '#ffd98a')
  lay(rug, 3.4, mid(1), 0, 0.9, 0.12); put(() => longTable(1.1, 2), 3.9, mid(1), 0, 0.95); for (const z of [-0.6, 0.6]) { put(() => cafeChair('#c8574a'), 2.75, mid(1) + z, Math.PI / 2, 0.95); put(() => phoBowl(0.2), 3.9, mid(1) + z, 0, 1, 0.82) }
  put(bookShelf, -4.4, far(1) + 0.45, 0, 1.05); put(() => pottedPlant(0.3, 1.1), -4.8, mid(1) + 1.2)
  put(bed, -4.1, mid(2) - 0.2, 0, 1.05); put(() => wardrobe(1.5, 1.9, 0.6), 4.2, far(2) + 0.7); put(placeLamp, -2.7, far(2) + 0.7, 0, 0.8); glow(-2.7, 1.7, far(2) + 0.7, 70, '#ffd98a'); lay(rug, 3.6, mid(2) + 0.6, 0, 0.85, 0.12)
  // the garden before it
  for (const s of [-1, 1]) { put(() => hedge(3.4, 0.6, 0.6), s * 4.6, front + 3.9); put(() => flowerBed(3, 4 + s), s * 3.9, front + 1.2); put(roundTree, s * 5.6, front + 2.7, s, 0.62) }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) put(() => hedge(1.5, 0.7, 0.55), s * 6.35, front - 0.8 - i * 1.65, Math.PI / 2)
  for (const s of [-1, 1]) { put(conifer, s * 5.3, back - 1.9, s, 0.55); put(() => flowerBed(2.2, 9 + s), s * 3.4, back - 1.2) }
  for (let i = 0; i < 7; i++) { const z = front + 0.9 + i * 0.62; lay(() => [slab(['#d9c6a2', '#cbb591', '#e2d2b1'][i % 3], (i % 2 - 0.5) * 0.3, 0.03, 0, 1.5, 0.1, 0.5)], wx(pos[1][0]) * (1 - i * 0.06), z) }
}
// ---- 2. the pho street
{
  const z0 = wz(b[1][1]), z1 = wz(b[1][0]), walls = ['#e8b765', '#d9826a', '#8fb7a4', '#e9d3a3', '#9fb9cf'], roofs = ['#a5473d', '#8c4a3c', '#b05a45']
  for (let i = 0, z = z0 - 3; z > z1 + 1.2; z -= 4.5, i++) for (const s of [-1, 1]) {
    const n = i * 2 + (s > 0 ? 1 : 0), at = z - (s > 0 ? 1.6 : 0)
    put(() => cottage(3.2, 2.7, walls[n % 5], roofs[n % 3], '#5d3829', ['#6b4b32', '#3f7a78', '#8c4a3c'][n % 3]), s * 5.75, at, -s * 0.12, 0.92)
    put(() => pottedPlant(0.24, 0.8), s * 4.5, at + 1.75)
  }
  for (let i = 0; i < 150; i++) { const x = (i % 10 - 4.5) * 0.98 + (Math.floor(i / 10) % 2) * 0.4, z = z0 - 0.6 - Math.floor(i / 10) * 1.55; if (z > z1 + 0.4) lay(() => [slab(['#d3b288', '#c09a70', '#caa77c'][i % 3], 0, 0.03, 0, 0.9, 0.07, 1.35)], x, z) }
  const silk = ['#d8453a', '#f0a63c', '#d8453a', '#e8743b', '#d8453a']
  for (let k = 0; k < 3; k++) { const z = z0 - 4 - k * 5.4, y = 3.3
    all.push(bar('#6b4a3a', Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * 5.6, y - (1 - u * u) * 0.75, z, 0.018] as const }), { sides: 5 }))
    for (let i = 0; i < 5; i++) { const u = (i - 2) / 2.7, x = u * 5.6, h = y - (1 - u * u) * 0.75 - 0.3; all.push(pebble(silk[(i + k) % 5], x, h, z, 0.5, 0.46, 0.5), pebble('#f0c95a', x, h + 0.24, z, 0.2, 0.07, 0.2), pebble('#f0c95a', x, h - 0.24, z, 0.2, 0.07, 0.2), bar('#f0c95a', [[x, h - 0.26, z, 0.03], [x, h - 0.5, z, 0.012]], { sides: 6 })); glow(x, h, z, 46, '#ffb35c') } }
  const table = (x: number, z: number) => { put(() => stool(0.42, 0.55, '#8d6240', '#d9a56c'), x, z, 0, 1.25); put(() => phoBowl(0.2), x - 0.16, z, 0, 1, 0.7); put(() => phoBowl(0.18), x + 0.2, z + 0.1, 0, 1, 0.7); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; put(() => stool(0.2, 0.34, '#c8453c', '#e8604f'), x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85) } }
  put(() => marketCart('#d8453a'), -3.7, wz(pos[5][1]) - 0.9, 0.35, 0.95); put(cheCart, 3.3, wz(pos[4][1]) - 0.9, -0.4, 0.95)
  put(() => parasol(1.25, 2.3, '#e8604f'), 3.2, wz(pos[5][1]) - 0.6); table(3.2, wz(pos[5][1]) + 0.1); table(-3.5, wz(pos[6][1]) + 0.4); put(() => parasol(1.2, 2.2, '#f0a63c'), -3.5, wz(pos[6][1]) - 0.3)
  put(scooter, 3.7, wz(pos[4][1]) + 1.9, 0.5, 1.05); put(() => bicycle('#4c8f86'), -3.9, wz(pos[6][1]) - 2.4, 1.2, 1); put(() => pottedPlant(0.3, 1), -4.4, wz(pos[4][1]) + 1.2); put(() => planter(1.4, 0.5), 4.3, wz(pos[6][1]) - 2.2, 0.1); put(mailbox, -4.3, wz(pos[5][1]) + 1.6, 0.4)
}
// ---- 3. the flooded park
{
  const [t, bot] = b[2], shore = 64
  lay(() => [strip('#d9c79a', bot - shore + 12, t + shore - 18, 0.07, 0.5, 7, -5.9, 5.9, true)], 0, 0)
  lay(() => [strip('#5fb3bd', bot - shore, t + shore - 6, 0.1, 0.5, 7, -5.6, 5.6, true)], 0, 0)
  lay(() => [strip('#74c3c9', bot - shore - 40, t + shore + 34, 0.115, 0.5, 9, -4.7, 4.7, true)], 0, 0)
  for (const n of LV[2]) { const [x, z] = nodes[n - 1]; const s = x > 0 ? -1 : 1
    for (let i = 0; i < 9; i++) { const a = i * 0.7, fx = x + s * 1.1 + Math.sin(a) * 2.1, fz = z + Math.cos(a) * 0.95; if (clear(fx, fz, 0.55)) put(() => i % 2 ? tuft() : flower(['#f2a7c3', '#ffe08a', '#fff4e6'][i % 3], 0.3, '#e5a341', 0, 0, 1.6), fx, fz, i, 1.4, 0.18) }
    all.push(pebble('#d9c79a', x + s * 1.1, 0.02, z, 5.6, 0.3, 3), pebble('#86b96a', x + s * 1.1, 0.09, z, 5.1, 0.34, 2.6)) }
  // planks laid along the way where it crosses the water
  for (let n = LV[2][0] - 1; n <= LV[2][2]; n++) for (let i = 0; i < 15; i++) { const [px, py] = on(n, (i + 0.5) / 15), [qx, qy] = on(n, (i + 1) / 15); if (py > bot - shore - 6 || py < t + shore) continue
    const x = wx(px), z = wz(py), yaw = Math.atan2(wx(qx) - x, wz(qy) - z); if (nodes.some(([a, c]: number[]) => Math.hypot(a - x, c - z) < 1.35)) continue
    all.push(...move([slab(['#b98556', '#a87548', '#c4935f'][i % 3], 0, 0.36, 0, 1.75, 0.13, 0.36), slab('#7a5236', -0.72, 0.16, 0, 0.14, 0.34, 0.14), slab('#7a5236', 0.72, 0.16, 0, 0.14, 0.34, 0.14)], x, 0, z, yaw)) }
  const wet = (x: number, z: number, r: number) => clear(x, z, r) && Math.abs(x) < 4.9 && z < wz(bot - shore - 24) && z > wz(t + shore + 24) && LV[2].every((n) => { const [a, c] = nodes[n - 1], s = a > 0 ? -1 : 1; return Math.abs(x - a - s * 1.1) > 2.95 || Math.abs(z - c) > 1.75 })
  for (let i = 0, k = 0; i < 700 && k < 46; i++) { const x = (rand(i + 50) * 2 - 1) * 5, z = wz(t + rand(i + 900) * (bot - t)); if (!wet(x, z, 1.1)) continue; k++
    all.push(...move([pebble(['#5f9f54', '#76b562', '#4f8d4b'][i % 3], 0, 0.14, 0, 0.75, 0.05, 0.68)], x, 0, z, i, 0.7 + rand(i) * 0.7))
    if (k % 4 === 0) put(() => C.lotus('#f2a0bd', '#ffd3df', '#ffd45c'), x + 0.1, z, i, 0.95, 0.16) }
  let d = 0; for (let i = 0; i < 300 && d < 5; i++) { const x = (rand(i + 7) * 2 - 1) * 4.4, z = wz(t + rand(i + 77) * (bot - t)); if (wet(x, z, 1.5)) { put(lakeDuck, x, z, i * 1.7, 1.35, 0.1); d++ } }
  const [bx, bz] = [-3.6, wz(pos[8][1]) + 2.1]; if (wet(bx, bz, 0.9)) put(() => rowBoat(1, 2.4, 0.42), bx, bz, 0.7, 1, 0.08)
  for (let i = 0, z = wz(bot - 8); z > wz(t + 10); z -= 2.3, i++) for (const s of [-1, 1]) put(i % 3 === 1 ? slenderTree : roundTree, s * (6 + rand(i * 3 + s) * 0.4), z + s * 0.5, i, 0.6 + rand(i + s) * 0.16)
  for (const s of [-1, 1]) { put(() => parkBench(1.5), s * 4, wz(bot - 34), 0.1 * s, 1); put(() => streetLamp('#3b5a58'), s * 2.9, wz(bot - 26)); put(() => lampGlobe('#ffe3a0'), s * 2.9, wz(bot - 26)); glow(s * 2.9, 2.8, wz(bot - 26) + 0.44, 56, '#ffe3a0') }
  put(() => wholeParkPlant('sauRieng'), 4.3, wz(t + 30), -0.4, 1); put(() => wholeParkPlant('chuoi'), -4.4, wz(t + 34), 0.4, 1)
  scatter(2, 50, 0.9, 3000, (i, x, z) => { if (!(z > wz(bot - shore + 16) || z < wz(t + shore - 22))) return; put(() => i % 2 ? tuft() : flower(['#f2a7c3', '#ffe08a', '#fff4e6'][i % 3], 0.3, '#e5a341', 0, 0, 1.6), x, z, i, 1.5) })
}
// ---- 4. the graveyard island, by lamplight
{
  const [t, bot] = b[3], stone = '#8f96a0', pale = '#b6bcc2'
  put(() => [...[-1.75, 1.75].flatMap((x) => [spun('#d8c8a4', [[0, 0], [0.4, 0], [0.4, 0.2], [0.3, 0.28], [0.3, 2.3], [0.4, 2.4], [0.4, 2.55], [0, 2.55]], x, 0, 0, 20), spun('#b8463b', [[0.31, 0.9], [0.33, 0.9], [0.33, 1.8], [0.31, 1.8]], x, 0, 0, 20)]),
    bar('#d8c8a4', [[-2.1, 2.7, 0, 0.18, 0.2], [2.1, 2.7, 0, 0.18, 0.2]], { sides: 10 }), ...move(hipRoof(5.2, 1.7, 0.9, '#a5473d'), 0, 2.9, 0), ...move(hipRoof(2.6, 1.2, 0.75, '#b8543f'), 0, 3.75, 0), pebble('#e7b04e', 0, 4.6, 0, 0.3, 0.42, 0.3), pebble('#e7b04e', 0, 2.72, 0.24, 1.3, 0.34, 0.1)], wx(on(9, 0.5)[0]), wz(on(9, 0.5)[1]), 0, 0.9)
  const graveAt = (x: number, z: number, i: number) => put(() => C.grave('#b9ad93', '#a5a9a6', '#6f8560', '#c9b98a', '#a8453b', '#d9b050', '#7d5148', '#96695a'), x, z, x > 0 ? -0.5 : 0.5, 0.62 + (i % 2) * 0.05)
  LV[3].forEach((n, i) => { const [x, z] = nodes[n - 1], s = x > 0 ? -1 : 1; graveAt(s * 4.7, z - 2.35, i); if (i % 2) graveAt(-s * 5, z + 0.1, i + 1)
    const lamp = C.stoneLamp(stone, pale, '#ffd98a'), lx = x + (x > 0 ? 1.7 : -1.7)
    put(() => Object.values(lamp).flat() as Piece[], lx, z - 0.4, 0, 0.95); glow(lx, 1.05, z - 0.4, 96, '#ffb347') })
  put(() => C.stupa(4, '#a8795f', '#6f8560', '#b9b3a4', '#cbbfa5', '#7d5148', '#e0b85a', '#4a3a3e'), 4.3, wz(pos[11][1]) + 2.1, 0.3, 0.62)
  for (const [x, up, i] of [[-5.6, 50, 3], [5.7, 160, 5], [-5.7, 235, 8], [5.6, 345, 11], [-5.4, 390, 13]]) put(() => deadTree(i, 3.6), x, wz(bot - up), i, 0.9)
  put(() => C.censer('#a5794a'), -3.4, wz(pos[10][1]) + 1.3, 0, 0.9); put(() => C.bronzeBell('#8a7a4a', '#b9a45c'), -4.3, wz(pos[12][1]) + 2, 0.3, 0.85)
  scatter(3, 16, 1.1, 5000, (i, x, z) => put(() => C.mushroom(0.3, ['#d8a25c', '#b9574a'][i % 2], '#e8dcc4'), x, z, i, 1.4)); scatter(3, 40, 0.9, 6000, (i, x, z) => put(() => tuft(['#6c8f62', '#4f7352', '#86a56c']), x, z, i, 1.6)); scatter(3, 5, 1.2, 6500, (i, x, z) => put(() => C.crow('#2f3040', '#d9a545'), x, z, i, 1.2))
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(conifer, s * 6.4, wz(bot - 80 - i * 110), i, 0.62)
}
// ---- 5. the dry safari
{
  const [t, bot] = b[4]
  put(safariGate, wx(on(12, 0.5)[0]), wz(on(12, 0.5)[1]), Math.PI / 2, 0.5)
  const F = (id: keyof typeof floraPieces, x: number, up: number, size = 0.8, yaw = 0) => put(floraPieces[id], x, wz(bot - up), yaw, size)
  F('acacia', -5, 73, 0.78, 1); F('baobab', 4.8, 166, 0.72, 2); F('acacia', 5.2, 286, 0.8, 0.4); F('acacia', -5.5, 270, 0.74, 2.4); F('xrong', -4.7, 166, 0.8); F('xrong', 5, 73, 0.7, 1); F('ghe', 4.4, 231, 0.75, 1); F('tangda', -5.6, 123, 0.7); F('da', 5.4, 100, 0.6, 1)
  // A water hole under two palms.
  const [hx, hz] = [pos[14][0] > 195 ? -3.4 : 3.4, wz(pos[14][1]) + 1.2]; lay(() => [pebble('#c79a5a', 0, 0.09, 0, 4.2, 0.1, 2.9), pebble('#5fb3bd', 0, 0.13, 0, 3.6, 0.1, 2.4), pebble('#7cc9cd', -0.2, 0.17, 0.1, 2.6, 0.06, 1.5)], hx, hz)
  put(floraPieces.cau, hx + (hx > 0 ? 1.6 : -1.6), hz - 0.9, 0.5, 0.62); for (let i = 0; i < 6; i++) put(floraPieces.lau, hx + Math.sin(i * 1.05) * 1.9, hz + Math.cos(i * 1.05) * 1.35, i, 0.4)
  put(lionRockPieces, 3.5, wz(t + 70), 0, 0.5); put(lookout, -5.3, wz(t + 50), 0.3, 0.5)
  scatter(4, 34, 1, 7000, (i, x, z) => put(floraPieces[(['co', 'bui', 'co'] as const)[i % 3]], x, z, i, 0.55 + rand(i) * 0.25)); scatter(4, 16, 0.9, 8000, (i, x, z) => put(() => boulder(0.5, 0.32, 0.42, ['#b98d5c', '#a67c52'][i % 2], i), x, z, i))
}
// ---- 6. the meadow of windmills
{
  const [t, bot] = b[5]
  for (const [x, up, i] of [[-4.2, 90, 1], [4.3, 210, 2], [-4.4, 330, 3], [4.6, 40, 4]]) put(windmill, x, wz(bot - up), x > 0 ? -0.4 : 0.4, 0.42 + i * 0.01)
  scatter(5, 150, 0.6, 11000, (i, x, z) => put(() => i % 3 ? flower(['#f2a7c3', '#f8d45a', '#fff4e6', '#c9a0e8'][i % 4], 0.3, '#e5a341', 0, 0, 1.7) : tuft(), x, z, i, 1.5))
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(roundTree, s * 6.3, wz(bot - 60 - i * 130), i, 0.6)
}
// ---- 7. the old school yard
{
  const [t, bot] = b[6]
  for (const [x, up, i] of [[-4.3, 70, 1], [4.3, 180, 2], [-4.4, 290, 3], [4.2, 350, 4]]) put(classroom, x, wz(bot - up), (x > 0 ? -1 : 1) * 0.35 + i * 0.02, 0.5)
  put(schoolFlag, -3.2, wz(bot - 190), 0, 0.55)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(i % 2 ? slenderTree : roundTree, s * 6.3, wz(bot - 30 - i * 100), i, 0.62)
  scatter(6, 40, 0.8, 12000, (i, x, z) => put(() => tuft(['#94b94e', '#c6a86a', '#b8923f']), x, z, i, 1.3))
}
// ---- 8. the floating market
{
  const [t, bot] = b[7]
  lay(() => [strip('#5fb3bd', bot - 40, t + 30, 0.16, 0.5, 9, -5.4, 5.4, true)], 0, 0)
  for (let i = 0, made = 0; made < 9 && i < 200; i++) { const x = (rand(13000 + i) * 2 - 1) * 4.4, z = wz(t + 40 + rand(13400 + i) * (bot - t - 80)); if (!clear(x, z, 1.9)) continue; made++; put(() => fruitBoat(made), x, z, rand(i) * 3, 0.6, 0.18) }
  scatter(7, 24, 0.9, 14000, (i, x, z) => put(() => [pebble(['#5f9f54', '#76b562'][i % 2], 0, 0.2, 0, 0.7, 0.05, 0.62)], x, z, i, 0.8), 4.8)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(floraPieces.cau, s * 6.3, wz(bot - 40 - i * 110), i, 0.5)
}
// ---- 9. the sandstorm desert
{
  const [t, bot] = b[8]
  const [hx, hz] = [pos[26][0] > 195 ? -3.4 : 3.4, wz(pos[26][1])]; lay(() => [pebble('#c79a5a', 0, 0.2, 0, 4, 0.1, 2.8), pebble('#4fb4cf', 0, 0.25, 0, 3.3, 0.1, 2.2)], hx, hz)
  for (const s of [-1, 1]) put(floraPieces.cau, hx + s * 1.9, hz - 0.8, s, 0.55)
  scatter(8, 16, 1.1, 15000, (i, x, z) => put(floraPieces.xrong, x, z, i, 0.5 + rand(i) * 0.35)); scatter(8, 22, 0.9, 16000, (i, x, z) => put(() => boulder(0.6, 0.36, 0.5, ['#c99756', '#b98d5c'][i % 2], i), x, z, i)); scatter(8, 12, 1, 17000, (i, x, z) => put(floraPieces.bui, x, z, i, 0.6))
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) put(floraPieces.xrong, s * 6.3, wz(bot - 50 - i * 130), i, 0.8)
}
// ---- 10. the bamboo forest, with one tall bamboo down across the ground
{
  const [t, bot] = b[9], culm = (long: number) => (): P => [bar('#a4bd58', [[0, 0.16, 0, 0.17], [0, 0.18, long / 2, 0.15], [0, 0.14, long, 0.1]], { sides: 12, smooth: 2 }), ...Array.from({ length: 6 }, (_, i) => bar('#7f9a40', [[0, 0.17, (i + 0.5) * long / 6, 0.18], [0, 0.17, (i + 0.5) * long / 6 + 0.07, 0.18]], { sides: 12, smooth: 0 })), ...Array.from({ length: 9 }, (_, i) => pebble(['#7fae4a', '#94bd58'][i % 2], (i % 2 - 0.5) * 0.8, 0.22, long - i * 0.2, 0.7, 0.1, 0.24, [0, i * 1.1, 0], 8))]
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) put(floraPieces.tre, s * (5.3 + (i % 2) * 0.9), wz(bot - 18 - i * 54), i * 1.3 + s, 0.62 + rand(i * 5 + s) * 0.14)
  LV[9].forEach((n, i) => { const [x, z] = nodes[n - 1], s = x > 0 ? -1 : 1; put(culm(3), s * 4.4, z + 1.2, -s * (1.1 + i * 0.2), 0.95) })
  scatter(9, 30, 0.9, 18000, (i, x, z) => put(floraPieces.duongxi, x, z, i, 0.34 + rand(i) * 0.2), 4.6); scatter(9, 34, 0.7, 19000, (i, x, z) => put(() => tuft(['#86ab4e', '#a9c25e', '#6f9444']), x, z, i, 1.4), 5)
  scatter(9, 7, 1, 19500, (i, x, z) => put(() => boulder(0.5, 0.34, 0.44, ['#98a184', '#858f76'][i % 2], i), x, z, i), 4.8)
}
// ---- 11. the old jungle
{
  const [t, bot] = b[10], lamp = C.stoneLamp('#8f96a0', '#b6bcc2', '#ffd98a')
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) put(i % 3 === 1 ? floraPieces.mo : floraPieces.rung, s * (5.7 + (i % 2) * 0.5), wz(bot - 30 - i * 78), i * 1.7 + s, 0.62 + rand(i * 7 + s) * 0.12)
  for (let i = 0; i < 6; i++) put(i % 2 ? floraPieces.mo : floraPieces.rung, -5 + i * 2, wz(t + 62 - (i % 2) * 26), i, 0.62)
  LV[10].forEach((n) => { const [x, z] = nodes[n - 1], s = x > 0 ? 1 : -1; put(() => Object.values(lamp).flat() as Piece[], x + s * 1.5, z - 0.5, 0, 0.8); glow(x + s * 1.5, 0.9, z - 0.5, 80, '#ffc766') })
  scatter(10, 34, 0.9, 20000, (i, x, z) => put(floraPieces.duongxi, x, z, i, 0.36 + rand(i) * 0.22), 5); scatter(10, 16, 0.8, 21000, (i, x, z) => put(() => C.mushroom(0.3, ['#c8574a', '#e0a850'][i % 2], '#efe3c6'), x, z, i, 1.4), 5); scatter(10, 30, 0.7, 22000, (i, x, z) => put(() => tuft(['#4f8a4a', '#3f7046', '#6b9a52']), x, z, i, 1.5), 5)
}
// ---- stepping stones all the way, but not on the planks of the water
for (let n = 1; n < pos.length - 1; n++) for (let i = 0; i < 9; i++) { const [px, py] = on(n, (i + 0.5) / 9), x = wx(px), z = wz(py); if (py < b[2][1] - 58 && py > b[2][0] + 58) continue
  if (nodes.some(([a, c]: number[]) => Math.hypot(a - x, c - z) < 1.15)) continue
  // Each ground lies a little above the one before it, and the stones above theirs.
  const inside = py > pos[3][1] - 62 && n < 4, lift = Math.max(0.1, 0.06 + 0.02 * b.findIndex(([top]) => py > top) + (py > b[7][0] && py < b[7][1] ? 0.02 : 0))
  if (!inside) lay(() => [slab(['#fff3d8', '#f6e6c4', '#fffaf0'][i % 3], 0, lift, 0, 0.95, 0.12, 0.52)], x + (rand(i + n) - 0.5) * 0.12, z, (rand(n * 9 + i) - 0.5) * 0.5) }
scatter(0, 40, 0.5, 9000, (i, x, z) => { if (z > wz(pos[1][1] + 66)) put(() => i % 2 ? tuft() : flower(['#f2a7c3', '#ffe08a', '#fff4e6'][i % 3], 0.28, '#e5a341', 0, 0, 1.5), x, z, i, 1.4) })

async function shot(still: P, ground: P, w: number, h: number, scale: number, view: { x: number; pxTop: number } | null, look?: { y: number; wide: number }) {
  canvas.width = w * scale; canvas.height = h * scale; engine.setSize(w * scale, h * scale)
  const scene = new Scene(engine); scene.useRightHandedSystem = true; scene.clearColor = new Color4(0, 0, 0, 0)
  const tone = new Color3(1.79, 1.38, 1.1), sun = new DirectionalLight('sun', new Vector3(0.55, -1, -0.42), scene); sun.diffuse = tone.scale(0.6)
  new HemisphericLight('sky', new Vector3(0, 1, 0), scene).diffuse = tone.scale(0.4)
  const geometry = makeGeometry(scene), white = geometry.paint('white', '#ffffff'); white.backFaceCulling = false
  const up = geometry.item('things', still, 0, 0, 0, white)
  if (ground.length) geometry.item('ground', ground, 0, 0, 0, white).receiveShadows = true
  up.receiveShadows = true
  const camera = new FreeCamera('c', new Vector3(0, 0, 0), scene); camera.mode = Camera.ORTHOGRAPHIC_CAMERA; camera.minZ = 0.1; camera.maxZ = 200
  const wide = look ? look.wide : w / M, half = wide / 2, tall = wide * h / w / 2
  camera.orthoLeft = -half; camera.orthoRight = half; camera.orthoTop = tall; camera.orthoBottom = -tall
  const at = look ? new Vector3(0, look.y, 0) : new Vector3(0, 0, -(H - (view!.pxTop + h / 2)) / G)
  camera.position = at.add(new Vector3(0, UP * 60, TALL * 60)); camera.setTarget(at)
  if (view) { sun.position = at.add(new Vector3(-22, 40, 17)); sun.autoCalcShadowZBounds = true
    const gen = new ShadowGenerator(4096, sun); gen.usePercentageCloserFiltering = true; gen.bias = 0.002; gen.normalBias = 0.02; gen.addShadowCaster(up); sun.shadowFrustumSize = 60; gen.setDarkness(0.25) }
  await scene.whenReadyAsync(); scene.render(); scene.render()
  const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height; copy.getContext('2d')!.drawImage(canvas, 0, 0); scene.dispose(); return copy
}
;(async () => {
  const S = 2, full = document.createElement('canvas'); full.width = 390 * S; full.height = H * S; const c = full.getContext('2d')!, slice = 600
  const tri = [...all, ...flat].reduce((s, { shape }) => s + shape.indices.length / 3, 0); console.log('triangles', tri)
  for (let top = 0; top < H; top += slice) {
    const zTop = wz(top - 260), zLow = wz(top + slice + 200), near = (list: Piece[]) => list.filter(({ shape }) => { let lo = Infinity, hi = -Infinity; for (let i = 2; i < shape.positions.length; i += 3) { lo = Math.min(lo, shape.positions[i]); hi = Math.max(hi, shape.positions[i]) } return hi > zTop && lo < zLow })
    c.drawImage(await shot(near(all), near(flat), 390, slice, S, { x: 0, pxTop: top }), 0, top * S)
  }
  // Dusk over the graveyard, then what the lamps light.
  const [t4, b4] = bands[3], dusk = c.createLinearGradient(0, (t4 - 50) * S, 0, (b4 + 50) * S); dusk.addColorStop(0, 'rgba(255,255,255,1)'); dusk.addColorStop(0.14, 'rgba(128,132,196,1)'); dusk.addColorStop(0.86, 'rgba(134,138,198,1)'); dusk.addColorStop(1, 'rgba(255,255,255,1)')
  c.globalCompositeOperation = 'multiply'; c.fillStyle = dusk; c.fillRect(0, (t4 - 50) * S, 390 * S, (b4 - t4 + 100) * S)
  for (const [x, y, r, hex] of glows) { const night = y > t4 && y < b4; c.globalCompositeOperation = night ? 'screen' : 'soft-light'; const g = c.createRadialGradient(x * S, y * S, 0, x * S, y * S, r * S); g.addColorStop(0, hex + (night ? 'd8' : 'e0')); g.addColorStop(0.45, hex + (night ? '4c' : '60')); g.addColorStop(1, hex + '00'); c.fillStyle = g; c.fillRect((x - r) * S, (y - r) * S, r * 2 * S, r * 2 * S) }
  const out: Record<string, string> = { scene: full.toDataURL('image/webp', 0.86) }
  const cloud = (seed: number): Piece[] => Array.from({ length: 13 }, (_, i) => { const u = i / 12 * 2 - 1, s = 1.5 + rand(seed + i) * 0.7 - Math.abs(u) * 0.75; return pebble(['#ffffff', '#f7f1fb', '#fff8f2'][i % 3], u * 2.5, (rand(seed + i * 3) - 0.3) * 0.7 * (1 - Math.abs(u)), (rand(seed + i * 5) - 0.5) * 0.7, s * 1.15, s * 0.95, s) })
  for (let k = 0; k < 4; k++) out['cloud' + k] = (await shot(cloud(k * 31 + 3), [], 260, 150, 2, null, { y: 0, wide: 7.4 })).toDataURL('image/webp', 0.88)
  const pad = (top: string, rim: string): Piece[] => [spun(rim, [[0, 0], [0.96, 0], [1.04, 0.1], [1.04, 0.24], [0.97, 0.34], [0.84, 0.36], [0, 0.36]], 0, 0, 0, 48), spun(top, [[0, 0.34], [0.8, 0.34], [0.8, 0.39], [0.75, 0.42], [0, 0.42]], 0, 0, 0, 48)]
  for (const [k, top, rim] of [['done', '#ffc93f', '#fff1c9'], ['now', '#ff6b4a', '#fff4e6'], ['shut', '#a79bb5', '#d9d0e2']]) out[k] = (await shot(pad(top, rim), [], 90, 84, 3, null, { y: 0.18, wide: 2.4 })).toDataURL('image/webp', 0.92)
  out.me = (await shot(move(personPieces({ shirt: '#3f9a92', pants: '#2f3a55', skin: '#ffd2a8', hair: '#5a3a28', style: 'short', shoes: '#4a4148' } as never), 0, 0, 0, 0.35), [], 60, 84, 3, null, { y: 0.88, wide: 1.5 })).toDataURL('image/webp', 0.92)
  for (const [id, url] of Object.entries(out)) {
    const link = document.createElement('a')
    link.href = url; link.download = `${id}.webp`; link.title = id
    link.append(Object.assign(new Image(), { src: url }), id)
    document.body.append(link)
  }
  Object.assign(window, { pictures: out })
})()
