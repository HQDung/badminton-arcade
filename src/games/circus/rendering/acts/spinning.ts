import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { coral, count, cream, gold, round, lathe, sheet, tau } from '../../../../circusShapes'
import { bar } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Show } from '../../gameplay/show'
import { slots, stickX, type Spinning } from '../../gameplay/spinning'
import { propGroups, rainbow } from '../props'
import { benchY, benchZ, drawSpinning, half, plateY, type SpinningScene } from './spinning.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** The long low stage for the sticks and whoever runs behind them: round ends, and a striped cloth with a gold hem. */
function bench(): Piece[] {
  const wide = half - 0.2, deep = 0.72
  const rim = (t: number): [number, number] => {
    // Along the front, round the end, along the back and round the other end.
    const long = wide * 2, bend = Math.PI * deep, all = 2 * (long + bend), d = ((t % 1) + 1) % 1 * all
    if (d < long) return [-wide + d, deep]
    if (d < long + bend) { const [s, c] = round((d - long) / deep, deep); return [wide + s, c] }
    if (d < long * 2 + bend) return [wide - (d - long - bend), -deep]
    const [s, c] = round((d - long * 2 - bend) / deep, deep)
    return [-wide - s, -c]
  }
  const n = 44
  return [
    bar('#c98d58', [[-wide, benchY - 0.03, 0, deep + 0.02, 0.03], [wide, benchY - 0.03, 0, deep + 0.02, 0.03]], { sides: 18, square: 9, ends: 0, smooth: 1 }),
    ...([-1, 1] as const).map((s) => lathe('#c98d58', [[0, benchY], [deep, benchY], [deep + 0.02, benchY - 0.03], [deep, benchY - 0.06], [0, benchY - 0.06]], s * wide, 0, 0, 36)),
    ...count(n, (i) => [sheet(i % 2 ? cream : coral, (u, v) => { const [x, z] = rim((i + u) / n); return [x * 1.006, benchY - 0.03 - v * (benchY - 0.06), z * (1.04 + 0.02 * v)] }, 5, 2, 0.014)]),
    ...count(n, (i) => [sheet(gold, (u, v) => { const [x, z] = rim((i + u) / n); return [x * 1.012, benchY - 0.03 - v * (0.05 + 0.05 * Math.sin(u * Math.PI)), z * 1.055] }, 6, 1, 0.01)]),
    ...count(slots, (i) => [lathe(gold, [[0, 0.02], [0.15, 0.02], [0.17, 0], [0, 0]], (i - (slots - 1) / 2) / 3 * half, benchY, benchZ, 24)]),
  ]
}

export async function makeSpinning(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'spinning'), root = actRoot(stage)
  who.root.parent = root
  const stand = stage.geometry.item('bench of the sticks', bench(), 0, 0, 0, white)
  stand.parent = root
  const disc = [[0, 0, 1], ...Array.from({ length: 24 }, (_, i): [number, number, number] => [Math.cos(i / 24 * tau) * 0.5, Math.sin(i / 24 * tau) * 0.5, 0.45]), ...Array.from({ length: 24 }, (_, i): [number, number, number] => [Math.cos(i / 24 * tau), Math.sin(i / 24 * tau), 0])] as const
  const joined = Array.from({ length: 24 }, (_, i) => { const j = (i + 1) % 24; return [0, 1 + i, 1 + j, 1 + i, 25 + i, 25 + j, 1 + i, 25 + j, 1 + j] }).flat()
  const first = layShape(stage, 'stick', props.stick.stick, root, white)
  const sticks = Array.from({ length: slots }, (_, i) => i ? first.clone('stick', root) : first)
  const plates = propGroups.spinner.map((group) => {
    const mesh = layShape(stage, 'plate on a stick', props.spinner[group], root, white)
    mesh.rotationQuaternion = Quaternion.Identity()
    mesh.scaling.setAll(1.08)
    return mesh
  })
  const glows = Object.values(rainbow).map((hex) => stage.light(hex, disc, joined, root))
  // A lamp's light on one plate, thin where it comes from; and a ring, soft at both edges.
  const shaft = [[-0.52, 0, 0], [0, -0.25, 0], [0.52, 0, 0], [-0.44, 0.5, 0], [0, 0.45, 1], [0.44, 0.5, 0], [-0.1, 5, 0], [0, 5, 0], [0.1, 5, 0]] as const, sheer = [0, 3].flatMap((k) => [k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4]), sides = 40
  const ring = [0.5, 0.55, 0.6, 0.66].flatMap((r, k) => Array.from({ length: sides }, (_, i): [number, number, number] => [Math.cos(i / sides * tau) * r, Math.sin(i / sides * tau) * r, k % 3 ? 1 : 0]))
  const hoop = [0, 1, 2].flatMap((k) => Array.from({ length: sides }, (_, i) => { const a = k * sides + i, b = k * sides + (i + 1) % sides; return [a, b, a + sides, b, b + sides, a + sides] }).flat())
  const each = (hex: string, points: readonly (readonly [number, number, number])[], triangles: readonly number[]) => Array.from({ length: slots }, () => stage.light(hex, points, triangles, root))
  const lamps = each('#fff1d0', shaft, sheer), rings = each('#ffd45c', ring, hoop), late = each('#ff6b4a', ring, hoop)
  stage.keepLit([...root.getChildMeshes()])
  const s: SpinningScene = { stage, who, sticks, plates, glows, lamps, rings, late, flash: new Float32Array(slots), called: new Uint8Array(slots), time: 0, x: 0, speed: 0, pace: 0, turn: new Float32Array(slots), shown: new Float32Array(slots), was: 'play', caught: 0 }
  const calling: [number, number, number] = [0, plateY - 0.05, benchZ]
  return {
    who, root, width: 6.3, half,
    /** The hand lies on the plate that calls, and has the least time. */
    points(show) {
      let least = 2, slot = -1
      for (const plate of (show as Show<Spinning>).act.plates) if (plate.asks && plate.left < least) { least = plate.left; slot = plate.slot }
      if (slot < 0) return null
      calling[0] = stickX(show.act as Spinning, slot) * half
      return calling
    },
    hues: Object.values(rainbow).slice(0, 6),
    draw(show, seconds) { drawSpinning(s, show as Show<Spinning>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
