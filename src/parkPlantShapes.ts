// The six plants of the park at their true size, as in the approved sample
// (docs/superpowers/specs/2026-12-27-park-stages-sample.html). The giant fruit with a
// face stays on the other side of the gate (doorShapes.ts).
import type { ParkPlantId } from './friends'
import { bar, move, pebble } from './itemShapes'
import type { Piece } from './peopleShapes'

const g = 2.39996
const greens = ['#3f8a3c', '#57a548', '#6fba52', '#2f7436']
type P3 = [number, number, number]
const stem = (hex: string, a: P3, b: P3, r0: number, r1 = r0): Piece => bar(hex, [[...a, r0], [...b, r1]] as never, { sides: 8 })
/** A leaf from its stalk: out along `a`, rising by `up`, its tip hanging by `drop`. */
const leaf = (hex: string, [x, y, z]: P3, a: number, long: number, wide: number, up = 0.2, drop = 0.1): Piece =>
  bar(hex, [[x, y, z, 0.006, 0.006], [x + Math.sin(a) * long * 0.3, y + long * up, z + Math.cos(a) * long * 0.3, wide * 0.85, 0.01], [x + Math.sin(a) * long * 0.68, y + long * up * 1.05, z + Math.cos(a) * long * 0.68, wide, 0.01], [x + Math.sin(a) * long, y + long * (up - drop), z + Math.cos(a) * long, 0.004, 0.004]] as never, { sides: 10, smooth: 4 })
const eyes = (x: number, y: number, z: number, s: number): Piece[] => [-1, 1].flatMap((k) => [
  pebble('#fffdf4', x + k * s * 0.55, y, z, s, s * 1.15, s * 0.45), pebble('#1f2030', x + k * s * 0.5, y - s * 0.05, z + s * 0.22, s * 0.5, s * 0.65, s * 0.25)])
const soil = (w: number): Piece[] => [pebble('#5b3d2c', 0, 0.01, 0, w, 0.09, w * 0.85), pebble('#6e4b34', w * 0.1, 0.04, w * 0.08, w * 0.6, 0.07, w * 0.5)]
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5453; return v - Math.floor(v) }
/** Leaves all over a crown, each hanging its own way. */
const crown = (n: number, c: P3, rx: number, ry: number, long: number, wide: number): Piece[] => Array.from({ length: n }, (_, i) => {
  const y = 1 - 2 * (i + 0.5) / n, r = Math.sqrt(1 - y * y), a = i * g, k = 0.55 + rnd(i) * 0.45
  return leaf(greens[i % 4], [c[0] + r * Math.sin(a) * rx * k, c[1] + y * ry * k, c[2] + r * Math.cos(a) * rx * k], a + rnd(i + 7) - 0.5, long * (0.8 + rnd(i + 3) * 0.4), wide, -0.05 + rnd(i + 5) * 0.3, 0.3)
})

const melon = (x: number, z: number, s: number): Piece[] => [pebble('#4c9a45', x, s * 0.45, z, s * 1.25, s * 0.9, s * 0.95, undefined, 22),
  ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return bar('#235c2e', Array.from({ length: 7 }, (_, k) => { const t = (k + 0.7) / 7.4 * Math.PI
    return [x + Math.cos(t) * s * 0.62, s * 0.45 + Math.sin(t) * Math.cos(a) * s * 0.45, z + Math.sin(t) * Math.sin(a) * s * 0.475, s * (k % 2 ? 0.045 : 0.025), 0.008] as const }) as never, { sides: 6 }) })]

/** A durian with its thorns, round its own middle. */
const durian = (x: number, y: number, z: number, s: number): Piece[] => [pebble('#a3a63c', x, y, z, s, s * 1.2, s),
  ...Array.from({ length: 70 }, (_, i) => { const v = 1 - 2 * (i + 0.5) / 70, r = Math.sqrt(1 - v * v), a = i * g, n: P3 = [r * Math.sin(a), v, r * Math.cos(a)]
    return bar(i % 3 ? '#b9b84a' : '#8c9434', [[x + n[0] * s * 0.45, y + n[1] * s * 0.55, z + n[2] * s * 0.45, s * 0.07], [x + n[0] * s * 0.62, y + n[1] * s * 0.72, z + n[2] * s * 0.62, 0.002]], { sides: 5, smooth: 0, ends: 0 }) })]
const lotusFlower = (x: number, y: number, z: number, s: number): Piece[] => [...[0, 1, 2].flatMap((ring) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283 + ring * 0.35, out = [0.19, 0.13, 0.07][ring] * s, up = [0.07, 0.13, 0.17][ring] * s
  return bar(['#f08fb0', '#f8aec6', '#ffd0dd'][ring], [[x, y, z, 0.012 * s], [x + Math.sin(a) * out * 0.75, y + up * 0.5, z + Math.cos(a) * out * 0.75, 0.042 * s, 0.01], [x + Math.sin(a) * out, y + up, z + Math.cos(a) * out, 0.003]], { sides: 8, smooth: 4 }) })),
  pebble('#ffd45c', x, y + 0.06 * s, z, 0.09 * s, 0.07 * s, 0.09 * s)]
/** A plant in the park: what stands still, and the part that turns and looks, with its joint in the plant. */
export type ParkPlant = { stem: () => Piece[]; head: { x: number; y: number; z: number }; fruit: Piece[]; eyes: Piece[]; signAt: number }
export const parkPlants: Record<ParkPlantId, ParkPlant> = {
  duaHau: { head: { x: 0.32, y: 0.153, z: 0.36 }, fruit: move(melon(0, 0, 0.34), 0, -0.153, 0), eyes: eyes(0.02, 0.05, 0.17, 0.05), signAt: 1.25, stem: () => [...soil(1.3), ...Array.from({ length: 5 }, (_, i) => { const a = i * g; return bar('#5f8f3a', [[0, 0.05, 0, 0.018], [Math.sin(a + 0.4) * 0.35, 0.09, Math.cos(a + 0.4) * 0.3, 0.014], [Math.sin(a) * 0.7, 0.05, Math.cos(a) * 0.55, 0.008]]) }),
    ...Array.from({ length: 34 }, (_, i) => { const a = i * g, r = 0.18 + rnd(i) * 0.5, p: P3 = [Math.sin(a) * r, 0.08 + rnd(i + 2) * 0.16, Math.cos(a) * r * 0.8]
      return [0, 1, 2].map((k) => leaf(greens[(i + 1) % 4], p, a + (k - 1) * 0.9, 0.16, 0.038, 0.15, 0.15)) }).flat(),
    ...melon(-0.4, 0.22, 0.25), pebble('#ffd45c', -0.1, 0.2, 0.45, 0.07, 0.04, 0.07)] },
  ot: { head: { x: 0, y: 0.55, z: 0 }, fruit: [], eyes: eyes(0, 0, 0.36, 0.045), signAt: 1.7, stem: () => [...soil(0.7), stem('#6f7f3a', [0, 0, 0], [0.01, 0.3, 0], 0.028, 0.022), ...Array.from({ length: 6 }, (_, i) => { const a = i * g; return stem('#6f7f3a', [0, 0.22 + i * 0.02, 0], [Math.sin(a) * 0.22, 0.55 + rnd(i) * 0.2, Math.cos(a) * 0.22], 0.014, 0.007) }),
    ...crown(150, [0, 0.55, 0], 0.32, 0.27, 0.12, 0.028),
    ...Array.from({ length: 16 }, (_, i) => { const a = i * g * 1.7, r = 0.2 + rnd(i) * 0.14, x = Math.sin(a) * r, z = Math.cos(a) * r, y = 0.4 + rnd(i + 9) * 0.32, hex = i % 5 === 4 ? '#8fb83a' : i % 3 ? '#e23b2e' : '#c52a22'
      return [stem('#4f8f3a', [x, y + 0.05, z], [x, y, z], 0.006), bar(hex, [[x, y, z, 0.02], [x + 0.008, y - 0.055, z, 0.018], [x + 0.03, y - 0.12, z, 0.002]], { sides: 10, smooth: 4 })] }).flat()] },
  sauRieng: { head: { x: 0.36, y: 1.12, z: 0.26 }, fruit: durian(0, 0, 0, 0.3), eyes: eyes(0, 0.02, 0.19, 0.055), signAt: 3.45, stem: () => [...soil(1.0), stem('#7a5a3c', [0, 0, 0], [0.02, 1.9, 0], 0.11, 0.055), ...Array.from({ length: 9 }, (_, i) => { const a = i * g, y = 0.9 + i * 0.13; return stem('#7a5a3c', [0.01, y, 0], [Math.sin(a) * (0.75 - i * 0.04), y + 0.18, Math.cos(a) * (0.75 - i * 0.04)], 0.035, 0.012) }),
    ...crown(230, [0, 1.85, 0], 0.85, 0.75, 0.3, 0.05),
    ...[[-0.3, 1.3, 0.2, 0.25], [0.06, 1.02, -0.3, 0.27]].flatMap(([x, y, z, s]) => [stem('#7a6a34', [x * 0.6, y + s * 0.8, z * 0.6], [x, y + s * 0.5, z], 0.015), pebble('#a3a63c', x, y, z, s, s * 1.2, s),
      ...Array.from({ length: 70 }, (_, i) => { const v = 1 - 2 * (i + 0.5) / 70, r = Math.sqrt(1 - v * v), a = i * g, n: P3 = [r * Math.sin(a), v, r * Math.cos(a)]
        return bar(i % 3 ? '#b9b84a' : '#8c9434', [[x + n[0] * s * 0.45, y + n[1] * s * 0.55, z + n[2] * s * 0.45, s * 0.07], [x + n[0] * s * 0.62, y + n[1] * s * 0.72, z + n[2] * s * 0.62, 0.002]], { sides: 5, smooth: 0, ends: 0 }) })])] },
  chuoi: { head: { x: 0.12, y: 0.66, z: 0.4 }, fruit: [bar('#7a2e52', [[0, 0.12, 0, 0.035], [0, 0, 0, 0.065], [0, -0.14, 0, 0.004]], { sides: 14, smooth: 4 })], eyes: eyes(0, 0, 0.07, 0.035), signAt: 3.45, stem: () => [...soil(0.9), stem('#93a857', [0, 0, 0], [0.02, 1.55, 0], 0.13, 0.07), stem('#a9bd66', [-0.3, 0, -0.15], [-0.34, 0.6, -0.18], 0.06, 0.03), leaf('#6fba52', [-0.34, 0.55, -0.18], 4.2, 0.5, 0.12, 0.7, 0.2),
    ...Array.from({ length: 9 }, (_, i) => { const a = i * g + 0.3, y = 1.4 + (i % 4) * 0.08, up = 0.55 - (i % 3) * 0.2, tip: P3 = [Math.sin(a) * 0.3, y + 0.3 + up * 0.4, Math.cos(a) * 0.3]
      return [stem('#86a04c', [0.01, y, 0], tip, 0.025, 0.014), leaf(greens[i % 4], tip, a, 0.95, 0.23, up * 0.5, 0.55)] }).flat(),
    bar('#7f8f45', [[0.02, 1.55, 0.06, 0.03], [0.1, 1.55, 0.32, 0.025], [0.12, 1.2, 0.4, 0.018], [0.12, 0.72, 0.4, 0.012]]),
    ...[1.32, 1.18, 1.04].flatMap((y, row) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + row * 0.3, x = 0.12 + Math.sin(a) * 0.05, z = 0.4 + Math.cos(a) * 0.05
      return bar(row === 2 ? '#c9c94a' : '#f3c93a', [[x, y, z, 0.014], [x + Math.sin(a) * 0.075, y - 0.015, z + Math.cos(a) * 0.075, 0.028], [x + Math.sin(a) * 0.095, y + 0.08, z + Math.cos(a) * 0.095, 0.008]], { sides: 8, smooth: 4 }) }))] },
  chomChom: { head: { x: 0, y: 1.5, z: 0.82 }, fruit: [pebble('#d8363f', 0, 0, 0, 0.14, 0.15, 0.12)], eyes: eyes(0, 0.01, 0.07, 0.04), signAt: 3.0, stem: () => [...soil(0.9), stem('#7a5a3c', [0, 0, 0], [0, 0.95, 0], 0.095, 0.07), ...Array.from({ length: 5 }, (_, i) => { const a = i * g; return stem('#7a5a3c', [0, 0.75 + i * 0.05, 0], [Math.sin(a) * 0.5, 1.45 + rnd(i) * 0.25, Math.cos(a) * 0.5], 0.04, 0.012) }),
    ...crown(240, [0, 1.55, 0], 0.82, 0.58, 0.22, 0.05),
    ...Array.from({ length: 11 }, (_, i) => { const a = i * g, x = Math.sin(a) * (0.55 + rnd(i) * 0.25), z = Math.cos(a) * (0.55 + rnd(i) * 0.25), y = 1.15 + rnd(i + 4) * 0.65
      return [0, 1, 2, 3].flatMap((k) => { const c: P3 = [x + Math.sin(k * 2.2) * 0.05, y - k * 0.03, z + Math.cos(k * 2.2) * 0.05]
        return [pebble('#d8363f', ...c, 0.075, 0.08, 0.075), ...Array.from({ length: 22 }, (_, j) => { const v = 1 - 2 * (j + 0.5) / 22, r = Math.sqrt(1 - v * v), b = j * g
          return bar(j % 3 ? '#ef5a4a' : '#cfc04a', [[c[0] + r * Math.sin(b) * 0.033, c[1] + v * 0.035, c[2] + r * Math.cos(b) * 0.033, 0.004], [c[0] + r * Math.sin(b) * 0.062, c[1] + v * 0.064 + 0.008, c[2] + r * Math.cos(b) * 0.062, 0.001]], { sides: 4, smooth: 0, ends: 0 }) })] }) }).flat()] },
  sen: { head: { x: 0.02, y: 0.56, z: 0.05 }, fruit: [...lotusFlower(0, 0, 0, 1)], eyes: eyes(0, 0.07, 0.09, 0.035), signAt: 1.75, stem: () => [...[[0.45, 0.28, 0.2, 0.42], [-0.5, 0.12, 0.3, 0.5], [-0.2, 0.42, -0.35, 0.56], [0.5, 0.07, -0.25, 0.4], [0.05, 0.07, 0.5, 0.36]].flatMap(([x, y, z, w], i) => [stem('#5c9a4a', [x * 0.9, 0, z * 0.9], [x, y, z], 0.014), pebble(greens[i % 3], x, y + 0.008, z, w, 0.03, w * 0.92), pebble('#8fc46a', x, y + 0.028, z, 0.05, 0.012, 0.05)]),
    ...[[-0.45, 0.4, -0.1, 0.7]].flatMap(([x, y, z, s]) => [stem('#5c9a4a', [x, 0, z], [x, y, z], 0.016),
      ...[0, 1, 2].flatMap((ring) => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283 + ring * 0.35, out = [0.19, 0.13, 0.07][ring] * s, up = [0.07, 0.13, 0.17][ring] * s
        return bar(['#f08fb0', '#f8aec6', '#ffd0dd'][ring], [[x, y, z, 0.012 * s], [x + Math.sin(a) * out * 0.75, y + up * 0.5, z + Math.cos(a) * out * 0.75, 0.042 * s, 0.01], [x + Math.sin(a) * out, y + up, z + Math.cos(a) * out, 0.003]], { sides: 8, smooth: 4 }) })),
      pebble('#ffd45c', x, y + 0.06 * s, z, 0.09 * s, 0.07 * s, 0.09 * s)]),
    stem('#5c9a4a', [0.35, 0, 0.45], [0.36, 0.34, 0.45], 0.01), bar('#f59ab8', [[0.36, 0.33, 0.45, 0.012], [0.36, 0.4, 0.45, 0.05], [0.36, 0.5, 0.45, 0.002]], { sides: 12, smooth: 4 })] },
}

/** The whole of one, for a second clump in the same bed. */
export const wholeParkPlant = (id: ParkPlantId): Piece[] => {
  const { stem, head, fruit, eyes: look } = parkPlants[id]
  return [...stem(), ...move([...fruit, ...look], head.x, head.y, head.z)]
}
