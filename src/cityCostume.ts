// A costume of the circus on the player who walks about: the same clothes as in the ring.
import type { Scene } from '@babylonjs/core/scene'
import type { Appearance } from './characterAppearance'
import { buildFittedAppearance } from './fittedAppearance'
import type { ActId } from './games/circus/save/circusSave'
import { costumes, inCostume } from './games/circus/rendering/acts/costumes'
import { sew } from './games/circus/rendering/sewn'
import type { makeGeometry } from './geometry'
import type { TunRig } from './tunModel'

export function wearInCity(scene: Scene, geometry: ReturnType<typeof makeGeometry>, look: Appearance, id: ActId, rig: TunRig) {
  const clothes = buildFittedAppearance(scene, geometry, inCostume(look, id), rig), sewn = sew(scene, geometry, rig, look.build === 'tall', costumes[id].trimmings)
  return { ...clothes, dispose() { sewn.dispose(); clothes.dispose() } }
}
