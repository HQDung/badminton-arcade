import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coral, count, cream, gold } from '../../../../circusShapes'
import { bar, pebble, spun } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Ring } from '../../../../roundShapes'
import type { Show } from '../../gameplay/show'
import type { Trapeze } from '../../gameplay/trapeze'
import type { Performer } from '../performer'
import { trapezeRope as rope } from '../propSizes'
import { drawTrapeze, lands, leaves, netHeight, rigX, rigY, wait, type Join, type TrapezeScene } from './trapeze.hot'
import { actRoot, dressed, layShape, partner as makePartner, type ActView, type Backstage } from './view'

/** The beam the bars hang from, held by wires from the crown. */
function rigPieces(): Piece[] {
  const long = rigX + 0.6
  return [
    ...([-0.13, 0.13] as const).map((z) => bar('#d9cdbb', [[-long, rigY + 0.12, z, 0.035], [long, rigY + 0.12, z, 0.035]], { sides: 8 })),
    bar('#d9cdbb', [[-long, rigY + 0.36, 0, 0.035], [long, rigY + 0.36, 0, 0.035]], { sides: 8 }),
    ...count(12, (i) => { const x = -long + i / 12 * long * 2, half = long / 12; return ([-0.13, 0.13] as const).map((z) => bar('#b7a894', [[x, rigY + 0.12, z, 0.016], [x + half, rigY + 0.36, 0, 0.016], [x + half * 2, rigY + 0.12, z, 0.016]], { sides: 6, smooth: 1 })) }),
    ...([-1, 1] as const).flatMap((s) => [bar('#b7a894', [[s * long * 0.8, rigY + 0.36, 0, 0.012], [s * 0.7, 11.4, -0.3, 0.012]], { sides: 6 }), pebble(gold, s * long, rigY + 0.2, 0, 0.16, 0.34, 0.36)]),
  ]
}
/** The safety net: thin cords between four poles, sagging in the middle. */
function netPieces(): Piece[] {
  const long = 4.1, deep = 1.25, dip = (x: number, z: number) => netHeight - 0.2 * (1 - (x / long) ** 2) * (1 - (z / deep) ** 2), cord = '#e9dcc0'
  return [
    ...count(31, (i) => { const x = -long + i / 30 * long * 2; return [bar(cord, Array.from({ length: 5 }, (_, k): Ring => { const z = -deep + k / 4 * deep * 2; return [x, dip(x, z), z, 0.009] }), { sides: 5, smooth: 1 })] }),
    ...count(10, (i) => { const z = -deep + i / 9 * deep * 2; return [bar(cord, Array.from({ length: 13 }, (_, k): Ring => { const x = -long + k / 12 * long * 2; return [x, dip(x, z), z, 0.009] }), { sides: 5, smooth: 1 })] }),
    ...[-deep, deep].map((z) => bar(coral, [[-long, netHeight, z, 0.026], [long, netHeight, z, 0.026]], { sides: 7 })),
    ...[-long, long].flatMap((x) => [
      bar(coral, [[x, netHeight, -deep, 0.026], [x, netHeight, deep, 0.026]], { sides: 7 }),
      ...[-deep, deep].flatMap((z) => [spun(cream, [[0, 0], [0.12, 0], [0.12, 0.05], [0.045, 0.1], [0.045, netHeight + 0.05], [0, netHeight + 0.05]], x, 0, z), pebble(gold, x, netHeight + 0.09, z, 0.13, 0.13, 0.13)]),
    ]),
  ]
}
type Point = readonly [number, number, number]
/** A band of light along an arc from one place to another, brighter towards its end, where it runs out in a point like an arrow. */
function arc(from: readonly [number, number], to: readonly [number, number], high: number): { points: Point[]; triangles: number[] } {
  const n = 28, at = (t: number): [number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * high]
  const points: Point[] = [], triangles: number[] = []
  const across = (t: number, wide: number, strength: number) => {
    const [x, y] = at(t), [x1, y1] = at(t + 0.01), long = Math.hypot(x1 - x, y1 - y), nx = -(y1 - y) / long * wide, ny = (x1 - x) / long * wide
    points.push([x + nx, y + ny, 0], [x + nx * 0.45, y + ny * 0.45, strength], [x - nx * 0.45, y - ny * 0.45, strength], [x - nx, y - ny, 0])
  }
  for (let i = 0; i <= n; i++) across(i / n * 0.84, 0.1, 0.25 + 0.75 * i / n)
  for (const [t, wide] of [[0.84, 0.3], [0.9, 0.2], [0.98, 0.012]] as const) across(t, wide, 1)
  for (let i = 0; i < points.length / 4 - 1; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; triangles.push(a, a + 1, a + 4, a + 1, a + 5, a + 4) }
  return { points, triangles }
}

export async function makeTrapeze(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage)
  const [star, partner] = await Promise.all([dressed(back, 'trapeze'), makePartner(back, '#d9577e', '#b8446a')])
  star.root.parent = partner.root.parent = root
  const lay = (name: string, pieces: Piece[]) => { const mesh = stage.geometry.item(name, pieces, 0, 0, 0, white); mesh.parent = root; return mesh }
  // The beam stays in the dark; the net is seen, because it is what makes a fall harmless.
  const beam = lay('trapeze beam', rigPieces())
  beam.freezeWorldMatrix()
  lay('safety net', netPieces()).freezeWorldMatrix()
  const flat = (hex: string, { points, triangles }: ReturnType<typeof arc>) => { const light = stage.light(hex, points, triangles, root); light.mesh.position.z = 0.1; return light }
  // Drawn from the right bar to the left; from the left one it is turned over.
  const start = [rigX - Math.sin(leaves) * rope, rigY - Math.cos(leaves) * rope] as const, across = [-(rigX - Math.sin(lands) * rope), rigY - Math.cos(lands) * rope] as const
  const hands = [-(rigX - Math.sin(wait) * rope) + 0.35, rigY - Math.cos(wait) * rope - 1.05] as const
  const near = arc(start, across, 0.5), far = arc(start, hands, 1.35)
  const bars = ([-1, 1] as const).map((side) => {
    const pivot = new TransformNode('trapeze', stage.scene)
    pivot.parent = root
    pivot.position.set(side * rigX, rigY, 0)
    layShape(stage, 'trapeze', props.trapeze.trapeze, pivot, white)
    // The bar itself is seen from its end, so its light is a round glow about the hands.
    const grip = stage.light('#ffd45c', [[0, 0, 1], ...Array.from({ length: 24 }, (_, i): Point => [Math.cos(i / 24 * Math.PI * 2) * 0.42, Math.sin(i / 24 * Math.PI * 2) * 0.42, 0])], Array.from({ length: 24 }, (_, i) => [0, 1 + i, 1 + (i + 1) % 24]).flat(), pivot)
    grip.mesh.position.set(0, -rope, 0.5)
    return { side, pivot, angle: 0, grip }
  })
  stage.keepLit(root.getChildMeshes().filter((mesh) => mesh !== beam))
  const joinOf = (who: Performer): Join => ({ who, seen: false, cut: false, place: new Vector3(), way: new Quaternion(), gap: new Vector3(), spin: Quaternion.Identity() })
  const s: TrapezeScene = {
    stage, star, partner, bars, ways: [flat('#fff1d0', near), flat('#ffd45c', near)], meets: [flat('#fff1d0', far), flat('#ffd45c', far)], joins: [joinOf(star), joinOf(partner)],
    upright: stage.scene.getEngine().getAspectRatio(stage.camera) < 0.6, time: 0, was: 'swing', leftAt: 0, leftSwing: 0, hung: 0, partnerSide: 1, lit: 0,
  }
  return {
    who: star, root, width: 7.2,
    tint: [0.8, 0.86, 1.1],
    hues: ['#5fe0d0', '#8fd0ff', '#5fe0d0', '#ffb3c8', '#ff7fa8', '#ffb3c8'],
    draw(show, seconds) { drawTrapeze(s, show as Show<Trapeze>, seconds) },
    dispose() { star.dispose(); partner.dispose(); root.dispose() },
  }
}
