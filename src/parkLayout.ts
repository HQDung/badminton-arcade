// Where everything of the garden in the kite park stands, counted from the middle
// of the park, so that it all moves along with it.
import type { ParkPlantId } from './friends'

type Point = { x: number; z: number }
type Rect = { x0: number; x1: number; z0: number; z1: number }
export type ParkLayout = {
  beds: Record<ParkPlantId, { x: number; z: number; rx: number; rz: number }>
  pump: Point
  arch: Point
  benches: readonly { x: number; z: number; yaw: number }[]
  /** The middle of the stone path, all the way round. */
  path: readonly Point[]
  /** Where the path from the arch meets it. */
  gate: Point
  solids: readonly Rect[]
  /** What grows round it all, in the park and on the new land south of it. */
  trees: readonly Green[]
  bushes: readonly Green[]
}
export type Green = Point & { seed: number }

const beds: Record<ParkPlantId, readonly [number, number, number, number]> = {
  duaHau: [5.2, -9.6, 2.3, 1.4], ot: [10.4, 3.4, 1.4, 1.7], sauRieng: [-10.4, 5.8, 1.4, 1.6],
  chuoi: [-4.4, 12.1, 1.7, 1.3], chomChom: [3.6, 12.1, 1.7, 1.3], sen: [-3.4, -10.4, 4.1, 2.4],
}
const archHalf = 1.75

const noise = (n: number) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }
/** Spots on a jittered grid over both halves, kept well off whatever `keep` says. */
function planted(area: Rect, step: number, seed: number, keep: (p: Point) => boolean): Green[] {
  const out: Green[] = []
  for (let i = 0, z = area.z0 + 1.3; z < area.z1 - 1.1; z += step) for (let x = area.x0 + 1.3; x < area.x1 - 1.1; x += step, i++) {
    const at = { x: x + (noise(seed + i) - 0.5) * step * 0.7, z: z + (noise(seed + i + 500) - 0.5) * step * 0.7, seed: seed + i }
    if (at.x > area.x0 + 0.9 && at.x < area.x1 - 0.9 && at.z > area.z0 + 0.9 && at.z < area.z1 - 0.9 && !keep(at)) out.push(at)
  }
  return out
}

export function parkLayout(park: Rect, south: Rect = park, people: readonly Point[] = []): ParkLayout {
  const x = (park.x0 + park.x1) / 2, z = (park.z0 + park.z1) / 2
  const at = (dx: number, dz: number): Point => ({ x: x + dx, z: z + dz })
  const around = ({ x, z }: Point, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })
  const placed = Object.fromEntries(Object.entries(beds).map(([id, [dx, dz, rx, rz]]) => [id, { ...at(dx, dz), rx, rz }])) as ParkLayout['beds']
  const pump = at(1.4, -6.9), arch = at(12.1, -1.2)
  const benches = [[-8.6, -5.6, 1.2], [9.9, 8.4, -2.4], [0, -4.4, 0]].map(([dx, dz, yaw]) => ({ ...at(dx, dz), yaw }))
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.75
  const path = Array.from({ length: 76 }, (_, i) => {
    const a = (i + 0.5) / 76 * Math.PI * 2
    return at(bend(Math.cos(a)) * 8, 1.6 + bend(Math.sin(a)) * 8.3)
  })
  const near = (p: Point, q: Point, far: number) => Math.hypot(p.x - q.x, p.z - q.z) < far
  // Off the beds, the path, the things to use and the people; the kite lawn and a way down the middle stay open.
  const kept = (clear: number) => (p: Point) => Object.values(placed).some((bed) => Math.hypot((p.x - bed.x) / (bed.rx + clear), (p.z - bed.z) / (bed.rz + clear)) < 1)
    || path.some((q) => near(p, q, clear)) || [...benches, pump, ...people].some((q) => near(p, q, clear + 0.9))
    || (p.x > x + 6 && Math.abs(p.z - arch.z) < clear + 0.6) || near(p, { x, z: z + 1.6 }, 5.4) || (p.z < park.z0 + 1 && Math.abs(p.x - x) < 2.2)
    // The new half is narrower: the zombie gate's deck stands east of it.
    || (p.z < park.z0 && p.x > south.x1 - 1.2)
  const all = { x0: park.x0, x1: park.x1, z0: Math.min(park.z0, south.z0), z1: park.z1 }
  const trees = planted(all, 3.1, 3, kept(1.6))
  const bushes = planted(all, 2.2, 900, (p) => kept(1.3)(p) || trees.some((tree) => near(p, tree, 1)))
  return {
    beds: placed, pump, arch, benches, gate: at(8.2, -1.2), path, trees, bushes,
    solids: [
      // A trunk stops people; a bush does not.
      ...trees.map((tree) => around(tree, 0.22, 0.22)),
      // A bed is an oval; the corners of its box would stop people for nothing.
      ...Object.values(placed).map((bed) => around(bed, bed.rx * 0.88, bed.rz * 0.88)),
      { x0: pump.x - 0.5, x1: pump.x + 0.75, z0: pump.z - 0.45, z1: pump.z + 1.05 },
      ...[-1, 1].map((s) => around({ x: arch.x, z: arch.z + s * archHalf }, 0.16, 0.16)),
      ...benches.map(({ yaw, ...bench }) => around(bench, Math.abs(Math.cos(yaw)) * 0.9 + 0.12, Math.abs(Math.sin(yaw)) * 0.9 + 0.25)),
    ],
  }
}

/** Whether a tuft or a flower would grow through a bed, the pond, the pump or the path. */
export function onParkPath({ beds, path, pump, arch, gate }: ParkLayout, x: number, z: number): boolean {
  return Object.values(beds).some((bed) => Math.hypot((x - bed.x) / (bed.rx + 0.35), (z - bed.z) / (bed.rz + 0.35)) < 1)
    || path.some((p) => Math.hypot(p.x - x, p.z - z) < 1)
    || Math.hypot(pump.x - x, pump.z - z) < 1.4
    || (x > gate.x && x < arch.x + 1 && Math.abs(z - arch.z) < 1)
}
