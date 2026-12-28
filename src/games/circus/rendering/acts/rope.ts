import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { coral, count, cream, gold, lathe, sheet, tau } from '../../../../circusShapes'
import { bar, pebble } from '../../../../itemShapes'
import { movedPieces, shade, type Piece } from '../../../../peopleShapes'
import type { Ring } from '../../../../roundShapes'
import type { Rope } from '../../gameplay/rope'
import type { Show } from '../../gameplay/show'
import { teal } from '../props'
import type { Winged } from './doves.hot'
import { drawRope, netY, ropeEnd, ropeY, ropeYaw, streaks, type RopeScene } from './rope.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** One end of the rope: a mast on spread feet with rungs, and a round stand at the top. It looks along +z to the other end. */
function mast(): Piece[] {
  const top = ropeY - 0.03, dark = '#3a3142'
  return [
    ...([-1, 1] as const).flatMap((s) => [
      bar(gold, [[s * 0.5, 0.04, -0.5, 0.042], [s * 0.3, top * 0.5, -0.46, 0.038], [s * 0.17, top - 0.05, -0.42, 0.036]], { sides: 12 }),
      bar(gold, [[s * 0.42, 0.04, 0.02, 0.034], [s * 0.2, top - 0.08, -0.22, 0.03]], { sides: 10 }),
      ...([[s * 0.5, -0.5], [s * 0.42, 0.02]] as const).map(([x, z]) => lathe(dark, [[0, 0.07], [0.06, 0.07], [0.09, 0.03], [0.09, 0], [0, 0]], x, 0, z)),
    ]),
    ...count(7, (i) => { const t = (i + 0.7) / 7.6, y = top * t, x = 0.5 - (0.5 - 0.17) * t ** 0.9; return [bar(cream, [[-x, y, -0.5 + 0.08 * t, 0.022], [x, y, -0.5 + 0.08 * t, 0.022]], { sides: 8 })] }),
    // The stand, with a scalloped hem.
    lathe(coral, [[0, 0], [0.4, 0], [0.42, -0.015], [0.42, -0.06], [0.38, -0.075], [0, -0.075]], 0, top, -0.42, 36),
    lathe('#f3d9b0', [[0, 0.012], [0.36, 0.012], [0.37, 0], [0, 0]], 0, top, -0.42, 32),
    ...count(12, (i) => [sheet(i % 2 ? cream : coral, (u, v) => { const a = (i + u) / 12 * tau; return [Math.sin(a) * 0.425, top - 0.03 - v * (0.08 + 0.09 * Math.sin(u * Math.PI)), -0.42 + Math.cos(a) * 0.425] }, 6, 2, 0.012)]),
    lathe(gold, [[0, 0.09], [0.035, 0.08], [0.05, 0.04], [0.04, 0], [0, 0]], 0, top, 0.0, 14),
  ]
}
/** The net's own middle is at y = 0 at its edge, so that it can sink deeper when somebody lands in it. */
const netWide = 1.35, netLong = 2.6
const sag = (x: number, z: number) => -0.24 * (1 - (x / netWide) ** 2) * (1 - (z / netLong) ** 2)
function net(): Piece[] {
  const line = (from: readonly [number, number], to: readonly [number, number]): Ring[] => Array.from({ length: 9 }, (_, i): Ring => { const t = i / 8, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t; return [x, sag(x, z), z, 0.0085] })
  return [
    ...count(9, (i) => { const x = ((i + 1) / 10 * 2 - 1) * netWide; return [bar('#cfd6ea', line([x, -netLong], [x, netLong]), { sides: 5, smooth: 1 })] }),
    ...count(17, (i) => { const z = ((i + 1) / 18 * 2 - 1) * netLong; return [bar('#cfd6ea', line([-netWide, z], [netWide, z]), { sides: 5, smooth: 1 })] }),
    bar(coral, [[-netWide, 0, -netLong, 0.03], [netWide, 0, -netLong, 0.03], [netWide, 0, netLong, 0.03], [-netWide, 0, netLong, 0.03], [-netWide, 0, -netLong + 0.02, 0.03]], { sides: 8, smooth: 1 }),
  ]
}
const netPosts = (): Piece[] => ([-1, 1] as const).flatMap((s) => ([-1, 1] as const).flatMap((d) => [
  bar(teal, [[s * (netWide + 0.28), 0.02, d * (netLong + 0.16), 0.036], [s * (netWide + 0.02), netY + 0.02, d * (netLong + 0.02), 0.03]], { sides: 10 }),
  pebble(gold, s * (netWide + 0.02), netY + 0.05, d * (netLong + 0.02), 0.09, 0.09, 0.09),
]))

export async function makeRope(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'rope'), root = actRoot(stage)
  who.root.parent = root
  const along = new TransformNode('rope way', stage.scene)
  along.parent = root
  along.rotation.y = ropeYaw
  const lay = (name: string, pieces: Piece[], parent: TransformNode) => { const mesh = stage.geometry.item(name, pieces, 0, 0, 0, white); mesh.parent = parent; return mesh }
  lay('masts', [...movedPieces(mast(), 0, 0, -ropeEnd), ...movedPieces(mast(), 0, 0, ropeEnd, [0, Math.PI, 0])], along)
  lay('net posts', netPosts(), along)
  const mesh = lay('net', net(), along)
  mesh.position.y = netY
  // A metre of rope along z from its joint, laid in twists; each half is drawn out to the feet.
  const strand = [...count(3, (k) => [bar(k ? '#e8d3a6' : shade('#e8d3a6', 0.86), Array.from({ length: 25 }, (_, i): Ring => { const a = i / 24 * tau * 5 + k / 3 * tau; return [Math.cos(a) * 0.011, Math.sin(a) * 0.011, i / 24, 0.0125] }), { sides: 5, smooth: 1 })])]
  const halves = [lay('rope', strand, along), lay('rope', strand, along)]
  const pole = layShape(stage, 'pole', props.pole.pole, root, white), balloon = layShape(stage, 'balloon', props.balloon.balloon, root, white)
  pole.rotationQuaternion = Quaternion.Identity()
  pole.scaling.set(1, 1.7, 1.7)
  for (const half of halves) half.scaling.set(1.6, 1.6, 1)
  // The light the pole has to stay in: a wedge to each side of the chest, soft towards its edges.
  const wedge = [[0, 0, 0.9], [1.95, 1, 0], [1.95, 0.72, 0.55], [1.95, -0.72, 0.55], [1.95, -1, 0], [-1.95, 1, 0], [-1.95, 0.72, 0.55], [-1.95, -0.72, 0.55], [-1.95, -1, 0]] as const, fan = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 5, 6, 0, 6, 7, 0, 7, 8]
  const zone = [stage.light('#ffd98a', wedge, fan, root), stage.light('#8fa8ff', wedge, fan, root)]
  // Wind one can see: long thin breaths of light.
  const breaths = Array.from({ length: streaks }, () => stage.light('#dfe8ff', [[-1, 0, 0], [0.2, 0.035, 1], [0.2, -0.035, 1], [1, 0, 0]], [0, 1, 2, 1, 3, 2], root))
  const birds = Array.from({ length: 4 }, (): Omit<Winged, 'glow'> => {
    const node = new TransformNode('dove on the pole', stage.scene), wing = (side: 'left' | 'right') => { const part = layShape(stage, 'dove wing', props.dove[side], node, white); part.position.set(side === 'left' ? -0.09 : 0.09, 0.05, 0.02); return part }
    node.parent = root
    node.scaling.setAll(1.05)
    layShape(stage, 'dove', props.dove.body, node, white)
    node.setEnabled(false)
    return { root: node, left: wing('left'), right: wing('right') }
  })
  stage.keepLit([...root.getChildMeshes()])
  const s: RopeScene = { stage, who, pole, balloon, net: mesh, halves, zone, birds, breaths, time: 0, x: 0, y: ropeY, z: 0, stride: 0, before: -1, was: 'play', fell: 0, bounce: 0, bounceSpeed: 0, poleY: 0, poleSpeed: 0, side: 1, floatAt: 99, floatSide: 1, floatX: 0, floatY: 0, floatZ: 0 }
  return {
    who, root, width: 5.4,
    tint: [0.66, 0.8, 1.16],
    hues: ['#5f7fd8', '#8fa8ff', '#6f8fe8', '#a9bcff', '#5f7fd8', '#8fa8ff'],
    draw(show, seconds) { drawRope(s, show as Show<Rope>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
