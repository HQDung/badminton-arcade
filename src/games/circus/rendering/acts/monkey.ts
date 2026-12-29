import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Monkey } from '../../gameplay/monkey'
import type { Show } from '../../gameplay/show'
import { tau } from '../../../../circusShapes'
import { makeBeast } from './animal'
import { arcBand } from './bands'
import { ballR, ballX, drawMonkey, ringR, type MonkeyScene } from './monkey.hot'
import { runBall } from '../props'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

const hexes = ['#5fe0d0', '#ff7fa8', '#a98bff', '#8fd0ff'] as const

export async function makeMonkey(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, root = actRoot(stage), [who, beast] = await Promise.all([dressed(back, 'monkey'), makeBeast(back, 'khi', root)])
  who.root.parent = root
  const ball = new TransformNode('running ball', stage.scene)
  ball.parent = root
  ball.position.set(ballX, ballR, 0)
  ball.scaling.setAll(ballR / runBall)
  layShape(stage, 'running ball', props.rollball.ball, ball, white)
  // Its small hat, a little askew, and the ruff round its neck.
  const fez = layShape(stage, 'fez', props.finery.fez, beast.root, white), ruff = layShape(stage, 'ruff', props.finery.ruff, beast.root, white)
  fez.position.set(0.03, 1.03, 0.36); fez.rotation.set(0.12, 0, -0.16); fez.scaling.setAll(1.25)
  ruff.position.set(0, 0.74, 0.27); ruff.rotation.x = -0.35; ruff.scaling.setAll(1.12)
  const rings = Array.from({ length: 6 }, () => layShape(stage, 'hoop', props.hoop.hoop, root, white)), band = arcBand(ringR, 0, tau, 0.24, 52), gold = arcBand(ringR, 0, tau, 0.42, 52)
  const s: MonkeyScene = {
    stage, who, beast, ball, rings, rims: rings.map((_, i) => stage.light(hexes[i % 4], band.points, band.triangles, root)), gold: stage.light('#ffd45c', gold.points, gold.triangles, root),
    time: 0, roll: 0, ready: 0, flash: 0, hop: 0, spin: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  return {
    who, root, width: 6.2, lower: 0.5,
    tint: [0.7, 0.98, 0.86],
    hues: ['#5fe0d0', '#ffd45c', '#5fe0d0', '#ff7fa8', '#8fd0ff', '#5fe0d0'],
    draw(show, seconds) { drawMonkey(s, show as Show<Monkey>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
