// What fills the deep yard between its five places: the burner court, the
// kapok, the stupa garden, the moon gate, the things left in and round each
// place, and the litter on the grass. Drawn with the island's own pens.
import { cemeteryColors as C, silks } from './cemeteryColors'
import { cemeteryDeep, cemeteryDeepDress as at, cemeteryDeepSolids, cemeteryGateX, cemeteryGroveLamps, cemeterySpots, type Point } from './walkmap'

type Vec = readonly [number, number, number]
type Look = { rz?: number; rx?: number; soft?: number; light?: boolean }
type Pen = {
  block: (hex: string, x: number, y: number, z: number, w: number, h: number, d: number, look?: Look) => void
  post: (hex: string, x: number, y: number, z: number, top: number, bottom: number, high: number, sides?: number, lean?: number, light?: boolean) => void
  bar: (hex: string, from: Vec, to: Vec, thick: number) => void
  leaf: (hex: string, x: number, y: number, z: number, angle: number, long: number, wide: number, rise: number, droop: number) => void
}
type Brush<P extends Pen> = {
  pen: (x: number, z: number, yaw?: number, scale?: number, y?: number) => P
  roof: (p: P, y: number, w: number, d: number, courses: number, sweep: number) => void
  arch: (p: P, x: number, y: number, z: number, w: number, h: number, frame: string, fill: string | undefined, light?: boolean) => void
  lantern: (p: P, hex: string, x: number, y: number, z: number, s?: number) => void
  rnd: () => number
}

const ember = '#ff7a3c'
const paper = '#eee6d2'
const pillar = '#7a2f26'
const bronze = '#7d6a45'
const flat = { soft: 0 } as const
const lit = { soft: 0, light: true } as const

export function dressDeepYard<P extends Pen>({ pen, roof, arch, lantern, rnd }: Brush<P>) {
  const { ferry, bell, pavilion, grove, well } = cemeterySpots

  const incense = (p: Pen, x: number, y: number, z: number, n = 3) => {
    for (let i = 0; i < n; i++) {
      const dx = (i - (n - 1) / 2) * 0.09
      p.block('#a03a30', x + dx, y + 0.22, z, 0.025, 0.44, 0.025, flat)
      p.block(ember, x + dx, y + 0.46, z, 0.05, 0.05, 0.05, lit)
    }
  }
  const candle = (p: Pen, x: number, y: number, z: number, high = 0.24) => {
    p.block(C.red, x, y + high / 2, z, 0.1, high, 0.1, flat)
    p.block('#ffcf70', x, y + high + 0.08, z, 0.08, 0.15, 0.08, lit)
  }
  // A glazed jar with a dark mouth.
  const jar = (x: number, z: number, s: number, hex = '#7c4a36') => {
    const p = pen(x, z, rnd() * 6, s)
    p.post(hex, 0, 0, 0, 0.34, 0.22, 0.34, 9)
    p.post(hex, 0, 0.34, 0, 0.2, 0.34, 0.3, 9)
    p.post(C.wood, 0, 0.64, 0, 0.24, 0.24, 0.07, 9)
  }
  const stone = (x: number, z: number, s: number) => {
    const p = pen(x, z, rnd() * 6, s)
    p.block(rnd() < 0.5 ? C.stone : '#7f8a83', 0, 0.16, 0, 0.8, 0.42, 0.6, { soft: 0.13, rz: rnd() * 0.3 - 0.15 })
    p.block(C.moss, 0.05, 0.36, 0, 0.5, 0.08, 0.4, { soft: 0.03 })
  }
  // A squat stone lantern with a lit window on every side.
  const stoneLantern = (x: number, z: number, s = 1) => {
    const p = pen(x, z, 0, s)
    p.block(C.stone, 0, 0.1, 0, 0.6, 0.2, 0.6)
    p.post(C.stone2, 0, 0.2, 0, 0.11, 0.15, 0.7, 6)
    p.block(C.stone, 0, 0.95, 0, 0.52, 0.12, 0.52, { soft: 0.03 })
    p.block('#ffb558', 0, 1.15, 0, 0.3, 0.28, 0.3, lit)
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.block(C.stone2, a * 0.17, 1.15, b * 0.17, 0.07, 0.3, 0.07, flat)
    p.post(C.stone, 0, 1.3, 0, 0.08, 0.48, 0.26, 4)
    p.block(C.stone2, 0, 1.62, 0, 0.14, 0.14, 0.14, { soft: 0.04 })
  }
  // A tall cloth banner hung from a bent pole.
  const banner = (x: number, z: number, hex: string, side: 1 | -1) => {
    const p = pen(x, z)
    p.post(C.stone, 0, 0, 0, 0.2, 0.26, 0.2, 7)
    p.post('#83a05b', 0, 0.1, 0, 0.035, 0.07, 5.2, 6)
    p.bar('#83a05b', [0, 5.2, 0], [side * 0.8, 5.45, 0], 0.05)
    for (let i = 0; i < 6; i++) p.block(i % 3 === 2 ? C.gold : hex, side * 0.55, 4.95 - i * 0.52, 0.02 * i, 0.5 - i * 0.015, 0.5, 0.025, { soft: 0, rx: i * 0.02 })
    for (const q of [-1, 0, 1]) p.block(C.gold, side * 0.55 + q * 0.15, 1.95, 0.1, 0.05, 0.3, 0.02, flat)
  }

  // The way in: two brush-topped pillars where the back wall opens.
  for (const q of [-1, 1]) {
    const p = pen(cemeteryGateX + q * 4, cemeteryDeep.z1)
    p.block(C.stone, 0, 0.22, 0, 1.2, 0.44, 1.2)
    p.block(C.wall, 0, 1.9, 0, 0.8, 3, 0.8)
    for (const z of [-0.41, 0.41]) p.block(C.red, 0, 1.9, z, 0.42, 2.2, 0.03, flat)
    p.block(C.trim, 0, 3.46, 0, 1.12, 0.18, 1.12, { soft: 0.03 })
    p.block(C.wall2, 0, 3.78, 0, 0.6, 0.46, 0.6)
    p.block(C.trim, 0, 4.06, 0, 0.86, 0.14, 0.86, { soft: 0.03 })
    p.post(C.stone2, 0, 4.12, 0, 0.3, 0.16, 0.3, 8)
    p.post(C.stone2, 0, 4.42, 0, 0, 0.3, 0.62, 8)
    lantern(p, silks[0], -q * 0.75, 2.7, 0.3, 0.9)
  }

  // The burner court, where the ways part.
  {
    const p = pen(at.burner.x, at.burner.z)
    for (let ring = 1; ring < 4; ring++) {
      const n = 7 * ring
      for (let i = 0; i < n; i++) {
        const a = ((i + ring * 0.4) / n) * Math.PI * 2
        pen(at.burner.x + Math.cos(a) * ring * 1.02, at.burner.z + Math.sin(a) * ring * 1.02, -a + Math.PI / 2, 1, 0.03)
          .block((i + ring) % 3 ? '#8b9d95' : C.stone2, 0, 0.03, 0, 0.86, 0.1, 0.94, { soft: 0.02 })
      }
    }
    p.post(C.stone, 0, 0, 0, 0.8, 0.95, 0.3, 8)
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5
      p.bar(bronze, [Math.cos(a) * 0.55, 0.28, Math.sin(a) * 0.55], [Math.cos(a) * 0.38, 0.75, Math.sin(a) * 0.38], 0.17)
    }
    p.post(bronze, 0, 0.62, 0, 0.66, 0.4, 0.34, 10)
    p.post('#96805a', 0, 0.96, 0, 0.6, 0.66, 0.2, 10)
    p.post(C.gold, 0, 1.16, 0, 0.72, 0.72, 0.08, 10)
    p.post('#55504a', 0, 1.2, 0, 0.6, 0.6, 0.06, 10)
    for (const q of [-1, 1]) p.block(C.gold, q * 0.68, 1.42, 0, 0.1, 0.44, 0.34, { soft: 0.03 })
    for (const [x, z] of [[0, 0], [-0.28, 0.16], [0.26, 0.2], [0.1, -0.28]] as const) incense(p, x, 1.24, z)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4
      stoneLantern(at.burner.x + Math.cos(a) * 4.4, at.burner.z + Math.sin(a) * 4.4)
    }
  }

  // The stupa garden: monks' brick towers, each a little shorter than the last.
  at.stupas.forEach(({ x, z }, k) => {
    const p = pen(x, z, k * 0.35, 1 - (k % 3) * 0.1)
    const brick = ['#a9704c', '#98806a', '#8d6650'][k % 3]
    p.block(C.moss, 0, 0.08, 0, 2.2, 0.16, 2.2, { soft: 0.05 })
    p.block(C.stone, 0, 0.28, 0, 1.8, 0.26, 1.8)
    const tiers = 3 + (k & 1)
    let y = 0.4
    for (let i = 0; i < tiers; i++) {
      const w = 1.3 - i * 0.24
      const high = 0.8 - i * 0.08
      p.block(brick, 0, y + high / 2, 0, w, high, w, { soft: 0.04 })
      for (const q of [-1, 1]) {
        p.block('#171c22', 0, y + high / 2, q * (w / 2 + 0.005), w * 0.36, high * 0.62, 0.03, flat)
        p.block('#171c22', q * (w / 2 + 0.005), y + high / 2, 0, 0.03, high * 0.62, w * 0.36, flat)
      }
      p.block(C.trim, 0, y + high + 0.03, 0, w + 0.3, 0.1, w + 0.3, { soft: 0.02 })
      p.post(C.tile, 0, y + high + 0.08, 0, w * 0.5, (w + 0.34) * 0.7, 0.18, 4)
      y += high + 0.24
    }
    p.post(C.stone2, 0, y, 0, 0.12, 0.22, 0.2, 8)
    p.post(C.gold, 0, y + 0.2, 0, 0, 0.13, 0.5, 8)
    p.block('#7a9a93', 0, 0.3, 1.15, 0.32, 0.28, 0.32, { soft: 0.08 })
    if (k % 2 === 0) incense(p, 0, 0.4, 1.15)
    candle(p, 0.42, 0.18, 1.1)
  })

  // Inside the pavilion: an altar, hangings, and the paper things for burning.
  {
    const p = pen(pavilion.x, pavilion.z)
    p.block(C.red, 0, 0.66, -2.5, 2.5, 0.14, 0.85, { soft: 0.03 })
    for (const x of [-1.1, 1.1]) for (const z of [-2.8, -2.2]) p.block(pillar, x, 0.36, z, 0.13, 0.58, 0.13, flat)
    p.block(C.gold, 0, 0.5, -2.07, 2.3, 0.18, 0.04, flat)
    p.block('#7a9a93', 0, 0.86, -2.4, 0.36, 0.26, 0.36, { soft: 0.08 })
    incense(p, 0, 0.98, -2.4)
    for (const q of [-1, 1]) {
      candle(p, q * 0.95, 0.73, -2.4, 0.34)
      for (const [dx, y] of [[0, 0.82], [0.17, 0.82], [0.08, 0.96]] as const) p.block('#d98a2b', q * 0.5 + dx - 0.08, y, -2.4, 0.16, 0.16, 0.16, { soft: 0.05 })
      // Long red scrolls either side of the dark doorway.
      p.block(C.red, q * 1.15, 1.6, -3.04, 0.36, 2, 0.04, flat)
      for (let i = 0; i < 5; i++) p.block(C.gold, q * 1.15, 0.85 + i * 0.37, -3.01, 0.17, 0.2, 0.02, flat)
      lantern(p, silks[1], q * 2.3, 2.35, 0.1, 1)
      // Balusters between the outer pillars.
      p.block(pillar, q * 2.3, 0.72, -0.2, 1.9, 0.09, 0.09, flat)
      for (let i = 0; i < 5; i++) p.block(pillar, q * (1.6 + i * 0.35), 0.42, -0.2, 0.07, 0.56, 0.07, flat)
      // Steps and corner stones.
      p.block(C.stone2, q * 3.55, 0.2, 0.95, 0.4, 0.4, 0.4)
    }
    p.block(C.wood, 0, 2.62, 0, 2.3, 0.5, 0.08, { soft: 0.02 })
    for (const x of [-0.62, 0, 0.62]) p.block(C.gold, x, 2.62, 0.05, 0.34, 0.32, 0.03, flat)
    // Stacks of joss paper left against the wall.
    for (let i = 0; i < 9; i++) p.block(i % 3 ? '#d9b04a' : C.red, 2.9 + (i % 3) * 0.02, 0.16 + (i % 5) * 0.1, -1.4 - Math.floor(i / 5) * 0.5, 0.42, 0.09, 0.32, flat)

    // A paper horse, waiting outside.
    const h = pen(at.horse.x, at.horse.z, 0.5)
    h.block(paper, 0, 1.05, 0, 0.5, 0.5, 1.3, { soft: 0.05 })
    for (const x of [-0.16, 0.16]) for (const z of [-0.5, 0.5]) h.block(paper, x, 0.42, z, 0.13, 0.84, 0.13, { soft: 0.02 })
    h.block(paper, 0, 1.5, 0.66, 0.3, 0.75, 0.32, { rx: 0.35, soft: 0.04 })
    h.block(paper, 0, 1.86, 0.95, 0.28, 0.3, 0.62, { rx: 0.25, soft: 0.04 })
    for (let i = 0; i < 4; i++) h.block(C.red, 0, 1.95 - i * 0.2, 0.55 - i * 0.05, 0.08, 0.2, 0.16, flat)
    h.block(C.red, 0, 1.33, -0.05, 0.56, 0.08, 0.5, { soft: 0.02 })
    h.block(C.gold, 0, 1.2, 0.36, 0.54, 0.1, 0.07, flat)
    h.block(C.red, 0, 1, -0.74, 0.1, 0.62, 0.1, { rx: -0.2, soft: 0.02 })
    for (const q of [-1, 1]) h.block('#171c22', q * 0.145, 1.92, 0.92, 0.02, 0.07, 0.07, flat)
  }
  // Stone dogs sit either side of its steps.
  at.dogs.forEach(({ x, z }, k) => {
    const p = pen(x, z, k ? -0.25 : 0.25)
    p.block(C.stone, 0, 0.18, 0, 0.8, 0.36, 1)
    p.block(C.stone2, 0, 0.72, -0.12, 0.44, 0.74, 0.56, { soft: 0.12 })
    for (const q of [-1, 1]) {
      p.block(C.stone2, q * 0.13, 0.62, 0.24, 0.14, 0.54, 0.16, { soft: 0.04 })
      p.block(C.stone, q * 0.17, 1.46, 0, 0.12, 0.22, 0.1, { soft: 0.03 })
      p.block(C.iron, q * 0.1, 1.26, 0.27, 0.06, 0.07, 0.03, flat)
    }
    p.block(C.stone2, 0, 1.22, 0.04, 0.44, 0.4, 0.44, { soft: 0.1 })
    p.block(C.stone2, 0, 1.13, 0.32, 0.22, 0.18, 0.22, { soft: 0.05 })
    p.block(C.red, 0, 0.99, 0.04, 0.5, 0.1, 0.5, { soft: 0.02 })
  })

  // By the bell: a drum on its stand, a stele on a tortoise, cloth banners.
  {
    const p = pen(at.drum.x, at.drum.z, -0.4)
    for (const q of [-1, 1]) {
      p.bar(pillar, [q * 0.7, 0, -0.4], [q * 0.5, 1.5, 0], 0.12)
      p.bar(pillar, [q * 0.7, 0, 0.4], [q * 0.5, 1.5, 0], 0.12)
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      p.block(i & 1 ? C.red : '#b23a2c', Math.cos(a) * 0.56, 1.3 + Math.sin(a) * 0.56, 0, 0.14, 0.32, 0.9, { rz: a, soft: 0.02 })
      for (const z of [-0.44, 0.44]) p.block(C.gold, Math.cos(a) * 0.5, 1.3 + Math.sin(a) * 0.5, z * 1.05, 0.06, 0.06, 0.04, flat)
    }
    for (const rz of [0, Math.PI / 4]) p.block('#e6d3a8', 0, 1.3, 0, 0.98, 0.98, 0.86, { rz, soft: 0 })
    const s = pen(at.stele.x, at.stele.z, 0.3)
    s.block(C.stone, 0, 0.4, 0, 1.3, 0.5, 1.7, { soft: 0.15 })
    s.block(C.moss, 0, 0.66, 0, 1, 0.08, 1.3, { soft: 0.03 })
    for (const x of [-0.65, 0.65]) for (const z of [-0.6, 0.6]) s.block(C.stone2, x, 0.16, z, 0.36, 0.28, 0.42, { soft: 0.08 })
    s.block(C.stone2, 0, 0.62, 1.12, 0.42, 0.42, 0.62, { rx: -0.3, soft: 0.12 })
    for (const q of [-1, 1]) s.block(C.iron, q * 0.2, 0.74, 1.24, 0.03, 0.07, 0.07, flat)
    s.block(C.stone2, 0, 1.75, 0, 1.05, 2.1, 0.28, { soft: 0.08 })
    s.block(C.stone, 0, 2.86, 0, 1.25, 0.3, 0.4, { soft: 0.1 })
    for (let c = 0; c < 4; c++) for (let r = 0; r < 6; r++) s.block('#66726c', -0.33 + c * 0.22, 2.45 - r * 0.25, 0.15, 0.1, 0.13, 0.02, flat)
    banner(bell.x - 2.5, bell.z + 1.9, C.red, -1)
    banner(bell.x + 2.5, bell.z + 1.9, '#c9762f', 1)
    stoneLantern(bell.x - 1.9, bell.z + 2.9)
    stoneLantern(bell.x + 1.9, bell.z + 2.9)
    // The tower's own lanterns.
    const t = pen(bell.x, bell.z)
    for (const x of [-1.6, 1.6]) lantern(t, silks[0], x * 0.8, 2.55, 1.3, 0.8)
  }

  // The moon gate: a plastered wall with a round way through.
  {
    const { half, reach } = at.moonGate
    const p = pen(at.moonGate.x, at.moonGate.z)
    const high = 3.1
    const mid = 1.35
    for (const q of [-1, 1]) {
      const long = reach - half
      p.block(C.wall, q * (half + long / 2), high / 2, 0, long, high, 0.36, { soft: 0.02 })
      p.block(C.moss, q * (half + long / 2), 0.14, 0, long, 0.3, 0.5, { soft: 0.05 })
      p.block(C.wall2, q * reach, 1.75, 0, 0.6, 3.5, 0.62)
      p.block(C.stone2, q * reach, 3.68, 0, 0.42, 0.36, 0.42, { soft: 0.12 })
      // A lattice window in each wing.
      p.block('#171c22', q * 3.4, 1.7, 0, 1.1, 1.1, 0.4, flat)
      for (let i = 0; i < 4; i++) {
        p.block(C.door, q * 3.4 - 0.42 + i * 0.28, 1.7, 0, 0.07, 1.1, 0.46, flat)
        p.block(C.door, q * 3.4, 1.28 + i * 0.28, 0, 1.1, 0.07, 0.44, flat)
      }
      lantern(p, silks[2], q * 2.1, 2.45, 0.42, 0.8)
    }
    for (let i = 0; i < 12; i++) {
      const x = -half + ((i + 0.5) * half * 2) / 12
      const low = mid + Math.sqrt(half * half - x * x)
      p.block(C.wall, x, (low + high) / 2, 0, (half * 2) / 12 + 0.01, high - low + 0.02, 0.36, flat)
    }
    for (let i = 0; i < 20; i++) {
      const a = -0.9 + (i / 19) * (Math.PI + 1.8)
      p.block(C.trim, Math.cos(a) * half, mid + Math.sin(a) * half, 0, 0.18, 0.46, 0.5, { rz: a, soft: 0.02 })
    }
    for (const e of [-1, 1]) p.block(C.tile, 0, high + 0.12, e * 0.2, reach * 2, 0.12, 0.5, { rx: e * 0.45, soft: 0.02 })
    p.block(C.ridge, 0, high + 0.27, 0, reach * 2, 0.14, 0.16, { soft: 0.03 })
  }

  // The kapok: bare grey limbs, red blossom, and petals all round its foot.
  {
    const p = pen(at.kapok.x, at.kapok.z)
    const bark = '#8a8176'
    p.post(bark, 0, 0, 0, 0.5, 0.95, 4.2, 9)
    p.post(bark, 0, 4.2, 0, 0.2, 0.5, 4, 8)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2
      p.bar(bark, [Math.cos(a) * 0.4, 1.7, Math.sin(a) * 0.4], [Math.cos(a) * 1.7, 0.02, Math.sin(a) * 1.7], 0.4)
    }
    p.post(C.red, 0, 2, 0, 0.8, 0.84, 0.28, 9)
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4
      const y = 3.6 + i * 0.3
      const long = 4.4 - i * 0.2
      const elbow: Vec = [Math.cos(a) * long * 0.6, y + 0.5, Math.sin(a) * long * 0.6]
      p.bar(bark, [0, y, 0], elbow, 0.28 - i * 0.009)
      for (const turn of [-0.45, 0.35]) {
        const tip: Vec = [Math.cos(a + turn) * long, y + 1.3 + (i % 3) * 0.3, Math.sin(a + turn) * long]
        p.bar(bark, elbow, tip, 0.13)
        for (let j = 0; j < 4; j++) {
          const k = 0.35 + j * 0.22
          const [fx, fy, fz] = [0, 1, 2].map((n) => elbow[n] + (tip[n] - elbow[n]) * k)
          p.block(j & 1 ? '#ff6a48' : '#e24a34', fx, fy + 0.14, fz, 0.36, 0.26, 0.36, { rz: j, soft: 0 })
          p.block(C.gold, fx, fy + 0.29, fz, 0.12, 0.08, 0.12, flat)
        }
      }
      // Strips of cloth tied on by those who came before.
      if (i % 2 === 0) p.block(i % 4 ? C.red : paper, elbow[0] * 0.9, elbow[1] - 0.6, elbow[2] * 0.9, 0.1, 0.9, 0.02, { soft: 0, rx: 0.1 })
    }
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2
      const r = 1.4 + Math.sqrt(rnd()) * 5
      pen(at.kapok.x + Math.cos(a) * r, at.kapok.z + Math.sin(a) * r, rnd() * 6)
        .block(i % 3 ? '#d8452f' : '#f0603f', 0, 0.09, 0, 0.24, 0.07, 0.18, flat)
    }
    const s = pen(at.kapok.x, at.kapok.z + 1.9)
    s.block(C.stone, 0, 0.2, 0, 1, 0.3, 0.5)
    s.block('#7a9a93', 0, 0.45, 0, 0.3, 0.24, 0.3, { soft: 0.07 })
    incense(s, 0, 0.55, 0)
    for (const q of [-1, 1]) candle(s, q * 0.36, 0.35, 0)
  }

  // The ferry: a kerbed pool with lotus, reeds, adrift lamps, a willow, a wreck.
  {
    const [mx, mz] = [ferry.x, ferry.z - 3.8]
    for (let i = 0; i < 13; i++) {
      const x = mx - 6 + i
      if (Math.abs(x - ferry.x) > 1.4) pen(x, mz + 2.35, rnd() * 0.2).block(i & 1 ? C.stone : C.stone2, 0, 0.12, 0, 0.95, 0.26, 0.42)
    }
    for (const q of [-1, 1]) for (let i = 0; i < 5; i++) pen(mx + q * 6.05, mz - 2 + i, rnd() * 0.2).block(i & 1 ? C.stone : C.stone2, 0, 0.12, 0, 0.42, 0.26, 0.95)
    for (let i = 0; i < 26; i++) {
      const x = mx - 5.5 + rnd() * 11
      const z = mz - 1.9 + rnd() * 3.6
      if (Math.abs(x - ferry.x) < 1.6 && z > mz - 0.2) continue
      const p = pen(x, z, rnd() * 6, 0.7 + rnd() * 0.5)
      p.post(i & 1 ? '#538760' : '#6e9f6d', 0, 0.1 + i * 0.0005, 0, 0.48, 0.48, 0.02, 7)
      if (i % 4 === 0) for (let k = 0; k < 6; k++) p.leaf(i % 8 ? C.petal : C.petal2, 0.05, 0.13, 0, k * 1.05, 0.34, 0.17, 0.32, 0.1)
      if (i % 9 === 2) {
        p.block('#a5543f', 0, 0.16, 0, 0.42, 0.08, 0.42, { soft: 0.02 })
        p.block(silks[i % 3], 0, 0.3, 0, 0.22, 0.22, 0.22, { soft: 0.05, light: true })
      }
    }
    for (let i = 0; i < 60; i++) {
      const q = i & 1 ? 1 : -1
      const p = pen(mx + q * (5.2 + rnd() * 1.4), mz - 2.2 + rnd() * 4.4, rnd() * 6, 0.8 + rnd() * 0.6)
      p.bar('#6b8a52', [0, 0, 0], [0.1, 1.5, 0], 0.035)
      if (i % 3) p.block('#7a5236', 0.1, 1.55, 0, 0.08, 0.3, 0.08, flat)
      for (let j = 0; j < 2; j++) p.leaf(C.leaf2, 0, 0.1, 0, j * 2.8, 0.5, 0.08, 1.5, 0.4)
    }
    // Lamp posts at the head of the planks.
    for (const q of [-1, 1]) {
      const p = pen(ferry.x + q * 1.5, ferry.z + 0.9)
      p.post(C.wood, 0, 0, 0, 0.06, 0.09, 2.3, 6)
      p.bar(C.wood, [0, 2.2, 0], [q * 0.5, 2.35, 0], 0.07)
      lantern(p, silks[1], q * 0.46, 1.85, 0, 0.85)
    }
    const w = pen(at.willow.x, at.willow.z)
    w.post(C.bark, 0, 0, 0, 0.26, 0.5, 3.6, 8, 0.1)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4
      const r = 0.9 + (i % 3) * 0.7
      const tip: Vec = [-0.36 + Math.cos(a) * r, 4.9 - r * 0.25, Math.sin(a) * r]
      w.bar(C.bark, [-0.36, 3.4, 0], tip, 0.14)
      for (let j = 0; j < 7; j++) {
        const b = j * 0.9 + i
        w.leaf(j & 1 ? C.leaf3 : C.leaf2, tip[0], tip[1], tip[2], b, 1 + (j % 3) * 0.25, 0.2, 0.5, 3 + (j % 4) * 0.35)
      }
    }
    // The upturned hull of an older ferry.
    const b = pen(ferry.x + 6.6, ferry.z + 1.6, 0.6)
    for (let i = 0; i < 7; i++) {
      const k = Math.abs(i - 3) / 3
      b.block(i & 1 ? '#5a4030' : '#4c3527', -1.5 + i * 0.5, 0.36 - k * 0.12, 0, 0.47, 0.6 - k * 0.22, 1.2 - k * 0.65, { soft: 0.1 })
    }
    b.block(C.moss, 0.2, 0.66, 0, 1.5, 0.08, 0.5, { soft: 0.03 })
  }

  // Round the well: jars, a bucket, tumbled stones and a dead tree with crows.
  {
    for (const [dx, dz, s] of [[-2.1, 0.5, 1.1], [-2.6, -0.3, 0.85], [-2, -1, 0.7], [2.4, -1.3, 1]] as const) jar(well.x + dx, well.z + dz, s)
    const p = pen(well.x + 1.75, well.z + 0.9)
    p.post(C.wood, 0, 0, 0, 0.24, 0.18, 0.34, 8)
    p.post('#0b161c', 0, 0.32, 0, 0.19, 0.19, 0.03, 8)
    const r = pen(well.x, well.z)
    r.block('#c2ab80', 0, 1.75, 0, 0.04, 1.1, 0.04, flat)
    r.post(C.wood, 0, 1, 0, 0.2, 0.15, 0.28, 8)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2
      const q = 1.9 + rnd() * 0.5
      pen(well.x + Math.cos(a) * q, well.z + Math.sin(a) * q, rnd() * 6, 1, 0.02).block(i % 3 ? C.stone : C.moss, 0, 0.03, 0, 0.7, 0.1, 0.55, { soft: 0.03 })
    }
    stoneLantern(well.x + 2.7, well.z + 2.2, 0.95)
    const t = pen(at.deadTree.x, at.deadTree.z)
    t.post('#5d564f', 0, 0, 0, 0.24, 0.46, 3, 7, 0.1)
    for (const [x, y, z, x2, y2, z2] of [[-1.5, 4.6, 0.3, -2.5, 4.9, 0.6], [1, 4.8, -0.4, 1.9, 6, -0.2], [0.1, 5.2, 1, 0.8, 6.2, 1.5], [-0.4, 5.3, -1, -0.9, 6.4, -1.3]] as const) {
      t.bar('#5d564f', [-0.3, 2.9, 0], [x, y, z], 0.2)
      t.bar('#5d564f', [x, y, z], [x2, y2, z2], 0.1)
      t.bar('#5d564f', [x, y, z], [x2 * 0.6, y2 + 0.5, z2 + 0.6], 0.07)
    }
    for (const [x, y, z] of [[-2.1, 4.95, 0.5], [1.5, 5.6, -0.3], [-1.3, 4.7, 0.3]] as const) {
      t.block('#20242b', x, y + 0.14, z, 0.18, 0.2, 0.36, { soft: 0.05 })
      t.block('#20242b', x, y + 0.3, z + 0.17, 0.15, 0.15, 0.17, { soft: 0.04 })
      t.block(C.gold, x, y + 0.28, z + 0.3, 0.04, 0.04, 0.1, flat)
    }
  }

  // The grove's undergrowth, and stones round each of its three lamps.
  for (const { x, z } of cemeteryGroveLamps) for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + x
    pen(x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55, a).block(C.stone, 0, 0.1, 0, 0.32, 0.2, 0.24, { soft: 0.06 })
  }
  for (let i = 0; i < 46; i++) {
    const a = Math.PI + rnd() * Math.PI
    const r = 4.3 + rnd() * 3
    const p = pen(grove.x + Math.cos(a) * r, grove.z + Math.sin(a) * r, rnd() * 6)
    for (let j = 0; j < 6; j++) p.leaf(i % 3 ? C.leaf : C.leaf2, 0, 0.02, 0, j * 1.05, 0.75, 0.16, 0.95, 0.7)
  }

  // The little shrine at the eastern wall, its own path of stones to it.
  {
    const p = pen(at.shrine.x, at.shrine.z)
    p.block(C.stone, 0, 0.22, 0, 2.6, 0.44, 2.2)
    p.block(C.stone2, 0, 0.12, 1.3, 1.3, 0.24, 0.5)
    p.block(C.wall, 0, 1.24, -0.15, 1.9, 1.6, 1.4)
    arch(p, 0, 0.44, 0.58, 0.8, 1.3, C.trim, C.glow, true)
    roof(p, 2.05, 3, 2.5, 2, 0.45)
    incense(p, 0, 0.44, 0.95)
    for (const q of [-1, 1]) {
      candle(p, q * 0.36, 0.44, 0.92)
      p.block(C.red, q * 0.72, 1.3, 0.57, 0.24, 1.1, 0.03, flat)
      lantern(p, silks[2], q * 1.15, 1.6, 0.95, 0.75)
      stoneLantern(at.shrine.x + q * 1.9, at.shrine.z + 2, 0.85)
    }
    for (let i = 0; i < 7; i++) pen(ferry.x + 3 + i * 1.25, ferry.z + 1.6 + i * 0.75, rnd(), 1, 0.03).block(C.stone, 0, 0.02, 0, 0.75, 0.08, 0.6, { soft: 0.03 })
  }

  // Old earth mounds nobody tends, each with a leaning board and a bowl.
  at.mounds.forEach(({ x, z }, k) => {
    const p = pen(x, z, k * 0.9 - 1, 0.9 + (k % 3) * 0.12)
    p.post('#5c5140', 0, 0, 0, 0.75, 1.15, 0.28, 9)
    p.post(C.moss, 0, 0.26, 0, 0.2, 0.78, 0.36, 9)
    for (let i = 0; i < 6; i++) p.leaf(i & 1 ? C.leaf2 : C.leaf3, Math.cos(i * 2.4) * 0.5, 0.42, Math.sin(i * 2.4) * 0.5, i * 1.3, 0.4, 0.1, 0.55, 0.3)
    p.block('#6d5540', 0, 0.62, 1.12, 0.36, 1.25, 0.08, { rz: k & 1 ? 0.14 : -0.1, soft: 0.02 })
    for (let i = 0; i < 3; i++) p.block('#2b2620', (k & 1 ? -0.03 : 0.02) * i, 0.5 + i * 0.22, 1.17, 0.13, 0.13, 0.02, flat)
    p.block(C.stone2, 0.4, 0.1, 1.3, 0.24, 0.14, 0.24, { soft: 0.04 })
    if (k % 2 === 0) incense(p, 0.05, 0.02, 1.45, 2)
  })

  // Stone lanterns mark the four long ways, one each side by turns.
  const ways: readonly (readonly [Point, Point])[] = [[at.burner, well], [at.burner, grove], [pavilion, ferry], [pavilion, bell]]
  for (const [from, to] of ways) {
    const long = Math.hypot(to.x - from.x, to.z - from.z)
    const [ux, uz] = [(to.x - from.x) / long, (to.z - from.z) / long]
    for (let i = 0, d = 7.5; d < long - 5; i++, d += 4.2) {
      const side = i & 1 ? 1.35 : -1.35
      const [x, z] = [from.x + ux * d - uz * side, from.z + uz * d + ux * side]
      if (Math.abs(z - at.moonGate.z) < 1.3 && Math.abs(x - at.moonGate.x) < at.moonGate.reach) continue
      stoneLantern(x, z, 0.8)
    }
  }

  // Grass, stones, mushrooms and joss paper over what is left of the lawn.
  const onWay = (x: number, z: number) => ways.some(([a, b]) => {
    const [dx, dz] = [b.x - a.x, b.z - a.z]
    const k = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(a.x + dx * k - x, a.z + dz * k - z) < 1.2
  })
  const pool = (x: number, z: number) => Math.abs(x - ferry.x) < 6.6 && z < ferry.z - 1
  const floor = (x: number, z: number) => Math.abs(x - pavilion.x) < 4 && Math.abs(z - pavilion.z + 1) < 2.8
    || Math.hypot(x - at.burner.x, z - at.burner.z) < 3.7 || Math.abs(x - bell.x) < 2.3 && Math.abs(z - bell.z) < 2
    || Math.abs(x - cemeteryGateX) < 1 && z > at.burner.z
  const inSolid = (x: number, z: number) => cemeteryDeepSolids.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)
  for (let i = 0; i < 1000; i++) {
    const x = cemeteryDeep.x0 + 0.8 + rnd() * (cemeteryDeep.x1 - cemeteryDeep.x0 - 1.6)
    const z = cemeteryDeep.z0 + 0.8 + rnd() * (cemeteryDeep.z1 - cemeteryDeep.z0 - 1.6)
    if (pool(x, z) || floor(x, z) || onWay(x, z) || inSolid(x, z)) continue
    const p = pen(x, z, rnd() * 6, 0.7 + rnd() * 0.8)
    if (i % 23 === 0) stone(x, z, 0.6 + rnd() * 0.7)
    else if (i % 29 === 0) {
      for (const [dx, h] of [[0, 0.22], [0.16, 0.14], [-0.12, 0.12]] as const) {
        p.post(paper, dx, 0, dx * 0.7, 0.03, 0.04, h, 5)
        p.post('#b9604a', dx, h, dx * 0.7, 0.02, 0.11, 0.08, 6)
      }
    } else if (i % 11 === 0) p.block(i % 2 ? '#d9b04a' : paper, 0, 0.07, 0, 0.2, 0.02, 0.14, flat)
    else {
      const tall = i % 6 === 0 ? 1.9 : 1
      for (let j = 0; j < 4; j++) p.leaf([C.leaf2, C.leaf3, C.leaf][i % 3], 0, 0.02, 0, j * 1.6, 0.26 * tall, 0.09, 0.42 * tall, 0.16)
    }
  }
}
