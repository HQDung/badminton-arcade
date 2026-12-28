import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { start, type Doves } from '../../gameplay/doves'
import type { Show } from '../../gameplay/show'
import { patch } from './bands'
import { drawDoves, half, middle, points, type DovesScene, type Winged } from './doves.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** A bar of light that grows shorter from both ends. */
export const timeBar = (long: number, high = 0.075) => ({ points: [[-long, -high, 0], [-long, 0, 1], [-long, high, 0], [long, -high, 0], [long, 0, 1], [long, high, 0]] as const, triangles: [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4] })

/** One dove by itself, for the acts where they only sit about. */
export function makeDove({ stage, props, white }: Backstage, parent: TransformNode, size: number): Omit<Winged, 'glow'> {
  const node = new TransformNode('dove', stage.scene), wing = (side: 'left' | 'right') => { const part = layShape(stage, 'dove wing', props.dove[side], node, white); part.position.set(side === 'left' ? -0.09 : 0.09, 0.05, 0.02); return part }
  node.parent = parent
  node.scaling.setAll(size)
  layShape(stage, 'dove', props.dove.body, node, white)
  node.setEnabled(false)
  return { root: node, left: wing('left'), right: wing('right') }
}

export async function makeDoves(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), who = await dressed(back, 'doves')
  who.root.parent = root
  const bird = (kind: 'dove' | 'raven'): Winged => {
    const node = new TransformNode(kind, stage.scene), shapes = props[kind], glow = patch(0.62, 0.35)
    node.parent = root
    layShape(stage, kind, shapes.body, node, white)
    const wing = (side: 'left' | 'right') => { const mesh = layShape(stage, kind + ' wing', shapes[side], node, white); mesh.position.set(side === 'left' ? -0.09 : 0.09, 0.05, 0.02); return mesh }
    return { root: node, left: wing('left'), right: wing('right'), glow: stage.light(kind === 'raven' ? '#ff4a3c' : '#ffd45c', glow.points, glow.triangles, root) }
  }
  const strip = Array.from({ length: points - 1 }, (_, i) => [0, 1].flatMap((k) => { const a = i * 3 + k, b = a + 3; return [a, b, a + 1, a + 1, b, b + 1] })).flat()
  const ribbon = stage.light('#ffd98a', Array.from({ length: points * 3 }, (_, i) => [i % 3, i, i % 3 === 1 ? 1 : 0] as const), strip, root, true)
  ribbon.mesh.position.z = 0.3
  ribbon.mesh.alwaysSelectAsActiveMesh = true
  const bar = timeBar(1.7), clock = stage.light('#fff1d0', bar.points, bar.triangles, root), puff = patch(0.75, 0.3), mouth = stage.light('#ffe9b8', puff.points, puff.triangles, root)
  clock.mesh.position.set(0, middle + half * 0.98, 0)
  const s: DovesScene = {
    stage, who, hat: layShape(stage, 'top hat', props.tophat.tophat, root, white), doves: Array.from({ length: 5 }, () => bird('dove')), ravens: [bird('raven'), bird('raven')],
    ribbon: { light: ribbon, at: new Float32Array(points * 9), strength: Float32Array.from({ length: points * 12 }, (_, i) => i % 4 < 3 ? 1 : 0) }, clock, mouth, time: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who, root, width: 5.4, lower: 0.3, half, middle,
    tint: [0.66, 0.78, 1.2],
    hues: ['#8fd0ff', '#ffd45c', '#d9a0ff', '#8fd0ff', '#ffd45c', '#d9a0ff'],
    /** The hand draws from the hat through one dove after the other. */
    points(show) {
      const act = show.act as Doves
      if (act.stage !== 'out' || act.drawing) return null
      const stops = act.birds.filter((b) => !b.dark), along = Math.min(stops.length, Math.floor(s.time * 10) / 10 % (stops.length * 0.7 + 0.9) / 0.7), i = Math.floor(along), t = along - i
      const at = (k: number) => k <= 0 ? start : [stops[k - 1].x, stops[k - 1].y] as const, [x0, y0] = at(i), [x1, y1] = at(Math.min(stops.length, i + 1))
      shown[0] = (x0 + (x1 - x0) * t) * half; shown[1] = middle + (y0 + (y1 - y0) * t) * half
      return shown
    },
    draw(show, seconds) { drawDoves(s, show as Show<Doves>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
