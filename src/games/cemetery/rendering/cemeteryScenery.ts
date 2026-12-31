// The cemetery island in smooth shapes: a tam quan gate, a lotus pond, tiled
// graves, a banyan and the ancestral house, poured into two triangle soups (lit
// and glowing) with a colour per vertex. Pure geometry: no Babylon or DOM.
import { cemeteryColors as C, silks } from './cemeteryColors'
import { altar, blossom, censer, coin, columnFoot, columnHead, flagstone, grave, guardian, lotus, lotusBud, pad, panel, rootedTrunk, roundedRect, shutters, silkLantern, layer } from './cemeteryShapes'
import { bar as limb, pebble, spun } from '../../../itemShapes'
import type { Piece } from '../../../peopleShapes'
import { loftData, sidesFor, turnedData, type Ring, type Shape } from '../../../roundShapes'
import { dressDeepYard } from './cemeteryDeepScenery'
import { sheetData } from '../../../sceneryShapes'
import {
  cemeteryBamboo, cemeteryBananas, cemeteryDeep, cemeteryDeepDress, cemeterySpots, cemeteryBanyan, cemeteryBridge, cemeteryBridgeRails, cemeteryFences,
  cemeteryFrangipani, cemeteryGate, cemeteryGateX, cemeteryGraves, cemeteryHall, cemeteryLand, cemeteryLanterns,
  cemeteryPalms, cemeteryPond, cemeteryShrine, cemeteryUrn,
} from '../../../walkmap'

// `blocks` holds the world box of every shape drawn, six numbers each (sceneObjects.ts).
export type Soup = { positions: number[]; normals: number[]; colors: number[]; indices: number[]; blocks: number[]; about?: Vec }
type Vec = readonly [number, number, number]


const rgb = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec

// The gate has soups of its own so it can turn see-through as one thing.
type Scenery = { lit: Soup; glow: Soup; gate: Soup; gateGlow: Soup; deep: Soup; deepGlow: Soup }
/** The scenery piece by piece, so that whoever builds it can let a frame through in between. */
export function* cemeteryPieces(): Generator<void, Scenery> {
  const soup = (): Soup => ({ positions: [], normals: [], colors: [], indices: [], blocks: [] })
  let lit = soup()
  let glow = soup()
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  // A pen draws in the local frame of one thing: `yaw` turns it, `scale` sizes it.
  const pen = (px: number, pz: number, yaw = 0, scale = 1, py = 0) => {
    const cy = Math.cos(yaw)
    const sy = Math.sin(yaw)
    const world = (x: number, y: number, z: number): Vec => [px + (x * cy + z * sy) * scale, py + y * scale, pz + (-x * sy + z * cy) * scale]

    // One flat polygon (convex), turned to face away from `inside`.
    const face = (soup: Soup, points: Vec[], color: Vec, shade: number, inside: Vec) => {
      const [a, b, c] = points
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const length = Math.hypot(n[0], n[1], n[2])
      if (length < 1e-9) return
      const outward = n[0] * (a[0] - inside[0]) + n[1] * (a[1] - inside[1]) + n[2] * (a[2] - inside[2]) >= 0
      n = n.map((k) => (k / length) * (outward ? 1 : -1))
      const start = soup.positions.length / 3
      // The faces of one shape all look away from the same point.
      const { blocks } = soup
      if (soup.about !== inside) blocks.push(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity)
      soup.about = inside
      const box = blocks.length - 6
      for (const p of points) {
        for (let k = 0; k < 3; k++) {
          blocks[box + k] = Math.min(blocks[box + k], p[k])
          blocks[box + 3 + k] = Math.max(blocks[box + 3 + k], p[k])
        }
        soup.positions.push(p[0], p[1], p[2])
        soup.normals.push(n[0], n[1], n[2])
        soup.colors.push(color[0] * shade, color[1] * shade, color[2] * shade, 1)
      }
      // Babylon's front faces wind against their normal.
      for (let i = 1; i < points.length - 1; i++) {
        if (outward) soup.indices.push(start, start + i + 1, start + i)
        else soup.indices.push(start, start + i, start + i + 1)
      }
    }
    const tint = () => 0.93 + rnd() * 0.14

    // Any set of triangles with its own normals: rounded where the normals run on.
    const pour = (soup: Soup, points: readonly Vec[], normals: readonly (readonly number[])[], triangles: readonly number[], color: Vec, shade: number, fresh = true) => {
      const { blocks } = soup, start = soup.positions.length / 3
      if (fresh || !blocks.length) blocks.push(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity)
      soup.about = undefined
      const box = blocks.length - 6
      points.forEach((p, i) => {
        for (let k = 0; k < 3; k++) {
          blocks[box + k] = Math.min(blocks[box + k], p[k])
          blocks[box + 3 + k] = Math.max(blocks[box + 3 + k], p[k])
        }
        soup.positions.push(p[0], p[1], p[2])
        soup.normals.push(normals[i][0], normals[i][1], normals[i][2])
        soup.colors.push(color[0] * shade, color[1] * shade, color[2] * shade, 1)
      })
      for (let i = 0; i < triangles.length; i += 3) {
        const [a, b, c] = [triangles[i], triangles[i + 1], triangles[i + 2]], [p, q, r] = [points[a], points[b], points[c]]
        const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        const along = n.reduce((sum, k, j) => sum + k * (normals[a][j] + normals[b][j] + normals[c][j]), 0)
        // Babylon's front faces wind against their normal.
        if (along > 0) soup.indices.push(start + a, start + c, start + b)
        else soup.indices.push(start + a, start + b, start + c)
      }
    }
    const facing = (n: readonly number[]): Vec => [n[0] * cy + n[2] * sy, n[1], -n[0] * sy + n[2] * cy]
    const solid = (shape: Shape, x: number, y: number, z: number, color: Vec, shade: number, light = false, fresh = true, lean = 0) => {
      const { positions: p, normals: n } = shape, points: Vec[] = [], normals: Vec[] = []
      for (let i = 0; i < p.length; i += 3) {
        points.push(world(x + p[i] - p[i + 1] * lean, y + p[i + 1], z + p[i + 2]))
        normals.push(facing([n[i], n[i + 1], n[i + 2]]))
      }
      pour(light ? glow : lit, points, normals, shape.indices, color, shade, fresh)
    }
    // One thing made of pieces.
    const put = (pieces: readonly Piece[], x = 0, y = 0, z = 0, turn = 0, size = 1, light = false) => {
      const c = Math.cos(turn), s = Math.sin(turn), shade = light ? 1 : tint()
      pieces.forEach(({ hex, shape: { positions, normals, uvs, indices } }, i) => {
        const swing = (list: readonly number[], by: number) => { const out: number[] = []; for (let k = 0; k < list.length; k += 3) out.push((list[k] * c + list[k + 2] * s) * by, list[k + 1] * by, (list[k + 2] * c - list[k] * s) * by); return out }
        solid({ positions: swing(positions, size), normals: swing(normals, 1), uvs, indices }, x, y, z, rgb(hex), shade, light, i === 0)
      })
    }

    // A box with rounded edges; `soft` 0 leaves it sharp.
    const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number,
      { rz = 0, rx = 0, soft = 0.07, light = false }: { rz?: number; rx?: number; soft?: number; light?: boolean } = {}) => {
      const half = [w / 2, h / 2, d / 2], b = Math.min(soft, Math.min(w, h, d) * 0.3)
      const [cz, sz, cx, sx] = [Math.cos(rz), Math.sin(rz), Math.cos(rx), Math.sin(rx)]
      const turn = ([lx, ly, lz]: readonly number[]) => { const ax = lx * cz - ly * sz, ay = lx * sz + ly * cz; return [ax, ay * cx - lz * sx, ay * sx + lz * cx] }
      const points: Vec[] = [], normals: Vec[] = [], triangles: number[] = []
      // A corner has one point on each of the three faces that meet there.
      const id = (s: readonly number[], axis: number) => ((s[0] > 0 ? 4 : 0) + (s[1] > 0 ? 2 : 0) + (s[2] > 0 ? 1 : 0)) * 3 + axis
      for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) for (let axis = 0; axis < 3; axis++) {
        const s = [a, c, e], p = turn(s.map((v, k) => v * (half[k] - (k === axis ? 0 : b))))
        points.push(world(x + p[0], y + p[1], z + p[2]))
        normals.push(facing(turn(s.map((v, k) => k === axis ? v : 0))))
      }
      const quad = (q: number[]) => triangles.push(q[0], q[1], q[2], q[0], q[2], q[3])
      const corner = (axis: number, side: number, p: number, q: number) => { const s = [0, 0, 0]; s[axis] = side; s[(axis + 1) % 3] = p; s[(axis + 2) % 3] = q; return s }
      for (let axis = 0; axis < 3; axis++) {
        for (const side of [-1, 1]) quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => id(corner(axis, side, p, q), axis)))
        if (b > 0.001) for (const p of [-1, 1]) for (const q of [-1, 1]) {
          const [s, t] = [corner(axis, -1, p, q), corner(axis, 1, p, q)], [i, j] = [(axis + 1) % 3, (axis + 2) % 3]
          quad([id(s, i), id(s, j), id(t, j), id(t, i)])
        }
      }
      if (b > 0.001) for (let k = 0; k < 24; k += 3) triangles.push(k, k + 1, k + 2)
      pour(light ? glow : lit, points, normals, triangles, rgb(hex), light ? 1 : tint())
    }
    // A tapered post standing on its base; four sides or fewer stay a pyramid.
    const post = (hex: string, x: number, y: number, z: number, top: number, bottom: number, high: number, sides = 8, lean = 0, light = false) => {
      const color = rgb(hex), shade = light ? 1 : tint(), wide = Math.max(top, bottom)
      if (sides < 5) {
        const ring = (r: number, up: number) => Array.from({ length: sides }, (_, i) => {
          const a = (i / sides) * Math.PI * 2 + Math.PI / sides
          return world(x - up * lean + Math.cos(a) * r, y + up, z + Math.sin(a) * r)
        })
        const low = ring(bottom, 0), up = ring(top, high), centre = world(x - (high / 2) * lean, y + high / 2, z)
        for (let i = 0; i < sides; i++) {
          const j = (i + 1) % sides
          face(light ? glow : lit, top > 0.001 ? [low[i], low[j], up[j], up[i]] : [low[i], low[j], up[j]], color, shade, centre)
        }
        if (top > 0.001) face(light ? glow : lit, up, color, shade, centre)
        return
      }
      const lip = Math.min(top, high) * 0.14
      const profile: [number, number][] = wide < 0.12 || top < 0.001 ? [[bottom, 0], [top, high], [0, high]] : [[bottom, 0], [top, high - lip], [top - lip, high], [0, high]]
      solid(turnedData(profile, sidesFor(wide)), x, y, z, color, shade, light, true, lean)
    }
    // A round bar from one point to another: ridges, branches, rails.
    const bar = (hex: string, from: Vec, to: Vec, thick: number, end = thick) => {
      solid(loftData([[...from, thick / 2], [...to, end / 2]], { sides: thick < 0.08 ? 6 : thick < 0.24 ? 8 : 10, ends: 0.5 }), 0, 0, 0, rgb(hex), tint())
    }
    // A pointed leaf that bends over, a little folded along its rib, seen from both sides.
    const leaf = (hex: string, x: number, y: number, z: number, angle: number, long: number, wide: number, rise: number, droop: number) => {
      const color = rgb(hex), shade = tint(), rows = long > 0.7 ? 5 : 3, [c, s] = [Math.cos(angle), Math.sin(angle)]
      const points: Vec[] = [], normals: Vec[] = [], triangles: number[] = []
      for (let j = 0; j <= rows; j++) {
        const k = j / rows, half = wide / 2 * Math.sin(Math.PI * Math.min(1, 0.1 + k * 0.9)) ** 0.8, slope = (rise - 2 * droop * k) / long, n = Math.hypot(slope, 1)
        for (const e of [-1, 1]) {
          points.push(world(x + c * long * k - s * half * e, y + rise * k - droop * k * k, z + s * long * k + c * half * e))
          normals.push(facing([(-slope * c - s * e * 0.35) / n, 1 / n, (-slope * s + c * e * 0.35) / n]))
        }
        if (j) triangles.push(j * 2 - 2, j * 2 - 1, j * 2 + 1, j * 2 - 2, j * 2 + 1, j * 2)
      }
      pour(lit, points, normals, triangles, color, shade)
      pour(lit, points, normals.map((n) => n.map((v) => -v)), triangles, color, shade * 0.85, false)
    }
    // A flat band along a path in the wall's own plane, with rounded edges: arches and frames.
    const band = (hex: string, path: readonly (readonly [number, number])[], z: number, wide: number, deep: number) => {
      const points: Vec[] = [], normals: Vec[] = [], triangles: number[] = [], e = Math.min(wide, deep) * 0.18, [w, d] = [wide / 2, deep / 2]
      const ring: (readonly [number, number, number, number])[] = [[w, d - e, 1, 0], [w - e, d, 0, 1], [e - w, d, 0, 1], [-w, d - e, -1, 0], [-w, e - d, -1, 0], [e - w, -d, 0, -1], [w - e, -d, 0, -1], [w, e - d, 1, 0]]
      path.forEach(([px, py], i) => {
        const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]], long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [nx, ny] = [(b[1] - a[1]) / long, (a[0] - b[0]) / long]
        for (const [across, out, u, v] of ring) { points.push(world(px + nx * across, py + ny * across, z + out)); normals.push(facing([nx * u, ny * u, v])) }
        if (i) for (let k = 0; k < 8; k++) { const [p, q] = [(i - 1) * 8 + k, (i - 1) * 8 + (k + 1) % 8]; triangles.push(p, q, q + 8, p, q + 8, p + 8) }
      })
      pour(lit, points, normals, triangles, rgb(hex), tint())
    }
    return { world, face, pour, put, block, post, bar, leaf, band }
  }
  type Pen = ReturnType<typeof pen>

  // A hipped roof: slopes with ribbed tile courses, corners swept up to the sky.
  const roof = (p: Pen, y: number, w: number, d: number, courses: number, sweep: number) => {
    const high = courses * 0.36
    const top = w * 0.72
    const hw = (t: number) => (w + (top - w) * t) / 2
    const hd = (t: number) => d / 2 + (0.06 - d / 2) * t
    const height = (u: number, t: number) => y + high * (0.5 * t + 0.5 * t * t) + sweep * Math.abs(u) ** 7 * (1 - t) ** 2
    const tile = rgb(C.tile)
    // Round tiles run up the slope; every course laps over the one below it.
    const slope = (span: number, at: (u: number, t: number) => Vec, out: Vec) => {
      const cols = Math.max(4, Math.round(span / 0.4)), steps = cols * 4, rows = 5
      for (let j = 0; j < rows; j++) {
        const points: Vec[] = [], triangles: number[] = []
        for (const [t, lift] of [[j / rows, 0], [j / rows, 0.07], [(j + 1) / rows, 0.01]] as const) for (let i = 0; i <= steps; i++) {
          const [px, py, pz] = at((i / steps) * 2 - 1, t)
          points.push([px, py + lift + Math.abs(Math.sin((i / 4) * Math.PI)) * 0.06 * (lift ? 1 : 0.4), pz])
        }
        const normals = points.map((_, k): Vec => {
          const i = k % (steps + 1), row = (steps + 1) * 1, top = row * 2, [a, b] = [points[row + Math.max(0, i - 1)], points[row + Math.min(steps, i + 1)]], [c, d] = [points[row + i], points[top + i]]
          if (k < row) return out
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
          let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
          const long = Math.hypot(n[0], n[1], n[2]) || 1, way = n[1] < 0 ? -1 : 1
          n = n.map((q) => (q / long) * way)
          return [n[0], n[1], n[2]]
        })
        for (let r = 0; r < 2; r++) for (let i = 0; i < steps; i++) { const a = r * (steps + 1) + i, b = a + steps + 1; triangles.push(a, a + 1, b + 1, a, b + 1, b) }
        p.pour(lit, points, normals, triangles, tile, j % 2 ? 1 : 0.94, j === 0)
      }
    }
    const [o] = [p.world(0, 0, 0)], way = (x: number, z: number): Vec => { const q = p.world(x, 0, z), long = Math.hypot(q[0] - o[0], q[2] - o[2]); return [(q[0] - o[0]) / long, 0, (q[2] - o[2]) / long] }
    for (const e of [-1, 1]) {
      slope(w, (u, t) => p.world(u * hw(t), height(u, t), e * hd(t)), way(0, e))
      slope(d, (u, t) => p.world(e * hw(t), height(u, t), u * hd(t)), way(e, 0))
    }
    // The boarding under the eaves stays clear of the swept corners.
    p.put([layer(C.ridge, roundedRect(w - 0.7, d - 0.7, 0.5), 0, y - 0.04, 0, 0.16)])
    for (const q of [-1, 1]) {
      for (const e of [-1, 1]) {
        const line: Ring[] = [1, 0.75, 0.5, 0.25, 0].map((t): Ring => [q * hw(t), height(1, t) + 0.09, e * hd(t), 0.1])
        const end = line[4]
        line.push([end[0] + q * 0.22, end[1] + 0.13, end[2] + e * 0.17, 0.09], [end[0] + q * 0.36, end[1] + 0.32, end[2] + e * 0.28, 0.065], [end[0] + q * 0.37, end[1] + 0.52, end[2] + e * 0.29, 0.025])
        p.put([limb(C.ridge, line, { sides: 8 }), pebble(C.gold, end[0] + q * 0.36, end[1] + 0.56, end[2] + e * 0.28, 0.13, 0.13, 0.13, undefined, 8)])
      }
    }
    const h = top / 2
    p.put([
      limb(C.ridge, ([[-h - 0.34, 0.72, 0.03], [-h - 0.3, 0.5, 0.08], [-h - 0.1, 0.18, 0.13], [-h * 0.5, 0.05, 0.14], [0, 0.04, 0.14], [h * 0.5, 0.05, 0.14], [h + 0.1, 0.18, 0.13], [h + 0.3, 0.5, 0.08], [h + 0.34, 0.72, 0.03]] as const).map(([x, up, r]): Ring => [x, y + high + up, 0, r]), { sides: 10 }),
      spun(C.gold, [[0, 0.1], [0.1, 0.12], [0.07, 0.2], [0.17, 0.32], [0.18, 0.42], [0.1, 0.54], [0.05, 0.62], [0.03, 0.78], [0, 0.9]], 0, y + high, 0, 12),
    ])
  }

  // A round-headed opening drawn on a wall face at depth z.
  const arch = (p: Pen, x: number, y: number, z: number, w: number, h: number, frame: string, fill: string | undefined, light = false) => {
    const r = w / 2
    const spring = y + h - r
    const mid = r + 0.08, turns = Math.max(10, Math.round(r * 14))
    const round = Array.from({ length: turns + 1 }, (_, i) => [x - Math.cos((i / turns) * Math.PI) * mid, spring + Math.sin((i / turns) * Math.PI) * mid] as const)
    p.band(frame, [[x - mid, y], ...round, [x + mid, y]], z, 0.18, 0.16)
    if (!fill) return
    p.block(fill, x, (y + spring) / 2, z - 0.04, w, spring - y, 0.04, { soft: 0, light })
    const dome: Vec[] = Array.from({ length: 21 }, (_, i) => p.world(x - Math.cos((i / 20) * Math.PI) * r, spring + Math.sin((i / 20) * Math.PI) * r, z - 0.02))
    p.face(light ? glow : lit, dome, rgb(fill), 1, p.world(x, spring, z - 1))
  }

  const lantern = (p: Pen, hex: string, x: number, y: number, z: number, s = 1) => {
    const { frame, silk } = silkLantern(hex, C.wood, C.gold, C.iron)
    p.put(frame, x, y, z, 0, s)
    p.put(silk, x, y, z, 0, s, true)
  }

  // A mass of leaves: a body, lobes round it, and pointed leaves that break its outline.
  const foliage = (p: Pen, hex: string, x: number, y: number, z: number, r: number, h: number, seed: number) => {
    const pieces = [pebble(hex, 0, 0, 0, r * 1.7, h * 1.6, r * 1.7, undefined, 10)]
    for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed, up = i % 2 ? 0.28 : -0.1; pieces.push(pebble(hex, Math.cos(a) * r * 0.58, up * h, Math.sin(a) * r * 0.58, r * (0.95 + (i % 3) * 0.1), h * 1.05, r * 0.95, undefined, 7)) }
    p.put(pieces, x, y, z)
    for (let i = 0; i < 7; i++) { const a = i * 2.4 + seed, e = 0.75 + (i % 3) * 0.1; p.leaf(hex, x + Math.cos(a) * r * e, y + h * (0.45 - (i % 4) * 0.25), z + Math.sin(a) * r * e, a, r * 0.42, r * 0.2, r * 0.12, r * 0.22) }
  }

  // A lawn whose two greens run into each other in wide, soft patches.
  const lawn = (x0: number, x1: number, z0: number, z1: number) => {
    const [w, d] = [x1 - x0, z1 - z0], [nx, nz] = [Math.round(w / 1.5), Math.round(d / 1.5)], [a, b] = [rgb(C.lawn), rgb(C.lawn2)]
    pen(0, 0, 0, 1, 0.03).block(C.lawn2, (x0 + x1) / 2, -0.31, (z0 + z1) / 2, w + 0.8, 0.58, d + 0.8, { soft: 0.2 })
    const start = lit.positions.length / 3
    lit.about = undefined
    lit.blocks.push(x0, 0, z0, x1, 0.05, z1)
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + (i / nx) * w, z = z0 + (j / nz) * d
      const k = Math.min(1, Math.max(0, 0.5 + Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * 0.45 + Math.sin(z * 0.37 + Math.sin(x * 0.19) * 2.1) * 0.45))
      lit.positions.push(x, 0.035, z)
      lit.normals.push(0, 1, 0)
      lit.colors.push(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 1)
      if (i < nx && j < nz) { const q = start + j * (nx + 1) + i; lit.indices.push(q, q + 1, q + nx + 2, q, q + nx + 2, q + nx + 1) }
    }
  }
  // A way of worn flags, two and one by turns, laid along its line.
  const way = (from: { x: number; z: number }, to: { x: number; z: number }) => {
    const [dx, dz] = [to.x - from.x, to.z - from.z], long = Math.hypot(dx, dz), steps = Math.round(long / 0.62)
    for (let i = 0; i <= steps; i++) {
      // No flags inside the well.
      if (Math.hypot(from.x + dx * i / steps - cemeterySpots.well.x, from.z + dz * i / steps - cemeterySpots.well.z) < 1.6) continue
      const p = pen(from.x + dx * i / steps, from.z + dz * i / steps, Math.atan2(dx, dz) + (rnd() - 0.5) * 0.12, 1, 0.03)
      const widths = i % 3 === 1 ? [1.12] : i % 3 ? [0.44, 0.72] : [0.72, 0.44]
      let x = -0.6
      for (const w of widths) { p.put([layer((i + widths.length) % 3 ? C.paver : C.paver2, flagstone(w, 0.56, i * 1.9 + w), x + w / 2, 0.02, (rnd() - 0.5) * 0.06, 0.08)]); x += w + 0.06 }
    }
  }

  // Ground: a lawn layer, paved walks and the tiled court before the house.
  {
    const g = pen(0, 0, 0, 1, 0.03)
    const w = cemeteryLand.x1 - cemeteryLand.x0
    const d = cemeteryLand.z1 - cemeteryLand.z0
    lawn(cemeteryLand.x0, cemeteryLand.x1, cemeteryLand.z0, cemeteryLand.z1)
    const paver = (x: number, z: number, long: number, wide: number, yaw: number, i: number) =>
      pen(x, z, yaw, 1, 0.03).put([layer(i % 3 ? C.paver : C.paver2, roundedRect(long, wide, 0.12, 2), 0, 0.02, 0, 0.08)])
    const inCourt = (x: number, z: number) => Math.abs(x - cemeteryGateX) < 7.7 && z < -39.2 && z > -44.6
    for (let ring = 0; ring < 5; ring++) {
      const e = 1.1 + ring * 0.135
      const n = Math.round((2 * Math.PI * 5.6 * e) / 1.05)
      for (let i = 0; i < n; i++) {
        const a = ((i + (ring & 1) * 0.5) / n) * 2 * Math.PI
        const x = cemeteryPond.x + Math.cos(a) * cemeteryPond.rx * e
        const z = cemeteryPond.z + Math.sin(a) * cemeteryPond.rz * e
        if (inCourt(x, z)) continue
        const [tx, tz] = [-Math.sin(a) * cemeteryPond.rx, Math.cos(a) * cemeteryPond.rz]
        paver(x, z, Math.hypot(tx, tz) * e * ((2 * Math.PI) / n) * 0.94, 0.68, Math.atan2(-tz, tx), i)
      }
    }
    // The walk in from the gate.
    for (let row = 0; row < 8; row++) for (let i = -2; i <= 2; i++) paver(cemeteryGateX + (i + (row & 1) * 0.5 - 0.25) * 1.05, -18.4 - row * 0.62, 1, 0.58, 0, row * 3 + i)
    // Encaustic tiles.
    for (let x = -7; x <= 7; x++) {
      for (let k = 0; k < 5; k++) {
        const [tx, tz, even] = [cemeteryGateX + x, -44.1 + k, (x + k) & 1]
        // A square tile with a ring and a four-leaved flower fired into it.
        g.put([layer(even ? '#c6b793' : '#8b9d95', roundedRect(0.98, 0.98, 0.05, 1), 0, 0.03, 0, 0.08), layer(even ? '#a46b56' : '#c6b793', coin(0.37, 18), 0, 0.071, 0, 0.012),
          layer(even ? '#c6ad7c' : '#64857e', Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2, r = 0.2 + 0.09 * Math.cos(a * 4); return [Math.cos(a) * r, Math.sin(a) * r] as const }), 0, 0.08, 0, 0.012)], tx, 0, tz)
      }
    }
    // Grass tufts and fallen flowers on the lawns.
    for (let i = 0; i < 420; i++) {
      const x = cemeteryLand.x0 + 1 + rnd() * (w - 2)
      const z = cemeteryLand.z0 + 1 + rnd() * (d - 2)
      const e = Math.hypot((x - cemeteryPond.x) / cemeteryPond.rx, (z - cemeteryPond.z) / cemeteryPond.rz)
      if (e < 1.75 || (Math.abs(x - cemeteryGateX) < 8.4 && z < -38) || (Math.abs(x - cemeteryGateX) < 3.2 && z > -24)) continue
      const b = pen(x, z, rnd() * 6, 0.7 + rnd() * 0.8)
      for (let j = 0; j < 3; j++) b.leaf(i % 3 ? C.leaf2 : C.leaf3, 0, 0, 0, j * 2.1, 0.22, 0.09, 0.42, 0.16)
      if (i % 9 === 0) b.put(blossom(C.flower, C.gold), 0.24, 0.03, 0.1, 0, 0.55)
    }
  }
  yield

  // The lotus pond: still water, a stone kerb, pads, blooms and floating lamps.
  {
    const g = pen(cemeteryPond.x, cemeteryPond.z)
    const disc: Vec[] = Array.from({ length: 72 }, (_, i) => g.world(Math.cos((i / 72) * Math.PI * 2) * cemeteryPond.rx, 0.06, Math.sin((i / 72) * Math.PI * 2) * cemeteryPond.rz))
    g.face(lit, disc, rgb(C.water), 1, g.world(0, -5, 0))
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      pen(cemeteryPond.x + Math.cos(a) * cemeteryPond.rx, cemeteryPond.z + Math.sin(a) * cemeteryPond.rz, Math.atan2(-Math.cos(a) * cemeteryPond.rz, -Math.sin(a) * cemeteryPond.rx))
        .put([limb(i % 3 ? C.stone : C.stone2, [[-0.43, 0.15, 0, 0.24, 0.17], [0, 0.17, 0, 0.29, 0.2], [0.43, 0.15, 0, 0.24, 0.17]], { sides: 10, square: 3, ends: 0.5 })])
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4
      const r = 0.16 + 0.7 * Math.sqrt(rnd())
      const b = pen(cemeteryPond.x + Math.cos(a) * cemeteryPond.rx * r, cemeteryPond.z + Math.sin(a) * cemeteryPond.rz * r, rnd() * 6, 0.8 + rnd() * 0.5)
      b.put(pad(i & 1 ? '#538760' : '#6e9f6d'), 0, 0.075 + i * 0.0006)
      if (i % 3 === 0) b.put(lotus(i % 2 ? C.petal : C.petal2, i % 2 ? C.petal2 : C.petal, C.gold), 0.05, 0.1)
      else if (i % 7 === 1) {
        b.put(lotus('#a5543f', '#c46a4c', C.gold), 0.05, 0.08, 0, 0, 0.85)
        b.put([pebble(silks[i % 3], 0, 0, 0, 0.22, 0.26, 0.22)], 0.05, 0.27, 0, 0, 1, true)
      }
    }
  }
  yield

  // Tam quan: three arches under two flights of tiles, lanterns in the openings.
  const island = { lit, glow }
  const gate = { lit: soup(), glow: soup() }
  lit = gate.lit
  glow = gate.glow
  {
    const p = pen(cemeteryGateX, cemeteryGate.z)
    for (const x of [-4.7, -1.95, 1.95, 4.7]) {
      p.block(C.stone, x, 0.2, 0, 1.15, 0.4, 1.7)
      p.block(C.wall, x, 2.2, 0, 0.95, 3.9, 1.4)
      for (const z of [-0.76, 0.76]) {
        p.post(C.trim, x, 0.4, z, 0.15, 0.17, 3.9, 8)
        p.put([columnFoot(C.stone2, 0.27, 0.42)], x, 0.36, z)
        p.put([columnHead(C.trim, 0.27, 0.3)], x, 4.1, z)
      }
    }
    p.block(C.wall, 0, 4.75, 0, 10.6, 0.8, 1.4)
    for (const x of [-3.32, 3.32]) p.block(C.wall, x, 3.95, 0, 1.8, 0.8, 1.3)
    p.block(C.trim, 0, 4.36, 0.74, 3.1, 0.14, 0.12)
    for (const z of [-0.72, 0.72]) {
      arch(p, 0, 0.4, z, 2.85, 3.95, C.trim, undefined)
      arch(p, -3.32, 0.4, z, 1.75, 3.15, C.trim, undefined)
      arch(p, 3.32, 0.4, z, 1.75, 3.15, C.trim, undefined)
      p.block(C.gold, 0, 4.78, z, 2.6, 0.66, 0.06, { soft: 0.02 })
      p.block(C.wood, 0, 4.78, z * 1.04, 2.4, 0.5, 0.06, { soft: 0.02 })
      p.put([-0.64, 0, 0.64].map((x) => panel(C.gold, coin(0.17), x, 0, 0, 0.05)), 0, 4.78, z * 1.09, z < 0 ? Math.PI : 0)
      for (const [x, y, c] of [[-0.8, 3.15, 0], [0.8, 3.15, 2], [-3.32, 2.55, 1], [3.32, 2.55, 1]] as const) lantern(p, silks[c], x, y, z * 0.7, 1.1)
    }
    roof(p, 5.3, 12.4, 3.6, 4, 0.7)
    p.block(C.wall, 0, 7.2, 0, 4.6, 1.4, 1.4)
    arch(p, 0, 6.6, 0.74, 0.8, 1.1, C.trim, C.glow, true)
    for (const x of [-1.5, 1.5]) {
      p.put(shutters(C.trim, C.door, C.door2, 0.72, 0.8), x, 7.15, 0.73)
    }
    roof(p, 8, 6.4, 3, 4, 0.6)
    for (const q of [-1, 1]) {
      const s = pen(cemeteryGateX + q * 6.2, cemeteryGate.z + 1.5)
      s.block(C.stone, 0, 0.3, 0, 1, 0.6, 1.1)
      s.block(C.stone2, 0, 0.66, 0, 1.12, 0.12, 1.22)
      s.put(guardian(C.stone2, C.stone, C.iron), 0, 0.72, -0.05, 0, 0.95)
    }
  }
  yield

  lit = island.lit
  glow = island.glow

  // The ancestral house: ochre walls, louvred doors, an arched veranda, two roofs.
  {
    const p = pen(cemeteryHall.x, cemeteryHall.z, 0, 1.08)
    p.block(C.stone, 0, 0.2, 0.2, 15.4, 0.4, 7)
    p.block(C.stone2, 0, 0.13, 3.95, 5, 0.26, 0.7)
    p.block(C.wall, 0, 2.3, -0.6, 13.6, 3.8, 4.6)
    for (let i = 0; i < 7; i++) {
      const x = -6 + i * 2
      if (i === 3) continue
      arch(p, x, 0.4, 1.78, 1.2, 2.95, C.trim, C.glow, true)
      p.put(shutters(C.door2, C.door, C.door2, 1.14, 2.05), x, 1.45, 1.78)
      // The fanlight over them: three spokes from a half round.
      p.put([panel(C.door, coin(0.13, 12), 0, 2.76, 0.01, 0.05), ...[-0.85, 0, 0.85].map((a) => limb(C.door, [[0, 2.76, 0, 0.025], [Math.sin(a) * 0.58, 2.76 + Math.cos(a) * 0.58, 0, 0.022]], { sides: 5, ends: 0 }))], x, 0, 1.8)
    }
    arch(p, 0, 0.4, 1.8, 1.7, 3.3, C.trim, C.glow, true)
    // The middle door: two red leaves with raised panels, gold studs and rings, under a gold sun.
    for (const q of [-1, 1]) {
      p.put([panel(C.red, roundedRect(0.76, 2.2, 0.04, 2), 0, 1.5, 0, 0.1), panel(C.red, roundedRect(0.52, 0.8, 0.07), 0, 1.98, 0.05, 0.06), panel(C.red, roundedRect(0.52, 0.72, 0.07), 0, 0.96, 0.05, 0.06),
        ...[-0.16, 0, 0.16].flatMap((dx) => [2.14, 1.96, 1.78].map((y) => pebble(C.gold, dx, y, 0.09, 0.07, 0.07, 0.05, undefined, 6))), limb(C.gold, Array.from({ length: 9 }, (_, i): Ring => [-q * 0.24 + Math.sin(i / 8 * Math.PI * 2) * 0.07, 1.42 - Math.cos(i / 8 * Math.PI * 2) * 0.07, 0.08, 0.014]), { sides: 5 })], q * 0.39, 0, 1.84)
      p.put(shutters(C.door2, C.door, C.door2, 0.46, 2.4), q * 1.22, 1.7, 1.94)
    }
    p.put([panel(C.gold, coin(0.3, 20), 0, 0, 0, 0.09), ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return pebble(C.gold, Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0, 0.08, 0.08, 0.05, undefined, 6) })], 0, 3.1, 1.84)
    // Veranda: columns and round arches.
    for (let i = 0; i < 8; i++) {
      const x = -7 + i * 2
      p.post(C.trim, x, 0.62, 3.36, 0.13, 0.16, 2.8, 8)
      p.put([columnFoot(C.stone2, 0.3, 0.5)], x, 0.4, 3.36)
      p.put([columnHead(C.trim, 0.27, 0.26)], x, 3.28, 3.36)
    }
    for (let i = 0; i < 7; i++) {
      const x = -6 + i * 2
      arch(p, x, 0.4, 3.34, 1.7, 3.55, C.trim, undefined)
      lantern(p, silks[i % 3], x, 2.66, 3.2, 0.95)
    }
    p.block(C.wall, 0, 3.92, 3.1, 14.6, 0.34, 0.42)
    p.block(C.trim, 0, 4.14, 3.12, 14.8, 0.14, 0.6)
    roof(p, 4.3, 16.8, 8.6, 4, 0.85)
    p.block(C.wall, 0, 6.25, -0.4, 9, 2, 3)
    for (const x of [-3.3, -1.8, 1.8, 3.3]) p.put(shutters(C.trim, C.door, C.door2, 0.84, 1), x, 6.2, 1.14)
    // A round window with eight spokes.
    p.put([panel(C.trim, coin(0.98, 32), 0, 0, 0, 0.1), panel(C.wood, coin(0.13, 14), 0, 0, 0.13, 0.05), ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return limb(C.wood, [[0, 0, 0.11, 0.035], [Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.11, 0.035]], { sides: 5, ends: 0 }) }), ...[0.42, 0.8].map((r) => limb(C.wood, Array.from({ length: 25 }, (_, i): Ring => [Math.sin(i / 24 * Math.PI * 2) * r, Math.cos(i / 24 * Math.PI * 2) * r, 0.11, 0.032]), { sides: 5, ends: 0 }))], 0, 6.25, 1.14)
    p.put([panel(C.glow, coin(0.8, 32), 0, 0, 0, 0.05)], 0, 6.25, 1.2, 0, 1, true)
    roof(p, 7.1, 11.2, 5.2, 6, 0.8)
    const u = pen((cemeteryUrn.x0 + cemeteryUrn.x1) / 2, (cemeteryUrn.z0 + cemeteryUrn.z1) / 2)
    u.put(altar(1.36, 1.04, 0.92, '#86663f', '#9d784c', C.gold))
    u.put(censer('#7a9a93'), 0, 1.03, 0, 0, 1.15)
    for (const x of [-0.12, 0, 0.12]) {
      u.put([limb('#a03a30', [[x * 0.8, 1.28, x * 0.5, 0.014], [x * 1.4, 1.76, x * 0.5, 0.012]], { sides: 5, ends: 0 })])
      u.put([pebble('#ff7a3c', x * 1.4, 1.78, x * 0.5, 0.055, 0.065, 0.055, undefined, 6)], 0, 0, 0, 0, 1, true)
    }
    for (const x of [-0.52, 0.52]) {
      u.post(C.red, x, 1.03, 0, 0.045, 0.05, 0.38, 8)
      u.put([spun('#ffcf70', [[0, 0], [0.03, 0.03], [0.035, 0.07], [0.012, 0.15], [0, 0.18]])], x, 1.42, 0, 0, 1, true)
    }
  }
  yield

  // Graves: a tiled headstone in a low horseshoe wall, a mosaic mound, incense.
  for (const [k, { x, z }] of [...cemeteryGraves, ...cemeteryDeepDress.graves].entries()) {
    const b = pen(x, z, 0, 0.92)
    const mosaic = ['#669892', '#bd9253', '#9a6879'][k % 3]
    const wall = k & 1 ? C.wall2 : C.stone
    b.put(grave(wall, C.stone2, C.moss, mosaic, C.red, C.gold, C.tile, C.ridge))
    for (let i = 0; i < 6; i++) b.put(blossom(i & 1 ? C.trim : '#e9dec0', C.gold), i & 1 ? 0.17 : -0.17, 0.62, -0.4 + i * 0.22, i, 0.6)
    b.put(censer('#7a9a93'), 0, 0.1, 1.28)
    if (k % 2 === 0) {
      b.put([limb('#a03a30', [[0.03, 0.36, 1.28, 0.013], [0.05, 0.75, 1.28, 0.011]], { sides: 5, ends: 0 })])
      b.put([pebble('#ff7a3c', 0.05, 0.77, 1.28, 0.05, 0.06, 0.05, undefined, 6)], 0, 0, 0, 0, 1, true)
    }
    for (const q of [-1, 1]) b.put(blossom(q > 0 ? '#e8cf95' : '#e8b0a8', C.gold, 7), q * 0.5, 0.13, 1.42, 0, 0.9)
    yield
  }

  // The banyan: a fluted trunk, hanging roots, a red sash, and its shrine.
  {
    const b = pen(cemeteryBanyan.x, cemeteryBanyan.z, 0.2, 1.15)
    b.put(rootedTrunk(C.bark, [[0, 0, 0, 1.15], [0, 0.7, 0, 0.88], [0.05, 2.2, 0, 0.72], [0, 4.6, 0, 0.6]], 10, 2.3, 0.3))
    // Younger trunks grown from hanging roots lean in on the old one.
    for (const [x, z, r] of [[-0.72, 0.42, 0.36], [0.78, 0.36, 0.4], [0.32, -0.74, 0.38], [-0.5, -0.62, 0.32]] as const) b.put([limb(C.bark, [[x * 1.25, 0, z * 1.25, r * 1.35], [x, 1.5, z, r], [x * 0.8, 3.2, z * 0.8, r * 0.85], [x * 1.1, 4.7, z * 1.1, r * 0.8]], { sides: 11, ends: 0 })])
    b.put([spun(C.red, [[0.6, 0], [1.16, 0], [1.2, 0.04], [1.2, 0.22], [1.15, 0.27], [0.6, 0.27]], 0, 1.62, 0, 28), limb(C.red, [[0.3, 1.78, 1.18, 0.13, 0.05], [0.36, 1.3, 1.3, 0.12, 0.025], [0.42, 0.9, 1.34, 0.14, 0.015]], { sides: 7 }), pebble(C.red, 0.3, 1.78, 1.2, 0.3, 0.24, 0.16)])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3
      b.put([limb(C.bark, [[Math.cos(a) * 0.4, 3.4, Math.sin(a) * 0.4, 0.3], [Math.cos(a) * 1.4, 4.5, Math.sin(a) * 1.4, 0.22], [Math.cos(a + 0.12) * 2.9, 5.3, Math.sin(a + 0.12) * 2.9, 0.12]], { sides: 9 })])
    }
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4
      const q = 0.4 + Math.sqrt(i) * 0.64
      const h = 5.2 + Math.max(0, 2.1 - q * 0.5) + (i % 3) * 0.16
      foliage(b, [C.leaf, C.leaf2, C.leaf, C.leaf3][i % 4], Math.cos(a) * q, h, Math.sin(a) * q, 1.2, 0.68, i)
      if (i > 10 && i % 2) { const long = 1.2 + (i % 5) * 0.25, [rx, ry, rz] = [Math.cos(a) * q * 0.9, 3.7 - (i % 5) * 0.22, Math.sin(a) * q * 0.9]; b.put([limb('#77664f', [[rx, ry + long, rz, 0.045], [rx + Math.sin(i) * 0.08, ry, rz + 0.05, 0.035], [rx, ry - long, rz, 0.012]], { sides: 6 })]) }
    }
    for (const [x, z, c] of [[-2.2, 1.6, 0], [1.8, 2.2, 1], [2.9, -0.2, 2], [-2.9, -0.6, 1]] as const) lantern(b, silks[c], x, 3.2, z, 1.05)
    const s = pen(cemeteryShrine.x, cemeteryShrine.z, 0.5, 0.9)
    s.post(C.stone, 0, 0, 0, 0.18, 0.22, 1, 8)
    s.put([layer(C.stone2, roundedRect(1.3, 1.1, 0.18), 0, 1.04, 0, 0.12)])
    s.block(C.wall, 0, 1.45, 0, 1, 0.72, 0.8)
    arch(s, 0, 1.12, 0.42, 0.48, 0.58, C.trim, C.glow, true)
    roof(s, 1.86, 1.7, 1.5, 2, 0.3)
  }
  yield

  // Areca palms, frangipani, bamboo and bananas.
  for (const [k, { x, z }] of [...cemeteryPalms, ...cemeteryDeepDress.palms].entries()) {
    const b = pen(x, z, k * 1.7)
    b.put([
      spun('#9aa08f', [[0, 0], [0.27, 0], [0.2, 0.4], ...Array.from({ length: 11 }, (_, i) => { const y = 0.8 + i * 0.48, r = 0.195 - i * 0.0045; return [[r, y - 0.05], [r + 0.022, y], [r, y + 0.05]] as [number, number][] }).flat(), [0.14, 6.1], [0, 6.1]], 0, 0, 0, 11),
      spun(C.leaf3, [[0, 6.05], [0.17, 6.08], [0.2, 6.35], [0.14, 6.75], [0.07, 7.0], [0, 7.02]], 0, 0, 0, 11),
      ...Array.from({ length: 11 }, (_, i) => pebble(C.gold, Math.cos(i * 2.4) * 0.25, 6.04 - (i % 4) * 0.1, Math.sin(i * 2.4) * 0.25, 0.13, 0.17, 0.13, undefined, 7)),
    ])
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)], top = 0.5 + (i % 2) * 0.35
      // The rib rises, then bows over; leaflets hang in pairs along it.
      const rib = (k: number): Vec => [c * 2.35 * k, 6.75 + top * 2.2 * k - (1.25 + top) * 1.45 * k * k, s * 2.35 * k]
      b.put([limb(C.leaf, [0, 0.33, 0.66, 1].map((k): Ring => [...rib(k), 0.045 - k * 0.035]), { sides: 6 })])
      for (let j = 0; j < 11; j++) for (const side of [-1, 1]) { const k = 0.14 + j * 0.082, [lx, ly, lz] = rib(k); b.leaf(i % 2 ? C.leaf2 : C.leaf3, lx, ly, lz, a + side * (1.15 - k * 0.55), 0.62 - Math.abs(k - 0.45) * 0.5, 0.1, 0.06, 0.26) }
    }
    yield
  }
  for (const [k, { x, z }] of [...cemeteryFrangipani, ...cemeteryDeepDress.frangipani].entries()) {
    const b = pen(x, z, k * 2.1, 1.05)
    b.put([limb('#a09683', [[0, 0, 0, 0.32], [0.03, 0.5, 0, 0.22], [0, 1.95, 0, 0.18]], { sides: 11, ends: 0 }),
      ...([[-1.1, 3.2, 0.2], [1.2, 3.3, -0.2], [0.1, 3.6, 0.9], [0.2, 3.5, -1]] as const).map(([dx, dy, dz]) => limb('#a09683', [[0, 1.7, 0, 0.16], [dx * 0.55, 2.35, dz * 0.55, 0.13], [dx, dy, dz, 0.07]], { sides: 9 }))])
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4
      const q = 0.35 + Math.sqrt(i) * 0.48
      const [fx, fy, fz] = [Math.cos(a) * q, 3.95 - q * q * 0.2, Math.sin(a) * q]
      foliage(b, i % 2 ? C.leaf : C.leaf2, fx, fy - 0.14, fz, 0.56, 0.34, i)
      for (let j = 0; j < 2; j++) b.put(blossom(C.flower, '#f0c25a'), fx + Math.cos(j * 2.6 + i) * 0.27, fy + 0.13, fz + Math.sin(j * 2.6 + i) * 0.27, i, 0.95)
    }
    yield
  }
  for (let i = 0; i < 40; i++) {
    const x = cemeteryBamboo.x0 + rnd() * (cemeteryBamboo.x1 - cemeteryBamboo.x0)
    const z = cemeteryBamboo.z0 + rnd() * (cemeteryBamboo.z1 - cemeteryBamboo.z0)
    const high = 4.6 + rnd() * 2.6
    const lean = (rnd() - 0.5) * 0.14
    const b = pen(x, z, rnd() * 6)
    b.post(i & 1 ? '#83a05b' : '#6b8a52', 0, 0, 0, 0.07, 0.09, high, 5, lean)
    for (let j = 1; j < 6; j++) b.post('#a6ba76', -lean * (j / 6) * high, (high * j) / 6, 0, 0.096, 0.096, 0.05, 5)
    for (let j = 0; j < 8; j++) b.leaf(j & 1 ? C.leaf2 : C.leaf3, -lean * high * (0.55 + j * 0.055), high * (0.55 + j * 0.055), 0, j * 2.4 + i, 0.85, 0.16, 0.05, 0.3)
  }
  yield
  for (const [k, { x, z }] of [...cemeteryBananas, ...cemeteryDeepDress.bananas].entries()) {
    const b = pen(x, z, k * 1.3)
    b.put([limb('#97a666', [[0, 0, 0, 0.28], [0, 0.5, 0, 0.21], [0, 2.5, 0, 0.12]], { sides: 11, ends: 0 })])
    for (let i = 0; i < 8; i++) b.leaf(i % 2 ? C.leaf2 : C.leaf3, 0, 2.3, 0, i * 2.4, 2.1, 0.66, 1.9 - (i % 3) * 0.4, 2.2)
    yield
  }

  // Lanterns on bent iron posts.
  for (const [k, { x, z, side }] of cemeteryLanterns.entries()) {
    const b = pen(x, z, side > 0 ? 0 : Math.PI)
    b.post(C.stone, 0, 0, 0, 0.24, 0.3, 0.22, 8)
    b.post(C.iron, 0, 0.2, 0, 0.05, 0.07, 2.2, 6)
    b.put([limb(C.iron, [[0, 2.36, 0, 0.05], [0.06, 2.6, 0, 0.045], [0.26, 2.76, 0, 0.042], [0.48, 2.72, 0, 0.04], [0.58, 2.6, 0, 0.03]], { sides: 8, smooth: 3 }), pebble(C.gold, 0, 2.42, 0, 0.17, 0.15, 0.17)])
    lantern(b, silks[(k >> 1) % 3], 0.58, 2.02, 0, 1.15)
    yield
  }

  // The low wall: ochre plaster, a tiled cap and capped piers.
  for (const f of cemeteryFences) {
    const alongX = f.x1 - f.x0 >= f.z1 - f.z0
    const long = alongX ? f.x1 - f.x0 : f.z1 - f.z0
    const p = pen((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, alongX ? 0 : Math.PI / 2)
    p.block(C.moss, 0, 0.1, 0, long, 0.24, 0.6, { soft: 0.04 })
    p.block(C.wall, 0, 0.62, 0, long, 0.9, 0.34, { soft: 0.02 })
    p.block(C.trim, 0, 1.06, 0, long, 0.1, 0.44, { soft: 0.02 })
    // The cap bows over the wall like a row of tiles seen from its end, a round ridge on top.
    p.put([{ hex: C.tile, shape: sheetData((u, v) => { const a = (v - 0.5) * 2.5; return [(u - 0.5) * long, 1.02 + Math.cos(a) * 0.2, Math.sin(a) * 0.33] }, 2, 12, 0.05) }, limb(C.ridge, [[-long / 2, 1.27, 0, 0.075], [long / 2, 1.27, 0, 0.075]], { sides: 8, ends: 0.4 })])
    const piers = Math.max(1, Math.round(long / 5))
    for (let i = 0; i <= piers; i++) {
      const x = -long / 2 + (long * i) / piers
      p.block(C.wall2, x, 0.78, 0, 0.62, 1.55, 0.62)
      p.put([layer(C.trim, roundedRect(0.76, 0.76, 0.1), 0, 1.57, 0, 0.09), layer(C.trim, roundedRect(0.86, 0.86, 0.12), 0, 1.65, 0, 0.09)], x)
      p.put(lotusBud(C.stone2, 0.2, 0.46, 0), x, 1.68, 0)
    }
  }
  yield

  // The footbridge: planks, red rails and gold-knobbed posts.
  {
    const g = pen(cemeteryGateX, 0)
    const [z0, z1] = [cemeteryBridge.z0, cemeteryBridge.z1]
    const n = Math.round((z1 - z0) / 0.45)
    for (let i = 0; i < n; i++) g.block(i % 3 ? '#76503a' : '#654432', 0, -0.01, z0 + ((i + 0.5) * (z1 - z0)) / n, cemeteryBridge.x1 - cemeteryBridge.x0, 0.12, 0.42, { soft: 0.03 })
    for (const rail of cemeteryBridgeRails) {
      const x = (rail.x0 + rail.x1) / 2 - cemeteryGateX
      for (const y of [0.56, 0.98]) g.bar('#ad3f2e', [x, y, z0], [x, y, z1], y > 0.6 ? 0.15 : 0.1)
      for (let i = 0; i <= 4; i++) {
        const z = z0 + ((z1 - z0) * i) / 4
        g.post(C.red, x, -0.02, z, 0.11, 0.12, 1.16, 8)
        g.put([spun(C.gold, [[0, 0], [0.13, 0], [0.14, 0.03], [0.07, 0.07], [0.13, 0.17], [0.09, 0.26], [0.02, 0.33], [0, 0.34]])], x, 1.12, z)
        g.post(C.wood, x, -1.1, z, 0.12, 0.12, 1.1, 6)
      }
    }
  }
  yield
  // The deep yard behind the house: five places, each with its own spirit. It
  // has soups of its own, so it is skipped whenever it lies out of view.
  const deep = { lit: soup(), glow: soup() }
  lit = deep.lit
  glow = deep.glow
  {
    lawn(cemeteryDeep.x0, cemeteryDeep.x1, cemeteryDeep.z0, cemeteryDeep.z1)
    // Paths from the gap behind the house out to each place.
    const hub = { x: cemeteryGateX, z: -66 }
    for (const [from, to] of [[{ x: cemeteryGateX, z: -56 }, hub], [hub, cemeterySpots.pavilion], [hub, cemeterySpots.grove],
      [hub, cemeterySpots.well], [cemeterySpots.pavilion, cemeterySpots.ferry], [cemeterySpots.pavilion, cemeterySpots.bell]] as const) {
      way(from, to)
    }

    // The abandoned pavilion, with two paper effigies against its back wall.
    const hall = pen(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z)
    hall.block(C.stone, 0, 0.04, -1.2, 7.4, 0.14, 4.6, { soft: 0.04 })
    for (const x of [-3.3, -1.3, 1.3, 3.3]) hall.post('#7a2f26', x, 0.1, -0.2, 0.14, 0.16, 2.7, 8)
    hall.block(C.wall2, 0, 1.45, -3.2, 7.2, 2.8, 0.24, { soft: 0.03 })
    arch(hall, 0, 0.1, -3.0, 1.5, 2.4, C.wood, '#171c22')
    roof(hall, 2.9, 8, 4.6, 3, 0.7)
    for (const x of [-2.3, 2.3]) {
      hall.put([limb('#eee6d2', [[0, 0.42, 0, 0.24, 0.05], [0, 0.95, 0, 0.18, 0.05], [0, 1.32, 0, 0.13, 0.04]], { sides: 12 }), pebble('#eee6d2', 0, 1.54, 0, 0.32, 0.36, 0.12), limb(C.red, [[-0.2, 1.08, 0.05, 0.03], [0.2, 1.08, 0.05, 0.03]], { sides: 6 }),
        ...[-1, 1].flatMap((e) => [limb('#eee6d2', [[e * 0.13, 1.24, 0, 0.055, 0.03], [e * 0.32, 0.98, 0, 0.045, 0.025]], { sides: 7 }), pebble('#17181c', e * 0.065, 1.56, 0.055, 0.035, 0.045, 0.02, undefined, 6)])], x, 0, -2.9)
    }

    // The bell tower; the bell itself swings, so the stage hangs it.
    const tower = pen(cemeterySpots.bell.x, cemeterySpots.bell.z)
    tower.block(C.stone, 0, 0.04, 0, 4, 0.14, 3.2, { soft: 0.04 })
    for (const x of [-1.6, 1.6]) for (const z of [-1.2, 1.2]) tower.post('#7a2f26', x, 0.1, z, 0.13, 0.17, 3.1, 8)
    tower.block(C.wood, 0, 3.15, 0, 3.5, 0.18, 0.3, { soft: 0.04 })
    roof(tower, 3.4, 4.6, 3.6, 2, 0.6)

    // The old well under its little roof.
    const well = pen(cemeterySpots.well.x, cemeterySpots.well.z)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2
      for (let k = 0; k < 2; k++) {
        // The upper stones sit over the joints of the lower ones.
        pen(cemeterySpots.well.x + Math.cos(a) * 1.05, cemeterySpots.well.z + Math.sin(a) * 1.05, -a)
          .put([pebble(k ? C.stone2 : C.moss, 0, 0.18 + k * 0.29, 0, 0.42 - (i + k) % 3 * 0.03, 0.37, 0.56, undefined, 10)])
      }
    }
    well.post('#0b161c', 0, 0.02, 0, 0.95, 0.95, 0.06, 14)
    for (const x of [-1.5, 1.5]) well.post(C.wood, x, 0, 0, 0.09, 0.11, 2.4, 6)
    well.block(C.wood, 0, 2.3, 0, 3.2, 0.14, 0.18, { soft: 0.03 })
    roof(well, 2.5, 3.6, 1.8, 2, 0.4)

    // A ring of bamboo round the grove, open toward the path.
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2
      const r = 5 + rnd() * 2.4
      const x = cemeterySpots.grove.x + Math.cos(a) * r
      const z = cemeterySpots.grove.z + Math.sin(a) * r
      if (x < cemeterySpots.grove.x - 3.5 && Math.abs(z - cemeterySpots.grove.z - 2) < 3) continue
      // And open on the near side, where the camera hangs behind the visitor.
      if (z > cemeterySpots.grove.z + 2) continue
      const high = 4 + rnd() * 2.4
      const b = pen(x, z, rnd() * 6)
      b.post(i & 1 ? '#83a05b' : '#6b8a52', 0, 0, 0, 0.06, 0.08, high, 5, (rnd() - 0.5) * 0.1)
      for (let j = 0; j < 5; j++) b.leaf(j & 1 ? C.leaf2 : C.leaf3, 0, high * (0.6 + j * 0.08), 0, j * 2.4 + i, 0.8, 0.15, 0.05, 0.3)
    }

    // The old ferry landing on black water.
    const pier = pen(cemeterySpots.ferry.x, cemeterySpots.ferry.z)
    pier.block(C.water, 0, 0.02, -3.8, 12, 0.1, 4.6, { soft: 0 })
    for (let i = 0; i < 8; i++) pier.block(i % 3 ? '#76503a' : '#654432', 0, 0.1, 0.6 - i * 0.36, 2, 0.1, 0.32, { soft: 0.02 })
    for (const x of [-1, 1]) for (const z of [0.5, -2]) pier.post(C.wood, x, 0, z, 0.1, 0.12, 0.9, 6)

    // Lanterns that stay lit on the way out.
    for (const [x, z] of [[-3, -62], [3, -62], [-9, -72], [9, -73], [17, -86], [-15, -84]] as const) {
      const p = pen(cemeteryGateX + x, z)
      p.post(C.iron, 0, 0, 0, 0.05, 0.07, 1.9, 6)
      lantern(p, silks[Math.abs(x) % 3], 0, 1.6, 0, 0.9)
    }
    yield* dressDeepYard({ pen, roof, arch, lantern, rnd })
  }
  yield
  return { lit: island.lit, glow: island.glow, deep: deep.lit, deepGlow: deep.glow, gate: gate.lit, gateGlow: gate.glow }
}
