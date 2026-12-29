import { tau } from '../../../../circusShapes'
import { bar, pebble } from '../../../../itemShapes'
import type { Lady } from '../../gameplay/lady'
import type { Show } from '../../gameplay/show'
import { arcBand, patch } from './bands'
import { drawLady, ringR, type LadyScene } from './lady.hot'
import { actRoot, dressed, layShape, partner, type ActView, type Backstage } from './view'

const hexes = ['#a98bff', '#ff7fa8', '#5fe0d0'] as const

export async function makeLady(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, lady] = await Promise.all([dressed(back, 'lady'), partner(back, '#e88fb4', '#b98ae0')])
  who.root.parent = root
  lady.root.parent = root
  const rings = Array.from({ length: 6 }, () => layShape(stage, 'hoop', props.hoop.hoop, root, white)), band = arcBand(ringR, 0, tau, 0.24, 52), gold = arcBand(ringR, 0, tau, 0.42, 52), round = patch(1, 0.25)
  const arm: [number, number, number] = [0.35, 0, 0.75]
  const cloud = stage.geometry.item('storm cloud', [
    pebble('#8f88b8', 0, 0.04, 0, 0.72, 0.5, 0.44), pebble('#a59ecb', -0.32, -0.04, 0.03, 0.5, 0.36, 0.38), pebble('#a59ecb', 0.34, -0.02, 0.03, 0.54, 0.4, 0.4), pebble('#7d76a6', 0, -0.11, 0.02, 0.9, 0.24, 0.4),
    bar('#ffd45c', [[0.06, -0.16, 0.12, 0.03], [-0.05, -0.3, 0.13, 0.034], [0.05, -0.31, 0.13, 0.034], [-0.04, -0.48, 0.13, 0.008]], { sides: 6 }),
  ], 0, 0, 0, white)
  cloud.parent = root
  const storm = patch(0.85, 0.3)
  const s: LadyScene = {
    clouds: Array.from({ length: 6 }, (_, i) => i ? cloud.clone('storm cloud', root) : cloud), storms: Array.from({ length: 6 }, () => stage.light('#ff5a4a', storm.points, storm.triangles, root)),
    stage, who, lady, rings, rims: rings.map((_, i) => stage.light(hexes[i % 3], band.points, band.triangles, root)), gold: stage.light('#ffd45c', gold.points, gold.triangles, root), aura: stage.light('#b9a4ff', round.points, round.triangles, root),
    pillows: [0, 1, 2].map(() => layShape(stage, 'pillow', props.pillow.pillow, root, white)), time: 0, y: 2, fellFrom: 2, was: 'play', tilt: 0, flash: 0, arm, lead: { arm, other: arm, foot: [0.13, 0, 0], head: [-0.35, -0.1] },
  }
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 6, lower: 0.5,
    tint: [0.82, 0.62, 1.12],
    hues: ['#a98bff', '#ff7fa8', '#a98bff', '#5fe0d0', '#a98bff', '#ff7fa8'],
    draw(show, seconds) { drawLady(s, show as Show<Lady>, seconds) },
    dispose() { who.dispose(); lady.dispose(); root.dispose() },
  }
}
