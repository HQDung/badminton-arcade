// The square, joined solids of every figure: one mass with flat planes and smooth round edges.
// Heads, hair, shirts and shoes are cut from these (docs/LOOK.md). Pure numbers; -z is the front.
import { placed, type Shape } from './roundShapes.ts'
import { cutData, roundedRect } from './squareShapes.ts'

export type V = readonly [number, number, number]
export type Piece = { hex: string; shape: Shape }
/** [height, full width, full depth, x, z] */
export type Row = readonly [y: number, w: number, d: number, x?: number, z?: number]
export type CutId = 'block' | 'soft' | 'facet'
export type Cut = { id: CutId; /** How much darker a side plane is than the front. */ plane: number; head: number; body: number; limb: number; small: number; turns: number; facet: boolean }
export const cuts: Record<CutId, Cut> = {
  // Clear planes, an even round edge between them.
  block: { id: 'block', plane: 0.24, head: 0.04, body: 0.032, limb: 0.021, small: 0.012, turns: 3, facet: false },
  // The same block, its edges worn much wider.
  soft: { id: 'soft', plane: 0.12, head: 0.115, body: 0.075, limb: 0.045, small: 0.022, turns: 5, facet: false },
  // Cut with a knife: flat facets and slanted corners.
  facet: { id: 'facet', plane: 0.14, head: 0.085, body: 0.06, limb: 0.036, small: 0.014, turns: 1, facet: true },
}

/** Every radius of the square build is widened by this, so planes run into each other without a visible crease. */
const ease = 1.6
/** Points between two rows or two bends, for figures seen from near. */
const fine = (cut: Cut) => !cut.facet && cut.turns > 1

// --- Shapes ---
/** The outline of a block seen from above: straight sides, corners worn to `r`. */
export function outline(w: number, d: number, r: number, turns: number): [number, number][] {
  const k = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, d / 2 - 0.0005)), out: [number, number][] = []
  for (let q = 0; q < 4; q++) for (let i = 0; i <= turns; i++) {
    const a = (q + i / turns) * Math.PI / 2, x = q === 0 || q === 3 ? 1 : -1, z = q < 2 ? 1 : -1
    out.push([x * (w / 2 - k) + Math.cos(a) * k, z * (d / 2 - k) + Math.sin(a) * k])
  }
  return out
}
export type Frame = { at: V; right: V; ahead: V; axis: V; w: number; d: number; r: number }
/** Joins outlines into one closed skin. Both ends must already be small. */
export function skin(frames: readonly Frame[], turns: number): { positions: number[]; indices: number[]; around: number } {
  const positions: number[] = [], indices: number[] = [], around = 4 * (turns + 1)
  for (const { at, right, ahead, w, d, r } of frames) for (const [x, z] of outline(w, d, r, turns)) {
    for (let k = 0; k < 3; k++) positions.push(at[k] + right[k] * x + ahead[k] * z)
  }
  // Right, ahead and axis form one hand, so the winding is the same everywhere.
  const f = frames[0], hand = Math.sign(dot(cross(f.right, f.ahead), f.axis)) || 1
  const tri = (a: number, b: number, c: number) => hand < 0 ? indices.push(a, b, c) : indices.push(a, c, b)
  for (let j = 0; j < frames.length - 1; j++) for (let i = 0; i < around; i++) {
    const n = (i + 1) % around, a = j * around
    tri(a + i, a + n, a + around + i); tri(a + n, a + around + n, a + around + i)
  }
  const last = (frames.length - 1) * around
  for (let i = 1; i < around - 1; i++) { tri(0, i + 1, i); tri(last, last + i, last + i + 1) }
  return { positions, indices, around }
}
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const unit = (a: V): V => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n] }
/** Broad faces rule the normals of their corners, so planes stay flat and only the edges turn. */
export function dress(positions: number[], indices: number[], facet: boolean): Shape {
  if (facet) {
    const p: number[] = [], n: number[] = []
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => positions.slice(indices[i + k] * 3, indices[i + k] * 3 + 3) as unknown as V)
      const out = unit(cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]))
      p.push(...a, ...b, ...c); n.push(...out, ...out, ...out)
    }
    return { positions: p, normals: n, uvs: new Array(p.length / 3 * 2).fill(0), indices: p.length ? Array.from({ length: p.length / 3 }, (_, i) => i) : [] }
  }
  const normals = new Array(positions.length).fill(0)
  weigh(positions, indices, normals)
  return { positions, normals, uvs: new Array(positions.length / 3 * 2).fill(0), indices }
}
export function weigh(p: ArrayLike<number>, indices: ArrayLike<number>, n: number[] | Float32Array) {
  n.fill(0)
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3
    const ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], vx = p[b] - p[a], vy = p[b + 1] - p[a + 1], vz = p[b + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    for (const at of [a, b, c]) { n[at] += x; n[at + 1] += y; n[at + 2] += z }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l }
}
export type Ends = readonly [number, number]
/** A block through its rows, bottom to top, with worn rims. */
export function solid(hex: string, cut: Cut, sharp: readonly Row[], r0: number, ends0: Ends = [r0, r0]): Piece {
  const rows = fine(cut) ? eased(sharp) : sharp, tall = rows[rows.length - 1][0] - rows[0][0]
  const least = Math.min(...rows.map((q) => Math.min(q[1], q[2]))), r = Math.min(r0 * ease, least * 0.42)
  const ends = ends0.map((e) => Math.min(e * ease, tall * 0.42, least * 0.42)) as unknown as Ends
  const frame = (y: number, w: number, d: number, x: number, z: number, k: number): Frame => ({ at: [x, y, z], right: [1, 0, 0], ahead: [0, 0, 1], axis: [0, 1, 0], w, d, r: k })
  const at = (y: number) => { const [, w, d, x, z] = rowAt(rows, y); return [w, d, x, z] as const }
  const [y0, y1] = [rows[0][0], rows[rows.length - 1][0]], frames: Frame[] = []
  const rim = (e: number, i: number) => { const a = i / cut.turns * Math.PI / 2; return [e * (1 - Math.sin(a)), e * (1 - Math.cos(a))] as const }
  for (let i = 0; i < cut.turns; i++) { const [inset, up] = rim(ends[0], i), [w, d, x, z] = at(y0 + up); frames.push(frame(y0 + up, w - inset * 2, d - inset * 2, x, z, Math.max(0.001, r - inset))) }
  const [low, high] = [y0 + ends[0], y1 - ends[1]]
  for (const y of [low, ...rows.map((q) => q[0]).filter((q) => q > low + 1e-4 && q < high - 1e-4), high]) { const [w, d, x, z] = at(y); frames.push(frame(y, w, d, x, z, r)) }
  for (let i = cut.turns - 1; i >= 0; i--) { const [inset, up] = rim(ends[1], i), [w, d, x, z] = at(y1 - up); frames.push(frame(y1 - up, w - inset * 2, d - inset * 2, x, z, Math.max(0.001, r - inset))) }
  const { positions, indices } = skin(frames, cut.turns)
  return { hex, shape: dress(positions, indices, cut.facet) }
}
/** Rows whose changes of slope are drawn as short curves. */
function eased(rows: readonly Row[]): Row[] {
  const full = (q: Row) => [q[0], q[1], q[2], q[3] ?? 0, q[4] ?? 0] as const, out: Row[] = [full(rows[0])]
  for (let i = 1; i < rows.length - 1; i++) {
    const [a, p, b] = [full(rows[i - 1]), full(rows[i]), full(rows[i + 1])], k = Math.min(0.05, (p[0] - a[0]) * 0.45, (b[0] - p[0]) * 0.45)
    const [u, v] = [k / (p[0] - a[0]), k / (b[0] - p[0])]
    for (const t of [0, 0.33, 0.67, 1]) out.push(p.map((c, j) => (1 - t) ** 2 * (c + (a[j] - c) * u) + 2 * t * (1 - t) * c + t * t * (c + (b[j] - c) * v)) as unknown as Row)
  }
  return [...out, full(rows[rows.length - 1])]
}
export function rowAt(rows: readonly Row[], y: number): readonly [number, number, number, number, number] {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++
  const a = rows[i], b = rows[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
  const mix = (k: 1 | 2 | 3 | 4) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t
  return [y, mix(1), mix(2), mix(3), mix(4)]
}
export const block = (hex: string, cut: Cut, [x, y, z]: V, [w, h, d]: V, r = cut.small, turn?: V, top = 1): Piece => {
  // A thin plate facing the front, such as an eye or a patch, is round at its own four corners.
  if (fine(cut) && top === 1 && d < Math.min(w, h) * 0.6) return { hex, shape: placed(cutData(roundedRect(w, h, Math.max(r, Math.min(w, h) * 0.2)), d, d * 0.3, true), x, y, z, turn) }
  const e = Math.min(r, h * 0.45), { shape } = solid(hex, cut, [[-h / 2, w, d], [h / 2, w * top, d * top]], Math.min(r, w * 0.48, d * 0.48), [e, e])
  return { hex, shape: placed(shape, x, y, z, turn) }
}
/** A flat mark laid on a plane that faces -z (or +z). `round` is 1 for an oval. */
export const tile = (hex: string, [x, y, z]: V, w: number, h: number, round = 0.45, { tilt = 0, roll = 0, back = false, thick = 0.01, yaw = 0 } = {}): Piece => ({
  hex, shape: placed(placed(cutData(roundedRect(w, h, Math.min(w, h) / 2 * round, 5), thick, 0.003), 0, 0, 0, [0, 0, roll]), x, y, z, [back ? -tilt : tilt, (back ? 0 : Math.PI) + yaw, 0]),
})
/** A band that hugs a body between two heights. */
export const band = (hex: string, cut: Cut, rows: readonly Row[], y0: number, y1: number, grow: number, r: number): Piece => {
  const g = (q: Row): Row => [q[0], q[1] + grow * 2, q[2] + grow * 2, q[3], q[4]]
  return solid(hex, cut, [g(rowAt(rows, y0)), ...rows.filter((q) => q[0] > y0 && q[0] < y1).map(g), g(rowAt(rows, y1))], r + grow, [0.004, 0.004])
}
/** A side view cut out and drawn across the whole width: hair as one mass. Points are [z, y]. */
export const across = (hex: string, cut: Cut, points: readonly (readonly [number, number])[], w: number, rim0: number, wear0: number, middle?: readonly [number, number]): Piece => {
  const rim = rim0 * 1.2, wear = wear0 * ease * 1.4
  const soft: [number, number][] = [], n = points.length, steps = cut.facet ? 1 : cut.turns + 1
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n], b = points[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(wear, la * 0.45, lb * 0.45)
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, q = [0, 1].map((c) => { const from = p[c] + (a[c] - p[c]) / la * k, to = p[c] + (b[c] - p[c]) / lb * k; return (1 - t) ** 2 * from + 2 * t * (1 - t) * p[c] + t * t * to })
      soft.push([q[0], q[1]])
    }
  })
  const area = soft.reduce((sum, p, i) => { const q = soft[(i + 1) % soft.length]; return sum + p[0] * q[1] - q[0] * p[1] }, 0)
  if (area < 0) soft.reverse()
  // Rounded rims of any width: outlines stepped inward, joined to both cheeks.
  const cx = (Math.min(...soft.map((p) => p[0])) + Math.max(...soft.map((p) => p[0]))) / 2, cy = (Math.min(...soft.map((p) => p[1])) + Math.max(...soft.map((p) => p[1]))) / 2
  const inward = soft.map((_, i) => { const a = soft[(i + soft.length - 1) % soft.length], b = soft[(i + 1) % soft.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as const })
  const positions: number[] = [], indices: number[] = [], m = soft.length, rings: number[] = []
  const ring = (x: number, inset: number) => { rings.push(positions.length / 3); soft.forEach(([z, y], i) => positions.push(x, y + inward[i][1] * inset, z + inward[i][0] * inset)) }
  for (let i = 0; i <= cut.turns; i++) { const a = i / cut.turns * Math.PI / 2; ring(-w / 2 + rim * (1 - Math.cos(a)), rim * (1 - Math.sin(a))) }
  for (let i = cut.turns; i >= 0; i--) { const a = i / cut.turns * Math.PI / 2; ring(w / 2 - rim * (1 - Math.cos(a)), rim * (1 - Math.sin(a))) }
  const tri = (a: number, b: number, c: number) => indices.push(a, c, b)
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < m; i++) { const n2 = (i + 1) % m; tri(rings[j] + i, rings[j + 1] + i, rings[j] + n2); tri(rings[j] + n2, rings[j + 1] + i, rings[j + 1] + n2) }
  for (const [r0, x, way] of [[rings[0], -w / 2, 1], [rings[rings.length - 1], w / 2, -1]] as const) {
    const mid = positions.length / 3; positions.push(x, middle?.[1] ?? cy, middle?.[0] ?? cx)
    for (let i = 0; i < m; i++) { const n2 = (i + 1) % m; way > 0 ? tri(mid, r0 + i, r0 + n2) : tri(mid, r0 + n2, r0 + i) }
  }
  return { hex, shape: dress(positions, indices, cut.facet) }
}
type Bend = readonly [x: number, y: number, z: number, w: number, d: number]
/** The same path with every bend drawn as a short curve. */
function flowing(points: readonly Bend[]): Bend[] {
  const out: Bend[] = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const [a, p, b] = [points[i - 1], points[i], points[i + 1]], la = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]) || 1, lb = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) || 1
    const u = Math.min(0.06 / la, 0.46), v = Math.min(0.06 / lb, 0.46)
    for (const t of [0, 0.33, 0.67, 1]) out.push(p.map((c, j) => (1 - t) ** 2 * (c + (a[j] - c) * u) + 2 * t * (1 - t) * c + t * t * (c + (b[j] - c) * v)) as unknown as Bend)
  }
  return [...out, points[points.length - 1]]
}
/** A tuft: a wedge that bends and narrows through its points. */
export const tuft = (hex: string, cut: Cut, points: readonly (readonly [x: number, y: number, z: number, w: number, d: number])[]): Piece => {
  if (fine(cut)) points = flowing(points)
  const path = points.map((p) => [p[0], p[1], p[2]] as V), frames: Frame[] = []
  let side: V = [1, 0, 0]
  const first = unit([path[1][0] - path[0][0], path[1][1] - path[0][1], path[1][2] - path[0][2]])
  if (Math.abs(first[0]) > 0.75) side = [0, 0, 1]
  points.forEach(([, , , w, d], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], axis = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
    const k = dot(side, axis); side = unit([side[0] - axis[0] * k, side[1] - axis[1] * k, side[2] - axis[2] * k])
    frames.push({ at: path[i], right: side, ahead: cross(axis, side), axis, w, d, r: Math.min(w, d) * (cut.id === 'block' ? 0.34 : cut.id === 'soft' ? 0.42 : 0.3) })
  })
  // Both ends turn over a round rim.
  if (fine(cut)) for (const way of [1, -1]) {
    const end = way < 0 ? 0 : frames.length - 1
    const f = frames[end], next = frames[end - way], room = Math.hypot(...[0, 1, 2].map((k) => next.at[k] - f.at[k])) * (points.length < 3 ? 0.42 : 0.85)
    const e = Math.min(Math.min(f.w, f.d) * 0.3, room), rim = [1, 2, 3].map((i): Frame => {
      const a = i / 3 * Math.PI / 2, inset = e * (1 - Math.cos(a)), out = way * e * (Math.sin(a) - 1)
      return { ...f, at: [0, 1, 2].map((k) => f.at[k] + f.axis[k] * out) as unknown as V, w: f.w - inset * 2, d: f.d - inset * 2, r: Math.max(0.0005, f.r - inset) }
    })
    f.at = [0, 1, 2].map((k) => f.at[k] - f.axis[k] * way * e) as unknown as V
    if (way < 0) frames.unshift(...rim.reverse()); else frames.push(...rim)
  }
  const { positions, indices } = skin(frames, cut.facet ? 1 : 3)
  return { hex, shape: dress(positions, indices, cut.facet) }
}
