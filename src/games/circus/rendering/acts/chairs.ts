import type { Chairs } from '../../gameplay/chairs'
import type { Show } from '../../gameplay/show'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { gold } from '../../../../circusShapes'
import { bar, pebble } from '../../../../itemShapes'
import { ringData } from '../../../../roundShapes'
import { propGroups } from '../props'
import { drawChairs, wheelSize, type ChairsScene } from './chairs.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const most = 12

export async function makeChairs(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'chairs'), root = actRoot(stage)
  who.root.parent = root
  const tower = new TransformNode('tower', stage.scene)
  tower.parent = root
  const colours = propGroups.chair.map((group) => layShape(stage, 'chair', props.chair[group], tower, white))
  const chairs = Array.from({ length: most }, (_, i) => {
    const mesh = i < colours.length ? colours[i] : colours[i % colours.length].clone('chair', tower)
    mesh.setEnabled(false)
    return mesh
  })
  const wheels = ([[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]] as const).map(([x, z]) => {
    // A little gold wheel with a dark tyre; one light spoke shows that it turns.
    const mesh = stage.geometry.item('tower wheel', [{ hex: '#3a3142', shape: ringData(wheelSize - 0.018, 0.018, 24) }, { hex: gold, shape: ringData(wheelSize - 0.045, 0.012, 20) }, ...[0, 1, 2].map((i) => { const a = i / 3 * Math.PI, r = wheelSize - 0.03; return bar(i ? gold : '#fff3dc', [[-Math.cos(a) * r, -Math.sin(a) * r, 0, 0.007], [Math.cos(a) * r, Math.sin(a) * r, 0, 0.007]], { sides: 6 }) })], 0, 0, 0, white)
    mesh.parent = tower
    mesh.position.set(x, wheelSize, z)
    return mesh
  })
  const rope = stage.geometry.item('chair rope', [
    bar('#f2e4c4', [[0, 0.98, -0.2, 0.014], [0, 6, -0.1, 0.014], [0, 12, 0, 0.014]], { sides: 7 }),
    bar(gold, [[0, 1.02, -0.2, 0.016], [0.05, 0.96, -0.21, 0.016], [0.04, 0.9, -0.22, 0.016], [-0.02, 0.88, -0.22, 0.014]], { sides: 8 }), pebble(gold, 0, 1.04, -0.2, 0.06, 0.08, 0.06),
  ], 0, 0, 0, white)
  rope.parent = root
  // A strip of light one metre high, soft at both sides.
  const strip = [[-0.24, 0, 0], [0, 0, 1], [0.24, 0, 0], [-0.24, 1, 0], [0, 1, 0.8], [0.24, 1, 0]] as const, joined = [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]
  const line = stage.light('#fff1d0', strip, joined, root), hit = stage.light(gold, strip, joined, root)
  stage.keepLit([...root.getChildMeshes()])
  const s: ChairsScene = { stage, who, tower, chairs, wheels, rope, line, hit, shone: 0, time: 0, tilt: 0, aside: 0, height: 0, x: 0, was: 'play', lostX: 0, lostY: 0, lostSpeed: 0, ropeUp: 0, flip: 0, crown: who.overHead(0.24) }
  return {
    who, root, width: 5.6,
    hues: ['#ffe3a0', '#ffd45c', '#fff1d0', '#ffb35c', '#ffe3a0', '#ffd45c'],
    draw(show, seconds) { drawChairs(s, show as Show<Chairs>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
