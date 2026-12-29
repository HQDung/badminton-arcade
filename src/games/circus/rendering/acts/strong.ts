import { tau } from '../../../../circusShapes'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Show } from '../../gameplay/show'
import type { Strong } from '../../gameplay/strong'
import { makeBeast, makeBeasts } from './animal'
import { arcBand, patch, type Flat } from './bands'
import { drawStrong, type StrongScene } from './strong.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })
/** A soft stripe from `x0` to `x1` round y = 0. */
const stripe = (x0: number, x1: number, high: number): Flat => ({ points: [[x0, -high, 0], [x0, 0, 1], [x0, high, 0], [x1, -high, 0], [x1, 0, 1], [x1, high, 0]], triangles: [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4] })

export async function makeStrong(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), load = new TransformNode('weight', stage.scene)
  load.parent = root
  const [who, birds, voi] = await Promise.all([dressed(back, 'strong'), makeBeasts(back, 'canhcut', load, 2), makeBeast(back, 'voi', load)])
  who.root.parent = root
  for (const { root: bird } of birds) bird.scaling.setAll(0.75)
  voi.root.scaling.setAll(0.5)
  const light = (hex: string, flat: Flat) => stage.light(hex, flat.points, flat.triangles, root), crown = who.overHead(0.42) - 0.2, hands = crown - 0.34
  const foot = 0.55, tall = hands - foot, gauge = stage.light('#ffd45c', [[-0.16, 0, 0], [0, 0, 1], [0.16, 0, 0], [-0.16, tall, 0], [0, tall, 1], [0.16, tall, 0]], [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4], root), dust = light('#f3dcb8', flatten(patch(1.7, 0.4), 0.3))
  gauge.mesh.position.set(-1.95, foot, 0.2)
  dust.mesh.position.set(0, 0.25, 1)
  const s: StrongScene = {
    stage, who, load, small: layShape(stage, 'small weight', props.barbell.small, load, white), big: layShape(stage, 'big weight', props.barbell.big, load, white), board: layShape(stage, 'board', props.barbell.board, load, white),
    birds, voi, goal: light('#fff1d0', stripe(-2.2, 2.2, 0.07)), gold: light('#ffd45c', stripe(-2.2, 2.2, 0.2)), gauge, dust, tip: 0, pulse: light('#fff1d0', arcBand(1.25, 0, tau, 0.1, 52)), rim: light('#ffd45c', arcBand(1.25, 0, tau, 0.16, 52)), low: light('#ffd45c', patch(0.75, 0.4)), time: 0, lift: 0, y: 1.2, hands, crown,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0]
  return {
    who, root, width: 5.4, lower: 0.3,
    tint: [1.12, 0.78, 0.62],
    hues: ['#ff9f5c', '#ffd45c', '#ff6b4a', '#ff9f5c', '#ffd45c', '#ff6b4a'],
    /** On level 3 the hand pushes the side that hangs. */
    points(show) {
      const { side, upAt } = show.act as Strong
      if (upAt >= 0) return null
      shown[0] = side * 1.25; shown[1] = s.y - 0.2; shown[2] = 0.8
      return shown
    },
    draw(show, seconds) { drawStrong(s, show as Show<Strong>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
