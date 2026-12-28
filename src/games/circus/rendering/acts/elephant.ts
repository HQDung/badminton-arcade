import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coral, gold, lathe } from '../../../../circusShapes'
import { pebble } from '../../../../itemShapes'
import type { Elephant } from '../../gameplay/elephant'
import type { Show } from '../../gameplay/show'
import { makeBeast } from './animal'
import { patch } from './bands'
import { makeDove } from './doves'
import { arcPieces, drawElephant, drops, fireY, half, links, middle, torchSize, torchZ, type ElephantScene } from './elephant.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

export async function makeElephant(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, beast] = await Promise.all([dressed(back, 'elephant'), makeBeast(back, 'voi', root)])
  who.root.parent = root
  const rug = layShape(stage, 'rug', props.finery.rug, beast.body, white), crest = layShape(stage, 'crest', props.finery.crest, beast.body, white)
  rug.position.set(0, 3.1, 0.05)
  crest.position.set(0, 2.98, 2.3); crest.rotation.x = -0.35
  // One link made the trunk; the others are the same one again.
  const first = beast.trunk!, trunk = Array.from({ length: links }, (_, i) => { const link = i ? first.clone('trunk', root) : first; link.parent = root; link.rotationQuaternion = Quaternion.Identity(); return link })
  const torches = Array.from({ length: 4 }, () => { const mesh = layShape(stage, 'torch', props.torch.stand, root, white); mesh.scaling.setAll(torchSize); return mesh })
  const flames = torches.map(() => layShape(stage, 'flame', props.torch.flame, root, white))
  const papers = torches.map(() => {
    const bunch = new TransformNode('paper flowers', stage.scene)
    bunch.parent = root
    for (const [x, turn] of [[-0.12, 0.5], [0, 0], [0.12, -0.5]]) { const rose = layShape(stage, 'paper flower', props.rose.rose, bunch, white); rose.position.set(x, 0, 0.04); rose.rotation.z = turn; rose.scaling.setAll(1.6) }
    return bunch
  })
  const glow = (hex: string, r: number, core: number) => { const { points, triangles } = patch(r, core); return stage.light(hex, points, triangles, root) }
  // The water: a strip four points wide, bright in its middle.
  const strip = Array.from({ length: (arcPieces + 1) * 4 }, (_, i) => [0, 0, i % 4 === 1 || i % 4 === 2 ? Math.min(1, (arcPieces - Math.floor(i / 4)) / 4) : 0] as const), joins = Array.from({ length: arcPieces }, (_, i) => [0, 1, 2].flatMap((k) => { const p = i * 4 + k; return [p, p + 1, p + 4, p + 1, p + 5, p + 4] })).flat()
  const water = stage.light('#7fd8ff', strip, joins, root, true)
  water.mesh.alwaysSelectAsActiveMesh = true
  const drop = stage.geometry.item('drop', [pebble('#bfeeff', 0, 0, 0, 0.1, 0.13, 0.1)], 0, 0, 0, white)
  drop.parent = root
  // A stool with a round red cushion for each dove.
  const stool = stage.geometry.item('stool', [lathe(gold, [[0, 0.5], [0.05, 0.5], [0.045, 0.1], [0.2, 0.03], [0.21, 0], [0, 0]], 0, 0, 0, 20), lathe(coral, [[0, 0.6], [0.13, 0.595], [0.19, 0.56], [0.2, 0.53], [0.17, 0.49], [0, 0.49]], 0, 0, 0, 26)], 0, 0, 0, white)
  stool.parent = root
  const s: ElephantScene = {
    doves: Array.from({ length: 4 }, () => makeDove(back, root, 1.25)), stools: Array.from({ length: 4 }, (_, i) => i ? stool.clone('stool', root) : stool),
    stage, who, beast, trunk, stands: torches, flames, papers, halos: torches.map(() => glow('#ff9a3c', 0.75, 0.2)), reds: torches.map(() => glow('#ff3b2a', 0.85, 0.3)),
    water, waterAt: new Float32Array((arcPieces + 1) * 12), splash: glow('#a8ecff', 0.4, 0.3), drops: Array.from({ length: drops }, (_, i) => { const mesh = i ? drop.clone('drop', root) : drop; return mesh }),
    heat: new Float32Array(4), time: 0, lift: 0, flow: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0]
  return {
    who, root, width: 5.8, half, middle, lower: 0.95,
    tint: [0.72, 0.72, 1.08],
    hues: ['#8fd0ff', '#ff9a3c', '#8fd0ff', '#ffd45c', '#8fd0ff', '#ff9a3c'],
    /** The hand leads the water onto the fire and stays there. */
    points(show) {
      const { fires, aim, led } = show.act as Elephant, fire = fires.find(({ heat }) => heat > 0)
      if (!fire || (led && Math.abs(fire.x - aim) < 0.2)) return null
      const t = Math.min(1, s.time * 1.1 % 2)
      shown[0] = (aim + (fire.x - aim) * t) * half; shown[1] = fireY; shown[2] = torchZ
      return shown
    },
    draw(show, seconds) { drawElephant(s, show as Show<Elephant>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
