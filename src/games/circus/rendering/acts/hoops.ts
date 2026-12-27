import { coral, count, cream, gold, lathe, sheet, tau } from '../../../../circusShapes'
import { pebble } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Hoops } from '../../gameplay/hoops'
import { ways } from '../../gameplay/seesaw'
import type { Show } from '../../gameplay/show'
import { arcBand, patch } from './bands'
import { drawHoops, half, hoopR, middle, standY, type HoopsScene } from './hoops.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const violet = '#6d4a9c'
/** A slim column with a round stand on top, its hem in scallops. */
const column = (): Piece[] => [
  lathe(violet, [[0, standY - 0.1], [0.3, standY - 0.1], [0.27, standY - 0.35], [0.23, 1.2], [0.3, 0.35], [0.5, 0.12], [0.56, 0.1], [0.56, 0], [0, 0]], 0, 0, 0, 32),
  lathe(cream, [[0, 0.01], [0.6, 0.01], [0.62, 0], [0.62, -0.08], [0.58, -0.1], [0, -0.1]], 0, standY - 0.01, 0, 40),
  ...count(14, (i) => [sheet(i % 2 ? coral : gold, (u, v) => { const a = (i + u) / 14 * tau; return [Math.sin(a) * 0.63, standY - 0.05 - v * (0.08 + 0.12 * Math.sin(u * Math.PI)), Math.cos(a) * 0.63] }, 6, 2, 0.014)]),
  ...count(8, (i) => { const a = i / 8 * tau; return [pebble(gold, Math.sin(a) * 0.57, 0.06, Math.cos(a) * 0.57, 0.08, 0.08, 0.08)] }),
]
const hexes = ['#ff7fa8', '#ffd45c', '#5fe0d0', '#a98bff'] as const

export async function makeHoops(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'hoops'), root = actRoot(stage)
  who.root.parent = root
  const stand = stage.geometry.item('column', column(), 0, 0, 0, white)
  stand.parent = root
  stand.freezeWorldMatrix()
  const hoops = hexes.map(() => layShape(stage, 'hoop', props.hoop.hoop, root, white)), waist = layShape(stage, 'hoop', props.hoop.hoop, root, white)
  waist.scaling.setAll(0.42)
  const lights = ({ points, triangles }: ReturnType<typeof patch>) => hexes.map((hex) => stage.light(hex, points, triangles, root))
  const s: HoopsScene = { stage, who, hoops, waist, rims: lights(arcBand(hoopR, 0, tau, 0.2, 48)), discs: lights(patch(hoopR * 1.25, 0.6)), shown: new Float32Array(4), time: 0, sway: 0 }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0]
  return {
    who, root, width: 5.6, half, middle, lower: 0.25,
    tint: [0.72, 0.6, 1.05],
    hues: ['#a98bff', '#5fe0d0', '#ff7fa8', '#a98bff', '#ffd45c', '#5fe0d0'],
    /** The hand does it first: it taps each ring as the song shows it, and then the one whose turn it is. */
    points(show) {
      const { phase, song, done, lit } = show.act as Hoops
      const ring = phase === 'show' ? lit : phase === 'play' && done < song.length ? song[done] : -1
      if (ring < 0) return null
      const [x, y] = ways[ring]
      shown[0] = x * half; shown[1] = middle + y * half
      return shown
    },
    draw(show, seconds) { drawHoops(s, show as Show<Hoops>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
