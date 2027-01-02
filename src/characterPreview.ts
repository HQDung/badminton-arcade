import { flatWorld } from './flatTone'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import type { Appearance } from './characterAppearance'
import type { HarryAction } from './harryActions'
import type { HarryFinish } from './harryModel'
import { renderCharacterPreview } from './characterPreview.hot'
import { makeGeometry } from './geometry'
import { loadTun } from './tunModel'

/** `onShown` tells when the player stands on the stage in the chosen look. */
export function mountCharacterPreview(canvas: HTMLCanvasElement, look: Appearance, onShown: () => void) {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: false, stencil: true }, false)
  // One figure on an empty stage: drawn at the screen's own sharpness, so its edges show no pixels.
  engine.setHardwareScalingLevel(1 / Math.min(2, Math.max(1, window.devicePixelRatio || 1)))
  try {
    flatWorld()
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    scene.clearColor = new Color4(0, 0, 0, 0)
    const target = new Vector3(0, .88, 0)
    const camera = new FreeCamera('studio orbit', new Vector3(0, 1.46, -4), scene)
    let yaw = 0
    let wide = 4, close = 1
    function frame() {
      const radius = wide * close
      camera.position.set(Math.sin(yaw) * radius, target.y + radius * .145, -Math.cos(yaw) * radius)
      camera.setTarget(target)
    }
    frame()
    camera.minZ = .1
    camera.fov = .55
    const key = new HemisphericLight('studio key', new Vector3(-.6, 1, -.7), scene)
    key.diffuse = new Color3(1, .93, .83)
    key.groundColor = new Color3(.42, .47, .68)
    key.intensity = .95
    const fill = new HemisphericLight('studio fill', new Vector3(.7, .3, 1), scene)
    fill.diffuse = new Color3(.57, .75, 1)
    fill.intensity = .42

    const root = new TransformNode('studio athlete', scene)
    const athlete = makeAthlete(scene, makeGeometry(scene), root, true)
    root.position.z = -athlete.baseZ
    athlete.racket.setEnabled(false)
    let selection = look.character
    let tunRequested = false
    // Without the model the procedural figure also covers the original look.
    function requestTun() {
      if (tunRequested) return
      tunRequested = true
      void loadTun(scene, athlete, () => athlete.walk(0, false), () => {
        if (!selection && !scene.isDisposed) onShown()
      }).catch(() => {})
    }
    function watchSelected() {
      if (selection === 'goku') athlete.whenGokuReady(() => {
        if (selection === 'goku' && !scene.isDisposed) onShown()
      })
      else if (selection === 'harry') athlete.whenHarryReady(() => {
        if (selection === 'harry' && !scene.isDisposed) onShown()
      })
    }
    if (!selection) requestTun()
    athlete.setAppearance(look)
    athlete.walk(0, false)
    watchSelected()
    let reduced = false
    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    engine.runRenderLoop(() => renderCharacterPreview(scene, athlete, reduced))

    return {
      appearance(value: Appearance) {
        const previous = selection
        selection = value.character
        athlete.setAppearance(value)
        athlete.walk(0, false)
        watchSelected()
        if (!selection) {
          requestTun()
          if (previous && !scene.isDisposed) onShown()
        }
      },
      gokuForm(form: 'base' | 'gold') { athlete.setGokuForm(form) },
      kamehameha() { athlete.startGokuKamehameha(performance.now()) },
      harryFinish(finish: HarryFinish) { athlete.setHarryFinish(finish) },
      harryAction(action: HarryAction) { return athlete.harryAction(action, performance.now()) },
      reduceMotion(value: boolean) {
        reduced = value
        athlete.setGokuReduced(value)
        athlete.setHarryReduced(value)
      },
      angle(value: number) { yaw = value; frame() },
      zoom(value: number) { wide = value; frame() },
      /** Comes close to what is being chosen. */
      near(part: 'all' | 'tall' | 'head' | 'feet') {
        target.y = part === 'head' ? 1.36 : part === 'feet' ? .24 : part === 'tall' ? .98 : .88
        close = part === 'all' ? 1 : part === 'tall' ? 1.22 : part === 'feet' ? .42 : .55
        frame()
      },
      dispose() {
        resize.disconnect()
        engine.stopRenderLoop()
        engine.dispose()
      },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}
