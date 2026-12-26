import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { createGoku, type GokuAura, type GokuForm } from './gokuModel'
import { makeGeometry } from './geometry'
import { poseGokuPreview, renderGokuPreview } from './goku.hot'
import {
  advanceGokuPlayback, createGokuPlayback, replayGoku, resetGoku, selectGokuForm,
  setGokuPlaying, setGokuReduced, transformGoku,
} from './gokuPlayback'

export type PreviewStatus = 'loading' | 'glb' | 'fallback' | 'unavailable'

function makeAura(scene: Scene): GokuAura {
  const root = new TransformNode('goku aura', scene)
  const glow = (name: string, color: string) => {
    const material = new StandardMaterial(name, scene)
    material.diffuseColor = Color3.Black()
    material.emissiveColor = Color3.FromHexString(color)
    material.specularColor = Color3.Black()
    material.disableLighting = true
    material.backFaceCulling = false
    material.alpha = 0
    return material
  }
  const material = glow('goku aura glow', '#ffb62a')
  const groundMaterial = glow('goku aura ground', '#ffae24')
  const { ball } = makeGeometry(scene)
  const ring = ball('aura ring', 0, .018, 0, 1.16, .026, .82, groundMaterial, 22)
  ring.parent = root
  ring.isPickable = false
  const flames = [
    [0, -.24, 1.95, .36, 0, -.05],
    [-.35, .02, 1.68, .33, .16, .02],
    [.35, .02, 1.68, .33, -.16, .02],
    [-.43, .03, 1.38, .27, .20, .02],
    [.43, .03, 1.38, .27, -.20, .02],
    [0, -.10, 2.22, .30, 0, 0],
    [-.20, -.14, 1.72, .25, .10, 0],
    [.20, -.14, 1.72, .25, -.10, 0],
  ] as const
  for (const [x, z, height, diameter, rz, rx] of flames) {
    const flame = CreateCylinder('aura flame', { diameterTop: .015, diameterBottom: diameter, height, tessellation: 7 }, scene)
    flame.parent = root
    flame.position.set(x, height / 2 + .045, z)
    flame.rotation.set(rx, 0, rz)
    flame.material = material
    flame.isPickable = false
  }
  root.setEnabled(false)
  return { root, material, groundMaterial }
}

export function mountGoku(canvas: HTMLCanvasElement, notify: (status: PreviewStatus) => void, notifyForm: (form: GokuForm) => void) {
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true }, false)
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    scene.clearColor = new Color4(0, 0, 0, 0)
    const target = new Vector3(0, 1.203, 0)
    const camera = new FreeCamera('review', new Vector3(0, 1.5, 6), scene)
    camera.minZ = .08
    const fill = new HemisphericLight('softbox', new Vector3(0, 1, .52), scene)
    fill.groundColor = new Color3(.52, .48, .57)
    fill.intensity = .84
    const key = new DirectionalLight('key', new Vector3(.6, -.9, -.85), scene)
    key.intensity = .54
    const rim = new DirectionalLight('rim', new Vector3(-.6, -.3, .75), scene)
    rim.diffuse = new Color3(.76, .86, 1)
    rim.intensity = .45
    const { ball, paint } = makeGeometry(scene)
    const shadow = paint('contact', '#0d152b')
    shadow.alpha = .28
    ball('contact', 0, -.02, 0, 1.22, .032, .87, shadow, 24)
    const model = createGoku(scene)
    const aura = makeAura(scene)
    const playback = createGokuPlayback()
    let angle = 0
    let zoom = 1
    let shownGold = 0
    function applyCamera() {
      const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight())
      camera.fov = 2 * Math.atan(Math.max(1.43, .742 / aspect) / (6 * zoom))
      const rad = angle * Math.PI / 180
      camera.position.set(Math.sin(rad) * 6, 1.62, Math.cos(rad) * 6)
      camera.setTarget(target)
    }
    function syncForm(form: GokuForm) {
      shownGold = form === 'gold' ? 1 : 0
      model.select(form)
      notifyForm(form)
    }
    applyCamera()
    const observer = new ResizeObserver(() => { engine.resize(); applyCamera() })
    observer.observe(canvas)
    void model.ready.then(loaded => {
      if (scene.isDisposed) return
      notify(loaded ? 'glb' : 'fallback')
    })
    engine.runRenderLoop(() => {
      advanceGokuPlayback(playback, Math.min(.05, engine.getDeltaTime() / 1000))
      const rig = model.rig()
      const gold = poseGokuPreview(rig.joints, aura, rig.basePelvisY, playback.mode, playback.time, playback.reduced)
      if (gold !== shownGold) syncForm(gold === 1 ? 'gold' : 'base')
      renderGokuPreview(scene)
    })
    return {
      setView(degrees: number, magnification: number) {
        angle = degrees
        zoom = magnification
        applyCamera()
      },
      setReduced(reduced: boolean) { setGokuReduced(playback, reduced) },
      setPlaying(playing: boolean) { setGokuPlaying(playback, playing) },
      startTransform() { transformGoku(playback); syncForm('base') },
      replay() { replayGoku(playback); syncForm('base') },
      reset() { resetGoku(playback); syncForm('base') },
      selectForm(form: GokuForm) { selectGokuForm(playback, form === 'gold'); syncForm(form) },
      dispose() { observer.disconnect(); engine.stopRenderLoop(); engine.dispose() },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}
