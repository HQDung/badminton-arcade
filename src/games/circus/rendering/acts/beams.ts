import type { Beams } from '../../gameplay/beams'
import type { Show } from '../../gameplay/show'
import { arcBand, patch, type Flat } from './bands'
import { drawBeams, half, middle, type BeamsScene } from './beams.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** A length of light one metre long from its near end, soft at both sides. */
const stretch = (wide: number): Flat => ({ points: [[0, -wide, 0], [0, 0, 1], [0, wide, 0], [1, -wide, 0], [1, 0, 1], [1, wide, 0]], triangles: [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4] })

export async function makeBeams(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'beams')
  who.root.parent = root
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root)
  const s: BeamsScene = {
    stage, who, time: 0,
    mirrors: Array.from({ length: 6 }, () => { const mesh = layShape(stage, 'looking glass', props.deflector.glass, root, white); mesh.scaling.setAll(0.8); return { mesh, ring: light('#8fd0ff', arcBand(0.49, 0, Math.PI * 2, 0.04, 40)), turn: 0 } }),
    rays: Array.from({ length: 12 }, () => light('#ffd45c', stretch(0.13))),
    links: Array.from({ length: 8 }, () => light('#8fd0ff', { points: [[-0.34, -0.1, 0], [0.34, -0.1, 0], [-0.34, 0, 1], [0.34, 0, 1], [-0.34, 0.1, 0], [0.34, 0.1, 0]], triangles: [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4] })), lampY: middle,
    ball: layShape(stage, 'crystal ball', props.crystal.ball, root, white), halo: light('#8fd0ff', patch(0.62, 0.35)),
    lamp: light('#ffd45c', patch(0.42, 0.5)), wick: light('#ff9f5c', { points: [[0, -0.07, 0.7], [0.7, -0.07, 0.7], [0.7, 0.07, 0.7], [0, 0.07, 0.7]], triangles: [0, 1, 2, 0, 2, 3] }),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 6.2, half, middle,
    tint: [0.66, 0.9, 1.15],
    hues: ['#5fe0d0', '#8fd0ff', '#ffd45c', '#5fe0d0', '#8fd0ff', '#ffd45c'],
    /** The hand taps the first mirror that stands wrong, while that is being learnt. */
    points(show) {
      const act = show.act as Beams, m = act.way === 2 ? act.mirrors[act.todo[0]] : act.mirrors.find((one) => one.need !== null && one.lean !== one.need)
      if (!m || act.solvedAt >= 0) return null
      const [a, b] = act.spot(m.cell)
      shown[0] = a * half; shown[1] = middle + b * half
      return shown
    },
    draw(show, seconds) { drawBeams(s, show as Show<Beams>, seconds) },
    dispose() { who.root.scaling.setAll(who.root.scaling.x / 0.62); who.dispose(); root.dispose() },
  }
}
