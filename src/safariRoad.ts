// The shapes of the safari's road and its running water. The road takes the look of the
// land it crosses: sand ripples, logs over mud, cobbles, ice, leaves. The water of a
// creek is a sheet cut by the land itself, so its shore follows the banks. No Babylon.
import { rgb } from './safariAir'
import { groundY, inSafariLake, noise, safariGateX, safariLand, safariSwamp, streamY, surfaceAt, type Bend, type LandPoint, type Stream } from './safariLand'
import type { Shape } from './safariParts'
import { ford, surfaces, type SurfaceId } from './safariSurface'

export type MappedShape = Shape & { uvs: number[] }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const empty = (): Shape => ({ positions: [], normals: [], colors: [], indices: [] })
type Rgb = readonly number[]

function upright(x: number, z: number): Rgb {
  const nx = groundY(x - 1, z) - groundY(x + 1, z)
  const nz = groundY(x, z - 1) - groundY(x, z + 1)
  const long = Math.hypot(nx, 2, nz)
  return [nx / long, 2 / long, nz / long]
}

// A stone, log or leaf lying on the land, `y` over it and bent to its slope: a low
// block, narrower on top.
function lay(shape: Shape, color: Rgb, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, top = 0.8) {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  const put = (ax: number, ay: number, az: number, nx: number, ny: number, nz: number, shade: number) => {
    const px = x + ax * cos + az * sin
    const pz = z - ax * sin + az * cos
    shape.positions.push(px, groundY(px, pz) + y + ay, pz)
    shape.normals.push(nx * cos + nz * sin, ny, -nx * sin + nz * cos)
    shape.colors.push(color[0] * shade, color[1] * shade, color[2] * shade, 1)
  }
  const face = (corners: readonly Rgb[], nx: number, ny: number, nz: number, shade: number) => {
    const q = shape.positions.length / 3
    for (const [ax, ay, az] of corners) put(ax, ay, az, nx, ny, nz, shade)
    shape.indices.push(q, q + 1, q + 2, q, q + 2, q + 3)
  }
  const [a, b, c, e] = [w / 2, d / 2, w / 2 * top, d / 2 * top]
  face([[-c, h, -e], [c, h, -e], [c, h, e], [-c, h, e]], 0, 1, 0, 1)
  face([[-a, 0, -b], [a, 0, -b], [c, h, -e], [-c, h, -e]], 0, 0.62, -0.78, 0.9)
  face([[a, 0, b], [-a, 0, b], [-c, h, e], [c, h, e]], 0, 0.62, 0.78, 0.9)
  face([[a, 0, -b], [a, 0, b], [c, h, e], [c, h, -e]], 0.78, 0.62, 0, 0.93)
  face([[-a, 0, b], [-a, 0, -b], [-c, h, -e], [-c, h, e]], -0.78, 0.62, 0, 0.93)
}

// Halves the gaps between the points, along the same curve.
function finer(line: readonly Bend[]): LandPoint[] {
  const n = line.length
  return line.flatMap((b, i) => {
    const [a, c, d] = [line[(i + n - 1) % n], line[(i + 1) % n], line[(i + 2) % n]]
    return [{ x: b.x, z: b.z }, { x: (9 * (b.x + c.x) - a.x - d.x) / 16, z: (9 * (b.z + c.z) - a.z - d.z) / 16 }]
  })
}

// Across the road, from the wild ground at one side to that at the other, in shares of
// half its width.
const across = [-1.35, -1.12, -0.94, -0.76, -0.56, -0.34, -0.11, 0.11, 0.34, 0.56, 0.76, 0.94, 1.12, 1.35]
const tints = surfaces.map(({ color, worn, loose }) => [color, worn, loose].map(rgb))
const paint = Object.fromEntries(Object.entries({
  log: '#8a6440', log2: '#75522f', clod: '#57402b', ripple: '#f6d9a2', shell: '#fff4e4', wet: '#b99a70', root: '#5f4228', litter: '#6f8a3a', slab: '#8f957f', moss: '#6e9a4c',
  clay: '#d07a50', crack: '#8c4024', basalt: '#37333a', ember: '#ff7a2e', cap: '#79e0d2', night: '#46506a', red: '#d2512c', gold: '#efb23e', brown: '#8f5a2c', cane: '#d3cf86', green: '#8fb050',
  drift: '#ffffff', ice: '#a9d3ea', cobble: '#aaa196', cobble2: '#82796f', grass: '#7fae3e', straw: '#d8c063', pebble: '#b5ac98', pebble2: '#7f7867', stone: '#b99868',
}).map(([name, hex]) => [name, rgb(hex)])) as Record<string, Rgb>

// The grain of earth lies over everything alike, wherever it is.
export const grainUvs = (positions: readonly number[]) => {
  const uvs: number[] = []
  for (let i = 0; i < positions.length; i += 3) uvs.push(positions[i] / 3.1, positions[i + 2] / 3.1)
  return uvs
}

// Shapes that take long are made a piece at a time: `undefined` is only a pause.
type Pieces = Generator<MappedShape | undefined, void>
const all = (pieces: Pieces) => [...pieces].filter((shape) => shape !== undefined)
export const roadShapes = () => all(roadPieces())
export const creekShapes = () => all(creekPieces())
export const swampShape = () => all(swampPieces())[0]
export const creekStones = () => all(stonePieces())[0]

// The road in stretches, so only those in view are drawn.
export function* roadPieces(): Pieces {
  const { road, colors, cols, x0, z0, cell, cellZ } = safariLand()
  const line = finer(road)
  const n = line.length
  const under = line.map((p) => surfaceAt(p.x, p.z))
  let seed = 11
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const soil = (x: number, z: number, k: number) => colors[(Math.round((z - z0) / cellZ) * (cols + 1) + Math.round((x - x0) / cell)) * 3 + k]
  // One surface turns into the next over a few metres.
  const blended = line.map((_, i) => {
    const out = [0, 1, 2].map(() => [0, 0, 0])
    for (let j = -5; j <= 5; j++) {
      const tint = tints[under[(i + j + n) % n]]
      for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) out[a][k] += tint[a][k] / 11
    }
    return out
  })
  yield
  const long = 60
  const place = (i: number, off: number) => {
    const a = line[(i + n - 1) % n]
    const b = line[(i + 1) % n]
    const far = Math.hypot(b.x - a.x, b.z - a.z) || 1
    return { x: line[i % n].x + (b.z - a.z) / far * off, z: line[i % n].z - (b.x - a.x) / far * off }
  }
  for (let from = 0; from < n; from += long) {
    const shape = empty()
    const count = Math.min(long, n - from)
    for (let s = 0; s <= count; s++) {
      const i = (from + s) % n
      // Now wider, now narrower, and never the same on both sides.
      const { x: mx, z: mz } = line[i]
      const wide = 2.9 + (noise(mx * 0.07, mz * 0.07) - 0.5) * 1.3
      const drift = (noise(mx * 0.05 + 60, mz * 0.05) - 0.5) * 0.7
      across.forEach((at) => {
        const rim = Math.abs(at)
        const { x, z } = place(i, at * wide + drift * rim + (rim > 0.7 ? (noise(mx * 0.55 + at * 9, mz * 0.55) - 0.5) * 0.9 : 0))
        // The land bulges between its own corners; the road stays just over it.
        let y = groundY(x, z)
        for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) y = Math.max(y, (groundY(x + dx, z + dz) + groundY(x - dx, z - dz)) / 2)
        const lumps = noise(x * 0.85, z * 0.85)
        shape.positions.push(x, y + (rim > 1.2 ? 0.012 : 0.045 + lumps * 0.05), z)
        shape.normals.push(...upright(x, z))
        // Trodden darker here and there, loose and pale elsewhere, and grown over from
        // its edges in patches.
        const worn = clamp((noise(x * 0.33 + 7, z * 0.33) - 0.35) * 1.7) * (1 - rim * 0.45)
        const loose = clamp((noise(x * 0.5 + 90, z * 0.5) - 0.62) * 3)
        const wild = clamp((rim - 0.62) / 0.5 + (noise(x * 0.75, z * 0.75 + 40) - 0.5) * 1.1 * clamp(rim * 1.6))
        const spot = 0.9 + lumps * 0.12 + noise(x * 2.3, z * 2.3) * 0.08
        for (let c = 0; c < 3; c++) {
          const bare = mix(mix(blended[i][0][c], blended[i][1][c], worn * 0.75), blended[i][2][c], loose * 0.5)
          shape.colors.push(Math.min(1, mix(bare * spot, soil(x, z, c), rim > 1.2 ? 1 : wild)))
        }
        shape.colors.push(1)
      })
      if (s === count) break
      for (let k = 0; k < across.length - 1; k++) {
        const q = s * across.length + k
        shape.indices.push(q, q + 1, q + across.length, q + 1, q + across.length + 1, q + across.length)
      }
    }
    for (let s = 0; s < count; s++) dress(shape, from + s)
    yield { ...shape, uvs: grainUvs(shape.positions) }
  }

  function dress(shape: Shape, i: number) {
    const { id } = surfaces[under[i % n]] as { id: SurfaceId }
    if (line[i % n].x > safariGateX - 12) return
    const { x: ax, z: az } = line[i % n]
    const next = line[(i + 1) % n]
    const yaw = Math.atan2(next.x - ax, next.z - az)
    const drop = (color: string, off: number, w: number, h: number, d: number, turn = random() * 6.3, top = 0.8, lift = 0.05) => {
      const p = place(i, off)
      lay(shape, paint[color], p.x, lift, p.z, w, h, d, yaw + turn, top)
    }
    const spread = (wide = 6) => (random() - 0.5) * wide
    const edge = () => (random() < 0.5 ? -1 : 1) * (2.7 + random() * 0.9)
    const some = (chance: number) => random() < chance
    const either = (a: string, b: string) => random() < 0.5 ? a : b
    if (id === 'earth') {
      if (some(0.35)) drop('stone', edge(), 0.3 + random() * 0.3, 0.16, 0.3)
    } else if (id === 'sand') {
      // Ripples blown across the way.
      if (i % 2 === 0) drop('ripple', spread(3), 2.2 + random() * 2.2, 0.09, 0.34, (random() - 0.5) * 0.3, 0.55)
      if (some(0.2)) drop('ripple', edge(), 1.6, 0.3, 1.1, undefined, 0.5)
    } else if (id === 'shore') {
      if (some(0.25)) drop('shell', spread(), 0.16, 0.08, 0.2, undefined, 0.5)
      if (some(0.12)) drop('wet', spread(3), 1.7, 0.03, 1.2, undefined, 0.8, 0.07)
    } else if (id === 'mud') {
      // Logs laid across the worst of it, with bare mud between.
      if (i % 44 < 17) drop(either('log', 'log2'), spread(0.5), 5.2 + random() * 0.8, 0.2, 0.42, (random() - 0.5) * 0.12, 0.72)
      else if (some(0.6)) drop('clod', spread(6.4), 0.4 + random() * 0.6, 0.1 + random() * 0.12, 0.4 + random() * 0.4, undefined, 0.55)
    } else if (id === 'forest') {
      if (i % 9 === 0) drop('root', spread(2), 3 + random() * 2.4, 0.13, 0.22, (random() - 0.5) * 0.9, 0.6)
      if (some(0.5)) drop(either('litter', 'root'), spread(), 0.36, 0.05, 0.24, undefined, 0.7, 0.07)
    } else if (id === 'moss') {
      if (i % 3 === 0) drop(either('slab', 'moss'), spread(4.4), 0.9 + random() * 0.6, 0.11, 0.7 + random() * 0.4, (random() - 0.5) * 0.5, 0.86)
      if (some(0.35)) drop('moss', edge(), 0.7, 0.2, 0.6, undefined, 0.6)
    } else if (id === 'red') {
      if (some(0.4)) drop(either('clay', 'crack'), spread(), 0.7 + random() * 0.8, 0.05, 0.5 + random() * 0.5, undefined, 0.85, 0.06)
    } else if (id === 'ash') {
      if (some(0.75)) drop('basalt', spread(6.6), 0.5 + random() * 0.8, 0.09 + random() * 0.09, 0.5 + random() * 0.6, undefined, 0.85)
      if (some(0.16)) drop('ember', spread(6), 0.12, 0.05, 0.8 + random() * 1.2, undefined, 0.5, 0.08)
    } else if (id === 'glow') {
      if (some(0.3)) drop('cap', edge(), 0.2, 0.18, 0.2, undefined, 0.6)
      if (some(0.3)) drop('night', spread(), 0.6, 0.07, 0.5)
    } else if (id === 'leaves') {
      for (let k = 0; k < 3; k++) drop(['red', 'gold', 'brown', 'gold'][Math.floor(random() * 4)], spread(7), 0.3, 0.04, 0.42, undefined, 0.5, 0.07)
    } else if (id === 'bamboo') {
      if (some(0.6)) drop(either('cane', 'green'), spread(), 0.09, 0.07, 0.7 + random() * 0.9, undefined, 0.8, 0.07)
    } else if (id === 'snow') {
      if (some(0.8)) drop('drift', edge(), 1 + random(), 0.22 + random() * 0.2, 0.9 + random() * 0.6, undefined, 0.6, 0)
      if (some(0.14)) drop('ice', spread(3.4), 1.3 + random() * 1.1, 0.03, 1 + random(), undefined, 0.85, 0.075)
    } else if (id === 'stone') {
      for (let k = 0; k < 2; k++) drop(either('cobble', 'cobble2'), spread(6.2), 0.5 + random() * 0.55, 0.08 + random() * 0.07, 0.45 + random() * 0.4, undefined, 0.84)
      if (some(0.25)) drop('cobble2', edge(), 0.7 + random() * 0.5, 0.5, 0.7, undefined, 0.65, 0)
    } else if (id === 'paddy') {
      if (some(0.7)) drop(either('grass', 'straw'), spread(1), 0.14, 0.2, 0.5, undefined, 0.3)
      if (some(0.6)) drop('grass', edge(), 0.3, 0.34, 0.4, undefined, 0.3, 0)
    }
    if (under[i % n] === ford) for (let k = 0; k < 3; k++) drop(either('pebble', 'pebble2'), spread(7), 0.35 + random() * 0.35, 0.14, 0.3 + random() * 0.3, undefined, 0.6, 0.02)
  }
}

const [shoal, deep, foam] = ['#a9dcd6', '#2f8fa8', '#f4fbfb'].map(rgb)
const [bog, bogDeep] = ['#8f9a5c', '#4d5f3c'].map(rgb)
const sheet = 1.1

// A sheet of water over a grid, drawn only where the land is under it. It turns clear
// towards its shore and pale with foam along it.
function* water(shape: MappedShape, step: number, x0: number, z0: number, x1: number, z1: number,
  at: (x: number, z: number) => { y: number; u: number; v: number; fade: number } | null, shore: Rgb, middle: Rgb, froth: number): Pieces {
  const cols = Math.ceil((x1 - x0) / step)
  const rows = Math.ceil((z1 - z0) / step)
  const ids = new Int32Array((cols + 1) * (rows + 1)).fill(-1)
  const depths: number[] = []
  const first = shape.positions.length / 3
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    if (i === 0 && j % 6 === 0) yield
    const x = x0 + i * step
    const z = z0 + j * step
    const spot = at(x, z)
    if (!spot) continue
    const depth = spot.y - groundY(x, z)
    if (depth < -0.7) continue
    ids[j * (cols + 1) + i] = first + depths.length
    depths.push(depth)
    shape.positions.push(x, spot.y, z)
    shape.normals.push(0, 1, 0)
    shape.uvs.push(spot.u, spot.v)
    const down = clamp(depth / 0.75)
    const white = froth * clamp(1 - Math.abs(depth - 0.05) / 0.13) * (0.45 + noise(x * 1.7, z * 1.7) * 0.8)
    for (let k = 0; k < 3; k++) shape.colors.push(Math.min(1, mix(mix(shore[k], middle[k], down), foam[k], clamp(white))))
    shape.colors.push(spot.fade * clamp(Math.max((froth ? 0.42 : 0.26) + down * 0.5, white) * clamp((depth + 0.06) / 0.12)))
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const q = j * (cols + 1) + i
    const [a, b, c, d] = [ids[q], ids[q + 1], ids[q + cols + 1], ids[q + cols + 2]]
    if (a < 0 || b < 0 || c < 0 || d < 0 || Math.max(depths[a - first], depths[b - first], depths[c - first], depths[d - first]) < -0.05) continue
    shape.indices.push(a, b, c, b, d, c)
  }
}

// Where a creek has the sea on both sides of it.
function shoreOf(line: readonly Stream[]): number {
  const at = line.findIndex((p) => [-1, 1].every((side) => groundY(p.x + p.az * side * (p.half + 4), p.z - p.ax * side * (p.half + 4)) < -2.2))
  return at < 0 ? line.length + 20 : at
}
// One sheet for each creek. `u` runs across it and `v` down it, for the ripples.
export function* creekPieces(): Pieces {
  for (const line of safariLand().brooks) {
    const shape: MappedShape = { ...empty(), uvs: [] }
    const xs = line.map(({ x }) => x)
    const zs = line.map(({ z }) => z)
    const reach = 8
    const last = line.length - 1
    const sea = shoreOf(line)
    yield* water(shape, sheet, Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach, (x, z) => {
      let near = Infinity
      let i = 0
      for (let k = 0; k <= last; k++) {
        const d = (line[k].x - x) ** 2 + (line[k].z - z) ** 2
        if (d < near) { near = d; i = k }
      }
      if (near > (line[i].half + 3.4) ** 2) return null
      const p = line[i]
      const along = (x - p.x) * p.ax + (z - p.z) * p.az
      const side = (x - p.x) * p.az - (z - p.z) * p.ax
      const y = streamY(p, x, z) - 2.3
      // It rises from the ground at its spring, and is lost in the lake or the sea.
      const spring = i || along > 0 ? clamp((i * 2 + along) / 5) : 0
      const lost = inSafariLake(x, z, 1.02) ? 0 : clamp((sea * 2 + 9 - i * 2 - along) / 14) * clamp((groundY(x, z) + 3.7) / 0.7) * clamp((p.half + 3.4 - Math.abs(side)) / 1.6)
      return { y: y + 0.02, u: side / 5, v: (i * 2 + along) / 9, fade: spring * lost }
    }, shoal, deep, 1)
    yield shape
  }
}
export function* swampPieces(): Pieces {
  const shape: MappedShape = { ...empty(), uvs: [] }
  const { x, z, rx, rz, y } = safariSwamp
  yield* water(shape, 1.9, x - rx, z - rz, x + rx, z + rz, (px, pz) => {
    const out = ((px - x) / rx) ** 2 + ((pz - z) / rz) ** 2
    return out < 1 ? { y, u: px / 14, v: pz / 14, fade: clamp((1 - out) / 0.12) } : null
  }, bog, bogDeep, 0)
  yield shape
}

// Boulders in and beside the creeks, clear of the fords.
export function* stonePieces(): Pieces {
  const shape = empty()
  const { brooks, road } = safariLand()
  let seed = 23
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (const line of brooks) for (const [i, p] of line.slice(0, shoreOf(line)).entries()) {
    if (i % 40 === 0) yield
    const next = line[Math.min(line.length - 1, i + 1)]
    const long = Math.hypot(next.x - p.x, next.z - p.z) || 1
    const clear = road.every((r) => Math.hypot(r.x - p.x, r.z - p.z) > 9)
    for (let k = 0; k < 2; k++) {
      const off = (random() < 0.5 ? -1 : 1) * p.half * (0.55 + random() * 0.8)
      const [big, tint, turn] = [0.35 + random() ** 2 * 1.1, random(), random() * 6.3]
      if (!clear || random() < 0.3) continue
      const x = p.x + (next.z - p.z) / long * off
      const z = p.z - (next.x - p.x) / long * off
      if (groundY(x, z) < -2.6 || inSafariLake(x, z, 1.1)) continue
      lay(shape, tint < 0.5 ? paint.pebble : paint.pebble2, x, -0.08, z, big, big * 0.7 + 0.12, big * 0.85, turn, 0.62)
    }
  }
  yield { ...shape, uvs: grainUvs(shape.positions) }
}
