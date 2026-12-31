import { tau } from '../../../../circusShapes'
import type { Ostrich } from '../../gameplay/ostrich'
import type { Show } from '../../gameplay/show'
import { makeBeasts } from './animal'
import { arcBand, type Flat } from './bands'
import { back as backHigh, big, drawOstrich, half, top, type OstrichScene } from './ostrich.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })
/** Light that falls straight down, narrow at the top and wide on the back. */
const shaft = (high: number): Flat => ({ points: [[-0.62, 0, 0], [0, 0, 0.8], [0.62, 0, 0], [-0.4, high, 0], [0, high, 0.25], [0.4, high, 0]], triangles: [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4] })

export async function makeOstrich(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, birds] = await Promise.all([dressed(back, 'ostrich'), makeBeasts(back, 'dadieu', root, 3)]), three = [0, 1, 2]
  who.root.parent = root
  for (const { root: bird } of birds) bird.scaling.setAll(big)
  const light = (hex: string, flat: Flat) => stage.light(hex, flat.points, flat.triangles, root), ring = flatten(arcBand(0.62, 0, tau, 0.17, 40), 0.3)
  const s: OstrichScene = {
    stage, who, birds, cushions: [props.pie.red, props.pie.blue, props.pie.green].map((shape) => layShape(stage, 'cushion', shape, root, white)),
    pies: three.map(() => layShape(stage, 'pie', props.pie.pie, root, white)), splats: three.map(() => layShape(stage, 'cream', props.pie.splat, root, white)),
    beams: three.map(() => light('#ff4a3c', shaft(top - backHigh))), rims: three.map(() => light('#ff4a3c', ring)), free: three.map(() => light('#ffd45c', ring)), low: light('#ff4a3c', { points: [[-3.4, -0.16, 0], [3.4, -0.16, 0], [-3.4, 0, 1], [3.4, 0, 1], [-3.4, 0.16, 0], [3.4, 0.16, 0]], triangles: [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4] }), time: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, backHigh, 0.5]
  return {
    who, root, width: 6.2, lower: 0.3, half,
    tint: [1.12, 0.92, 0.72],
    hues: ['#ffd45c', '#ff9f5c', '#5fe0d0', '#ffd45c', '#ff9f5c', '#5fe0d0'],
    /** The hand taps on the nearest one that is free. */
    points(show) {
      const act = show.act as Ostrich
      if (!act.red.includes(act.lane)) return null
      // Over a low pie one hops on the very back one is on, just before it is there.
      if (act.flat) { if (act.lands - act.clock > 0.42) return null; shown[0] = act.x * half; return shown }
      const to = three.filter((i) => !act.red.includes(i)).sort((a, b) => Math.abs(act.at[a] - act.x) - Math.abs(act.at[b] - act.x))[0]
      shown[0] = act.at[to] * half
      return shown
    },
    draw(show, seconds) { drawOstrich(s, show as Show<Ostrich>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
