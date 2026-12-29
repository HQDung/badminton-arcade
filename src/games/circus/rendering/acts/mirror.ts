import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { slots, type Mirror } from '../../gameplay/mirror'
import type { Show } from '../../gameplay/show'
import { makePerformer } from '../performer'
import { mirrorTop } from '../propSizes'
import { patch } from './bands'
import { costumes, guises, inCostume } from './costumes'
import { timeBar } from './doves'
import { aside, drawMirror, type MirrorScene, type Wearer } from './mirror.hot'
import { actRoot, layShape, type ActView, type Backstage } from './view'

export async function makeMirror(back: Backstage): Promise<ActView> {
  const { stage, props, white, look } = back, root = actRoot(stage), frame = new TransformNode('mirror', stage.scene), tall = look.build === 'tall'
  frame.parent = root
  layShape(stage, 'mirror', props.mirror.rim, frame, white)
  layShape(stage, 'mirror', props.mirror.glass, frame, white).scaling.set(1.1, 1.03, 1)
  // The same gold round its back, seen once it has turned away.
  const rear = layShape(stage, 'mirror', props.mirror.rim, frame, white)
  rear.rotation.y = Math.PI
  rear.position.z = -0.36
  const wearer = async (): Promise<Wearer> => {
    // Only the plain clothes below: what is tried on lies over them.
    const who = await makePerformer(stage.scene, stage.geometry, inCostume(look, 'mirror'), { cuffs: costumes.mirror.trimmings.cuffs })
    return { who, sets: guises.map((set, i) => set.map((pieces) => { const mesh = stage.geometry.item('guise', pieces(), 0, 0, 0, white), parent = new TransformNode('guise', stage.scene); parent.parent = i === 2 ? who.torso : who.peg; if (i === 2 && tall) parent.scaling.set(1.15, 1.2, 1.12); mesh.parent = parent; mesh.isPickable = false; return mesh })) }
  }
  const [player, twin] = await Promise.all([wearer(), wearer()])
  player.who.root.parent = root
  twin.who.root.parent = frame
  // The rules' three heights are laid on this very body, tall or not.
  const high = player.who.overHead(0.28), face = player.who.overHead(-0.06), half = (high - face) / (slots[0] - slots[1]), middle = face - slots[1] * half, heights = slots.map((y) => middle + y * half)
  const line = timeBar(aside * 0.52, 0.09), puff = patch(0.62, 0.3), bar = timeBar(2.1), clock = stage.light('#fff1d0', bar.points, bar.triangles, root)
  clock.mesh.position.set(0, mirrorTop + 0.75, 0)
  const s: MirrorScene = {
    stage, player, twin, frame, links: slots.map(() => stage.light('#ffd45c', line.points, line.triangles, root)), puffs: slots.map(() => stage.light('#fff1d0', puff.points, puff.triangles, root)), minds: slots.map(() => stage.light('#ff7fa8', puff.points, puff.triangles, root)), turned: 0, clock, heights, time: 0,
  }
  stage.keepLit([...root.getChildMeshes()])
  const shown: [number, number, number] = [0, 0, 0.3]
  return {
    who: player.who, root, width: 4.7, lower: 0.3, half, middle,
    tint: [0.98, 0.78, 1.1],
    hues: ['#d9a0ff', '#ffd45c', '#ff7fa8', '#d9a0ff', '#ffd45c', '#ff7fa8'],
    /** The hand goes to a piece that is not the same yet, from its side, so that the face stays free. */
    points(show) {
      const act = show.act as Mirror, i = act.stage === 'dress' ? act.want.findIndex((w, k) => w !== act.wear[k]) : -1
      if (i < 0) return null
      shown[0] = -aside + 0.36; shown[1] = heights[i]
      return shown
    },
    draw(show, seconds) { drawMirror(s, show as Show<Mirror>, seconds) },
    dispose() { player.who.dispose(); twin.who.dispose(); root.dispose() },
  }
}
