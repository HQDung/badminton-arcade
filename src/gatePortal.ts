// Sets up the open way through the gate (gatePortal.hot.ts draws it): a second eye that looks
// at the world beyond, the picture it takes, and the arch that shows it pixel for pixel.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { listBeyond, walkerBack, walkerBeyond, type Portal, type PortalState } from './gatePortal.hot'
import { archFace, gateScale } from './gateShapes'
import type { makeGeometry } from './geometry'
import { seen } from './games/zombie-door/rendering/otherAir'
import { cityOnly, otherOnly } from './otherSide'

/** `shown` is the world round the arch, `open` how much of the other one shows in it. After a
 *  step through (`crossed`) the new one melts in over the old (`melt`); `wash` fades an old one out. */
export const makePortalState = (): PortalState => ({ shown: 0, open: 0, wash: 0, melt: 0, crossed: false, lag: false })

const everything = 0x0fffffff
const layers = [everything, everything & ~cityOnly | otherOnly] as const

/** `mood` puts the fog, the sky and the light of a world on the scene. */
export function makePortal(scene: Scene, geometry: ReturnType<typeof makeGeometry>, camera: FreeCamera, walker: TransformNode, mood: (world: 0 | 1) => void) {
  const engine = scene.getEngine(), eye = new FreeCamera('eye beyond the gate', Vector3.Zero(), scene, false)
  eye.minZ = camera.minZ
  eye.updateUpVectorFromRotation = true
  const projection = new Matrix()
  eye.freezeProjectionMatrix(projection)
  const size = () => ({ width: Math.max(1, engine.getRenderWidth()), height: Math.max(1, engine.getRenderHeight()) })
  const picture = new RenderTargetTexture('beyond the gate', size(), scene, false, true)
  picture.activeCamera = eye
  picture.renderParticles = false
  // The scene takes it (`customRenderTargets`). Or else every sheet that shows it would have it taken once more in each frame.
  picture.isRenderTarget = false
  picture.wrapU = picture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  // Laid over the screen as it was taken, so that each point shows the very pixel behind it.
  picture.coordinatesMode = Constants.TEXTURE_PROJECTION_MODE
  const paint = (name: string) => {
    const made = geometry.paint(name, '#000000')
    made.disableLighting = true
    made.reflectionTexture = picture
    made.backFaceCulling = false
    made.fogEnabled = false
    // The picture has its colours set already.
    made.imageProcessingConfiguration = new ImageProcessingConfiguration()
    return made
  }
  const archPaint = paint('open arch'), screenPaint = paint('old world')
  screenPaint.depthFunction = Constants.ALWAYS
  const arch = geometry.shaped('open arch', 0, 0.062, 0, archFace(), archPaint)
  arch.scaling.setAll(gateScale)
  // A sheet before the eye, wider than it can see.
  const screen = geometry.shaped('old world', 0, 0, -1, { positions: [-9, -9, 0, 9, -9, 0, 9, 9, 0, -9, 9, 0], normals: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3] }, screenPaint)
  screen.parent = camera
  screen.alwaysSelectAsActiveMesh = true
  screen.renderingGroupId = 1
  for (const mesh of [arch, screen]) {
    mesh.isPickable = false
    mesh.setEnabled(false)
  }
  const list: AbstractMesh[] = []
  const portal: Portal = {
    state: makePortalState(), scene, camera, eye, picture, projection, arch, screen, walker, parts: [], list, layers, far: [camera.maxZ, seen], within: false, taking: false, ahead: 0,
  }
  picture.getCustomRenderList = () => listBeyond(portal)
  picture.onBeforeRenderObservable.add(() => {
    mood(portal.state.shown ? 0 : 1)
    walkerBeyond(portal)
  })
  picture.onAfterRenderObservable.add(() => {
    walkerBack(portal)
    mood(portal.state.shown)
  })
  const fit = () => {
    const { width, height } = size()
    if (picture.getRenderWidth() !== width || picture.getRenderHeight() !== height) picture.resize({ width, height })
  }
  return Object.assign(portal, {
    /** Called when the gate comes near: whoever walks may have changed since. */
    ready(smooth: boolean) {
      portal.parts = [walker, ...walker.getChildTransformNodes(false)]
      fit()
      if (picture.samples !== (smooth ? 4 : 1)) picture.samples = smooth ? 4 : 1
    },
    fit,
  })
}
