// The cemetery island as soft-edged blocks: a tam quan gate, a lotus pond, tiled
// graves, a banyan and the ancestral house, poured into two triangle soups (lit
// and glowing) with a colour per vertex. Pure geometry: no Babylon or DOM.
import { cemeteryColors as C, silks } from './cemeteryColors'
import { dressDeepYard } from './cemeteryDeepScenery'
import {
  cemeteryBamboo, cemeteryBananas, cemeteryDeep, cemeteryDeepDress, cemeterySpots, cemeteryBanyan, cemeteryBridge, cemeteryBridgeRails, cemeteryFences,
  cemeteryFrangipani, cemeteryGate, cemeteryGateX, cemeteryGraves, cemeteryHall, cemeteryLand, cemeteryLanterns,
  cemeteryPalms, cemeteryPond, cemeteryShrine, cemeteryUrn,
} from './walkmap'

// `blocks` holds the world box of every shape drawn, six numbers each (sceneObjects.ts).
export type Soup = { positions: number[]; normals: number[]; colors: number[]; indices: number[]; blocks: number[]; about?: Vec }
type Vec = readonly [number, number, number]


const rgb = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as unknown as Vec

// The gate has soups of its own so it can turn see-through as one thing.
export function buildCemeteryScenery(): { lit: Soup; glow: Soup; gate: Soup; gateGlow: Soup; deep: Soup; deepGlow: Soup } {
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

    // A block with softened edges; `soft` 0 leaves it sharp.
    const block = (hex: string, x: number, y: number, z: number, w: number, h: number, d: number,
      { rz = 0, rx = 0, soft = 0.07, light = false }: { rz?: number; rx?: number; soft?: number; light?: boolean } = {}) => {
      const soup = light ? glow : lit
      const color = rgb(hex)
      const shade = light ? 1 : tint()
      const half = [w / 2, h / 2, d / 2]
      const b = Math.min(soft, Math.min(w, h, d) * 0.3)
      const cz = Math.cos(rz)
      const sz = Math.sin(rz)
      const cx = Math.cos(rx)
      const sx = Math.sin(rx)
      const at = (lx: number, ly: number, lz: number) => {
        const ax = lx * cz - ly * sz
        const ay = lx * sz + ly * cz
        return world(x + ax, y + ay * cx - lz * sx, z + ay * sx + lz * cx)
      }
      const centre = world(x, y, z)
      // Three points per corner: one on each of the faces that meet there.
      const corner = (s: number[], axis: number) => {
        const p = [0, 1, 2].map((k) => s[k] * (half[k] - (k === axis ? 0 : b)))
        return at(p[0], p[1], p[2])
      }
      for (let axis = 0; axis < 3; axis++) {
        const [i, j] = [(axis + 1) % 3, (axis + 2) % 3]
        for (const side of [-1, 1]) {
          face(soup, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => {
            const s = [0, 0, 0]
            s[axis] = side
            s[i] = p
            s[j] = q
            return corner(s, axis)
          }), color, shade, centre)
        }
        if (b <= 0.001) continue
        // The bevel strips running along this axis.
        for (const p of [-1, 1]) {
          for (const q of [-1, 1]) {
            const ends = [-1, 1].map((end) => {
              const s = [0, 0, 0]
              s[axis] = end
              s[i] = p
              s[j] = q
              return [corner(s, i), corner(s, j)]
            })
            face(soup, [ends[0][0], ends[0][1], ends[1][1], ends[1][0]], color, shade, centre)
          }
        }
      }
      if (b > 0.001) {
        for (const a of [-1, 1]) for (const c of [-1, 1]) for (const e of [-1, 1]) {
          face(soup, [0, 1, 2].map((axis) => corner([a, c, e], axis)), color, shade, centre)
        }
      }
    }
    // A tapered prism standing on its base: trunks, posts, cones.
    const post = (hex: string, x: number, y: number, z: number, top: number, bottom: number, high: number, sides = 8, lean = 0, light = false) => {
      const soup = light ? glow : lit
      const color = rgb(hex)
      const shade = light ? 1 : tint()
      const ring = (r: number, up: number) => Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2 + Math.PI / sides
        return world(x - up * lean + Math.cos(a) * r, y + up, z + Math.sin(a) * r)
      })
      const low = ring(bottom, 0)
      const up = ring(top, high)
      const centre = world(x - (high / 2) * lean, y + high / 2, z)
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides
        face(soup, top > 0.001 ? [low[i], low[j], up[j], up[i]] : [low[i], low[j], up[j]], color, shade, centre)
      }
      if (top > 0.001) face(soup, up, color, shade, centre)
    }
    // A thick bar from one point to another: ridges, branches, rails.
    const bar = (hex: string, from: Vec, to: Vec, thick: number) => {
      const color = rgb(hex)
      const shade = tint()
      const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
      const long = Math.hypot(d[0], d[1], d[2])
      const side = Math.hypot(d[0], d[2]) > 1e-4 ? [-d[2] / Math.hypot(d[0], d[2]), 0, d[0] / Math.hypot(d[0], d[2])] : [1, 0, 0]
      const up = [(side[1] * d[2] - side[2] * d[1]) / long, (side[2] * d[0] - side[0] * d[2]) / long, (side[0] * d[1] - side[1] * d[0]) / long]
      const end = (p: Vec) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => world(
        p[0] + (side[0] * a + up[0] * b) * thick / 2, p[1] + (side[1] * a + up[1] * b) * thick / 2, p[2] + (side[2] * a + up[2] * b) * thick / 2))
      const a = end(from)
      const b = end(to)
      const centre = world((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2)
      for (let i = 0; i < 4; i++) face(lit, [a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]], color, shade, centre)
      face(lit, a, color, shade, centre)
      face(lit, b, color, shade, centre)
    }
    // A long pointed leaf, seen from both sides.
    const leaf = (hex: string, x: number, y: number, z: number, angle: number, long: number, wide: number, rise: number, droop: number) => {
      const color = rgb(hex)
      const shade = tint()
      const point = (k: number, across: number): Vec => {
        const reach = long * k
        const h = y + rise * k - droop * k * k
        return world(x + Math.cos(angle) * reach - Math.sin(angle) * across, h, z + Math.sin(angle) * reach + Math.cos(angle) * across)
      }
      const shape = [point(0, 0), point(0.45, wide / 2), point(1, 0), point(0.45, -wide / 2)]
      face(lit, shape, color, shade, world(x, y - 50, z))
      face(lit, shape, color, shade * 0.8, world(x, y + 50, z))
    }
    return { world, face, block, post, bar, leaf }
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
    const slope = (span: number, at: (u: number, t: number) => Vec) => {
      const cols = Math.max(4, Math.round(span / 0.45))
      const rows = 5
      const inside = p.world(0, y - 4, 0)
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const [u0, u1, t0, t1] = [(i / cols) * 2 - 1, ((i + 1) / cols) * 2 - 1, j / rows, (j + 1) / rows]
          p.face(lit, [at(u0, t0), at(u1, t0), at(u1, t1), at(u0, t1)], tile, (i % 2 ? 1.08 : 0.86) * (j % 2 ? 1 : 0.94), inside)
        }
      }
    }
    for (const e of [-1, 1]) {
      slope(w, (u, t) => p.world(u * hw(t), height(u, t), e * hd(t)))
      slope(d, (u, t) => p.world(e * hw(t), height(u, t), u * hd(t)))
    }
    p.block(C.ridge, 0, y - 0.04, 0, w - 0.5, 0.16, d - 0.5, { soft: 0 })
    for (const q of [-1, 1]) {
      for (const e of [-1, 1]) {
        const line: Vec[] = [1, 0.66, 0.33, 0].map((t) => [q * hw(t), height(1, t) + 0.09, e * hd(t)] as Vec)
        const end = line[3]
        line.push([end[0] + q * 0.25, end[1] + 0.16, end[2] + e * 0.2], [end[0] + q * 0.36, end[1] + 0.46, end[2] + e * 0.28])
        for (let i = 0; i < line.length - 1; i++) p.bar(C.ridge, line[i], line[i + 1], 0.18)
        p.block(C.gold, line[5][0], line[5][1], line[5][2], 0.2, 0.2, 0.2)
      }
    }
    const h = top / 2
    const ridge: Vec[] = [[-h - 0.3, high + 0.6, 0], [-h - 0.1, high + 0.16, 0], [-h * 0.5, high + 0.05, 0], [h * 0.5, high + 0.05, 0], [h + 0.1, high + 0.16, 0], [h + 0.3, high + 0.6, 0]]
      .map(([x, yy, z]) => [x, y + yy, z] as Vec)
    for (let i = 0; i < ridge.length - 1; i++) p.bar(C.ridge, ridge[i], ridge[i + 1], 0.28)
    p.block(C.gold, 0, y + high + 0.38, 0, 0.36, 0.36, 0.3)
    p.post(C.gold, 0, y + high + 0.55, 0, 0, 0.09, 0.34, 4)
  }

  // A round-headed opening drawn on a wall face at depth z.
  const arch = (p: Pen, x: number, y: number, z: number, w: number, h: number, frame: string, fill: string | undefined, light = false) => {
    const r = w / 2
    const spring = y + h - r
    for (const side of [-1, 1]) p.block(frame, x + side * (r + 0.08), (y + spring) / 2, z, 0.18, spring - y, 0.16, { soft: 0.03 })
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI
      p.block(frame, x - Math.cos(a) * (r + 0.08), spring + Math.sin(a) * (r + 0.08), z, 0.18, (Math.PI * (r + 0.08)) / 6 + 0.06, 0.16, { rz: -a, soft: 0.03 })
    }
    if (!fill) return
    p.block(fill, x, (y + spring) / 2, z - 0.04, w, spring - y, 0.04, { soft: 0, light })
    const dome: Vec[] = Array.from({ length: 9 }, (_, i) => p.world(x - Math.cos((i / 8) * Math.PI) * r, spring + Math.sin((i / 8) * Math.PI) * r, z - 0.02))
    p.face(light ? glow : lit, dome, rgb(fill), 1, p.world(x, spring, z - 1))
  }

  const lantern = (p: Pen, hex: string, x: number, y: number, z: number, s = 1) => {
    p.block(C.iron, x, y + 0.42 * s, z, 0.03, 0.4 * s, 0.03, { soft: 0 })
    p.block(C.wood, x, y + 0.25 * s, z, 0.24 * s, 0.07 * s, 0.24 * s, { soft: 0.02 })
    p.block(hex, x, y, z, 0.54 * s, 0.44 * s, 0.54 * s, { soft: 0.14 * s, light: true })
    p.block(C.wood, x, y - 0.25 * s, z, 0.22 * s, 0.07 * s, 0.22 * s, { soft: 0.02 })
    p.post(C.gold, x, y - 0.55 * s, z, 0.06 * s, 0, 0.27 * s, 4)
  }

  // Ground: a lawn slab, paved walks and the tiled court before the house.
  {
    const g = pen(0, 0, 0, 1, 0.03)
    const w = cemeteryLand.x1 - cemeteryLand.x0
    const d = cemeteryLand.z1 - cemeteryLand.z0
    const [mx, mz] = [(cemeteryLand.x0 + cemeteryLand.x1) / 2, (cemeteryLand.z0 + cemeteryLand.z1) / 2]
    g.block(C.lawn2, mx, -0.3, mz, w + 0.8, 0.56, d + 0.8, { soft: 0.2 })
    for (let ix = 0; ix < 24; ix++) {
      for (let iz = 0; iz < 14; iz++) {
        g.block((ix * 5 + iz * 11) % 3 ? C.lawn : C.lawn2, cemeteryLand.x0 + (ix + 0.5) * (w / 24), -0.04 + rnd() * 0.012, cemeteryLand.z0 + (iz + 0.5) * (d / 14), w / 24, 0.08, d / 14, { soft: 0 })
      }
    }
    const paver = (x: number, z: number, long: number, wide: number, yaw: number, i: number) =>
      pen(x, z, yaw, 1, 0.03).block(i % 3 ? C.paver : C.paver2, 0, 0.02, 0, long, 0.08, wide, { soft: 0.03 })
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
        g.block(even ? '#c6b793' : '#8b9d95', tx, 0.03, tz, 0.98, 0.08, 0.98, { soft: 0 })
        g.block(even ? '#a46b56' : '#c6b793', tx, 0.076, tz, 0.62, 0.012, 0.62, { soft: 0 })
        g.block(even ? '#c6ad7c' : '#64857e', tx, 0.086, tz, 0.34, 0.012, 0.34, { soft: 0 })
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
      if (i % 9 === 0) b.block(C.flower, 0.24, 0.06, 0.1, 0.16, 0.08, 0.16, { soft: 0.02 })
    }
  }

  // The lotus pond: still water, a stone kerb, pads, blooms and floating lamps.
  {
    const g = pen(cemeteryPond.x, cemeteryPond.z)
    const disc: Vec[] = Array.from({ length: 40 }, (_, i) => g.world(Math.cos((i / 40) * Math.PI * 2) * cemeteryPond.rx, 0.06, Math.sin((i / 40) * Math.PI * 2) * cemeteryPond.rz))
    g.face(lit, disc, rgb(C.water), 1, g.world(0, -5, 0))
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      pen(cemeteryPond.x + Math.cos(a) * cemeteryPond.rx, cemeteryPond.z + Math.sin(a) * cemeteryPond.rz, Math.atan2(-Math.cos(a) * cemeteryPond.rz, -Math.sin(a) * cemeteryPond.rx))
        .block(i % 3 ? C.stone : C.stone2, 0, 0.16, 0, 0.9, 0.36, 0.56, { soft: 0.1 })
    }
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4
      const r = 0.16 + 0.7 * Math.sqrt(rnd())
      const b = pen(cemeteryPond.x + Math.cos(a) * cemeteryPond.rx * r, cemeteryPond.z + Math.sin(a) * cemeteryPond.rz * r, rnd() * 6, 0.8 + rnd() * 0.5)
      b.post(i & 1 ? '#538760' : '#6e9f6d', 0, 0.075 + i * 0.0006, 0, 0.52, 0.52, 0.02, 7)
      if (i % 3 === 0) {
        for (let k = 0; k < 6; k++) b.leaf(i % 2 ? C.petal : C.petal2, 0.05, 0.12, 0, k * 1.05, 0.36, 0.18, 0.34, 0.1)
        b.block(C.gold, 0.05, 0.24, 0, 0.14, 0.14, 0.14, { soft: 0.03 })
      } else if (i % 7 === 1) {
        for (let k = 0; k < 5; k++) b.leaf('#a5543f', 0.05, 0.1, 0, k * 1.26, 0.34, 0.2, 0.12, 0.02)
        b.block(silks[i % 3], 0.05, 0.24, 0, 0.24, 0.24, 0.24, { soft: 0.06, light: true })
      }
    }
  }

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
        p.block(C.trim, x, 4.3, z, 0.5, 0.16, 0.4)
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
      for (const x of [-0.64, 0, 0.64]) p.block(C.gold, x, 4.78, z * 1.09, 0.32, 0.34, 0.04, { soft: 0.02 })
      for (const [x, y, c] of [[-0.8, 3.15, 0], [0.8, 3.15, 2], [-3.32, 2.55, 1], [3.32, 2.55, 1]] as const) lantern(p, silks[c], x, y, z * 0.7, 1.1)
    }
    roof(p, 5.3, 12.4, 3.6, 4, 0.7)
    p.block(C.wall, 0, 7.2, 0, 4.6, 1.4, 1.4)
    arch(p, 0, 6.6, 0.74, 0.8, 1.1, C.trim, C.glow, true)
    for (const x of [-1.5, 1.5]) {
      p.block(C.trim, x, 7.15, 0.7, 0.9, 0.96, 0.08, { soft: 0.02 })
      p.block(C.door, x, 7.15, 0.75, 0.7, 0.78, 0.08, { soft: 0.02 })
    }
    roof(p, 8, 6.4, 3, 4, 0.6)
    for (const q of [-1, 1]) {
      const s = pen(cemeteryGateX + q * 6.2, cemeteryGate.z + 1.5)
      s.block(C.stone, 0, 0.3, 0, 1, 0.6, 1.1)
      s.block(C.stone2, 0, 0.66, 0, 1.12, 0.12, 1.22)
      s.block(C.stone2, 0, 1.05, -0.12, 0.6, 0.72, 0.68, { soft: 0.14 })
      for (const e of [-1, 1]) {
        s.block(C.stone2, e * 0.18, 0.95, 0.32, 0.18, 0.48, 0.2)
        s.block(C.stone, e * 0.22, 1.9, 0.1, 0.16, 0.2, 0.1)
        s.block(C.iron, e * 0.12, 1.68, 0.45, 0.07, 0.09, 0.04, { soft: 0 })
      }
      s.block(C.stone, 0, 1.62, 0.02, 0.7, 0.66, 0.52, { soft: 0.16 })
      s.block(C.stone2, 0, 1.6, 0.22, 0.52, 0.48, 0.44, { soft: 0.12 })
      s.block(C.stone, 0, 1.5, 0.48, 0.26, 0.18, 0.14)
    }
  }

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
      for (const q of [-1, 1]) {
        p.block(C.door, x + q * 0.3, 1.45, 1.8, 0.57, 2.05, 0.09, { soft: 0.02 })
        for (let k = 0; k < 6; k++) p.block(C.door2, x + q * 0.3, 0.7 + k * 0.3, 1.86, 0.4, 0.14, 0.05, { soft: 0 })
      }
    }
    arch(p, 0, 0.4, 1.8, 1.7, 3.3, C.trim, C.glow, true)
    p.block(C.red, 0, 1.3, 1.82, 0.95, 1.5, 0.12, { soft: 0.02 })
    p.block(C.gold, 0, 2.45, 1.84, 0.62, 0.62, 0.1)
    for (const q of [-1, 1]) p.block(C.door, q * 1.12, 1.7, 1.98, 0.5, 2.5, 0.09, { soft: 0.02 })
    // Veranda: columns and round arches.
    for (let i = 0; i < 8; i++) {
      const x = -7 + i * 2
      p.post(C.trim, x, 0.62, 3.36, 0.13, 0.16, 2.8, 8)
      p.block(C.stone2, x, 0.62, 3.34, 0.46, 0.44, 0.46)
      p.block(C.trim, x, 3.44, 3.34, 0.46, 0.14, 0.46)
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
    for (const x of [-3.3, -1.8, 1.8, 3.3]) {
      p.block(C.trim, x, 6.2, 1.12, 0.98, 1.16, 0.06, { soft: 0.02 })
      p.block(C.door, x, 6.2, 1.16, 0.8, 0.98, 0.07, { soft: 0.02 })
      for (let k = 0; k < 4; k++) p.block(C.door2, x, 5.89 + k * 0.21, 1.21, 0.62, 0.1, 0.04, { soft: 0 })
    }
    p.block(C.trim, 0, 6.25, 1.14, 1.6, 1.6, 0.08, { rz: Math.PI / 4 })
    p.block(C.glow, 0, 6.25, 1.2, 1.1, 1.1, 0.06, { rz: Math.PI / 4, soft: 0.02, light: true })
    for (const a of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) p.block(C.wood, 0, 6.25, 1.25, 0.07, 1.3, 0.04, { rz: a, soft: 0 })
    roof(p, 7.1, 11.2, 5.2, 6, 0.8)
    const u = pen((cemeteryUrn.x0 + cemeteryUrn.x1) / 2, (cemeteryUrn.z0 + cemeteryUrn.z1) / 2)
    for (const q of [-1, 1]) u.block('#86663f', q * 0.5, 0.18, 0, 0.34, 0.36, 0.7)
    u.block('#86663f', 0, 0.46, 0, 1.4, 0.36, 0.9)
    u.block('#9d784c', 0, 0.78, 0, 1.2, 0.34, 0.76)
    u.block(C.gold, 0, 0.99, 0, 1.42, 0.1, 0.98, { soft: 0.02 })
    u.block('#7a9a93', 0, 1.18, 0, 0.5, 0.34, 0.5, { soft: 0.1 })
    for (const x of [-0.12, 0, 0.12]) {
      u.block('#a03a30', x, 1.52, x * 0.5, 0.03, 0.5, 0.03, { rz: -x, soft: 0 })
      u.block('#ff7a3c', x * 1.4, 1.78, x * 0.5, 0.06, 0.06, 0.06, { soft: 0, light: true })
    }
    for (const x of [-0.52, 0.52]) {
      u.block(C.red, x, 1.22, 0, 0.1, 0.36, 0.1, { soft: 0.02 })
      u.block('#ffcf70', x, 1.49, 0, 0.1, 0.18, 0.1, { soft: 0.03, light: true })
    }
  }

  // Graves: a tiled headstone in a low horseshoe wall, a mosaic mound, incense.
  ;[...cemeteryGraves, ...cemeteryDeepDress.graves].forEach(({ x, z }, k) => {
    const b = pen(x, z, 0, 0.92)
    const mosaic = ['#669892', '#bd9253', '#9a6879'][k % 3]
    const wall = k & 1 ? C.wall2 : C.stone
    b.block(C.moss, 0, 0.05, 0.1, 2.5, 0.12, 3.1, { soft: 0.03 })
    b.block(wall, 0, 0.4, -1.25, 2.3, 0.74, 0.26)
    for (const q of [-1, 1]) {
      b.block(wall, q * 1.08, 0.3, 0.05, 0.26, 0.52, 2.6)
      b.block(C.stone2, q * 1.08, 0.4, 1.36, 0.36, 0.66, 0.36)
      b.block(C.stone2, q * 1.08, 0.82, 1.36, 0.3, 0.2, 0.3)
    }
    b.block(C.stone2, 0, 0.2, 0.15, 1.3, 0.24, 1.95)
    b.block(mosaic, 0, 0.42, 0.15, 1.1, 0.4, 1.76, { soft: 0.12 })
    for (let i = 0; i < 6; i++) b.block(i & 1 ? C.trim : '#e9dec0', (i & 1 ? 0.22 : -0.22), 0.63, -0.4 + i * 0.22, 0.14, 0.02, 0.14, { soft: 0 })
    b.block(C.stone2, 0, 1.05, -1.1, 1, 1.3, 0.26, { soft: 0.1 })
    b.block(C.red, 0, 1.08, -0.95, 0.52, 0.92, 0.04, { soft: 0 })
    for (let i = 0; i < 3; i++) b.block(C.gold, 0, 0.82 + i * 0.26, -0.92, 0.18, 0.15, 0.02, { soft: 0 })
    for (const e of [-1, 1]) b.block(C.tile, 0, 1.84, -1.1 + e * 0.2, 1.56, 0.12, 0.5, { rx: e * 0.45, soft: 0.03 })
    b.block(C.ridge, 0, 1.98, -1.1, 1.66, 0.14, 0.14, { soft: 0.04 })
    for (const q of [-1, 1]) b.block(C.gold, q * 0.82, 2.06, -1.1, 0.14, 0.16, 0.14, { soft: 0.03 })
    b.block('#7a9a93', 0, 0.24, 1.28, 0.4, 0.32, 0.4, { soft: 0.1 })
    if (k % 2 === 0) {
      b.block('#a03a30', 0.04, 0.54, 1.28, 0.025, 0.4, 0.025, { soft: 0 })
      b.block('#ff7a3c', 0.04, 0.76, 1.28, 0.055, 0.055, 0.055, { soft: 0, light: true })
    }
    for (const q of [-1, 1]) b.block(q > 0 ? '#e8cf95' : '#e8b0a8', q * 0.5, 0.2, 1.42, 0.2, 0.16, 0.2, { soft: 0.05 })
  })

  // The banyan: a fluted trunk, hanging roots, a red sash, and its shrine.
  {
    const b = pen(cemeteryBanyan.x, cemeteryBanyan.z, 0.2, 1.15)
    for (const [x, z, w, h, lean] of [[0, 0, 1.7, 4.6, 0], [-0.7, 0.4, 0.9, 4.4, 0.1], [0.75, 0.35, 1, 4.5, -0.1], [0.3, -0.7, 1, 4.4, -0.05], [-0.45, -0.6, 0.8, 4.2, 0.08]] as const) {
      b.post(C.bark, x, 0, z, w * 0.36, w * 0.56, h, 7, lean)
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      b.bar(C.bark, [Math.cos(a) * 0.7, 0.5, Math.sin(a) * 0.7], [Math.cos(a) * 2.3, 0.04, Math.sin(a) * 2.3], 0.42)
    }
    b.block(C.red, 0, 1.75, 0, 2.5, 0.3, 2.4, { soft: 0.06 })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3
      b.bar(C.bark, [Math.cos(a) * 0.5, 3.6, Math.sin(a) * 0.5], [Math.cos(a) * 2.7, 5.2, Math.sin(a) * 2.7], 0.34)
    }
    for (let i = 0; i < 42; i++) {
      const a = i * 2.4
      const q = 0.4 + Math.sqrt(i) * 0.64
      const h = 5.2 + Math.max(0, 2.1 - q * 0.5) + (i % 3) * 0.16
      b.block([C.leaf, C.leaf2, C.leaf, C.leaf3][i % 4], Math.cos(a) * q, h, Math.sin(a) * q, 2.2, 1.1, 2.2, { rz: Math.sin(i) * 0.1, soft: 0.28 })
      if (i > 10 && i % 2) b.block('#77664f', Math.cos(a) * q * 0.9, 3.7 - (i % 5) * 0.22, Math.sin(a) * q * 0.9, 0.06, 2.4 + (i % 5) * 0.5, 0.06, { soft: 0 })
    }
    for (const [x, z, c] of [[-2.2, 1.6, 0], [1.8, 2.2, 1], [2.9, -0.2, 2], [-2.9, -0.6, 1]] as const) lantern(b, silks[c], x, 3.2, z, 1.05)
    const s = pen(cemeteryShrine.x, cemeteryShrine.z, 0.5, 0.9)
    s.post(C.stone, 0, 0, 0, 0.18, 0.22, 1, 8)
    s.block(C.stone2, 0, 1.04, 0, 1.3, 0.12, 1.1)
    s.block(C.wall, 0, 1.45, 0, 1, 0.72, 0.8)
    arch(s, 0, 1.12, 0.42, 0.48, 0.58, C.trim, C.glow, true)
    roof(s, 1.86, 1.7, 1.5, 2, 0.3)
  }

  // Areca palms, frangipani, bamboo and bananas.
  ;[...cemeteryPalms, ...cemeteryDeepDress.palms].forEach(({ x, z }, k) => {
    const b = pen(x, z, k * 1.7)
    b.post('#9aa08f', 0, 0, 0, 0.15, 0.23, 6.2, 7)
    for (let i = 1; i < 11; i++) b.post('#828775', 0, i * 0.55, 0, 0.225 - i * 0.007, 0.228 - i * 0.007, 0.05, 7)
    b.block(C.leaf3, 0, 6.55, 0, 0.32, 0.9, 0.32, { soft: 0.1 })
    for (let i = 0; i < 9; i++) {
      for (let j = 1; j <= 4; j++) {
        const a = (i / 9) * Math.PI * 2
        b.leaf(i % 2 ? C.leaf2 : C.leaf3, Math.cos(a) * j * 0.42, 6.8 + [0.35, 0.5, 0.42, 0.14][j - 1] - 0.2, Math.sin(a) * j * 0.42, a + (j % 2 ? 0.7 : -0.7), 0.8, 0.26, 0.02, 0.22)
      }
      b.bar(C.leaf, [0, 6.8, 0], [Math.cos((i / 9) * Math.PI * 2) * 1.9, 6.95, Math.sin((i / 9) * Math.PI * 2) * 1.9], 0.07)
    }
    for (let i = 0; i < 6; i++) b.block(C.gold, Math.cos(i) * 0.24, 6.1 - (i % 3) * 0.13, Math.sin(i) * 0.24, 0.17, 0.2, 0.17, { soft: 0.05 })
  })
  ;[...cemeteryFrangipani, ...cemeteryDeepDress.frangipani].forEach(({ x, z }, k) => {
    const b = pen(x, z, k * 2.1, 1.05)
    b.post('#a09683', 0, 0, 0, 0.18, 0.28, 1.9, 7)
    for (const [dx, dy, dz] of [[-1.1, 3.2, 0.2], [1.2, 3.3, -0.2], [0.1, 3.6, 0.9], [0.2, 3.5, -1]] as const) b.bar('#a09683', [0, 1.8, 0], [dx, dy, dz], 0.26)
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4
      const q = 0.35 + Math.sqrt(i) * 0.48
      const [fx, fy, fz] = [Math.cos(a) * q, 3.95 - q * q * 0.2, Math.sin(a) * q]
      b.block(i % 2 ? C.leaf : C.leaf2, fx, fy - 0.14, fz, 1, 0.55, 1, { soft: 0.18 })
      for (let j = 0; j < 2; j++) {
        const c = j * 2.6 + i
        b.block(C.flower, fx + Math.cos(c) * 0.26, fy + 0.18, fz + Math.sin(c) * 0.26, 0.26, 0.08, 0.26, { soft: 0.02 })
        b.block('#f0c25a', fx + Math.cos(c) * 0.26, fy + 0.23, fz + Math.sin(c) * 0.26, 0.09, 0.03, 0.09, { soft: 0 })
      }
    }
  })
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
  ;[...cemeteryBananas, ...cemeteryDeepDress.bananas].forEach(({ x, z }, k) => {
    const b = pen(x, z, k * 1.3)
    b.post('#97a666', 0, 0, 0, 0.18, 0.26, 2.4, 7)
    for (let i = 0; i < 8; i++) b.leaf(i % 2 ? C.leaf2 : C.leaf3, 0, 2.3, 0, i * 2.4, 2.1, 0.66, 1.9 - (i % 3) * 0.4, 2.2)
  })

  // Lanterns on bent iron posts.
  cemeteryLanterns.forEach(({ x, z, side }, k) => {
    const b = pen(x, z, side > 0 ? 0 : Math.PI)
    b.post(C.stone, 0, 0, 0, 0.24, 0.3, 0.22, 8)
    b.post(C.iron, 0, 0.2, 0, 0.05, 0.07, 2.2, 6)
    b.bar(C.iron, [0, 2.36, 0], [0.2, 2.66, 0], 0.09)
    b.bar(C.iron, [0.2, 2.66, 0], [0.56, 2.6, 0], 0.09)
    b.block(C.gold, 0, 2.42, 0, 0.14, 0.14, 0.14)
    lantern(b, silks[(k >> 1) % 3], 0.58, 2.02, 0, 1.15)
  })

  // The low wall: ochre plaster, a tiled cap and capped piers.
  for (const f of cemeteryFences) {
    const alongX = f.x1 - f.x0 >= f.z1 - f.z0
    const long = alongX ? f.x1 - f.x0 : f.z1 - f.z0
    const p = pen((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, alongX ? 0 : Math.PI / 2)
    p.block(C.moss, 0, 0.1, 0, long, 0.24, 0.6, { soft: 0.04 })
    p.block(C.wall, 0, 0.62, 0, long, 0.9, 0.34, { soft: 0.02 })
    p.block(C.trim, 0, 1.06, 0, long, 0.1, 0.44, { soft: 0.02 })
    p.block(C.tile, 0, 1.19, 0, long, 0.16, 0.56, { soft: 0.06 })
    p.block(C.ridge, 0, 1.3, 0, long, 0.1, 0.2, { soft: 0.03 })
    const piers = Math.max(1, Math.round(long / 5))
    for (let i = 0; i <= piers; i++) {
      const x = -long / 2 + (long * i) / piers
      p.block(C.wall2, x, 0.78, 0, 0.62, 1.55, 0.62)
      p.block(C.trim, x, 1.6, 0, 0.82, 0.14, 0.82)
      p.block(C.stone2, x, 1.86, 0, 0.4, 0.4, 0.4, { soft: 0.12 })
    }
  }

  // The footbridge: planks, red rails and gold-knobbed posts.
  {
    const g = pen(cemeteryGateX, 0)
    const [z0, z1] = [cemeteryBridge.z0, cemeteryBridge.z1]
    const n = Math.round((z1 - z0) / 0.45)
    for (let i = 0; i < n; i++) g.block(i % 3 ? '#76503a' : '#654432', 0, -0.01, z0 + ((i + 0.5) * (z1 - z0)) / n, cemeteryBridge.x1 - cemeteryBridge.x0, 0.12, 0.42, { soft: 0.03 })
    for (const rail of cemeteryBridgeRails) {
      const x = (rail.x0 + rail.x1) / 2 - cemeteryGateX
      for (const y of [0.56, 0.98]) g.block('#ad3f2e', x, y, (z0 + z1) / 2, y > 0.6 ? 0.16 : 0.1, y > 0.6 ? 0.14 : 0.1, z1 - z0, { soft: 0.04 })
      for (let i = 0; i <= 4; i++) {
        const z = z0 + ((z1 - z0) * i) / 4
        g.block(C.red, x, 0.56, z, 0.22, 1.16, 0.22)
        g.block(C.gold, x, 1.24, z, 0.26, 0.2, 0.26)
        g.post(C.wood, x, -1.1, z, 0.12, 0.12, 1.1, 6)
      }
    }
  }
  // The deep yard behind the house: five places, each with its own spirit. It
  // has soups of its own, so it is skipped whenever it lies out of view.
  const deep = { lit: soup(), glow: soup() }
  lit = deep.lit
  glow = deep.glow
  {
    const g = pen(0, 0, 0, 1, 0.03)
    const w = cemeteryDeep.x1 - cemeteryDeep.x0
    const d = cemeteryDeep.z1 - cemeteryDeep.z0
    g.block(C.lawn2, cemeteryGateX, -0.3, (cemeteryDeep.z0 + cemeteryDeep.z1) / 2, w + 0.8, 0.56, d + 0.8, { soft: 0.2 })
    for (let ix = 0; ix < 24; ix++) {
      for (let iz = 0; iz < 14; iz++) {
        g.block((ix * 3 + iz * 7) % 3 ? C.lawn : C.lawn2, cemeteryDeep.x0 + (ix + 0.5) * (w / 24), -0.04 + rnd() * 0.012, cemeteryDeep.z0 + (iz + 0.5) * (d / 14), w / 24, 0.08, d / 14, { soft: 0 })
      }
    }
    // Paths from the gap behind the house out to each place.
    const hub = { x: cemeteryGateX, z: -66 }
    for (const [from, to] of [[{ x: cemeteryGateX, z: -56 }, hub], [hub, cemeterySpots.pavilion], [hub, cemeterySpots.grove],
      [hub, cemeterySpots.well], [cemeterySpots.pavilion, cemeterySpots.ferry], [cemeterySpots.pavilion, cemeterySpots.bell]] as const) {
      const steps = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.8)
      for (let i = 0; i <= steps; i++) {
        const k = i / steps
        pen(from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k, rnd() * 0.4, 1, 0.03)
          .block(i % 3 ? C.paver : C.paver2, 0, 0.02, 0, 1.1, 0.08, 0.66, { soft: 0.04 })
      }
    }

    // The abandoned pavilion, with two paper effigies against its back wall.
    const hall = pen(cemeterySpots.pavilion.x, cemeterySpots.pavilion.z)
    hall.block(C.stone, 0, 0.04, -1.2, 7.4, 0.14, 4.6, { soft: 0.04 })
    for (const x of [-3.3, -1.3, 1.3, 3.3]) hall.post('#7a2f26', x, 0.1, -0.2, 0.14, 0.16, 2.7, 8)
    hall.block(C.wall2, 0, 1.45, -3.2, 7.2, 2.8, 0.24, { soft: 0.03 })
    hall.block('#171c22', 0, 1.2, -3.05, 1.6, 2.2, 0.08, { soft: 0 })
    roof(hall, 2.9, 8, 4.6, 3, 0.7)
    for (const x of [-2.3, 2.3]) {
      hall.block('#eee6d2', x, 0.9, -2.9, 0.4, 0.9, 0.08, { soft: 0.01 })
      hall.block('#eee6d2', x, 1.55, -2.9, 0.32, 0.34, 0.08, { soft: 0.01 })
      hall.block(C.red, x, 1.15, -2.84, 0.44, 0.1, 0.03, { soft: 0 })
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
        pen(cemeterySpots.well.x + Math.cos(a) * 1.05, cemeterySpots.well.z + Math.sin(a) * 1.05, -a)
          .block(k ? C.stone2 : C.moss, 0, 0.18 + k * 0.3, 0, 0.36, 0.32, 0.5, { soft: 0.07 })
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
    dressDeepYard({ pen, roof, arch, lantern, rnd })
  }
  return { lit: island.lit, glow: island.glow, deep: deep.lit, deepGlow: deep.glow, gate: gate.lit, gateGlow: gate.glow }
}
