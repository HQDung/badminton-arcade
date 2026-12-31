import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { holes, type Rabbits } from '../../gameplay/rabbits'
import type { Show } from '../../gameplay/show'
import { hatHeight } from '../propSizes'
import { arcBand, patch, type Flat } from './bands'
import { drawRabbits, half, middle, type RabbitsScene } from './rabbits.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })

export async function makeRabbits(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'rabbits')
  who.root.parent = root
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root)
  const s: RabbitsScene = {
    stage, who, time: 0,
    holes: holes.map(([hx, hy]) => {
      const x = hx * half, y = middle + hy * half, hat = layShape(stage, 'top hat', props.tophat.tophat, root, white), bird = new TransformNode('raven', stage.scene)
      // Mouth up, its brim where they look out.
      hat.position.set(x, y - 0.02, 0); hat.rotation.z = Math.PI; hat.scaling.setAll(1.25)
      bird.parent = root
      layShape(stage, 'raven', props.raven.body, bird, white)
      const wing = (side: 'left' | 'right') => { const mesh = layShape(stage, 'raven wing', props.raven[side], bird, white); mesh.position.set(side === 'left' ? -0.09 : 0.09, 0.05, 0.02); return mesh }
      // A little light under each hat holds it in the air.
      const under = light('#d9b8ff', flatten(patch(0.55, 0.3), 0.22))
      under.mesh.position.set(x, y - hatHeight * 1.25 - 0.08, -0.05)
      under.glow(0.5)
      return { rabbit: layShape(stage, 'rabbit', props.rabbit.rabbit, root, white), raven: bird, left: wing('left'), right: wing('right'), glow: light('#ffd45c', patch(0.66, 0.35)), red: light('#ff4a3c', patch(0.66, 0.35)), smoke: light('#efe6ff', patch(0.7, 0.45)), ring: light('#fff1d0', flatten(arcBand(0.6, 0, Math.PI * 2, 0.09, 40), 0.35)) }
    }),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 5.1, half, middle,
    tint: [0.95, 0.72, 1.15],
    hues: ['#d9a0ff', '#ffd45c', '#8fd0ff', '#d9a0ff', '#ffd45c', '#8fd0ff'],
    points(show) {
      const act = show.act as Rabbits, pop = act.pops.find((p) => !p.raven && p.caught < 0)
      if (!pop) return null
      shown[0] = holes[pop.hole][0] * half; shown[1] = middle + holes[pop.hole][1] * half + 0.35
      return shown
    },
    draw(show, seconds) { drawRabbits(s, show as Show<Rabbits>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
