import { coral, count, cream, gold, lathe, sheet, tau } from '../../../../circusShapes'
import { pebble } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import { nextLanding, type Penguins } from '../../gameplay/penguins'
import type { Show } from '../../gameplay/show'
import { makeBeasts } from './animal'
import { patch, type Flat } from './bands'
import { clothY, drawPenguins, half, middle, poolX, towerX, towerY, type PenguinsScene } from './penguins.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** The tower they jump from: a striped round column with a wide top and a small flag. */
const tower = (): Piece[] => {
  const x = towerX - 0.25, step = (towerY - 0.2) / 7
  return [
    ...count(7, (i) => [lathe(i % 2 ? cream : '#4f7fd0', [[0, (i + 1) * step], [0.4 - i * 0.015, (i + 1) * step], [0.415 - i * 0.015, i * step], [0, i * step]], x, 0.06, 0, 32)]),
    lathe(gold, [[0, 0.1], [0.5, 0.1], [0.55, 0.05], [0.55, 0], [0, 0]], x, 0, 0, 32), lathe(coral, [[0, towerY], [0.74, towerY], [0.78, towerY - 0.05], [0.74, towerY - 0.12], [0.3, towerY - 0.2], [0, towerY - 0.2]], x, 0, 0, 36),
    ...count(10, (i) => [sheet(i % 2 ? gold : cream, (u, v) => { const a = (i + u) / 10 * tau; return [x + Math.sin(a) * 0.76, towerY - 0.07 - v * (0.05 + 0.14 * Math.sin(u * Math.PI)), Math.cos(a) * 0.76] }, 5, 2, 0.014)]),
    pebble(gold, x - 0.6, towerY + 0.04, 0.35, 0.1, 0.1, 0.1),
  ]
}
const flatten = ({ points, triangles }: Flat, k: number): Flat => ({ points: points.map(([x, y, s]) => [x, y * k, s] as const), triangles })

export async function makePenguins(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, birds] = await Promise.all([dressed(back, 'penguins'), makeBeasts(back, 'canhcut', root, 4)])
  who.root.parent = root
  const stand = stage.geometry.item('tower', tower(), 0, 0, 0, white), pool = layShape(stage, 'pool', props.jumpcloth.pool, root, white), cloth = layShape(stage, 'cloth', props.jumpcloth.cloth, root, white)
  stand.parent = root
  pool.position.x = poolX
  const other = stand.clone('tower', root), pool2 = pool.clone('pool', root)
  other.rotation.y = Math.PI
  pool2.position.x = -poolX
  // Each wears a bow tie of its own colour.
  birds.forEach(({ root: bird }, i) => { const tie = stage.geometry.item('bow tie', [pebble(['#ff7fa8', '#ffd45c', '#5fe0d0', '#a98bff'][i], -0.07, 0, 0, 0.13, 0.11, 0.06), pebble(['#ff7fa8', '#ffd45c', '#5fe0d0', '#a98bff'][i], 0.07, 0, 0, 0.13, 0.11, 0.06), pebble(cream, 0, 0, 0.02, 0.06, 0.06, 0.05)], 0, 0.72, 0.23, white); tie.parent = bird })
  const light = (hex: string, flat: Flat) => stage.light(hex, flat.points, flat.triangles, root), splash = light('#bfeeff', flatten(patch(0.9, 0.4), 0.7))
  splash.mesh.position.set(poolX, 0.9, 0.4)
  const s: PenguinsScene = { stage, who, birds, cloth, tower: stand, tower2: other, pool, pool2, spot: light('#8fd0ff', flatten(patch(0.8, 0.5), 0.3)), gold: light('#ffd45c', flatten(patch(0.95, 0.5), 0.3)), splash, time: 0, walk: 0, before: 0, dip: 0, splashed: 9 }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0]
  return {
    who, root, width: 6.5, half, middle, lower: 0.15,
    tint: [0.6, 0.86, 1.14],
    hues: ['#8fd0ff', '#ffffff', '#8fd0ff', '#5fe0d0', '#8fd0ff', '#ffffff'],
    /** The hand leads the cloth to where the next one comes down. */
    points(show) {
      const act = show.act as Penguins, next = nextLanding(act)
      if (!next || Math.abs(next.x - act.at) < 0.16) return null
      const t = Math.min(1, s.time * 1.4 % 1.6)
      shown[0] = (act.at + (next.x - act.at) * t) * half; shown[1] = clothY - 1; shown[2] = 0.4
      return shown
    },
    draw(show, seconds) { drawPenguins(s, show as Show<Penguins>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
