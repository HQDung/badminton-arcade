import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { bakeStill, trackCasters } from './stillShadows'

export type Caster = { mesh: AbstractMesh; moves: boolean; on: boolean; place: number; seen: number }
export type StillShadows = {
  generator: ShadowGenerator
  map: RenderTargetTexture
  casters: Caster[]
  still: AbstractMesh[]
  moving: AbstractMesh[]
  /** What the shadow map is given to draw; none means every caster. */
  drawing: AbstractMesh[] | null
  /** Frames since a still caster last came, went or changed. */
  calm: number
  baked: boolean
  /** Whether the map now holds a moving shadow that has to be wiped. */
  smudged: boolean
  sun: Float64Array
}

// While scenery is still arriving everything is drawn as usual: the still part is kept once this many frames pass without a change.
export const calmFrames = 20
// A thing just placed finds its place in the world within its first frames; that is not moving.
const settling = 3

/** Whether the thing's shadow can fall inside the area the shadow map covers. */
function reachesMap(shadows: StillShadows, mesh: AbstractMesh) {
  const { centerWorld: at, radiusWorld: radius } = mesh.getBoundingInfo().boundingSphere
  const m = shadows.generator.getTransformMatrix().m
  const x = at.x * m[0] + at.y * m[4] + at.z * m[8] + m[12]
  const y = at.x * m[1] + at.y * m[5] + at.z * m[9] + m[13]
  // Figures bend and stretch beyond their resting outline.
  const room = radius * 1.5 + 0.5
  return Math.abs(x) < 1 + room * Math.hypot(m[0], m[4], m[8]) && Math.abs(y) < 1 + room * Math.hypot(m[1], m[5], m[9])
}

function sunMoved({ generator, sun }: StillShadows) {
  const light = generator.getLight(), { position } = light, direction = light.getShadowDirection()
  if (sun[0] === position.x && sun[1] === position.y && sun[2] === position.z
    && sun[3] === direction.x && sun[4] === direction.y && sun[5] === direction.z) return false
  sun[0] = position.x
  sun[1] = position.y
  sun[2] = position.z
  sun[3] = direction.x
  sun[4] = direction.y
  sun[5] = direction.z
  return true
}

/** Once a frame, before the shadow map is drawn. */
export function stepStillShadows(shadows: StillShadows) {
  const { map, still, moving } = shadows, list = map.renderList!
  let changed = sunMoved(shadows)
  let same = list.length === shadows.casters.length
  for (let i = 0; same && i < list.length; i++) same = shadows.casters[i].mesh === list[i]
  if (!same) {
    trackCasters(shadows)
    changed = true
  }
  still.length = 0
  moving.length = 0
  for (let i = 0; i < shadows.casters.length; i++) {
    const caster = shadows.casters[i], { mesh } = caster
    const on = mesh.isEnabled() && mesh.isVisible
    const place = mesh.worldMatrixFromCache.updateFlag
    if (!caster.moves) {
      if (on !== caster.on) changed = true
      if (place !== caster.place) {
        changed = true
        if (on && caster.seen > settling) caster.moves = true
      }
    }
    caster.on = on
    caster.place = place
    if (!on) continue
    caster.seen++
    if (!caster.moves) still.push(mesh)
    else if (reachesMap(shadows, mesh)) moving.push(mesh)
  }
  if (changed) {
    shadows.calm = 0
    shadows.baked = false
  } else shadows.calm++
  if (!shadows.baked && shadows.calm >= calmFrames) shadows.baked = shadows.smudged = bakeStill(shadows)
  if (!shadows.baked) {
    shadows.drawing = null
    map.resetRefreshCounter()
    return
  }
  // The kept shadows are laid down again only where a moving one was or will be.
  shadows.drawing = moving
  if (moving.length || shadows.smudged) map.resetRefreshCounter()
  shadows.smudged = moving.length > 0
}
