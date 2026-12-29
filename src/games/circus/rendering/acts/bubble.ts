import type { Bubble } from '../../gameplay/bubble'
import type { Show } from '../../gameplay/show'
import { arcBand, patch, type Flat } from './bands'
import { drawBubble, half, middle, type BubbleScene } from './bubble.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

export async function makeBubble(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'bubble'), turn = Math.PI * 2
  who.root.parent = root
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root)
  const s: BubbleScene = {
    stage, who, wand: layShape(stage, 'wand', props.wand.wand, root, white),
    goal: [0.022, 0.05, 0.022].map((wide) => light('#ffd45c', arcBand(1, 0, turn, wide, 72))),
    fill: light('#ffd45c', patch(1, 0.9, 48)), skin: light('#bfe8ff', patch(1, 0.94, 48)), rim: light('#e6f7ff', arcBand(0.97, 0, turn, 0.06, 72)), shine: light('#ffffff', arcBand(0.2, Math.PI * 0.55, Math.PI * 1.15, 0.1, 16, (t) => Math.sin(t * Math.PI))),
    drops: Array.from({ length: 14 }, () => light('#dff4ff', patch(0.1, 0.5, 12))), time: 0, popped: 1,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [1.35, 1.7, 0.4]
  return {
    who, root, width: 5.2, lower: 0.3, half, middle,
    tint: [0.7, 0.9, 1.2],
    hues: ['#8fd0ff', '#ff9fd0', '#ffd45c', '#8fd0ff', '#ff9fd0', '#ffd45c'],
    /** The hand presses beside the player, not over the bubble. */
    points() { return shown },
    draw(show, seconds) { drawBubble(s, show as Show<Bubble>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
