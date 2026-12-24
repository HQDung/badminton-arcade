// The safari island's land: its shape and height, its fifteen habitats, the road
// round them, the way out over the lake, the creek, every plant and hut, and where a walker or a car can
// go. Built once, the first time anything asks for the island. No DOM or Babylon.
//
// The plan below is written at size 1 round the middle of its eastern half and set down
// in the world by `size`, `middleX` and `middleZ`.
import { earth, ford, mud, shore, surfaceOf } from './safariSurface'

export type LandPoint = { x: number; z: number }
export type HabitatId = 'savan' | 'ho' | 'samac' | 'dam' | 'rung' | 'tre' | 'tuyet' | 'nui' | 'ruong' | 'bien' | 'may' | 'uc' | 'lua' | 'dem' | 'thu'
export type FloraId = 'acacia' | 'co' | 'ghe' | 'lau' | 'xrong' | 'da' | 'duoc' | 'rung' | 'duongxi' | 'tre' | 'thong' | 'bang' | 'tangda' | 'thongnui' | 'cau' | 'rom' | 'phong' | 'mo' | 'baobab' | 'bui' | 'nam' | 'vo' | 'bazan' | 'chay'

const size = 1.45
// From the bridge back to the plan's own zero, then the outline's middle and halves.
const bridgeX = 180
const edgeX = -100
const edgeZ = 25
const halfX = 280
const halfZ = 185
const bridgeLength = 60
// The bridge leaves the end of the city's avenue, on its centre line.
export const safariGateX = -230
export const safariMiddleZ = 30.2
export const safariMiddleX = safariGateX - bridgeX * size
// The plan's ground at the bridge; everything drops by this, so the bridge is
// level with the city.
const base = 2.3
const reach = 1.1
export const safariIsland = {
  x0: safariMiddleX + (edgeX - halfX * reach) * size, x1: safariGateX + 1,
  z0: safariMiddleZ + (edgeZ - halfZ * reach) * size, z1: safariMiddleZ + (edgeZ + halfZ * reach) * size,
}
export const safariBridge = { x0: safariGateX - 0.5, x1: safariGateX + bridgeLength + 0.5, z0: safariMiddleZ - 2.7, z1: safariMiddleZ + 2.7 }
// The ticket desk stands over the water, so it takes no lot in the city.
export const safariLanding = { x0: -185, x1: -169.8, z0: 20.4, z1: 36.4 }
export const safariBooth = { x: -177.5, z: 23.4, halfX: 2.3, halfZ: 1.8 }
export const safariDesk: LandPoint = { x: -177.5, z: 27.2 }
export const safariCityFoot: LandPoint = { x: -168.6, z: safariMiddleZ }
const gateIn: LandPoint = { x: safariGateX - 5, z: safariMiddleZ }

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a))
  return k * k * (3 - 2 * k)
}
const hash = (x: number, z: number) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
export function noise(x: number, z: number) {
  const i = Math.floor(x)
  const j = Math.floor(z)
  const f = x - i
  const g = z - j
  const u = f * f * (3 - 2 * f)
  const v = g * g * (3 - 2 * g)
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
const rough = (x: number, z: number) =>
  noise(x, z) * 0.6 + noise(x * 2.1 + 9, z * 2.1) * 0.28 + noise(x * 4.3, z * 4.3 + 5) * 0.12

// Long ridges with valleys between them, 0 to 1.
const ridge = (x: number, z: number) => (1 - Math.abs(2 * noise(x * 0.024 + 3, z * 0.024 + 11) - 1)) ** 1.7 * (0.55 + 0.45 * noise(x * 0.011 + 30, z * 0.011))
  + 0.12 * noise(x * 0.09, z * 0.09 + 20)
// How high they stand in each habitat, in the plan's own measure.
const hills: Partial<Record<HabitatId, number>> = { savan: 10, samac: 9, rung: 12, tre: 13, tuyet: 17, ruong: 5, may: 11, uc: 14, lua: 7, dem: 13, thu: 15, nui: 5 }
export type Habitat = { id: HabitatId; x: number; z: number; spread: number; color: string; height: (x: number, z: number) => number }
const volcano = { x: -308, z: -90 }
// In plan coordinates.
const plan: readonly Habitat[] = [
  { id: 'savan', x: 82, z: 28, spread: 1.25, color: '#d9b45a', height: (x, z) => mix(base, 1.4 + rough(x * 0.032, z * 0.032) * 7.5, smooth(152, 108, x)) },
  { id: 'ho', x: 0, z: 12, spread: 0.92, color: '#8fae5a', height: () => 2.3 },
  { id: 'samac', x: 78, z: 104, spread: 1, color: '#efc987', height: (x, z) => 2.6 + 6 * Math.abs(Math.sin(x * 0.05 + z * 0.028 + rough(x * 0.02, z * 0.02) * 4)) ** 1.6 },
  { id: 'dam', x: -28, z: 100, spread: 0.95, color: '#6e8449', height: (x, z) => 0.15 + rough(x * 0.07, z * 0.07) * 2 },
  { id: 'rung', x: -122, z: 78, spread: 1.05, color: '#3f7d3c', height: (x, z) => 3 + rough(x * 0.03, z * 0.03) * 7 },
  { id: 'tre', x: -122, z: -14, spread: 0.95, color: '#7fae52', height: (x, z) => 3 + rough(x * 0.035 + 3, z * 0.035) * 11 },
  { id: 'tuyet', x: -116, z: -100, spread: 1.05, color: '#dde8ee', height: (x, z) => 6 + rough(x * 0.03, z * 0.03 + 7) * 10 },
  { id: 'nui', x: -10, z: -104, spread: 1.05, color: '#9a8f82', height: (x, z) => {
    const d = Math.hypot(x + 8, (z + 112) * 1.15)
    return 5 + 42 * Math.exp(-d * d / 1300) * (0.75 + rough(x * 0.06, z * 0.06) * 0.6) * Math.sqrt(size)
      + 20 * Math.exp(-((x - 34) ** 2 + (z + 122) ** 2) / 420)
  } },
  { id: 'ruong', x: 100, z: -88, spread: 1.05, color: '#8fbf4a', height: (x, z) => {
    const d = Math.hypot(x - 104, z + 104)
    const q = 20 * Math.exp(-d * d / 1900) + rough(x * 0.02, z * 0.02) * 4
    return 2.4 + Math.floor(q / 1.5) * 1.5 + 0.4 * smooth(0.75, 1, q / 1.5 % 1)
  } },
  { id: 'bien', x: 22, z: 172, spread: 1, color: '#f1dba6', height: (x, z) => 1.5 + rough(x * 0.05, z * 0.05) * 1.7 },
  { id: 'may', x: -212, z: 98, spread: 1, color: '#5a8a62', height: (x, z) => 5 + rough(x * 0.032 + 5, z * 0.032) * 15 },
  { id: 'uc', x: -300, z: 60, spread: 1, color: '#c8643a', height: (x, z) => 2 + rough(x * 0.026, z * 0.026) * 8
    + 11 * smooth(20, 7, Math.hypot((x + 270) * 0.8, z - 40)) },
  { id: 'lua', x: -300, z: -50, spread: 1, color: '#4c4246', height: (x, z) => {
    const d = Math.hypot(x - volcano.x, z - volcano.z)
    return 4 + rough(x * 0.05, z * 0.05) * 3 + 40 * Math.exp(-d * d / 800) - 24 * Math.exp(-d * d / 70)
  } },
  { id: 'dem', x: -212, z: -112, spread: 1, color: '#35586a', height: (x, z) => 3 + rough(x * 0.035, z * 0.035 + 2) * 6 },
  { id: 'thu', x: -212, z: -14, spread: 1, color: '#c08a3e', height: (x, z) => 3.5 + rough(x * 0.03 + 8, z * 0.03) * 9 },
]
export const habitatIds: readonly HabitatId[] = plan.map(({ id }) => id)
const toWorld = (x: number, z: number): LandPoint => ({ x: x * size + safariMiddleX, z: z * size + safariMiddleZ })
export const habitats = plan.map(({ id, x, z, color }) => ({ id, color, ...toWorld(x, z) }))

// Round the island the long way, up and down: over the dunes, along the tide line,
// winding through the swamp, down to the western beach, up the volcano's side, down to
// two northern coves, over the mountain between them and the rice hill, and by a last cove.
const loop: readonly (readonly [number, number])[] = [[156, 0], [122, 16], [92, 42], [106, 72], [78, 92], [94, 120], [70, 148], [46, 184], [14, 194], [-10, 172], [-6, 146], [8, 122], [2, 94], [-18, 82], [-34, 98], [-42, 122], [-62, 118], [-76, 98], [-104, 104],
  [-146, 104], [-190, 112], [-236, 92], [-276, 104], [-318, 88], [-350, 52], [-350, 18], [-328, -18], [-304, -50], [-272, -68], [-250, -100], [-226, -134], [-194, -132], [-180, -96], [-204, -52], [-244, -22], [-222, 22], [-176, 16], [-134, 44], [-104, 18], [-146, -16], [-122, -52], [-146, -92], [-108, -116], [-76, -100], [-60, -122], [-34, -145], [-4, -143], [24, -134], [38, -112], [28, -90], [4, -78], [-14, -62], [-8, -44], [16, -44], [40, -58], [62, -76], [84, -100], [112, -104], [138, -84], [146, -40]]
// Where the shore comes down to the road, with a beach of its own.
const coves: readonly (readonly [number, number, number])[] = [[-353, 35, 34], [-211, -137, 30], [-36, -147, 26], [139, -82, 24]]
const inCove = (x: number, z: number) => {
  let most = 0
  for (const [cx, cz, r] of coves) most = Math.max(most, smooth(r, r * 0.45, Math.hypot(x - cx, z - cz)))
  return most
}
// Off the road by the lion rock, down to the pier on the lake.
const lakeWay: readonly (readonly [number, number])[] = [[93, 40], [80, 32], [60, 26], [46, 16], [36, 12]]
// The creek from the mountain to the lake, the jungle's river and the cloud forest's to
// the southern sea, the snow's to the northern one, and the rice hill's to the eastern.
const creeks: readonly (readonly (readonly [number, number])[])[] = [
  [[11, -83], [10, -75], [5, -62], [3, -52], [8, -38], [2, -20], [0, 0]],
  [[-150, 40], [-166, 64], [-160, 88], [-172, 112], [-164, 138], [-170, 164], [-162, 196], [-158, 236]],
  [[-108, -80], [-132, -73], [-153, -82], [-165, -100], [-157, -126], [-161, -150], [-155, -190]],
  [[-250, 34], [-262, 56], [-250, 80], [-260, 104], [-248, 132], [-256, 164], [-246, 232]],
  [[78, -58], [100, -66], [122, -56], [146, -62], [162, -60], [177, -66]],
]
// Half the width of the water along a creek, wider towards its mouth and never even.
const creekHalf = (x: number, z: number, part: number) => 2.5 + part * 1.3 + (noise(x * 0.09, z * 0.09) - 0.5) * 1.6
const lake = { x: 0, z: 12, rx: 33, rz: 21, y: 1.3 }
export const safariLake = { ...toWorld(lake.x, lake.z), rx: lake.rx * size, rz: lake.rz * size, y: lake.y - base }
// The pier over the lake, for walkers: a walk and a wide end among the hippos.
const pierY = lake.y - base + 0.55
const pierZ = safariLake.z
export const safariPier = { x0: safariLake.x + 4, x1: toWorld(35, 0).x, z: pierZ, y: pierY, half: 1.5, endX: safariLake.x + 13, endHalf: 5 }
export const onPier = (x: number, z: number) => x > safariPier.x0 && x < safariPier.x1
  && Math.abs(z - pierZ) < (x < safariPier.endX ? safariPier.endHalf : safariPier.half)
// The crater's glowing lake.
export const safariLava = { ...toWorld(volcano.x, volcano.z), r: 6.5 * size, y: 24.2 - base }
export const inLava = (x: number, z: number) => Math.hypot(x - safariLava.x, z - safariLava.z) < safariLava.r
export const safariSwamp = { ...toWorld(-28, 102), rx: 46 * size, rz: 30 * size, y: 1.12 - base }

// How much each habitat counts at a world position; they add up to 1. Returns the
// strongest. The same shares colour the ground, light the sky and choose the weather.
export function habitatShares(worldX: number, worldZ: number, out: Float32Array | number[]): number {
  const x = (worldX - safariMiddleX) / size
  const z = (worldZ - safariMiddleZ) / size
  const wx = x + (noise(x * 0.03, z * 0.03) - 0.5) * 26
  const wz = z + (noise(x * 0.03 + 40, z * 0.03) - 0.5) * 26
  let sum = 0
  let best = 0
  for (let i = 0; i < plan.length; i++) {
    const share = Math.exp(-Math.hypot(wx - plan[i].x, wz - plan[i].z) / plan[i].spread * 0.17)
    out[i] = share
    sum += share
    if (share > out[best]) best = i
  }
  for (let i = 0; i < plan.length; i++) out[i] /= sum
  return best
}
const scratch = new Float32Array(plan.length)
export const habitatAt = (x: number, z: number): HabitatId => plan[habitatShares(x, z, scratch)].id

export const inSafariLake = (x: number, z: number, grow = 1) =>
  ((x - safariLake.x) / (safariLake.rx * grow)) ** 2 + ((z - safariLake.z) / (safariLake.rz * grow)) ** 2 < 1

// A smooth line through the points, sampled at even steps.
function trace(points: readonly (readonly [number, number])[], closed: boolean, step: number): LandPoint[] {
  const n = points.length
  const at = (i: number) => points[closed ? (i + n) % n : clamp(i, 0, n - 1)]
  const fine: LandPoint[] = []
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let s = 0; s < 40; s++) {
      const t = s / 40
      const curve = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      fine.push({ x: curve(0) * size, z: curve(1) * size })
    }
  }
  if (!closed) fine.push({ x: points[n - 1][0] * size, z: points[n - 1][1] * size })
  const total = fine.length
  const lengths = [0]
  for (let i = 1; i < total + (closed ? 1 : 0); i++) {
    const a = fine[i - 1]
    const b = fine[i % total]
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.z - a.z))
  }
  const whole = lengths[lengths.length - 1]
  const count = Math.round(whole / step)
  const out: LandPoint[] = []
  let j = 0
  for (let i = 0; i < count + (closed ? 0 : 1); i++) {
    const want = whole * i / count
    while (j < lengths.length - 2 && lengths[j + 1] < want) j++
    const k = clamp((want - lengths[j]) / (lengths[j + 1] - lengths[j] || 1))
    const a = fine[j]
    const b = fine[(j + 1) % total]
    out.push({ x: mix(a.x, b.x, k) + safariMiddleX, z: mix(a.z, b.z, k) + safariMiddleZ })
  }
  return out
}

export type Bend = LandPoint & { y: number }
// `run` is how far down its creek a point lies, and `slope` how much the creek falls there.
export type Stream = Bend & { half: number; run: number; ax: number; az: number; slope: number }
export type Plant = { kind: FloraId; count: number; data: Float32Array }
export type Hut = LandPoint & { y: number; yaw: number; car: LandPoint; stop: LandPoint }
export type Trunk = LandPoint & { r: number }
type Land = {
  cols: number; rows: number; x0: number; z0: number; cell: number; cellZ: number
  heights: Float32Array; colors: Float32Array
  road: Bend[]; lakeWay: Bend[]; brooks: Stream[][]; plants: Plant[]; huts: Hut[]
  // Trunks, posts and rocks by 8 m square, for walkers and cars to go round.
  trunks: Map<number, Trunk[]>
  // Every creek as one list, and which of its points lie near a spot.
  creek: Stream[]; creekNear: (x: number, z: number) => readonly number[]
}

// kind, habitat, how many, how wide its trunk is for a walker (0: soft).
const flora: readonly (readonly [FloraId, HabitatId, number, number])[] = [
  ['acacia', 'savan', 120, 0.35], ['co', 'savan', 900, 0], ['ghe', 'savan', 26, 0.6], ['lau', 'ho', 520, 0],
  ['xrong', 'samac', 80, 0.45], ['da', 'samac', 36, 1.15], ['duoc', 'dam', 210, 0.45], ['rung', 'rung', 560, 0.4],
  ['duongxi', 'rung', 420, 0], ['tre', 'tre', 620, 0.3], ['thong', 'tuyet', 210, 0.35], ['bang', 'tuyet', 44, 0.9],
  ['tangda', 'nui', 170, 1], ['thongnui', 'nui', 90, 0.35], ['cau', 'ruong', 70, 0.3], ['rom', 'ruong', 50, 0.9],
  ['cau', 'bien', 90, 0.3], ['vo', 'bien', 130, 0], ['mo', 'may', 260, 0.5], ['duongxi', 'may', 300, 0],
  ['baobab', 'uc', 45, 1.3], ['bui', 'uc', 420, 0], ['ghe', 'uc', 24, 0.6], ['bazan', 'lua', 150, 0.9], ['chay', 'lua', 90, 0.3],
  ['nam', 'dem', 230, 0.4], ['duongxi', 'dem', 220, 0], ['phong', 'thu', 330, 0.4], ['co', 'thu', 260, 0],
]
const trunkCell = 8
const trunkKey = (x: number, z: number) => Math.floor((x - safariIsland.x0) / trunkCell) * 1000 + Math.floor((z - safariIsland.z0) / trunkCell)

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]

// Which points of a line lie within 14 m or so of a spot.
function lookup(line: readonly LandPoint[]) {
  const side = 14
  const cells = new Map<number, number[]>()
  const none: number[] = []
  line.forEach((p, i) => {
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const key = (Math.floor(p.x / side) + a) * 4096 + Math.floor(p.z / side) + b
        const cell = cells.get(key)
        if (cell) cell.push(i)
        else cells.set(key, [i])
      }
    }
  })
  return (x: number, z: number) => cells.get(Math.floor(x / side) * 4096 + Math.floor(z / side)) ?? none
}

// How steep the road gets at most.
const roadClimb = 0.3
// And on the banks of a ford.
const bankClimb = 0.23
// How deep a car wades where the road crosses a creek.
const fordDeep = 0.32

// Stops for breath at every `yield`, so the work can be spread over many frames.
function* build(): Generator<undefined, Land> {
  const cols = 312
  const rows = 206
  const width = cols + 1
  const { x0, z0 } = safariIsland
  // One line of the grid runs exactly along the head of the bridge.
  const shoreCol = 298
  const cell = (safariGateX - x0) / shoreCol
  const cellZ = 2 * halfZ * reach * size / rows
  const shares = new Float32Array(plan.length)
  const rise = plan.map(({ id }) => hills[id] ?? 0)
  const share = (x: number, z: number) => habitatShares(x * size + safariMiddleX, z * size + safariMiddleZ, shares)
  // Height in the plan's own measure, before the road and the creek are laid.
  const raw = (x: number, z: number) => {
    share(x, z)
    // The lake, the creeks' mouths and the bridge keep their low ground.
    const lift = ridge(x, z) * smooth(150, 112, x) * smooth(36, 88, Math.hypot(x - lake.x, z - lake.z))
    let h = 0
    for (let i = 0; i < plan.length; i++) if (shares[i] > 0.004) h += shares[i] * (plan[i].height(x, z) + (rise[i] ? rise[i] * lift : 0))
    h = mix(h, 0.95 + rough(x * 0.08, z * 0.08) * 0.5, inCove(x, z))
    const edge = edgeAt(x, z)
    const q = ((x - lake.x) / lake.rx) ** 2 + ((z - lake.z) / lake.rz) ** 2
    return mix(mix(h, -0.6, smooth(1.35, 0.55, q)), -4, smooth(0.93, 1.02, edge))
  }
  const rawAt = (p: LandPoint) => raw((p.x - safariMiddleX) / size, (p.z - safariMiddleZ) / size)

  // Every creek runs down all the way, to the lake or the sea.
  const brookOf = (creek: typeof creeks[number], i: number) => {
    let water = 99
    const mouth = i ? 0.24 : lake.y
    const points = trace(creek, false, 2)
    // Always under the land a little further down, so it reaches the sea before the shore falls away.
    const land = points.map(rawAt)
    const levels = points.map((_, k) => water = Math.max(mouth, Math.min(water - 0.02, land[k] - 0.35, land[Math.min(points.length - 1, k + 5)] - 0.35)))
    // Rapids, not steps: every fall is spread over a few metres.
    const calm = levels.map((_, k) => {
      const span = Math.min(3, k, levels.length - 1 - k)
      let sum = 0
      for (let j = k - span; j <= k + span; j++) sum += levels[j]
      return sum / (2 * span + 1)
    })
    return points.map((p, k): Stream => {
      const a = Math.max(0, k - 1)
      const b = Math.min(points.length - 1, k + 1)
      const long = Math.hypot(points[b].x - points[a].x, points[b].z - points[a].z)
      return {
        ...p, y: calm[k], half: creekHalf(p.x, p.z, k / points.length), run: k * 2,
        ax: (points[b].x - points[a].x) / long, az: (points[b].z - points[a].z) / long, slope: (calm[b] - calm[a]) / long,
      }
    })
  }
  const brooks: Stream[][] = []
  for (const [i, creek] of creeks.entries()) { brooks.push(brookOf(creek, i)); yield }
  const brook = brooks.flat()
  // The road follows the land, up and down, wades where it is wet, and is only evened
  // out as far as a car can climb it with ease.
  const line = trace(loop, true, 2)
  yield
  const steep = line.map((p) => {
    const swampy = inSwamp(p.x, p.z)
    let y = Math.max(1.5, rawAt(p))
    if (swampy) y = Math.max(0.85, rawAt(p) - 0.4)
    else if (habitatAt(p.x, p.z) === 'bien' || coveAt(p.x, p.z) > 0.5) y = Math.max(0.8, Math.min(1.05, rawAt(p)))
    return y
  })
  const even = (list: readonly number[], span: number) => list.map((_, i) => {
    let sum = 0
    for (let j = -span; j <= span; j++) sum += list[(i + j + list.length) % list.length]
    return sum / (2 * span + 1)
  })
  const eased = even(steep, 3)
  const n = eased.length
  // Halfway between cutting through every rise and filling every dip, but always down to
  // the beach at the coves.
  const eases = (heights: readonly number[], sign: number) => {
    const list = heights.map((y) => y * sign)
    for (let i = 1; i < n * 2; i++) list[i % n] = Math.max(list[i % n], list[(i - 1) % n] - 2 * roadClimb)
    for (let i = n * 2; i > 0; i--) list[i % n] = Math.max(list[i % n], list[(i + 1) % n] - 2 * roadClimb)
    return list.map((y) => y * sign)
  }
  const cut = eases(eased, -1)
  const fill = eases(eased, 1)
  const gentle = even(eases(cut.map((y, i) => mix(y, fill[i], 0.5 * (1 - coveAt(line[i].x, line[i].z)))), -1), 4)
  // Where it meets a creek it goes down one bank, through the water and up the other.
  for (const stream of brooks) {
    yield
    const far = line.map((p) => {
      const at = nearest(stream, p.x, p.z)
      return { at, d: Math.hypot(stream[at].x - p.x, stream[at].z - p.z) }
    })
    far.forEach(({ at, d }, i) => {
      if (d > 3 || d > far[(i + 1) % n].d || d >= far[(i + n - 1) % n].d) return
      const { y, half } = stream[at]
      // The creek runs level over the road and drops off its lower edge.
      for (let k = Math.max(0, at - 3); k <= Math.min(stream.length - 1, at + 3); k++) stream[k].y = y
      for (let k = Math.max(1, at - 5); k <= Math.min(stream.length - 2, at + 5); k++) stream[k].slope = (stream[k + 1].y - stream[k - 1].y) / 4
      for (let k = -40; k <= 40; k++) {
        const q = (i + k + n) % n
        const out = Math.max(0, Math.abs(k) * 2 - half * 0.8)
        const low = y - fordDeep
        gentle[q] = Math.max(low + (Math.min(out, 4) - Math.max(0, out - 4)) * bankClimb, Math.min(low + out * bankClimb, gentle[q]))
      }
    })
  }
  yield
  const road = line.map((p, i) => ({ ...p, y: gentle[i] }))
  const around = Math.round(9 * Math.sqrt(size))

  const bends = trace(lakeWay, false, 2)
  const wayY = bends.map((p, i) => i ? Math.max(pierY + base + 0.12, rawAt(p)) : road[nearest(road, p.x, p.z)].y)
  const way = bends.map((p, i) => {
    let sum = 0
    let count = 0
    // Fewer to either side near the ends, which keep their own height.
    const span = Math.min(around, i, bends.length - 1 - i)
    for (let j = i - span; j <= i + span; j++) { sum += wayY[j]; count++ }
    return { ...p, y: sum / count }
  })
  const tracks = [...road, ...way]
  const roadNear = lookup(tracks)
  const brookNear = lookup(brook)
  yield
  const heights = new Float32Array(width * (rows + 1))
  const colors = new Float32Array(width * (rows + 1) * 3)
  const soil = plan.map(({ color }) => rgb(color))
  const [sand, rock, snow, dirt, pebble] = ['#f0d49c', '#8d8378', '#f5f8f8', '#c9a368', '#a39a82'].map(rgb)
  const rice = ['#7fb544', '#d8c653', '#9ccb58'].map(rgb)
  const c = [0, 0, 0]
  const blend = (to: readonly number[], k: number) => { for (let q = 0; q < 3; q++) c[q] = mix(c[q], to[q], k) }
  for (let j = 0; j <= rows; j++) {
    yield
    for (let i = 0; i <= cols; i++) {
      const q = j * width + i
      const wx = x0 + i * cell
      const wz = z0 + j * cellZ
      const x = (wx - safariMiddleX) / size
      const z = (wz - safariMiddleZ) / size
      let h = raw(x, z)
      const id = plan[share(x, z)].id
      let sum = 0
      c.fill(0)
      for (let b = 0; b < plan.length; b++) {
        const w = shares[b] ** 3
        sum += w
        for (let k = 0; k < 3; k++) c[k] += soil[b][k] * w
      }
      for (let k = 0; k < 3; k++) c[k] /= sum
      if (id === 'ruong' && h > 3.4) blend(rice[Math.round((h - 2.4) / 1.5) % 3], 0.75)
      if (id === 'nui' && h > 17) blend(rock, 0.6)
      if (id === 'nui' && h > 27 * Math.sqrt(size)) blend(snow, 1)
      const cove = inCove(x, z)
      if (cove) blend(sand, cove * 0.9)
      if (h < 1.7 && id !== 'tuyet' && id !== 'dam') blend(sand, smooth(1.7, 1, h))
      let near = Infinity
      let bend = 0
      for (const r of roadNear(wx, wz)) {
        const d = (tracks[r].x - wx) ** 2 + (tracks[r].z - wz) ** 2
        if (d < near) { near = d; bend = r }
      }
      near = Math.sqrt(near)
      let bank = Infinity
      let stream = 0
      for (const r of brookNear(wx, wz)) {
        const d = Math.hypot(brook[r].x - wx, brook[r].z - wz)
        if (d < bank) { bank = d; stream = r }
      }
      if (bank < 20 && !inSafariLake(wx, wz, 0.8)) {
        // A bed that is deepest in the middle, a bank just over the water, and then the
        // land as it was.
        const { half } = brook[stream]
        const y = streamY(brook[stream], wx, wz)
        const t = bank / half
        const bed = t < 1 ? y - 0.85 * (1 - t * t) : y + Math.min(0.55, (bank - half) * 0.4)
        // Its banks end where the sea begins.
        h = mix(h, mix(bed, h, smooth(half + 1.6, half + 9, bank)), smooth(-1.6, 0.4, h))
        blend(pebble, 0.75 * smooth(half + 3.6, half + 0.4, bank))
      }
      h = mix(tracks[bend].y, h, smooth(4.2, 13, near))
      if (h > 1) blend(dirt, 0.25 * smooth(6.5, 2.5, near))
      const off = Math.abs(wz - safariMiddleZ)
      // Level with the bridge up to its head; past it the shore drops away, so the
      // ground never lies in the planks.
      if (x > bridgeX - 16 && i <= shoreCol && off < 16) h = mix(base, h, smooth(9, 16, off))
      if (i > shoreCol) h = Math.min(h, -1.5)
      heights[q] = h - base
      const shade = 0.9 + noise(x * 0.25 * size, z * 0.25 * size) * 0.2
      for (let k = 0; k < 3; k++) colors[q * 3 + k] = Math.min(1, c[k] * shade)
    }
  }
  const land: Land = { cols, rows, x0, z0, cell, cellZ, heights, colors, road, lakeWay: way, brooks, plants: [], huts: [], trunks: new Map(), creek: brook, creekNear: brookNear }
  made = land

  // Trunks leave a walker room between them, so no clump makes a wall.
  const crowded = (x: number, z: number, r: number) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if (land.trunks.get(trunkKey(x + a * trunkCell, z + b * trunkCell))?.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r + 0.95)) return true
    }
    return false
  }
  const nearRoad = (x: number, z: number, far: number) => roadNear(x, z).some((i) => Math.hypot(tracks[i].x - x, tracks[i].z - z) < far)
  let seed = 7
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const block = (x: number, z: number, r: number) => {
    const key = trunkKey(x, z)
    const list = land.trunks.get(key)
    if (list) list.push({ x, z, r })
    else land.trunks.set(key, [{ x, z, r }])
  }
  for (const f of [0.05, 0.14, 0.235, 0.32, 0.41, 0.5, 0.585, 0.67, 0.75, 0.84, 0.94]) {
    const i = Math.round(f * road.length)
    const p = road[i]
    const b = road[(i + 1) % road.length]
    const yaw = Math.atan2(b.x - p.x, b.z - p.z)
    const ox = Math.cos(yaw)
    const oz = -Math.sin(yaw)
    const x = p.x + ox * 10
    const z = p.z + oz * 10
    land.huts.push({ x, z, y: groundY(x, z), yaw, car: { x: p.x + ox * 4.4, z: p.z + oz * 4.4 }, stop: { x: p.x, z: p.z } })
    for (const a of [-1.7, 1.7]) for (const d of [-1.7, 1.7]) block(x + ox * a + Math.sin(yaw) * d, z + oz * a + Math.cos(yaw) * d, 0.3)
  }
  block(lionRock.x, lionRock.z, 3.4)
  for (const side of [-1, 1]) block(safariGateX - 14, safariMiddleZ + side * 5.4, 1)

  for (const [kind, home, amount, trunk] of flora) {
    const middle = habitats.find(({ id }) => id === home)!
    const count = Math.round(amount * 2)
    const data = new Float32Array(count * 6)
    let n = 0
    for (let t = 0; t < count * 12 && n < count; t++) {
      if (t % 100 === 0) yield
      const angle = random() * 2 * Math.PI
      const far = Math.sqrt(random()) * 78 * size
      const x = middle.x + Math.cos(angle) * far
      const z = middle.z + Math.sin(angle) * far
      const y = groundY(x, z)
      if (y < 0.7 - base || y > 30 - base || habitatAt(x, z) !== home || inSafariLake(x, z, home === 'ho' ? 1 : 1.15)
        || (Math.abs(z - safariMiddleZ) < 12 && x > safariGateX - 45) || nearRoad(x, z, 5.5) || brookNear(x, z).some((i) => Math.hypot(brook[i].x - x, brook[i].z - z) < brook[i].half + 0.8) || onPier(x, z) || Math.hypot(x - safariLava.x, z - safariLava.z) < safariLava.r + 5
        || land.huts.some((hut) => Math.hypot(hut.x - x, hut.z - z) < 5) || Math.hypot(lionRock.x - x, lionRock.z - z) < 6) continue
      const grown = 0.75 + random() * 0.6
      if (trunk && crowded(x, z, trunk * grown)) continue
      data.set([x, y - 0.08, z, grown, grown * (0.85 + random() * 0.35), random() * 2 * Math.PI], n * 6)
      n++
      if (trunk) block(x, z, trunk * grown)
    }
    land.plants.push({ kind, count: n, data: data.slice(0, n * 6) })
  }
  return land
}
export const lionRock = toWorld(62, 8)

let made: Land | undefined
let ready = false
let laying: Generator<undefined, Land> | undefined
let busy = false
// Does the next small piece of work on the land. Returns whether all of it is there.
export function layLand(): boolean {
  if (ready || busy) return ready
  laying ??= build()
  busy = true
  try {
    ready = laying.next().done === true
  } finally {
    busy = false
  }
  return ready
}
// Whoever needs the land before then gets the rest of it at once.
export function safariLand(): Land {
  if (!ready && !busy) while (!layLand());
  return made!
}

export const nearestRoad = (x: number, z: number): number => nearest(safariLand().road, x, z)
function nearest(road: readonly LandPoint[], x: number, z: number): number {
  let near = Infinity
  let best = 0
  for (let i = 0; i < road.length; i++) {
    const d = (road[i].x - x) ** 2 + (road[i].z - z) ** 2
    if (d < near) { near = d; best = i }
  }
  return best
}

const onDeck = (x: number, z: number) =>
  (x >= safariBridge.x0 && x <= safariBridge.x1 && z >= safariBridge.z0 - 0.4 && z <= safariBridge.z1 + 0.4)
  || (x >= safariLanding.x0 && z >= safariLanding.z0 && z <= safariLanding.z1)
// On the island, its bridge or the landing with the ticket desk.
export const onSafari = (x: number, z: number) => x < safariLanding.x1 && (x < safariGateX || onDeck(x, z))

// The ground, or the bridge or pier over it.
export function groundY(x: number, z: number): number {
  if (x > safariGateX - 1 && (onDeck(x, z) || x > safariGateX + 1)) return 0
  const y = soilY(x, z)
  return y < pierY && onPier(x, z) ? pierY : y
}
// The height of the drawn ground, triangle by triangle, so feet and wheels touch it.
export function soilY(x: number, z: number): number {
  const { cols, rows, x0, z0, cell, cellZ, heights } = safariLand()
  const a = (x - x0) / cell
  const b = (z - z0) / cellZ
  if (!(a >= 0 && b >= 0 && a < cols && b < rows)) return -4 - base
  const i = Math.floor(a)
  const j = Math.floor(b)
  const f = a - i
  const g = b - j
  const q = j * (cols + 1) + i
  const right = heights[q + 1]
  const down = heights[q + cols + 1]
  return f + g <= 1
    ? heights[q] + (right - heights[q]) * f + (down - heights[q]) * g
    : heights[q + cols + 2] + (down - heights[q + cols + 2]) * (1 - f) + (right - heights[q + cols + 2]) * (1 - g)
}

// The water's height beside a point of a creek, in the plan's own measure.
export const streamY = (p: Stream, x: number, z: number) => p.y + p.slope * clamp((x - p.x) * p.ax + (z - p.z) * p.az, -2, 2)
// How high a creek stands here, far below everything where there is none.
export function creekY(x: number, z: number): number {
  const { creek, creekNear } = safariLand()
  const near = creekNear(x, z)
  let best = Infinity
  let y = -99
  for (let i = 0; i < near.length; i++) {
    const p = creek[near[i]]
    const d = Math.hypot(p.x - x, p.z - z)
    if (d >= best) continue
    best = d
    y = d < p.half + 2 ? streamY(p, x, z) - base : -99
  }
  return y
}
const coveAt = (x: number, z: number) => inCove((x - safariMiddleX) / size, (z - safariMiddleZ) / size)
const inSwamp = (x: number, z: number) => ((x - safariSwamp.x) / safariSwamp.rx) ** 2 + ((z - safariSwamp.z) / safariSwamp.rz) ** 2 < 1
const surfaceHere = plan.map(({ id }) => surfaceOf(id))
// What a car's wheels stand on: a row of `surfaces` in safariSurface.ts.
export function surfaceAt(x: number, z: number): number {
  if (x > safariGateX) return earth
  if (creekY(x, z) > soilY(x, z) + 0.05) return ford
  if (coveAt(x, z) > 0.45) return shore
  return inSwamp(x, z) ? mud : surfaceHere[habitatShares(x, z, scratch)]
}

// Below this the water is over a walker's knees.
export const wadeY = 0.45 - base
// How steep a slope a walker and a car manage.
const climb = 1.35
const carClimb = 0.95

// The boom across the start of the bridge, up for visitors with a ticket.
export const safariBoomX = -186
// A trip counts once someone has seen more than half of the road, on it or beside it,
// and is over when they are back at the island's gate, in a car once it has crossed the
// bridge to the city as well. Turning round sooner costs nothing.
const tripParts = 40
export const roadPart = (x: number, z: number) => Math.floor(nearestRoad(x, z) / safariLand().road.length * tripParts)
export const tripDone = (seen: ReadonlySet<number>) => seen.size > tripParts / 2
export const backAtGate = (x: number, z: number) => x > safariGateX - 44 && Math.abs(z - safariMiddleZ) < 15
export const offBridge = (x: number) => x > safariLanding.x0 + 2
let boomUp = true
export function setSafariOpen(open: boolean) { boomUp = open }
export const safariOpen = () => boomUp

export function canStep(fromX: number, fromZ: number, x: number, z: number, wheels: boolean): boolean {
  if (x > safariGateX) {
    if (!onDeck(x, z)) return false
    if (!boomUp && x < safariBoomX && fromX >= safariBoomX) return false
    // Cars and visitors go round the ticket desk.
    const room = wheels ? 1.1 : 0.35
    if (wheels && x > safariLanding.x1 - 1.6) return false
    return Math.abs(x - safariBooth.x) > safariBooth.halfX + room || Math.abs(z - safariBooth.z) > safariBooth.halfZ + room
  }
  if (inLava(x, z) || (wheels && onPier(x, z) && soilY(x, z) < pierY - 0.1)) return false
  const to = groundY(x, z)
  const from = groundY(fromX, fromZ)
  if (to < wadeY && !(to > from)) return false
  return to - from < Math.hypot(x - fromX, z - fromZ) * (wheels ? carClimb : climb) + 0.02
}

// Moves `at` along the ground, sliding past slopes, water and trunks. Returns how
// freely it went: 1 all the way, less when it slid, 0 when stuck.
export function stepOnLand(at: LandPoint, dx: number, dz: number, wheels: boolean): number {
  let free = 1
  if (canStep(at.x, at.z, at.x + dx, at.z + dz, wheels)) {
    at.x += dx
    at.z += dz
  } else if (canStep(at.x, at.z, at.x + dx, at.z, wheels)) {
    at.x += dx
    free = 0.6
  } else if (canStep(at.x, at.z, at.x, at.z + dz, wheels)) {
    at.z += dz
    free = 0.6
  } else return 0
  const { trunks } = safariLand()
  const room = wheels ? 0.95 : 0.3
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const list = trunks.get(trunkKey(at.x + i * trunkCell, at.z + j * trunkCell))
      if (!list) continue
      for (let q = 0; q < list.length; q++) {
        const ox = at.x - list[q].x
        const oz = at.z - list[q].z
        const gap = Math.hypot(ox, oz)
        const wide = list[q].r + room
        if (gap >= wide) continue
        // Head on, go round by the side.
        const nx = gap > 0.001 ? ox / gap : 1
        const nz = gap > 0.001 ? oz / gap : 0
        const turn = nx * dz - nz * dx >= 0 ? 0.35 : -0.35
        const px = list[q].x + (nx - nz * turn * (wide - gap)) * wide
        const pz = list[q].z + (nz + nx * turn * (wide - gap)) * wide
        if (!canStep(at.x, at.z, px, pz, wheels)) continue
        at.x = px
        at.z = pz
        free = Math.min(free, 0.8)
      }
    }
  }
  return free
}

// Brings a wish, such as a tap out at sea, back to dry land.
export function settleOnLand(point: LandPoint): LandPoint {
  if (point.x > safariGateX || groundY(point.x, point.z) >= wadeY) return point
  const { road } = safariLand()
  const to = road[nearestRoad(point.x, point.z)]
  for (let k = 0.04; k <= 1; k += 0.04) {
    const x = mix(point.x, to.x, k)
    const z = mix(point.z, to.z, k)
    if (groundY(x, z) < wadeY + 0.1) continue
    point.x = x
    point.z = z
    return point
  }
  point.x = to.x
  point.z = to.z
  return point
}

export function clearWalk(from: LandPoint, to: LandPoint): boolean {
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 1.2)
  let x = from.x
  let z = from.z
  for (let i = 1; i <= steps; i++) {
    const nx = mix(from.x, to.x, i / steps)
    const nz = mix(from.z, to.z, i / steps)
    if (!canStep(x, z, nx, nz, false)) return false
    x = nx
    z = nz
  }
  return true
}

function besideTrunk(point: LandPoint): LandPoint {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    for (const { x, z, r } of safariLand().trunks.get(trunkKey(point.x + a * trunkCell, point.z + b * trunkCell)) ?? []) {
      const d = Math.hypot(point.x - x, point.z - z)
      const wide = r + 0.4
      if (d >= wide) continue
      const to = d > 0.001 ? { x: x + (point.x - x) / d * wide, z: z + (point.z - z) / d * wide } : { x: x + wide, z }
      if (canStep(point.x, point.z, to.x, to.z, false)) return to
    }
  }
  return point
}
// The way over the island on foot, found on the height grid and then straightened.
export function landRoute(from: LandPoint, to: LandPoint): LandPoint[] {
  if (clearWalk(from, to)) return [{ x: to.x, z: to.z }]
  // Off or on to the pier by its foot.
  const foot = { x: safariPier.x1 + 0.6, z: pierZ }
  const inner = { x: safariPier.x1 - 3, z: pierZ }
  const wet = (p: LandPoint) => onPier(p.x, p.z) && soilY(p.x, p.z) < pierY - 0.1
  const out = wet(from)
  if (out || wet(to)) {
    const middle = out && wet(to) ? [] : landRoute(out ? foot : from, out ? to : foot)
    if (!middle.length) return out && wet(to) ? [{ x: safariPier.endX, z: pierZ }, { x: to.x, z: to.z }] : []
    const deck = { x: Math.max(safariPier.endX, Math.min(inner.x, (out ? from : to).x)), z: pierZ }
    return out ? [deck, inner, foot, ...middle] : [...middle, inner, deck, { x: to.x, z: to.z }]
  }
  const { cols, rows, x0, z0, cell, cellZ, heights } = safariLand()
  const width = cols + 1
  const node = ({ x, z }: LandPoint) => clamp(Math.round((z - z0) / cellZ), 0, rows) * width + clamp(Math.round((x - x0) / cell), 0, cols)
  const spot = (n: number): LandPoint => ({ x: x0 + (n % width) * cell, z: z0 + Math.floor(n / width) * cellZ })
  // Searched from the goal, so the steps can be read off forwards.
  const start = node(to)
  const goal = node(from)
  const cost = new Float32Array(heights.length).fill(Infinity)
  const next = new Int32Array(heights.length).fill(-1)
  const heap: number[] = [start]
  const rank = new Float32Array(heights.length).fill(Infinity)
  const goalX = goal % width
  const goalZ = Math.floor(goal / width)
  cost[start] = 0
  rank[start] = 0
  while (heap.length) {
    const n = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      let i = 0
      for (;;) {
        let child = i * 2 + 1
        if (child >= heap.length) break
        if (child + 1 < heap.length && rank[heap[child + 1]] < rank[heap[child]]) child++
        if (rank[heap[child]] >= rank[last]) break
        heap[i] = heap[child]
        i = child
      }
      heap[i] = last
    }
    if (n === goal) break
    const nx = n % width
    const nz = Math.floor(n / width)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const x = nx + dx
      const z = nz + dz
      if ((!dx && !dz) || x < 0 || z < 0 || x > cols || z > rows) continue
      const m = z * width + x
      if (heights[m] < wadeY || heights[n] < wadeY) continue
      const long = Math.hypot(dx * cell, dz * cellZ)
      // The walk itself goes from m to n.
      if (heights[n] - heights[m] > long * (climb - 0.1)) continue
      const total = cost[n] + long + Math.abs(heights[n] - heights[m]) * 0.6
      if (total >= cost[m]) continue
      cost[m] = total
      next[m] = n
      rank[m] = total + Math.hypot((x - goalX) * cell, (z - goalZ) * cellZ)
      let i = heap.length
      heap.push(m)
      while (i > 0) {
        const parent = (i - 1) >> 1
        if (rank[heap[parent]] <= rank[m]) break
        heap[i] = heap[parent]
        i = parent
      }
      heap[i] = m
    }
  }
  if (!Number.isFinite(cost[goal])) return []
  const steps: LandPoint[] = []
  for (let n = goal; n !== start; n = next[n]) steps.push(spot(n))
  steps.push({ x: to.x, z: to.z })
  const way: LandPoint[] = []
  let at = from
  for (let i = 0; i < steps.length;) {
    let far = i
    for (let j = Math.min(steps.length - 1, i + 24); j > i; j--) if (clearWalk(at, steps[j])) { far = j; break }
    // The last step is the walker's own wish; the others keep clear of trunks.
    way.push(far < steps.length - 1 ? besideTrunk(steps[far]) : steps[far])
    at = way[way.length - 1]
    i = far + 1
  }
  return way
}
// From the city end of the bridge to a place on the island, or back.
export const enterLand = (to: LandPoint): LandPoint[] => {
  const way = landRoute(gateIn, to)
  return way.length ? [{ ...gateIn }, ...way] : []
}
export const leaveLand = (from: LandPoint): LandPoint[] => landRoute(from, gateIn)

// Where a line of sight first meets the land, the bridge or the landing.
export function hitLand(x: number, y: number, z: number, dx: number, dy: number, dz: number): LandPoint | null {
  const long = Math.hypot(dx, dy, dz) || 1
  for (let far = 1; far < 150; far += 0.5) {
    const k = far / long
    const at = { x: x + dx * k, z: z + dz * k }
    if (at.x < safariLanding.x1 && onSafari(at.x, at.z) && y + dy * k <= groundY(at.x, at.z)) return at
  }
  return null
}

// --- Seen from above, for the maps. None of it needs the land to be built. ---
const edgeAt = (x: number, z: number) => (Math.abs((x - edgeX) / halfX) ** 3.4 + Math.abs((z - edgeZ) / halfZ) ** 3.4) ** (1 / 3.4)
  + (noise(x * 0.035, z * 0.035) - 0.5) * 0.07 * smooth(170, 150, x)
function rays(x: number, z: number, count: number, far: number, inside: (x: number, z: number) => boolean): LandPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = i / count * 2 * Math.PI
    let low = 0
    let high = far
    for (let k = 0; k < 10; k++) {
      const mid = (low + high) / 2
      if (inside(x + Math.cos(angle) * mid, z + Math.sin(angle) * mid)) low = mid
      else high = mid
    }
    return toWorld(x + Math.cos(angle) * low, z + Math.sin(angle) * low)
  })
}
export const safariOutline = (): LandPoint[] => rays(edgeX, edgeZ, 96, 340, (x, z) => edgeAt(x, z) < 0.97)
export const habitatOutline = (id: HabitatId): LandPoint[] => {
  const { x, z } = plan.find((habitat) => habitat.id === id)!
  return rays(x, z, 28, 110, (px, pz) => {
    const at = toWorld(px, pz)
    return edgeAt(px, pz) < 0.955 && habitatAt(at.x, at.z) === id
  })
}
export const lakeLine = (step: number): LandPoint[] => trace(lakeWay, false, step)
export const roadLine = (step: number): LandPoint[] => trace(loop, true, step)
export const creekLines = (step: number): LandPoint[][] => creeks.map((creek) => trace(creek, false, step).filter(({ x, z }) => edgeAt((x - safariMiddleX) / size, (z - safariMiddleZ) / size) < 0.97))
