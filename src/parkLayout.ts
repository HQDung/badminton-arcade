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
}

const beds: Record<ParkPlantId, readonly [number, number, number, number]> = {
  duaHau: [5.2, -9.6, 2.3, 1.4], ot: [10.4, 3.4, 1.4, 1.7], sauRieng: [-10.4, 5.8, 1.4, 1.6],
  chuoi: [-4.4, 12.1, 1.7, 1.3], chomChom: [3.6, 12.1, 1.7, 1.3], sen: [-3.4, -10.4, 4.1, 2.4],
}
const archHalf = 1.75

export function parkLayout(park: Rect): ParkLayout {
  const x = (park.x0 + park.x1) / 2, z = (park.z0 + park.z1) / 2
  const at = (dx: number, dz: number): Point => ({ x: x + dx, z: z + dz })
  const around = ({ x, z }: Point, hx: number, hz: number): Rect => ({ x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz })
  const placed = Object.fromEntries(Object.entries(beds).map(([id, [dx, dz, rx, rz]]) => [id, { ...at(dx, dz), rx, rz }])) as ParkLayout['beds']
  const pump = at(1.4, -6.9), arch = at(12.1, -1.2)
  const benches = [[-8.6, -5.6, 1.2], [9.9, 8.4, -2.4], [0, -4.4, 0]].map(([dx, dz, yaw]) => ({ ...at(dx, dz), yaw }))
  const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.75
  return {
    beds: placed, pump, arch, benches, gate: at(8.2, -1.2),
    path: Array.from({ length: 76 }, (_, i) => {
      const a = (i + 0.5) / 76 * Math.PI * 2
      return at(bend(Math.cos(a)) * 8, 1.6 + bend(Math.sin(a)) * 8.3)
    }),
    solids: [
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
