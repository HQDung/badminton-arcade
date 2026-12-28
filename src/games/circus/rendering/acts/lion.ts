import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { tau } from '../../../../circusShapes'
import { bar, pebble } from '../../../../itemShapes'
import type { Lion } from '../../gameplay/lion'
import type { Show } from '../../gameplay/show'
import { drumWide } from '../propSizes'
import { makeBeast } from './animal'
import { arcBand, patch, type Flat } from './bands'
import { drawLion, fromX, lionX, wide, type LionScene } from './lion.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })
const coat = '#e0a552', dark = '#4a2c1c'

export async function makeLion(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, lion] = await Promise.all([dressed(back, 'lion'), makeBeast(back, 'sutu', root)])
  who.root.parent = root
  const drum = layShape(stage, 'drum', props.seaband.drum, root, white)
  drum.position.set(lionX, 0, 0.1); drum.scaling.set(wide / drumWide, 1, wide / drumWide)
  // Its eyes, shut and open, lie on the front of the face; the lids hide the ones it has in the safari.
  const face = new TransformNode('lion face', stage.scene)
  face.parent = lion.root
  const on = (name: string, pieces: Parameters<typeof stage.geometry.item>[1]) => { const made = stage.geometry.item(name, pieces, 0, 0, 0, white); made.parent = face; return made }
  on('lids', ([-1, 1] as const).map((s) => pebble(coat, s * 0.27, 1.27, 1.05, 0.1, 0.2, 0.18)))
  const eye = (made: ReturnType<typeof on>, s: number) => { made.position.set(s * 0.15, 1.27, 1.25); return made }
  const shut = [-1, 1].map((s) => eye(on('shut eye', [bar(dark, [[-0.075, 0.02, -0.01, 0.014], [-0.04, -0.018, 0.008, 0.016], [0.04, -0.018, 0.008, 0.016], [0.075, 0.02, -0.01, 0.014]], { sides: 8 })]), s))
  const open = [-1, 1].map((s) => eye(on('open eye', [pebble('#ffffff', 0, 0, 0, 0.17, 0.19, 0.08), pebble(dark, -s * 0.015, -0.005, 0.034, 0.085, 0.1, 0.04), pebble('#ffffff', 0.018, 0.025, 0.054, 0.028, 0.028, 0.014)]), s))
  // Ten flowers round the mane.
  const blooms = Array.from({ length: 10 }, (_, i) => {
    const bloom = layShape(stage, 'bloom', [props.crown.pink, props.crown.white, props.crown.blue][i % 3], face, white), way = (i % 2 ? -1 : 1) * (0.3 + Math.floor(i / 2) * 0.48)
    bloom.position.set(Math.sin(way) * 0.47, 1.25 + Math.cos(way) * 0.47, 0.92)
    return bloom
  })
  const crown = layShape(stage, 'crown', props.crown.crown, face, white)
  crown.position.set(0, 1.74, 0.76)
  const light = (hex: string, flat: Flat) => stage.light(hex, flat.points, flat.triangles, root)
  const s: LionScene = {
    stage, who, lion, shut, open, blooms, crown, held: layShape(stage, 'bloom', props.crown.pink, root, white), heldCrown: layShape(stage, 'crown', props.crown.crown, root, white),
    bubble: light('#cfeeff', arcBand(0.17, 0, tau, 0.1, 30)), gold: light('#ffd45c', flatten(patch(0.75, 0.45), 0.24)), red: light('#ff5a4a', flatten(patch(0.75, 0.45), 0.24)), wake: light('#ff6a4a', patch(1.5, 0.35)),
    gaze: light('#ff5a4a', flatten(patch(0.5, 0.6), 0.34)), beam: stage.light('#ff7a5a', [[0, 0, 1], [-1, 0, 0], [0, 0, 0.55], [1, 0, 0]], [0, 1, 2, 0, 2, 3], root, true), beamAt: new Float32Array(12), noise: [0, 1, 2].map(() => light('#ff6a4a', flatten(arcBand(0.5, 0, tau, 0.09, 36), 0.26))),
    time: 0, steps: 0, x: fromX, rise: 0, ready: 0,
  }
  s.beam.mesh.alwaysSelectAsActiveMesh = true
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 6.7, lower: 0.35,
    tint: [0.66, 0.66, 1.05],
    hues: ['#a98bff', '#8fa8ff', '#a98bff', '#ffd45c', '#8fa8ff', '#a98bff'],
    draw(show, seconds) { drawLion(s, show as Show<Lion>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
