// Shapes that are round by nature: things turned on a wheel, tubes that swell and taper,
// and small solid bodies. Pure numbers, wound like Babylon's own boxes (clockwise from outside).
export type Shape = { positions: number[]; normals: number[]; uvs: number[]; indices: number[] }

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

/** How many sides a round thing of this radius needs to look round from a walker's distance. */
export const sidesFor = (radius: number) => radius < 0.045 ? 6 : radius < 0.1 ? 8 : radius < 0.22 ? 12 : radius < 0.6 ? 16 : 24

let thrifty = 0
/** Whether the shape being made is a stand-in seen from afar. */
export const seenAfar = () => thrifty > 1
/** Shapes made inside are for the wide world: no thing gets more sides than the eye can count from the path.
 * `afar` is for the stand-in of a thing drawn by the hundred beyond some 35 metres. */
export function forTheWorld<T>(make: () => T, afar = false): T {
  const before = thrifty
  thrifty = afar ? 2 : 1
  try { return make() } finally { thrifty = before }
}
/** The most sides a round thing of this radius may have out in the world. */
export const worldSides = (radius: number, wanted: number) => !thrifty ? wanted
  : thrifty > 1 ? Math.min(wanted, radius < 0.12 ? 3 : radius < 0.4 ? 5 : 7)
  : Math.min(wanted, radius < 0.02 ? 4 : radius < 0.045 ? 6 : radius < 0.09 ? 8 : radius < 0.2 ? 10 : radius < 0.45 ? 14 : radius < 1 ? 18 : wanted)

/** A profile [radius, height][] spun round the y axis. A sharp corner in the profile stays sharp. */
export function turnedData(profile: readonly (readonly [number, number])[], sides = sidesFor(Math.max(...profile.map((p) => p[0]))), depth = 1): Shape {
  sides = worldSides(Math.max(...profile.map((p) => p[0])), sides)
  const shape = empty()
  const slope = profile.slice(1).map(([r, y], i) => {
    const [dr, dy] = [r - profile[i][0], y - profile[i][1]]
    const long = Math.hypot(dr, dy) || 1
    return [dy / long, -dr / long]
  })
  const ring = (at: number, [out, up]: number[]) => {
    const [r, y] = profile[at], base = shape.positions.length / 3
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = Math.hypot(out * c, up, out * s / depth) || 1
      shape.positions.push(r * c, y, r * s * depth)
      shape.normals.push(out * c / n, up / n, out * s / depth / n)
      shape.uvs.push(0, 0)
    }
    return base
  }
  let last = -1
  for (let k = 0; k < slope.length; k++) {
    const before = slope[k - 1], here = slope[k], after = slope[k + 1]
    const eased = (a: number[] | undefined) => a && a[0] * here[0] + a[1] * here[1] > 0.55
    const mean = (a: number[]) => { const v = [a[0] + here[0], a[1] + here[1]], n = Math.hypot(v[0], v[1]) || 1; return [v[0] / n, v[1] / n] }
    const from = last >= 0 && eased(before) ? last : ring(k, here)
    const to = ring(k + 1, eased(after) ? mean(after) : here)
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      if (profile[k][0] > 1e-5) outward(shape, from + i, from + j, to + i)
      if (profile[k + 1][0] > 1e-5) outward(shape, from + j, to + j, to + i)
    }
    last = to
  }
  return shape
}

/** A round post, tin or drum filling the box, with its rims eased. */
export function drumData(width: number, height: number, depth: number, sides?: number): Shape {
  const r = width / 2, h = height / 2, e = Math.min(0.06, r * 0.28, height * 0.25)
  return turnedData([[0, -h], [r - e, -h], [r - e * 0.3, -h + e * 0.3], [r, -h + e], [r, h - e], [r - e * 0.3, h - e * 0.3], [r - e, h], [0, h]], sides, depth / width)
}

/** A long round bar along the box's longest side. */
export function rodData(width: number, height: number, depth: number): Shape {
  if (height >= width && height >= depth) return drumData(width, height, depth)
  const alongX = width >= depth
  const shape = drumData(alongX ? height : width, alongX ? width : depth, alongX ? depth : height)
  // A quarter turn, so nothing is mirrored and the winding holds.
  for (const list of [shape.positions, shape.normals]) for (let i = 0; i < list.length; i += 3) {
    const [x, y, z] = [list[i], list[i + 1], list[i + 2]]
    if (alongX) { list[i] = y; list[i + 1] = -x } else { list[i + 1] = -z; list[i + 2] = y }
  }
  return shape
}

/** An egg filling the box. */
export function eggData(width: number, height: number, depth: number, sides = sidesFor(Math.max(width, depth) / 2)): Shape {
  sides = Math.max(thrifty > 1 ? 4 : 5, worldSides(Math.max(width, height, depth) / 2, sides))
  const shape = empty(), rows = Math.max(4, Math.round(sides * 0.55))
  for (let j = 0; j <= rows; j++) {
    const v = j / rows * Math.PI
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2, u = [Math.sin(v) * Math.cos(a), -Math.cos(v), Math.sin(v) * Math.sin(a)]
      const n = [u[0] / width, u[1] / height, u[2] / depth], long = Math.hypot(...n)
      shape.positions.push(u[0] * width / 2, u[1] * height / 2, u[2] * depth / 2)
      shape.normals.push(n[0] / long, n[1] / long, n[2] / long)
      shape.uvs.push(0, 0)
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides, a = j * sides
    if (j) outward(shape, a + i, a + n, a + sides + i)
    if (j < rows - 1) outward(shape, a + n, a + sides + n, a + sides + i)
  }
  return shape
}

/** A tyre or a hoop lying flat round the y axis. */
export function ringData(radius: number, thick: number, sides = radius < 0.1 ? 12 : 20, around = thick < 0.012 ? 5 : 7): Shape {
  if (thrifty) { sides = worldSides(radius * 2, sides) + 2; around = Math.min(around, thrifty > 1 ? 3 : 5) }
  const shape = empty()
  for (let i = 0; i < sides; i++) for (let j = 0; j < around; j++) {
    const a = i / sides * Math.PI * 2, b = j / around * Math.PI * 2, out = Math.cos(b)
    shape.positions.push(Math.cos(a) * (radius + thick * out), Math.sin(b) * thick, Math.sin(a) * (radius + thick * out))
    shape.normals.push(Math.cos(a) * out, Math.sin(b), Math.sin(a) * out)
    shape.uvs.push(0, 0)
  }
  for (let i = 0; i < sides; i++) for (let j = 0; j < around; j++) {
    const n = (i + 1) % sides * around, m = (j + 1) % around, k = i * around
    outward(shape, k + j, n + j, k + m)
    outward(shape, n + j, n + m, k + m)
  }
  return shape
}

/** A point of a tube: where it is, how wide and how deep it is there. For a tube that starts out upward or forward
 * `wide` is along x; for one that starts out sideways, along x, `wide` is along z and `deep` along y. */
export type Ring = readonly [x: number, y: number, z: number, wide: number, deep?: number]
type LoftLook = { sides?: number; /** Extra rings between two points, on a smooth curve. */ smooth?: number
  /** 2 is an ellipse; more is squarer. */ square?: number; /** How far the ends swell out: 1 is a half ball, 0 is flat. */ ends?: number | readonly [number, number] }

/** A tube through `rings` with rounded ends: a limb, a body, a hull, a tail. */
export function loftData(rings: readonly Ring[], { sides, smooth = 2, square = 2, ends = 0.8 }: LoftLook = {}): Shape {
  if (thrifty > 1) { smooth = 1; ends = 0 }
  const full = rings.map(([x, y, z, wide, deep = wide]) => [x, y, z, wide, deep])
  const line = full.length < 3 || smooth < 1 ? full : full.flatMap((q, i) => i === full.length - 1 ? [q] : Array.from({ length: smooth }, (_, s) => {
    const u = s / smooth, a = full[Math.max(0, i - 1)], b = full[i + 1], c = full[Math.min(full.length - 1, i + 2)]
    return q.map((v, k) => {
      const w = 0.5 * (2 * v + (b[k] - a[k]) * u + (2 * a[k] - 5 * v + 4 * b[k] - c[k]) * u * u + (3 * v - a[k] - 3 * b[k] + c[k]) * u ** 3)
      return k > 2 ? Math.max(w, Math.min(v, b[k])) : w
    })
  }))
  const widest = Math.max(...line.map((q) => Math.max(q[3], q[4]))), asked = sides ?? sidesFor(widest)
  // A square bar needs its four corners: eight sides out in the world, with the corners between them.
  const count = thrifty === 1 && square > 2.5 ? Math.min(asked, widest < 0.12 ? 8 : widest < 0.5 ? 12 : asked) : worldSides(widest, asked)
  const unit = (v: number[]) => { const n = Math.hypot(...v) || 1; return v.map((w) => w / n) }
  const way = (i: number) => unit([0, 1, 2].map((k) => line[Math.min(line.length - 1, i + 1)][k] - line[Math.max(0, i - 1)][k]))
  const [first, last] = [line[0], line[line.length - 1]]
  const [low, high] = typeof ends === 'number' ? [ends, ends] : ends
  const cap = (q: number[], dir: number[], swell: number, order: number[]) => order.map((a) => {
    const out = Math.sin(a) * Math.min(q[3], q[4]) * swell, r = Math.cos(a)
    return { at: q.slice(0, 3).map((v, k) => v + dir[k] * out), wide: q[3] * r, deep: q[4] * r, dir }
  })
  const start = way(0), stop = way(line.length - 1)
  const steps = [
    ...cap(first, start.map((v) => -v), low, thrifty && widest < 0.12 ? [1.1] : [1.5, 0.75]).map((c) => ({ ...c, dir: start })),
    ...line.map((q, i) => ({ at: q.slice(0, 3), wide: q[3], deep: q[4], dir: way(i) })),
    ...cap(last, stop, high, thrifty && widest < 0.12 ? [1.1] : [0.75, 1.5]),
  ]
  const shape = empty()
  let side = Math.abs(start[0]) > 0.8 ? [0, 0, 1] : [1, 0, 0]
  for (const { at, wide, deep, dir } of steps) {
    const along = dir[0] * side[0] + dir[1] * side[1] + dir[2] * side[2]
    side = unit(side.map((v, k) => v - dir[k] * along))
    const other = [dir[1] * side[2] - dir[2] * side[1], dir[2] * side[0] - dir[0] * side[2], dir[0] * side[1] - dir[1] * side[0]]
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
      const r = (Math.abs(c) ** square + Math.abs(s) ** square) ** (-1 / square)
      for (let k = 0; k < 3; k++) shape.positions.push(at[k] + side[k] * c * r * wide + other[k] * s * r * deep)
      // The first guess points away from the tube's own line; the true normals follow.
      for (let k = 0; k < 3; k++) shape.normals.push(side[k] * c + other[k] * s)
      shape.uvs.push(0, 0)
    }
  }
  for (let j = 0; j < steps.length - 1; j++) for (let i = 0; i < count; i++) {
    const n = (i + 1) % count, a = j * count
    outward(shape, a + i, a + n, a + count + i)
    outward(shape, a + n, a + count + n, a + count + i)
  }
  for (const [ring, dir] of [[0, start.map((v) => -v)], [steps.length - 1, stop]] as const) {
    const base = shape.positions.length / 3
    for (let i = 0; i < count; i++) {
      shape.positions.push(...shape.positions.slice((ring * count + i) * 3, (ring * count + i) * 3 + 3))
      shape.normals.push(...dir)
      shape.uvs.push(0, 0)
    }
    for (let i = 1; i < count - 1; i++) outward(shape, base, base + i, base + i + 1)
  }
  trueNormals(shape, steps.length * count)
  return shape
}

// True normals from the faces for the first `count` corners; flat ends keep their own.
function trueNormals(shape: Shape, count: number) {
  const { positions: p, normals: n, indices } = shape
  for (let i = 0; i < count * 3; i++) n[i] = 0
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3]
    if (indices[i] >= count) continue
    const u = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], v = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const at of [a, b, c]) for (let k = 0; k < 3; k++) n[at + k] += cross[k]
  }
  for (let i = 0; i < count * 3; i += 3) {
    const long = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    for (let k = 0; k < 3; k++) n[i + k] /= long
  }
}

/** The same shape moved, and turned round x, then y, then z first. */
export function placed(shape: Shape, x: number, y: number, z: number, [rx, ry, rz]: readonly [number, number, number] = [0, 0, 0]): Shape {
  const turn = (list: number[], move: number[]) => {
    const out: number[] = []
    for (let i = 0; i < list.length; i += 3) {
      let [a, b, c] = [list[i], list[i + 1], list[i + 2]]
      ;[b, c] = [b * Math.cos(rx) - c * Math.sin(rx), b * Math.sin(rx) + c * Math.cos(rx)]
      ;[a, c] = [a * Math.cos(ry) + c * Math.sin(ry), c * Math.cos(ry) - a * Math.sin(ry)]
      ;[a, b] = [a * Math.cos(rz) - b * Math.sin(rz), a * Math.sin(rz) + b * Math.cos(rz)]
      out.push(a + move[0], b + move[1], c + move[2])
    }
    return out
  }
  return { positions: turn(shape.positions, [x, y, z]), normals: turn(shape.normals, [0, 0, 0]), uvs: shape.uvs, indices: shape.indices }
}

/** What a plain block stands for, judged by its size: a post, a tin or a pot, or a real box. */
export function roundKind(width: number, height: number, depth: number): 'rod' | 'drum' | undefined {
  const [least, middle, most] = [width, height, depth].sort((a, b) => a - b)
  if (least < 0.02) return
  if (middle <= least * 1.3 && middle <= 0.42 && most >= middle * 2.4) return 'rod'
  if (Math.max(width, depth) <= Math.min(width, depth) * 1.12 && width <= 0.78 && width >= 0.05) return 'drum'
}
export const roundBlockData = (kind: 'rod' | 'drum', width: number, height: number, depth: number) =>
  kind === 'rod' ? rodData(width, height, depth) : drumData(width, height, depth)

/** A soft lump that fills a box w by h by d: a body, a head or a bag in a figure made of few parts. */
export const lumpData = (w: number, h: number, d: number): Shape => {
  const at = [-0.98, -0.9, -0.7, -0.35, 0, 0.35, 0.7, 0.9, 0.98]
  return loftData(at.map((t): Ring => { const k = (1 - Math.abs(t) ** 2.8) ** (1 / 2.8); return [0, t * h / 2, 0, k * w / 2, k * d / 2] }), { sides: 18, square: 2.5, smooth: 2, ends: 0.3 })
}
export type Spot = readonly [number, number]
// Outlines for `cutData`, all counter-clockwise round the middle.
export const roundedRect = (w: number, h: number, r: number, turns = 3): Spot[] => {
  const k = Math.min(r, w / 2, h / 2)
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([x, y], q) => Array.from({ length: turns + 1 }, (_, i): Spot => {
    const a = (q + i / turns) * Math.PI / 2
    return [x * (w / 2 - k) + Math.cos(a) * k, y * (h / 2 - k) + Math.sin(a) * k]
  }))
}
// A tablet standing on its lower edge, its head a half round `rise` high.
export const tablet = (w: number, h: number, rise = w / 2, turns = 10): Spot[] => [
  [-w / 2, 0], [w / 2, 0], ...Array.from({ length: turns + 1 }, (_, i): Spot => { const a = i / turns * Math.PI; return [Math.cos(a) * w / 2, h - rise + Math.sin(a) * rise] }),
]
// A stone worn round, no two alike.
export const flagstone = (w: number, d: number, seed: number, turns = 11): Spot[] => Array.from({ length: turns }, (_, i): Spot => {
  const a = i / turns * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)], k = 1 + 0.07 * Math.sin(a * 2 + seed) + 0.05 * Math.sin(a * 3 + seed * 1.7)
  return [Math.sign(c) * Math.abs(c) ** 0.62 * w / 2 * k, Math.sign(s) * Math.abs(s) ** 0.62 * d / 2 * k]
})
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
  join(side, row(rim, h, 0.8)); lid(h, rim, 1)
  if (back) lid(-h, rim, -1)
  return { positions, normals, uvs, indices }
}
// The same sheet lying down: its middle at y = 0, its rounded rim on top.
export const slabData = (outline: readonly Spot[], thick: number, rim?: number): Shape => placed(cutData(outline, thick, rim), 0, 0, 0, [-Math.PI / 2, 0, 0])
