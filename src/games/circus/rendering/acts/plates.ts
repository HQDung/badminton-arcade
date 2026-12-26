import type { Plates } from '../../gameplay/plates'
import { capTop } from './sizes'
import type { Show } from '../../gameplay/show'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { propGroups } from '../props'
import { wheelRadius } from '../propSizes'
import { drawPlates, type PlatesScene } from './plates.hot'
import { actRoot, dressed, layShape, type ActView, type Backstage } from './view'

/** As many of each colour as the head and the air can hold. */
const each = 5

export async function makePlates(back: Backstage): Promise<ActView> {
  const { stage, props, white } = back, who = await dressed(back, 'plates'), root = actRoot(stage)
  who.root.parent = root
  const bike = new TransformNode('unicycle', stage.scene)
  bike.parent = root
  const [frame, wheel, crank] = propGroups.unicycle.map((group) => {
    const mesh = layShape(stage, 'unicycle ' + group, props.unicycle[group], bike, white)
    mesh.position.y = wheelRadius
    return mesh
  })
  const plates = propGroups.plate.map((group) => {
    const first = layShape(stage, 'plate', props.plate[group], root, white)
    return Array.from({ length: each }, (_, i) => {
      const mesh = i ? first.clone('plate', root) : first
      mesh.setEnabled(false)
      return mesh
    })
  })
  stage.keepLit([...root.getChildMeshes()])
  const s: PlatesScene = { stage, who, bike, frame, wheel, crank, plates, used: new Uint8Array(plates.length), time: 0, yaw: 0, bend: 0, lean: 0, before: 0, was: 'play', place: new Float32Array(20 * 3), speed: new Float32Array(20 * 3), scattered: 0, away: 0, capY: who.overHead(capTop) }
  return {
    who, root, width: 6.1,
    hues: ['#ff9f5c', '#ff7fa8', '#ff9f5c', '#ff7fa8', '#ffb35c', '#ff6f9c'],
    draw(show, seconds) { drawPlates(s, show as Show<Plates>, seconds) },
    dispose() { who.dispose(); root.dispose() },
  }
}
