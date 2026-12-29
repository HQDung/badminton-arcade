import { sides, type Drums } from '../../gameplay/drums'
import type { Show } from '../../gameplay/show'
import { makeBeast } from './animal'
import { arcBand, patch, type Flat } from './bands'
import { drumHigh } from '../propSizes'
import { drawDrums, half, high, hitY, stool, type DrumsScene } from './drums.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const hexes = ['#ff7f9c', '#5fe0d0'] as const
const lane = (wide: number): Flat => ({ points: [[-wide, 0, 0], [0, 0, 1], [wide, 0, 0], [-wide, high, 0], [0, high, 0.6], [wide, high, 0]], triangles: [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4] })

export async function makeDrums(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, panda] = await Promise.all([dressed(back, 'drums'), makeBeast(back, 'gautruc', root)])
  who.root.parent = root
  panda.root.scaling.setAll(1.25)
  const seat = layShape(stage, 'drum', props.seaband.drum, root, white)
  seat.position.set(0, 0, -1.8)
  seat.scaling.set(1.1, stool / drumHigh, 1.1)
  const light = (hex: string, { points, triangles }: Flat) => stage.light(hex, points, triangles, root)
  const s: DrumsScene = {
    stage, who, panda, time: 0,
    drums: [0, 1].map(() => layShape(stage, 'drum', props.seaband.drum, root, white)),
    skins: hexes.map((hex) => light(hex, patch(0.8, 0.5))), rings: hexes.map((hex) => light(hex, arcBand(0.46, 0, Math.PI * 2, 0.08, 44))), lanes: hexes.map((hex) => light(hex, lane(0.45))),
    notes: Array.from({ length: 8 }, () => light('#ffd45c', patch(0.38, 0.7))), own: hexes.map((hex) => Array.from({ length: 8 }, () => light(hex, patch(0.42, 0.75)))), reds: [0, 1, 2, 3].map(() => light('#ff3b2a', patch(0.42, 0.75))),
    // A dark cross would not shine: two white strokes say that it is to be left alone.
    crosses: [0, 1, 2, 3].map(() => light('#ffffff', { points: [[-0.2, -0.13, 1], [-0.13, -0.2, 1], [0.2, 0.13, 1], [0.13, 0.2, 1], [-0.2, 0.13, 1], [-0.13, 0.2, 1], [0.2, -0.13, 1], [0.13, -0.2, 1]], triangles: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6] })), wrong: light('#ff4f3a', patch(2.6, 0.2)),
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, hitY, 1]
  return {
    who, root, width: 5.4, lower: 0.3, half, middle: hitY,
    tint: [1.1, 0.75, 0.8],
    hues: ['#ff7f9c', '#ffd45c', '#5fe0d0', '#ff7f9c', '#ffd45c', '#5fe0d0'],
    /** The hand strikes the drum as the note reaches it. */
    points(show) {
      const act = show.act as Drums, note = act.notes.find((n) => n.hit < 0 && !n.red && Math.abs(n.at - act.clock) < 0.3)
      if (!note) return null
      shown[0] = sides[note.side] * half
      return shown
    },
    draw(show, seconds) { drawDrums(s, show as Show<Drums>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
