// The solids of the people: square, joined and a little worn (docs/LOOK.md, "People"). Scenery and things use
// roundShapes.ts. A limb or a body is one skin through square sections with cut corners, and every plane
// keeps a tone of its own. Pure numbers, wound like Babylon's own boxes (clockwise from outside).
import { placed, seenAfar, worldSides, type Ring, type Shape } from './roundShapes.ts'

function outward(shape: Shape, a: number, b: number, c: number) {
  const { positions: p, normals: n } = shape
  const u = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k])
  const v = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k])
  const out = (u[1] * v[2] - u[2] * v[1]) * (n[a * 3] + n[b * 3] + n[c * 3])
    + (u[2] * v[0] - u[0] * v[2]) * (n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1])
    + (u[0] * v[1] - u[1] * v[0]) * (n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2])
  if (Math.abs(out) < 1e-14) return
  if (out > 0) shape.indices.push(a, b, c)
  else shape.indices.push(a, c, b)
}

const empty = (): Shape => ({ positions: [], normals: [], uvs: [], indices: [] })

/** How much of a corner is worn off a square of this half width. */
export const wornBy = (half: number) => Math.min(half * 0.42, 0.032 + half * 0.16)
/** How far a square of these half widths reaches at an angle from its middle: 0 is +z, a quarter turn is +x. */
export function reachOf(wide: number, deep: number, angle: number) {
  const s = Math.abs(Math.sin(angle)), c = Math.abs(Math.cos(angle)), k = wornBy(Math.min(wide, deep)), flat = Math.min(wide / Math.max(s, 1e-9), deep / Math.max(c, 1e-9))
  const [x, z] = [wide - k, deep - k]
  if (s * flat <= x || c * flat <= z) return flat
  // Where the ray meets the worn corner.
  const along = s * x + c * z
  return along + Math.sqrt(Math.max(0, along * along - x * x - z * z + k * k))
}
/** How deep a square of these half widths is at an x: flat, then round the worn corner. */
export function depthAt(wide: number, deep: number, x: number) {
  const k = wornBy(Math.min(wide, deep)), over = Math.max(0, Math.min(k * 0.98, Math.abs(x) - (wide - k)))
  return deep - (k - Math.sqrt(k * k - over * over))
}
/** The outline of a square post `wide` and `deep` to each side: flat sides, worn corners. Counter-clockwise from +x. */
function squared(wide: number, deep: number, turns: number, cut = wornBy(Math.min(wide, deep))): [number, number][] {
  const out: [number, number][] = [], k = Math.max(0, Math.min(cut, wide, deep))
  for (let q = 0; q < 4; q++) for (let i = 0; i <= turns; i++) {
    const a = (q + i / turns) * Math.PI / 2, x = q === 0 || q === 3 ? 1 : -1, z = q < 2 ? 1 : -1
    out.push([x * (wide - k) + Math.cos(a) * k, z * (deep - k) + Math.sin(a) * k])
  }
  return out
}
/** Whether the shape is made for the wide world, where the eye counts no corners. */
const far = () => worldSides(0.01, 99) < 99
/** A corner seen from near is a round of two or three steps, elsewhere it is one cut. */
const turnsFor = (half: number) => far() ? 1 : half < 0.05 ? 2 : 3

/** Gives each plane one tone: faces share a corner's normal only while they turn by less than 53 degrees, so a round edge shows no steps. */
export function crisp({ positions: p, indices, normals: own }: { positions: readonly number[]; indices: readonly number[]; /** The true normals, where they are known. */ normals?: readonly number[] }, wind: 1 | -1 = -1): Shape {
  const least = 0.6, faces: number[][] = [], around = new Map<string, number[]>(), keys: string[] = []
  const key = (i: number) => keys[i] ??= `${Math.round(p[i * 3] * 2e4)},${Math.round(p[i * 3 + 1] * 2e4)},${Math.round(p[i * 3 + 2] * 2e4)}`
  for (let f = 0; f < indices.length; f += 3) {
    const [a, b, c] = [indices[f] * 3, indices[f + 1] * 3, indices[f + 2] * 3]
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]].map((x) => x * wind)
    faces.push([...n, Math.hypot(...n)])
    for (let q = 0; q < 3; q++) { const k = key(indices[f + q]), had = around.get(k); if (had) had.push(f / 3); else around.set(k, [f / 3]) }
  }
  const out = empty(), made = new Map<string, number>()
  for (let f = 0; f < indices.length; f += 3) {
    const m = faces[f / 3]
    if (m[3] < 1e-12) continue
    for (let q = 0; q < 3; q++) {
      const i = indices[f + q], s = [0, 0, 0]
      for (const o of around.get(key(i))!) { const r = faces[o]; if (r[3] > 1e-12 && (r[0] * m[0] + r[1] * m[1] + r[2] * m[2]) / r[3] / m[3] > least) for (let k = 0; k < 3; k++) s[k] += r[k] }
      const long = Math.hypot(s[0], s[1], s[2]) || 1, even = s.map((v) => v / long), n = own && own[i * 3] * even[0] + own[i * 3 + 1] * even[1] + own[i * 3 + 2] * even[2] > 0.8 ? [own[i * 3], own[i * 3 + 1], own[i * 3 + 2]] : even, id = `${key(i)}|${n.map((v) => Math.round(v * 250)).join()}`
      let at = made.get(id)
      if (at === undefined) {
        made.set(id, at = out.positions.length / 3)
        out.positions.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); out.normals.push(...n); out.uvs.push(0, 0)
      }
      out.indices.push(at)
    }
  }
  return out
}

/** Joins rings of corners, each a closed outline, into one skin. The guess of the outside comes from `middle`. */
function skinned(rings: readonly (readonly (readonly [number, number, number])[])[], out: (ring: number, corner: number) => readonly number[]): Shape {
  const shape = empty(), n = rings[0].length
  rings.forEach((ring, j) => ring.forEach((v, i) => { shape.positions.push(...v); shape.normals.push(...out(j, i)); shape.uvs.push(0, 0) }))
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) {
    const m = (i + 1) % n, a = j * n
    outward(shape, a + i, a + m, a + n + i)
    outward(shape, a + m, a + n + m, a + n + i)
  }
  return shape
}

/** A profile [half width, height][] drawn round the y axis as a square post: a pot, a lamp, a tower. */
export function turnedData(profile: readonly (readonly [number, number])[], _sides?: number, depth = 1): Shape {
  const turns = turnsFor(Math.max(...profile.map((p) => p[0])))
  const shape = empty()
  // Each band of the profile finds its own outside, so a lip that folds back inward stays right.
  for (let k = 0; k < profile.length - 1; k++) {
    const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]]
    if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue
    const rims = [[r0, y0], [r1, y1]].map(([r, y]) => squared(r, r * depth, turns).map(([x, z]) => [x, y, z] as const))
    const band = skinned(rims, (_, i) => { const [x, z] = squared(1, 1, turns, 0.3)[i], long = Math.hypot(x, z); return [x / long * (y1 - y0), r0 - r1, z / long * (y1 - y0)] })
    const base = shape.positions.length / 3
    shape.positions.push(...band.positions)
    for (const i of band.indices) shape.indices.push(base + i)
  }
  return crisp(shape)
}

/** A full body filling the box: a fruit, a head, a stone, a mass of leaves. A block whose top and bottom are cut back all round. */
export function eggData(width: number, height: number, depth: number, _sides?: number): Shape {
  const [w, h, d] = [width / 2, height / 2, depth / 2], least = Math.min(w, h, d), turns = turnsFor(Math.min(w, d))
  const cut = least * 0.36, drop = Math.min(h * 0.6, least * 0.42)
  const round = far() ? [0, 1] : least < 0.05 ? [0, 0.5, 1] : [0, 0.33, 0.67, 1], turn = (t: number) => [1 - Math.sin(t * Math.PI / 2), 1 - Math.cos(t * Math.PI / 2)]
  const rows = [...round.map((t) => [drop * turn(t)[1] - h, cut * turn(t)[0]]), ...round.map((t) => [h - drop * 0.9 * turn(1 - t)[1], cut * 1.1 * turn(1 - t)[0]])]
  const rings = rows.map(([y, k]) => squared(w - k, d - k, turns).map(([x, z]) => [x, y, z] as const))
  const shape = skinned(rings, (j, i) => [rings[j][i][0], 0, rings[j][i][2]])
  lids(shape, rings[0].length, rings.length)
  return crisp(shape)
}
/** Closes the first ring downward and the last one upward, seen along the skin's own line. */
function lids(shape: Shape, n: number, count: number, low: readonly number[] = [0, -1, 0], high: readonly number[] = [0, 1, 0]) {
  for (const [ring, way] of [[0, low], [count - 1, high]] as const) {
    const base = shape.positions.length / 3
    for (let i = 0; i < n; i++) { shape.positions.push(...shape.positions.slice((ring * n + i) * 3, (ring * n + i) * 3 + 3)); shape.normals.push(...way); shape.uvs.push(0, 0) }
    for (let i = 1; i < n - 1; i++) outward(shape, base, base + i, base + i + 1)
  }
}

/** A hoop lying flat round the y axis: a square bar bent round four cut corners. */
export function ringData(radius: number, thick: number, _sides?: number, _around?: number): Shape {
  const loop = squared(radius, radius, far() ? 1 : radius < 0.1 ? 3 : 4, radius * 0.5)
  const rings = loop.map(([x, z], i) => {
    const long = Math.hypot(x, z), a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]
    // The bar keeps its width in the bends.
    const u = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...u) || 1, out = [u[1] / l, -u[0] / l], way = Math.sign(out[0] * x + out[1] * z) || 1, t = thick * 0.92
    return long < 1e-9 ? [] : [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([o, y]) => [x + out[0] * way * o * t, y * t, z + out[1] * way * o * t] as const)
  })
  const shape = empty()
  rings.forEach((ring, j) => ring.forEach((v, i) => { const m = loop[j]; shape.positions.push(...v); shape.normals.push(v[0] - m[0], v[1], v[2] - m[1]); shape.uvs.push(0, 0); void i }))
  for (let j = 0; j < rings.length; j++) for (let i = 0; i < 4; i++) {
    const n = (j + 1) % rings.length * 4, m = (i + 1) % 4, a = j * 4
    outward(shape, a + i, n + i, a + m)
    outward(shape, n + i, n + m, a + m)
  }
  return crisp(shape)
}

type LoftLook = { sides?: number; /** Extra rings between two points, on a smooth curve. */ smooth?: number
  /** 2 is an ellipse; more is squarer. */ square?: number; /** How far the ends swell out: 1 is a half ball, 0 is flat. */ ends?: number | readonly [number, number] }

/** One bar through `rings`: a limb, a body, a hull, a tail. Its section is square with worn corners, it bends at an
 * angle, and its ends are cut back. */
export function loftData(rings: readonly Ring[], { smooth = 2, ends = 0.8 }: LoftLook = {}): Shape {
  if (seenAfar()) ends = 0
  // Only a line that was asked to run in a true curve gets points between its own.
  const between = seenAfar() || smooth < 4 ? 1 : Math.ceil(smooth / 2)
  const full = rings.map(([x, y, z, wide, deep = wide]) => [x, y, z, wide, deep])
  const line = full.length < 3 || between < 2 ? full : full.flatMap((q, i) => i === full.length - 1 ? [q] : Array.from({ length: between }, (_, s) => {
    const u = s / between, a = full[Math.max(0, i - 1)], b = full[i + 1], c = full[Math.min(full.length - 1, i + 2)]
    return q.map((v, k) => {
      const w = 0.5 * (2 * v + (b[k] - a[k]) * u + (2 * a[k] - 5 * v + 4 * b[k] - c[k]) * u * u + (3 * v - a[k] - 3 * b[k] + c[k]) * u ** 3)
      return k > 2 ? Math.max(w, Math.min(v, b[k])) : w
    })
  }))
  const turns = turnsFor(Math.max(...line.map((q) => Math.min(q[3], q[4]))))
  const unit = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((w) => w / n) }
  const way = (i: number) => unit([0, 1, 2].map((k) => line[Math.min(line.length - 1, i + 1)][k] - line[Math.max(0, i - 1)][k]))
  const [low, high] = typeof ends === 'number' ? [ends, ends] : ends
  const start = way(0), stop = way(line.length - 1)
  const cap = (q: number[], dir: number[], swell: number) => {
    const least = Math.min(q[3], q[4]), out = least * swell * 0.6, back = least * 0.45 * Math.min(1, swell)
    return (far() ? [1] : [0.4, 0.75, 1]).map((t) => {
      const drop = back * (1 - Math.sqrt(1 - t * t * 0.96)) / 0.8, on = out * t
      return { at: q.slice(0, 3).map((v, k) => v + dir[k] * on), wide: q[3] - drop, deep: q[4] - drop }
    })
  }
  const steps = [
    ...(low > 0 ? cap(line[0], start.map((v) => -v), low).reverse().map((q) => ({ ...q, dir: start })) : []),
    ...line.map((q, i) => ({ at: q.slice(0, 3), wide: q[3], deep: q[4], dir: way(i) })),
    ...(high > 0 ? cap(line[line.length - 1], stop, high).map((q) => ({ ...q, dir: stop })) : []),
  ]
  let side = Math.abs(start[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]
  const middles: number[][] = []
  const skin = steps.map(({ at, wide, deep, dir }) => {
    const along = dir[0] * side[0] + dir[1] * side[1] + dir[2] * side[2]
    side = unit(side.map((v, k) => v - dir[k] * along))
    const other = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
    middles.push(at)
    return squared(Math.max(wide, 1e-5), Math.max(deep, 1e-5), turns).map(([a, b]) => [0, 1, 2].map((k) => at[k] + side[k] * a + other[k] * b) as unknown as readonly [number, number, number])
  })
  const shape = skinned(skin, (j, i) => skin[j][i].map((v, k) => v - middles[j][k]))
  lids(shape, skin[0].length, skin.length, start.map((v) => -v), stop)
  return crisp(shape)
}

/** A block that fills a box w by h by d with its rims worn: a body, a head or a bag in a figure made of few parts. */
export const lumpData = (w: number, h: number, d: number): Shape => {
  const k = Math.min(w, h, d) * 0.18, arc = [0, 0.33, 0.67, 1].map((t) => [k * (1 - Math.sin(t * Math.PI / 2)), k * (1 - Math.cos(t * Math.PI / 2))])
  return loftData([...arc.map(([inset, up]): Ring => [0, up - h / 2, 0, w / 2 - inset, d / 2 - inset]), ...[...arc].reverse().map(([inset, up]): Ring => [0, h / 2 - up, 0, w / 2 - inset, d / 2 - inset])], { ends: 0, smooth: 0 })
}
type Spot = readonly [number, number]
// Outlines for `cutData`, all counter-clockwise round the middle.
export const roundedRect = (w: number, h: number, r: number, _turns?: number): Spot[] => {
  const turns = far() ? 1 : 4, k = Math.min(r * 1.6, Math.min(w, h) * 0.36)
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], q) => Array.from({ length: turns + 1 }, (_, i): Spot => {
    const a = (q + i / turns) * Math.PI / 2
    return [x * (w / 2 - k) + Math.cos(a) * k, y * (h / 2 - k) + Math.sin(a) * k]
  }))
}
// A sheet cut to an outline in x and y, its front rim worn round. The middle of the outline must see all of it.
export function cutData(outline: readonly Spot[], thick: number, rim = Math.min(0.03, thick * 0.4), back = false): Shape {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [], n = outline.length
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]), [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  const out = outline.map((_, i): Spot => {
    // Skip points that lie on top of each other.
    let a = 1, b = 1
    while (a < n && Math.hypot(outline[i][0] - outline[(i - a + n) % n][0], outline[i][1] - outline[(i - a + n) % n][1]) < 1e-6) a++
    while (b < n && Math.hypot(outline[i][0] - outline[(i + b) % n][0], outline[i][1] - outline[(i + b) % n][1]) < 1e-6) b++
    const [p, q, r] = [outline[(i - a + n) % n], outline[i], outline[(i + b) % n]], u = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, v = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1
    const [x, y] = [(q[1] - p[1]) / u + (r[1] - q[1]) / v, -(q[0] - p[0]) / u - (r[0] - q[0]) / v], long = Math.hypot(x, y) || 1
    return [x / long, y / long]
  })
  const row = (inset: number, z: number, lean: number) => {
    const start = positions.length / 3, flat = Math.sqrt(1 - lean * lean)
    outline.forEach(([x, y], i) => { positions.push(x - out[i][0] * inset, y - out[i][1] * inset, z); normals.push(out[i][0] * flat, out[i][1] * flat, lean); uvs.push(0, 0) })
    return start
  }
  const join = (low: number, high: number) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(low + i, high + j, low + j, low + i, high + i, high + j) } }
  const lid = (z: number, inset: number, way: 1 | -1) => {
    const start = row(inset, z, way), middle = positions.length / 3
    positions.push(cx, cy, z); normals.push(0, 0, way); uvs.push(0, 0)
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; indices.push(middle, start + (way > 0 ? j : i), start + (way > 0 ? i : j)) }
  }
  const h = thick / 2, side = row(0, h - rim, 0.35)
  if (back) join(row(rim, -h, -0.8), row(0, rim - h, -0.35)), join(positions.length / 3 - n, side)
  else join(row(0, -h, 0), side)
  join(side, row(rim, h, 0.8))
  lid(h, rim, 1)
  if (back) lid(-h, rim, -1)
  return crisp({ positions, indices })
}

// --- The same solids as coloured pieces ---
type Turn = readonly [number, number, number]
type Piece = { hex: string; shape: Shape }
export const pebble = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, turn?: Turn, _sides?: number): Piece => ({ hex, shape: placed(eggData(w, h, d), x, y, z, turn) })
export const bar = (hex: string, rings: readonly Ring[], look?: LoftLook): Piece => ({ hex, shape: loftData(rings, look) })
export const spun = (hex: string, profile: readonly (readonly [number, number])[], x = 0, y = 0, z = 0, _sides?: number): Piece => ({ hex, shape: placed(turnedData(profile), x, y, z) })
