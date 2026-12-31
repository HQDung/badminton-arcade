import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Seesaw } from '../../gameplay/seesaw'
import type { Show } from '../../gameplay/show'
import { boardHeight } from '../propSizes'
import { axleX, drawSeesaw, half, middle, type SeesawScene } from './seesaw.hot'
import { actRoot, dressed, layShape, partner as makePartner, type ActView, type Backstage } from './view'

export async function makeSeesaw(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage)
  const [who, partner] = await Promise.all([dressed(back, 'seesaw'), makePartner(back, '#2f9c95', '#26857f')])
  who.root.parent = partner.root.parent = root
  const node = (name: string) => { const made = new TransformNode(name, stage.scene); made.parent = root; return made }
  const board = node('seesaw board'), chair = node('armchair')
  board.position.set(axleX, boardHeight, 0)
  layShape(stage, 'seesaw board', props.seesaw.board, board, white)
  layShape(stage, 'seesaw stand', props.seesaw.stand, root, white).position.x = axleX
  layShape(stage, 'armchair', props.armchair.armchair, chair, white)
  // A big arrow along +x with a soft edge, and a fan of light thrown up from the sand.
  const shape = [[-0.55, 0.13], [0.02, 0.13], [0.02, 0.4], [0.56, 0], [0.02, -0.4], [0.02, -0.13], [-0.55, -0.13]] as const, rim = [[-0.63, 0.21], [-0.06, 0.21], [-0.06, 0.55], [0.7, 0], [-0.06, -0.55], [-0.06, -0.21], [-0.63, -0.21]] as const
  const points = [[-0.1, 0, 1], ...shape.map(([x, y]) => [x, y, 1] as const), ...rim.map(([x, y]) => [x, y, 0] as const)] as const, n = shape.length
  const fan = Array.from({ length: n }, (_, i) => { const j = (i + 1) % n; return [0, 1 + i, 1 + j, 1 + i, 1 + n + i, 1 + n + j, 1 + i, 1 + n + j, 1 + j] }).flat()
  const rays = Array.from({ length: 9 }, (_, i) => { const a = (i - 4) * 0.2; return [[Math.sin(a - 0.05) * 0.4, 0, 0.9], [Math.sin(a + 0.05) * 0.4, 0, 0.9], [Math.sin(a) * 2.2, Math.cos(a) * 2.4, 0]] as const }).flat()
  const s: SeesawScene = {
    stage, who, partner, board, chair, arrow: stage.light('#ffd45c', points, fan, root), arrowBlue: stage.light('#5fb4ff', points, fan, root), arrowGlow: stage.light('#ffb35c', points, fan, root), burst: stage.light('#ffd98a', rays, rays.map((_, i) => i), root),
    time: 0, lean: 0.29, x: 0, y: 1.2, fromX: 0, fromY: 1.2, was: 'partner', trick: -1, trickAt: -9, done: 0, launchedAt: -9, arrowSize: 0, shown: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 6.5, lower: 0.5, half, middle,
    tint: [1.06, 0.9, 0.78],
    hues: ['#ffd45c', '#ff9f5c', '#ff6b4a', '#ffd45c', '#5fe0d0', '#ff9f5c'],
    draw(show, seconds) { drawSeesaw(s, show as Show<Seesaw>, seconds) },
    dispose() { who.dispose(); partner.dispose(); root.dispose() },
  }
}
