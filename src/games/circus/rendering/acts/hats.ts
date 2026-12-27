import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { coral, count, gold, lathe, sheet, tau } from '../../../../circusShapes'
import { bar } from '../../../../itemShapes'
import { shade, type Piece } from '../../../../peopleShapes'
import type { Hats } from '../../gameplay/hats'
import type { Show } from '../../gameplay/show'
import { propGroups } from '../props'
import { drawHats, dust, half, podium, squares, tableDeep, tableY, tableZ, type HatsScene } from './hats.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const violet = '#6b4fa0'
/** The magician's long table under a heavy cloth with a fringe, on a round step. */
function table(): Piece[] {
  const wide = half + 0.2, n = 64, all = 2 * (wide * 2 + Math.PI * tableDeep)
  const rim = (t: number): [number, number] => {
    const long = wide * 2, bend = Math.PI * tableDeep, d = ((t % 1) + 1) % 1 * all
    if (d < long) return [-wide + d, tableDeep]
    if (d < long + bend) { const a = (d - long) / tableDeep; return [wide + Math.sin(a) * tableDeep, Math.cos(a) * tableDeep] }
    if (d < long * 2 + bend) return [wide - (d - long - bend), -tableDeep]
    const a = (d - long * 2 - bend) / tableDeep
    return [-wide - Math.sin(a) * tableDeep, -Math.cos(a) * tableDeep]
  }
  return [
    lathe('#7d3f63', [[0, podium], [3.02, podium], [3.08, podium - 0.03], [3.08, 0], [0, 0]], 0, 0, 0, 64),
    lathe(gold, [[3.0, podium + 0.012], [3.06, podium + 0.012], [3.11, podium - 0.02], [3.11, podium - 0.07], [3.0, podium - 0.07]], 0, 0, 0, 64),
    ...count(28, (i) => [sheet(i % 2 ? '#8d4a70' : gold, (u, v) => { const a = (i + 0.5 + (u - 0.5) * (i % 2 ? 0.96 : 0.12)) / 28 * tau; return [Math.sin(a) * 3.095, 0.04 + v * (podium - 0.12), Math.cos(a) * 3.095] }, 4, 1, 0.01)]),
    // The step behind it, for whoever does the trick.
    lathe('#8d4a70', [[0, podium + 0.5], [0.8, podium + 0.5], [0.83, podium + 0.47], [0.83, podium], [0, podium]], 0, 0, -0.5, 40),
    // The top is one smooth board; the cloth hangs from it in folds.
    sheet(violet, (u, v) => { const x = (u * 2 - 1) * (wide + tableDeep), over = Math.max(0, Math.abs(x) - wide), z = Math.sqrt(Math.max(0, tableDeep ** 2 - over ** 2)); return [x, tableY, tableZ + (v * 2 - 1) * z] }, 60, 2, 0.05),
    ...count(n, (i) => [sheet(i % 8 < 4 ? violet : shade(violet, 0.9), (u, v) => { const t = (i + u) / n, [x, z] = rim(t), fold = 1 + (0.03 + 0.05 * v) * Math.cos(t * tau * 40); return [x, tableY - v * (tableY - podium - 0.03), tableZ + z * fold + Math.sign(z) * 0.03 * v] }, 5, 3, 0.012)]),
    ...count(n, (i) => [sheet(gold, (u, v) => { const [x, z] = rim((i + u) / n); return [x * 1.004, tableY - 0.03 - v * (0.1 + 0.07 * Math.sin(u * Math.PI)), tableZ + z * 1.07] }, 6, 1, 0.012)]),
    bar(coral, Array.from({ length: 81 }, (_, i) => { const [x, z] = rim(i / 80 * 0.9999); return [x * 1.004, tableY - 0.012, tableZ + z * 1.06, 0.022] as const }), { sides: 7, smooth: 1 }),
  ]
}

export async function makeHats(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'hats'), root = actRoot(stage)
  who.root.parent = root
  const desk = stage.geometry.item('table of the hats', table(), 0, 0, 0, white)
  desk.parent = root
  const first = layShape(stage, 'top hat', props.tophat.tophat, root, white)
  const hats = Array.from({ length: 5 }, (_, i) => i ? first.clone('top hat', root) : first)
  const rose = layShape(stage, 'rose', props.rose.rose, root, white)
  const silks = propGroups.scarf.map((group) => layShape(stage, 'silk square', props.scarf[group], root, white))
  const scarf = Array.from({ length: squares }, (_, i) => {
    const mesh = i < silks.length ? silks[i] : silks[i % silks.length].clone('silk square', root)
    mesh.rotationQuaternion = Quaternion.Identity()
    mesh.setEnabled(false)
    return mesh
  })
  // Star dust: small four-pointed lights.
  const twinkle = [[0, 0, 1], ...Array.from({ length: 8 }, (_, i): [number, number, number] => { const a = i / 8 * tau, r = i % 2 ? 0.24 : 1; return [Math.sin(a) * r, Math.cos(a) * r, i % 2 ? 0.7 : 0] })] as const
  const stars = Array.from({ length: dust }, (_, i) => stage.light(i % 3 ? '#ffe39a' : '#e3b8ff', twinkle, Array.from({ length: 8 }, (_, k) => [0, 1 + k, 1 + (k + 1) % 8]).flat(), root))
  stage.keepLit([...root.getChildMeshes()])
  const s: HatsScene = { stage, who, hats, rose, scarf, stars, time: 0, x: new Float32Array(5), y: new Float32Array(5), z: new Float32Array(5), many: 0, was: 'play', sprinkled: 0, next: 0, starAt: new Float32Array(dust * 3), starAge: new Float32Array(dust).fill(9) }
  return {
    who, root, width: 5.7, half,
    tint: [0.86, 0.76, 1.1],
    hues: ['#a67ce0', '#c59cff', '#8f6fd8', '#d8b0ff', '#a67ce0', '#ffb0e0'],
    draw(show, seconds) { drawHats(s, show as Show<Hats>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
