// Even blocks: rounded blocks and flat marks worked out exactly, so every edge runs straight and every round is the same.
// A meshed field that is thinned to a budget leaves wavy edges; people are made from these instead (docs/LOOK.md, People).
import { placed } from '../../src/roundShapes.ts'

const { PI, sin, cos, min, max, sign, hypot, abs } = Math
/** Every triangle turned to the outside, as glTF wants it. */
function outward({ positions: p, normals: n, indices }) {
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k])
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    if ([0, 1, 2].reduce((sum, k) => sum + face[k] * (n[a + k] + n[b + k] + n[c + k]), 0) < 0) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]]
  }
  return { positions: p, normals: n, indices }
}
export const surface = (material, shape) => ({ material, ...outward({ positions: [...shape.positions], normals: [...shape.normals], indices: [...shape.indices] }) })

/** A block with round edges. `low` and `high` scale its foot and top, `fore` its front; `round` is the radius of the upright edges, `r` that of the rims. */
export const box = (at, [w, h, d], { r = 0.02, round = r, low = 1, high = 1, fore = 1, roll = 0, steps = 4 } = {}) => {
  const rim = min(r, h * 0.49), edge = max(rim, min(round, w * 0.49, d * 0.49))
  /** From the plain block to its worn, turned place. */
  const bend = (x, y, z) => { const k = low + (high - low) * (y / h + 0.5), f = 1 + (fore - 1) * (z / d + 0.5); return [x * k * f, y, z * k] }
  return { at, w, h, d, rim, edge, bend, roll, steps }
}
const settle = ({ at, roll }, shape) => placed({ uvs: [], ...shape }, ...at, [0, 0, roll])

export function body(material, b) {
  const { w, h, d, rim, edge, bend, steps } = b, positions = [], normals = [], indices = [], around = 4 * (steps + 1), levels = []
  for (let i = 0; i <= steps; i++) levels.push([-h / 2 + rim, -PI / 2 + i / steps * PI / 2])
  for (let i = 0; i <= steps; i++) levels.push([h / 2 - rim, i / steps * PI / 2])
  for (const [y, tip] of levels) for (let q = 0; q < 4; q++) for (let i = 0; i <= steps; i++) {
    const a = (q + i / steps) * PI / 2, sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, k = edge - rim + rim * cos(tip)
    positions.push(...bend(sx * (w / 2 - edge) + cos(a) * k, y + sin(tip) * rim, sz * (d / 2 - edge) + sin(a) * k)); normals.push(cos(a) * cos(tip), sin(tip), sin(a) * cos(tip))
  }
  for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < around; i++) { const n = (i + 1) % around, a = j * around, c = a + around; indices.push(a + i, a + n, c + i, a + n, c + n, c + i) }
  const last = (levels.length - 1) * around
  for (let i = 1; i < around - 1; i++) indices.push(0, i, i + 1, last, last + i, last + i + 1)
  return surface(material, settle(b, { positions, normals, indices }))
}

/** A flat mark that hugs the front of a block and follows it round the edges. `x` and `y` are from the block's middle. */
export function mark(material, b, x, y, w, h, { r = min(w, h) * 0.25, low = 1, high = 1, turn = 0, lift = 0.003 } = {}) {
  const { edge, rim, bend } = b, [ax, ay] = [b.w / 2 - edge, b.h / 2 - rim], corner = min(r, w / 2 * min(low, high), h / 2), positions = [], normals = [], indices = []
  const put = (u, v, up) => {
    const [c, s] = [cos(turn), sin(turn)], px = x + u * c - v * s, py = y + u * s + v * c, over = (t, flat, k) => sign(t) * min(1.5, max(0, abs(t) - flat) / k)
    const [tx, ty] = [over(px, ax, edge), over(py, ay, rim)], [mx, my] = [Math.tan(tx), Math.tan(ty)], long = hypot(mx, my, 1), n = [mx / long, my / long, 1 / long]
    const p = bend(max(-ax, min(ax, px)) + n[0] * edge, max(-ay, min(ay, py)) + n[1] * rim, b.d / 2 - edge + n[2] * edge)
    positions.push(...p.map((q, k) => q + n[k] * up)); normals.push(...n)
  }
  const rows = [], turns = 5, bands = max(1, Math.ceil(h / 0.03))
  for (let i = 0; i <= turns; i++) { const a = i / turns * PI / 2; rows.push([-h / 2 + corner * (1 - sin(a)), corner * (1 - cos(a))]) }
  rows.reverse()
  rows.forEach((row, i) => { const a = i / turns * PI / 2; row[0] = -h / 2 + corner * (1 - cos(a)); row[1] = corner * (1 - sin(a)) })
  for (let i = 1; i < bands; i++) rows.push([-h / 2 + corner + (h - corner * 2) * i / bands, 0])
  for (let i = 0; i <= turns; i++) { const a = i / turns * PI / 2; rows.push([h / 2 - corner * (1 - sin(a)), corner * (1 - cos(a))]) }
  const across = max(2, Math.ceil(w / 0.02)), wide = across + 3
  // The outermost points lie a hair outside and dip under the block, so the mark has no loose edge.
  const out = 0.002, all = [[rows[0][0] - out, rows[0][1], 1], ...rows, [rows.at(-1)[0] + out, rows.at(-1)[1], 1]]
  for (const [v, inset, end] of all) {
    const half = w / 2 * (low + (high - low) * (v / h + 0.5)) - inset
    for (let i = 0; i < wide; i++) {
      const t = max(0, min(across, i - 1)) / across, side = i === 0 ? -out : i === wide - 1 ? out : 0
      put((t * 2 - 1) * half + side, v, end || side ? -out : lift)
    }
  }
  for (let j = 0; j <= rows.length; j++) for (let i = 0; i < wide - 1; i++) { const a = j * wide + i; indices.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide) }
  return surface(material, settle(b, { positions, normals, indices }))
}
/** The same surface turned half a circle, for a part that faces -z. */
export const about = (s) => ({ ...s, ...(({ positions, normals }) => ({ positions, normals }))(placed({ ...s, uvs: [] }, 0, 0, 0, [0, PI, 0])) })
