import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { spotOf, type Pairs } from '../../gameplay/pairs'
import type { Show } from '../../gameplay/show'
import { arcBand, patch, type Flat } from './bands'
import { drawPairs, half, middle, type PairsScene } from './pairs.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })

export async function makePairs(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'pairs')
  who.root.parent = root
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root)
  const s: PairsScene = {
    stage, who, time: 0,
    cards: Array.from({ length: 9 }, () => {
      const node = new TransformNode('card', stage.scene)
      node.parent = root
      layShape(stage, 'card', props.card.card, node, white)
      const pictures = [props.card.sun, props.card.heart, props.card.leaf, props.card.fish, props.card.drop].map((shape) => { const mesh = layShape(stage, 'picture', shape, node, white); mesh.position.z = 0.08; mesh.scaling.setAll(1.1); return mesh })
      return { node, pictures, glow: light('#ffd45c', patch(1.05, 0.4)), ring: light('#fff1d0', flatten(arcBand(0.6, 0, Math.PI * 2, 0.09, 40), 0.3)), face: 0 }
    }),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 5.1, half, middle,
    tint: [0.8, 0.75, 1.2],
    hues: ['#d9a0ff', '#ffd45c', '#8fd0ff', '#d9a0ff', '#ffd45c', '#8fd0ff'],
    /** The hand turns up one and then its like, while that is being learnt. */
    points(show) {
      const act = show.act as Pairs
      if (act.stage !== 'pick' || act.open.length > (act.way === 3 ? 2 : 1)) return null
      const first = act.open[0], i = first === undefined ? act.cards.findIndex((c) => !c.got) : act.cards.findIndex((c, k) => !act.open.includes(k) && c.face === act.cards[first].face)
      if (i < 0) return null
      const [a, b] = spotOf(act, i)
      shown[0] = a * half; shown[1] = middle + b * half
      return shown
    },
    draw(show, seconds) { drawPairs(s, show as Show<Pairs>, seconds) },
    dispose() { who.root.scaling.setAll(who.root.scaling.x / 0.88); who.dispose(); root.dispose() },
  }
}
