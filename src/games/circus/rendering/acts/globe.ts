import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { count, coral, gold, lathe, tau } from '../../../../circusShapes'
import { bar } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import { placed, ringData, type Ring } from '../../../../roundShapes'
import type { Globe } from '../../gameplay/globe'
import type { Show } from '../../gameplay/show'
import { size } from '../performer.hot'
import { arcBand } from './bands'
import { ballR, centreY, drawGlobe, rideR, slotX, slotY, small, type GlobeScene } from './globe.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** A star of light, `r` to its points. */
function star(r: number): ReturnType<typeof arcBand> {
  const points: [number, number, number][] = [[0, 0, 1]], triangles: number[] = []
  for (let i = 0; i < 10; i++) { const a = i / 10 * tau + Math.PI / 2, k = i % 2 ? r * 0.48 : r; points.push([Math.cos(a) * k, Math.sin(a) * k, 0.85]); triangles.push(0, i + 1, (i + 1) % 10 + 1) }
  return { points, triangles }
}
/** The ball: thin steel hoops from pole to pole and across, wide enough apart to see everything inside. */
function ballPieces(): Piece[] {
  const steel = '#8d8aa8', hoop = (hex: string, r: number, thick: number, y: number, turn: readonly [number, number, number]): Piece => ({ hex, shape: placed(ringData(r, thick, 56, 6), 0, centreY + y, 0, turn) })
  return [
    ...count(6, (i) => [hoop(steel, ballR, 0.016, 0, [Math.PI / 2, i / 6 * Math.PI + Math.PI / 12, 0])]),
    ...[-0.75, -0.45, -0.15, 0.15, 0.45, 0.75].map((k) => hoop(steel, ballR * Math.sqrt(1 - k * k), 0.014, ballR * k, [0, 0, 0])),
    // The round they ride on.
    hoop(gold, ballR, 0.045, 0, [Math.PI / 2, 0, 0]),
    // Its feet.
    lathe(coral, [[0, 0.3], [1.15, 0.3], [1.2, 0.27], [1.35, 0.06], [1.35, 0], [0, 0]], 0, 0, 0, 40),
    ...count(5, (i) => { const a = i / 5 * tau + 0.3; return [bar(gold, [[Math.cos(a) * 1.05, 0.2, Math.sin(a) * 1.05, 0.05], [Math.cos(a) * 1.25, 0.65, Math.sin(a) * 1.25, 0.045], [Math.cos(a) * 1.5, 1.12, Math.sin(a) * 1.5, 0.04]] satisfies Ring[], { sides: 10 })] }),
  ]
}

export async function makeGlobe(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'globe'), root = actRoot(stage)
  const node = (name: string, parent: TransformNode = root) => { const made = new TransformNode(name, stage.scene); made.parent = parent; return made }
  const ball = stage.geometry.item('steel ball', ballPieces(), 0, 0, 0, white)
  ball.parent = root
  ball.freezeWorldMatrix()
  const pivot = node('ride'), bike = node('bike', pivot)
  bike.scaling.setAll(1.12)
  layShape(stage, 'motorbike', props.motorbike.motorbike, bike, white)
  // The rider is smaller than in the ring, so that the ball looks as big as it should.
  who.root.parent = bike
  who.root.scaling.setAll(size * small)
  // Those who cross are rubber chickens, each on a bike of its own.
  const others = [0, 1, 2].map(() => {
    const made = node('crossing bike')
    made.rotationQuaternion = Quaternion.Identity()
    layShape(stage, 'motorbike', props.motorbike.motorbike, made, white)
    const chicken = layShape(stage, 'chicken', props.chicken.chicken, made, white)
    chicken.position.set(-0.1, 1.2, 0)
    chicken.scaling.setAll(1.9)
    chicken.rotation.y = Math.PI / 2
    made.setEnabled(false)
    return made
  })
  const bags = [0, 1, 2].map(() => { const bag = layShape(stage, 'air bag', props.balloon.balloon, pivot, white); bag.setEnabled(false); return bag })
  const light = (hex: string, { points, triangles }: ReturnType<typeof arcBand>, z = 0.1) => { const made = stage.light(hex, points, triangles, root); made.mesh.position.set(0, centreY, z); return made }
  const s: GlobeScene = {
    stage, who, pivot, bike, bags, others,
    star: light('#ffd45c', star(0.42)), halo: light('#ffd45c', arcBand(0.55, 0, tau, 0.07, 48)), goal: light('#8fd0ff', arcBand(0.3, 0, tau, 0.08, 32)),
    danger: [0, 1, 2].map(() => light('#ff4f3a', arcBand(rideR - 0.12, -0.36, 0.36, 0.42, 18, (t) => Math.min(1, Math.sin(t * Math.PI) * 2.2)), 0.2)),
    slots: Array.from({ length: 10 }, (_, i) => { const made = light('#ffd45c', star(0.27)); made.mesh.position.set(slotX(i), slotY(i), 0.1); return made }), flying: light('#ffd45c', star(0.3)),
    had: 0, flown: 9,
    track: light('#8fd0ff', arcBand(rideR, 0, tau, 0.1, 80)), trail: light('#5fe0d0', arcBand(rideR - 0.08, -1.25, -0.1, 0.12, 24, (t) => t * t)),
    time: 0, angle: -Math.PI / 2, facing: 0, fellAt: 0, was: 'play',
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.5]
  return {
    // The finger is measured from the middle of the ball.
    who, root, width: 6.4, half: rideR, middle: centreY,
    tint: [0.66, 0.7, 1.2],
    hues: ['#5fe0d0', '#ff7fa8', '#8fa8ff', '#5fe0d0', '#ff7fa8', '#8fa8ff'],
    /** The hand draws the finger to the very star. */
    points(show) {
      const act = show.act as Globe
      shown[0] = Math.cos(act.star) * rideR; shown[1] = centreY + Math.sin(act.star) * rideR
      return shown
    },
    draw(show, seconds) { drawGlobe(s, show as Show<Globe>, seconds) },
    dispose() { who.root.scaling.setAll(size); who.dispose(); root.dispose() },
  }
}
