import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Scene } from '@babylonjs/core/scene'
import { stepStillShadows, type Caster, type StillShadows } from './stillShadows.hot'

// The city's scenery stands still under a sun that stands still, yet its shadows used to be drawn anew in
// every frame, as many triangles again as the picture itself. Here they are drawn once and kept; a frame
// copies them back and draws only the people and animals on top. The shadow itself is the same to the pixel.
type Target = { _framebuffer: WebGLFramebuffer | null }
type Gl = { _gl?: WebGL2RenderingContext; _currentFramebuffer: WebGLFramebuffer | null }
const kept = new WeakMap<StillShadows, RenderTargetTexture>()

function copyDepth(shadows: StillShadows, from: RenderTargetTexture, to: RenderTargetTexture) {
  const engine = shadows.map.getScene()!.getEngine() as unknown as Gl, gl = engine._gl!
  const size = shadows.map.getRenderWidth()
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, (from.renderTarget as unknown as Target)._framebuffer)
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, (to.renderTarget as unknown as Target)._framebuffer)
  gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.DEPTH_BUFFER_BIT, gl.NEAREST)
  gl.bindFramebuffer(gl.FRAMEBUFFER, engine._currentFramebuffer)
}

/** Follows the list of casters as scenery is loaded, swapped and taken away. */
export function trackCasters(shadows: StillShadows) {
  const known = new Map(shadows.casters.map((caster) => [caster.mesh, caster]))
  shadows.casters = shadows.map.renderList!.map((mesh): Caster => known.get(mesh) ?? { mesh, moves: false, on: false, place: -1, seen: 0 })
}

/** Draws the still casters alone and keeps the result. False while one of them is not ready to be drawn. */
export function bakeStill(shadows: StillShadows) {
  const { map, still } = shadows
  if (!still.every((mesh) => map.customIsReadyFunction!(mesh, 0, true))) return false
  shadows.drawing = still
  shadows.baked = false
  map.render()
  copyDepth(shadows, map, kept.get(shadows)!)
  return true
}

/** Call `moves` for casters that change shape without changing place, such as people. */
export function keepStillShadows(scene: Scene, generator: ShadowGenerator) {
  const engine = scene.getEngine(), map = generator.getShadowMap()!
  const shadows: StillShadows = {
    generator, map, casters: [], still: [], moving: [], drawing: null, calm: 0, baked: false, smudged: false, sun: new Float64Array(6),
  }
  const moves = (mesh: AbstractMesh) => {
    trackCasters(shadows)
    for (const caster of shadows.casters) if (caster.mesh === mesh) caster.moves = true
  }
  // Without a way to copy a shadow map every caster is drawn in every frame, as before.
  if (engine.isWebGPU || !(engine as unknown as Gl)._gl?.blitFramebuffer || !engine._features.supportDepthStencilTexture) return { moves, shadows }
  const store = new RenderTargetTexture('still shadows', map.getRenderWidth(), scene, false, true)
  store.createDepthStencilTexture(0, false)
  kept.set(shadows, store)
  map.getCustomRenderList = () => shadows.drawing
  map.onClearObservable.add(() => { if (shadows.baked) copyDepth(shadows, store, map) })
  map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE
  scene.onBeforeRenderTargetsRenderObservable.add(() => {
    if (generator.getLight().shadowEnabled) stepStillShadows(shadows)
    else shadows.smudged = true
  })
  const restored = engine.onContextRestoredObservable.add(() => {
    shadows.calm = 0
    shadows.baked = false
  })
  scene.onDisposeObservable.addOnce(() => {
    engine.onContextRestoredObservable.remove(restored)
    store.dispose()
  })
  return { moves, shadows }
}
