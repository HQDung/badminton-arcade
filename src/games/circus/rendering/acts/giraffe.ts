import type { Giraffe } from '../../gameplay/giraffe'
import type { Show } from '../../gameplay/show'
import { makeBeast } from './animal'
import { arcBand, patch, type Flat } from './bands'
import { drawGiraffe, half, middle, type GiraffeScene } from './giraffe.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

export async function makeGiraffe(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, beast] = await Promise.all([dressed(back, 'giraffe'), makeBeast(back, 'huou', root)])
  who.root.parent = root
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root), ring = () => layShape(stage, 'ring', props.quoit.quoit, root, white)
  const s: GiraffeScene = {
    stage, who, beast, ring: ring(), worn: [ring(), ring(), ring()], dots: Array.from({ length: 9 }, () => light('#fff1d0', patch(0.07, 0.6, 12))),
    mark: light('#ffd45c', arcBand(0.26, 0, Math.PI * 2, 0.06, 40)), head: light('#ffd45c', patch(0.95, 0.3, 40)), halo: light('#ffd45c', arcBand(0.42, 0, Math.PI * 2, 0.045, 48)), time: 0, bulbs: 0,
    gusts: Array.from({ length: 9 }, () => light('#cfeeff', { points: [[-0.55, 0, 0], [0.1, 0.03, 0.7], [0.1, -0.03, 0.7], [0.32, 0, 1]], triangles: [0, 2, 1, 1, 2, 3] })), door: light('#ffd9a0', { points: patch(0.95, 0.6, 36).points.map(([x, y, k]) => [x, y * 0.26, k] as const), triangles: patch(0.95, 0.6, 36).triangles }),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 5.4, lower: 0.3, half, middle,
    tint: [1.15, 0.95, 0.7],
    hues: ['#ffd45c', '#ff9f5c', '#5fe0d0', '#ffd45c', '#ff9f5c', '#5fe0d0'],
    /** The hand taps the very head; while it learns that is enough. */
    points(show) {
      const act = show.act as Giraffe
      if (act.thrown >= 0 || act.aiming || act.up < 0.95) return null
      // Against the wind: that far beside the head.
      shown[0] = (act.headX - act.wind) * half; shown[1] = middle + act.headY * half
      return shown
    },
    draw(show, seconds) { drawGiraffe(s, show as Show<Giraffe>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
