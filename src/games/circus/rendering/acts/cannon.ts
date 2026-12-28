import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coral, gold, lathe, tau } from '../../../../circusShapes'
import { bar } from '../../../../itemShapes'
import type { Piece } from '../../../../peopleShapes'
import type { Cannon } from '../../gameplay/cannon'
import type { Show } from '../../gameplay/show'
import { arcBand, patch } from './bands'
import { arcPieces, cannonX, drawCannon, netX, netY, ringR, ringX, type CannonScene } from './cannon.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** The legs of the net. */
const legs = (): Piece[] => ([-1, 1] as const).flatMap((s) => ([-1, 1] as const).flatMap((f) => [bar(coral, [[netX + s * 0.55, 0.03, 0.1 + f * 0.5, 0.045], [netX + s * 0.5, netY - 0.12, 0.1 + f * 0.42, 0.04]], { sides: 12 }), lathe(gold, [[0, 0.05], [0.08, 0.05], [0.1, 0], [0, 0]], netX + s * 0.55, 0, 0.1 + f * 0.5, 16)]))

export async function makeCannon(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'cannon'), root = actRoot(stage)
  who.root.parent = root
  const barrel = new TransformNode('barrel', stage.scene)
  barrel.parent = root
  layShape(stage, 'barrel', props.cannon.barrel, barrel, white)
  layShape(stage, 'carriage', props.cannon.carriage, root, white).position.x = cannonX
  const stand = stage.geometry.item('net legs', legs(), 0, 0, 0, white)
  stand.parent = root
  stand.freezeWorldMatrix()
  const ring = layShape(stage, 'hoop', props.hoop.hoop, root, white), net = layShape(stage, 'net', props.jumpcloth.cloth, root, white)
  ring.rotation.y = 0.98
  ring.scaling.setAll(ringR)
  net.scaling.setAll(1.25)
  const light = (hex: string, { points, triangles }: ReturnType<typeof patch>) => { const made = stage.light(hex, points, triangles, root); made.mesh.position.x = ringX; return made }
  const rim = light('#ff9ac0', arcBand(ringR, 0, tau, 0.2, 48)), glow = light('#ffd45c', arcBand(ringR, 0, tau, 0.36, 48)), mark = light('#ffe2a0', arcBand(ringR * 0.5, 0, tau, 0.09, 40))
  mark.mesh.rotation.y = rim.mesh.rotation.y = glow.mesh.rotation.y = 0.98
  // Three points across and one row for every step: every third step is a gap.
  const dash = Array.from({ length: (arcPieces + 1) * 3 }, (_, i) => { const row = Math.floor(i / 3); return [0, 0, i % 3 === 1 && row % 3 !== 2 ? 0.45 + 0.55 * row / arcPieces : 0] as const })
  const joins = Array.from({ length: arcPieces }, (_, i) => [0, 1].flatMap((k) => { const p = i * 3 + k; return [p, p + 1, p + 3, p + 1, p + 4, p + 3] })).flat(), arc = stage.light('#ffe2a0', dash, joins, root, true)
  arc.mesh.alwaysSelectAsActiveMesh = true
  const s: CannonScene = {
    stage, who, barrel, ring, rim, gold: glow, mark, arc, arcAt: new Float32Array((arcPieces + 1) * 9), puff: light('#ffe9c8', patch(0.7, 0.35)), net,
    pillows: [0, 1, 2].map(() => layShape(stage, 'pillow', props.pillow.pillow, root, white)), time: 0, ready: 0, angle: 0.4, ringAt: 3, flash: 0, kick: 0, was: -1, at: { x: 0, y: 0 },
  }
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 6.5, lower: 0.15,
    tint: [0.74, 0.7, 1.16],
    hues: ['#8fa8ff', '#ff9ac0', '#8fa8ff', '#ffd45c', '#8fa8ff', '#ff9ac0'],
    draw(show, seconds) { drawCannon(s, show as Show<Cannon>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
