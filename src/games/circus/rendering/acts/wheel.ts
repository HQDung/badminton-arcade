import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coral, gold, lathe, tau } from '../../../../circusShapes'
import { bar, pebble } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Show } from '../../gameplay/show'
import type { Wheel } from '../../gameplay/wheel'
import { arcBand, patch } from './bands'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'
import { drawWheel, hitY, stuckMost, wheelY, wheelZ, type WheelScene } from './wheel.hot'

/** Two posts that carry the wheel, wide enough apart to stand between. */
const posts = (): Piece[] => [
  ...([-1, 1] as const).flatMap((s) => [bar('#8f2f3a', [[s * 1.95, 0.05, -0.75, 0.09], [s * 1.75, 2.6, -0.72, 0.075], [s * 0.28, wheelY, -0.7, 0.07]], { sides: 14 }), lathe(gold, [[0, 0.12], [0.2, 0.12], [0.24, 0.06], [0.24, 0], [0, 0]], s * 1.95, 0, -0.75, 24), pebble(gold, s * 1.75, 2.6, -0.72, 0.24, 0.24, 0.24)]),
  bar(coral, [[-1.88, 1, -0.74, 0.05], [1.88, 1, -0.74, 0.05]], { sides: 12 }), bar(gold, [[0, wheelY, -0.8, 0.1], [0, wheelY, wheelZ - 0.05, 0.1]], { sides: 16 }),
]

export async function makeWheel(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'wheel'), root = actRoot(stage)
  who.root.parent = root
  const stand = stage.geometry.item('wheel posts', posts(), 0, 0, 0, white)
  stand.parent = root
  stand.freezeWorldMatrix()
  const wheel = new TransformNode('wheel', stage.scene)
  wheel.parent = root
  wheel.position.set(0, wheelY, wheelZ)
  layShape(stage, 'dart wheel', props.dartwheel.wheel, wheel, white)
  const light = (hex: string, { points, triangles }: ReturnType<typeof patch>, y = 0, z = 0) => { const made = stage.light(hex, points, triangles, root); made.mesh.position.set(0, y, z); return made }
  const five = [0, 1, 2, 3, 4], hands = who.overHead(0.3)
  const s: WheelScene = {
    stage, who, wheel, balloons: five.map(() => layShape(stage, 'balloon', props.balloon.balloon, root, white)), halos: five.map(() => light('#ff9ac0', patch(0.62, 0.45))), bursts: five.map(() => light('#fff1d0', patch(0.6, 0.3))),
    dart: layShape(stage, 'plunger', props.plunger.plunger, root, white), stuck: Array.from({ length: stuckMost }, () => layShape(stage, 'plunger', props.plunger.plunger, wheel, white)),
    prize: light('#ffd45c', patch(0.95, 0.5)), crown: light('#ffd45c', arcBand(0.5, 0, tau, 0.13, 40)), spot: light('#fff1d0', arcBand(0.44, 0, tau, 0.09, 40), hitY, 0.45), gold: light('#ffd45c', arcBand(0.46, 0, tau, 0.17, 40), hitY, 0.46),
    beam: stage.light('#ffe2a0', [[-0.13, 2.75, 0], [0, 2.75, 0.2], [0.13, 2.75, 0], [-0.13, hitY - 0.45, 0], [0, hitY - 0.45, 1], [0.13, hitY - 0.45, 0]], [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4], root),
    time: 0, ready: 0, since: 9, was: 0, hands,
  }
  s.beam.mesh.position.z = 0.5
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 5, lower: 0.2,
    tint: [1.08, 0.74, 0.78],
    hues: ['#ff7fa8', '#ffd45c', '#8fd0ff', '#ff7fa8', '#ffd45c', '#8fd0ff'],
    draw(show, seconds) { drawWheel(s, show as Show<Wheel>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
