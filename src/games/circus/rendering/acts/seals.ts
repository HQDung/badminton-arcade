import { tau } from '../../../../circusShapes'
import { askedSeal, seatAt, type Seals } from '../../gameplay/seals'
import type { Show } from '../../gameplay/show'
import { drumHigh } from '../propSizes'
import { makeBeasts } from './animal'
import { arcBand, patch, type Flat } from './bands'
import { big, boxTop, drawSeals, half, middle, noseY, type SealsScene } from './seals.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const hexes = ['#ff7f9c', '#ffd45c', '#5fe0d0'] as const
const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })

export async function makeSeals(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, seals] = await Promise.all([dressed(back, 'seals'), makeBeasts(back, 'haicau', root, 3)])
  who.root.parent = root
  for (const i of [0, 1, 2]) layShape(stage, 'drum', props.seaband.drum, root, white).position.set(seatAt(i) * half, 0, 0.45)
  const box = layShape(stage, 'drum', props.seaband.drum, root, white)
  box.position.set(0, 0, -0.95); box.scaling.set(0.8, boxTop / drumHigh, 0.8)
  const light = (hex: string, flat: Flat) => stage.light(hex, flat.points, flat.triangles, root)
  const s: SealsScene = {
    stage, who, seals, balls: [props.seaband.red, props.seaband.gold, props.seaband.teal].map((shape) => layShape(stage, 'nose ball', shape, root, white)),
    glows: hexes.map((hex) => light(hex, patch(1.25, 0.3))), turn: hexes.map((hex) => light(hex, flatten(arcBand(1.0, 0, tau, 0.24, 44), 0.24))), time: 0, noses: new Float32Array(12),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0]
  return {
    who, root, width: 6.6, half, middle, lower: 0.3,
    tint: [0.62, 0.8, 1.16],
    hues: ['#ff7f9c', '#ffd45c', '#5fe0d0', '#ff7f9c', '#ffd45c', '#5fe0d0'],
    /** The hand does it first: it taps each one as they play, and then whoever plays next. */
    points(show) {
      const act = show.act as Seals
      const who = askedSeal(act) >= 0 ? askedSeal(act) : act.stage === 'show' && act.clock - act.litAt < 0.45 ? act.lit : -1
      if (who < 0) return null
      shown[0] = seatAt(who) * half; shown[1] = drumHigh + noseY * big * 0.62; shown[2] = 1.3
      return shown
    },
    draw(show, seconds) { drawSeals(s, show as Show<Seals>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
