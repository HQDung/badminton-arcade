// Rounded shapes for people. A figure is laid out in boxes; bending the space round its
// largest box into a ball or a column rounds the head, the hair and the glasses together,
// so everything that lay on a flat face still lies on the round one. Pure numbers.
export type SoftBox = readonly [x: number, y: number, z: number, width: number, height: number, depth: number]
export type Bend = { centre: readonly [number, number, number]; half: readonly [number, number, number]; kind: 'ball' | 'column'; round?: number }

const power = (v: number, e: number) => Math.abs(v) ** e

/** Bends the box round `shapes`' largest member into a ball or a column. */
export function bendRound(shapes: readonly SoftBox[], kind: Bend['kind'], round = 2.5): Bend {
  let main = shapes[0]
  for (const shape of shapes) if (shape[3] * shape[4] * shape[5] > main[3] * main[4] * main[5]) main = shape
  const [x, y, z, w, h, d] = main
  return { centre: [x, y, z], half: [w / 2, h / 2, d / 2], kind, round }
}

/** One box with rounded edges, its corners already in place. Neighbouring faces share corners. `edge` 2 makes it a ball, 4.5 leaves it a box. */
export function softBoxData([x, y, z, width, height, depth]: SoftBox, bend?: Bend, step = 0.034, edge = 4.5) {
  const half = [width / 2, height / 2, depth / 2]
  // A speck keeps its plain shape; it only follows the bend.
  const plain = Math.max(...half) < 0.03
  // An even count puts a corner in the middle of every face, so a shape keeps its full size.
  const steps = half.map((v) => plain ? 1 : Math.max(1, Math.min(3, Math.ceil(v / step / 2))) * 2)
  const positions: number[] = []
  const indices: number[] = []
  const known = new Map<string, number>()
  const e = bend?.round ?? 2.5
  function corner(u: number, v: number, w: number) {
    const key = `${u.toFixed(4)},${v.toFixed(4)},${w.toFixed(4)}`
    const had = known.get(key)
    if (had !== undefined) return had
    const shrink = plain ? 1 : Math.max(Math.abs(u), Math.abs(v), Math.abs(w)) / (power(u, edge) + power(v, edge) + power(w, edge)) ** (1 / edge)
    // Pieces of a column are stacked: they keep their full height, so no gap opens between them.
    const p = [x + u * shrink * half[0], y + v * (bend?.kind === 'column' ? 1 : shrink) * half[1], z + w * shrink * half[2]]
    if (bend) {
      const q = p.map((value, k) => (value - bend.centre[k]) / bend.half[k])
      const across = Math.max(Math.abs(q[0]), Math.abs(q[2]), bend.kind === 'ball' ? Math.abs(q[1]) : 0)
      const around = (power(q[0], e) + power(q[2], e) + (bend.kind === 'ball' ? power(q[1], e) : 0)) ** (1 / e)
      const pull = around > 1e-6 ? across / around : 1
      for (let k = 0; k < 3; k++) if (k !== 1 || bend.kind === 'ball') p[k] = bend.centre[k] + (p[k] - bend.centre[k]) * pull
    }
    const made = positions.push(...p) / 3 - 1
    known.set(key, made)
    return made
  }
  for (let axis = 0; axis < 3; axis++) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3]
    for (const side of [-1, 1]) for (let i = 0; i < steps[a]; i++) for (let j = 0; j < steps[b]; j++) {
      const at = (m: number, n: number) => {
        const p = [0, 0, 0]
        p[axis] = side
        p[a] = m / steps[a] * 2 - 1
        p[b] = n / steps[b] * 2 - 1
        return corner(p[0], p[1], p[2])
      }
      const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      // Wound like Babylon's own boxes, clockwise from outside.
      if (side > 0) indices.push(p, r, q, p, s, r)
      else indices.push(p, q, r, p, r, s)
    }
  }
  return { positions, normals: smoothNormals(positions, indices), indices }
}

function smoothNormals(p: readonly number[], indices: readonly number[]) {
  const n = new Array<number>(p.length).fill(0)
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3]
    const u = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const v = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const at of [a, b, c]) for (let k = 0; k < 3; k++) n[at + k] += cross[k]
  }
  for (let i = 0; i < n.length; i += 3) {
    const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= length
    n[i + 1] /= length
    n[i + 2] /= length
  }
  return n
}

/** Leaves drawn as one lumpy low-poly mass in the block's own space, a little fuller than the block. */
export function leafClumpData(width: number, height: number, depth: number) {
  const size = [width, height, depth]
  const least = Math.min(...size)
  const steps = size.map((v) => Math.max(4, Math.min(8, Math.round(v / least * 4))))
  const positions: number[] = []
  const indices: number[] = []
  const known = new Map<string, number>()
  const seed = width * 12.7 + height * 31.1 + depth * 7.3
  function corner(p: number[]) {
    const key = p.map((v) => v.toFixed(3)).join()
    const had = known.get(key)
    if (had !== undefined) return had
    const e = 2.3
    const pull = Math.max(...p.map(Math.abs)) / p.reduce((sum, v) => sum + Math.abs(v) ** e, 0) ** (1 / e)
    const lump = 1.1 + Math.sin(p[0] * 4.7 + p[1] * 3.1 + seed) * 0.05 + Math.sin(p[2] * 5.3 - p[1] * 4.1 + seed * 1.7) * 0.05
    const made = positions.push(...p.map((v, k) => v * pull * lump * size[k] / 2)) / 3 - 1
    known.set(key, made)
    return made
  }
  for (let axis = 0; axis < 3; axis++) {
    const [a, b] = [(axis + 1) % 3, (axis + 2) % 3]
    for (const side of [-1, 1]) for (let i = 0; i < steps[a]; i++) for (let j = 0; j < steps[b]; j++) {
      const at = (m: number, n: number) => {
        const p = [0, 0, 0]
        p[axis] = side
        p[a] = m / steps[a] * 2 - 1
        p[b] = n / steps[b] * 2 - 1
        return corner(p)
      }
      const [p, q, r, s] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
      if (side > 0) indices.push(p, r, q, p, s, r)
      else indices.push(p, q, r, p, r, s)
    }
  }
  return { positions, normals: smoothNormals(positions, indices), uvs: new Array<number>(positions.length / 3 * 2).fill(0), indices }
}
