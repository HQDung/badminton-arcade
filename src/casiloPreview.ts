// Babylon preview for the Casilô model viewer. One engine and scene stay
// mounted while the player switches between the exterior and the four
// storeys; each storey loads its Forma floor GLB plus the eleven station
// props, while a procedural fallback shows immediately if an asset is slow
// or missing.
import type { AssetContainer } from '@babylonjs/core/assetContainer'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { buildCasiloFallback } from './casiloFallback'
import { CasiloLeds } from './casiloLeds'
import {
  casiloFloor, casiloGame, casiloGameIds,
  type CasiloFloorId, type CasiloGameId, type CasiloModelId,
} from './casiloLayout'
import { casiloModelUrls } from './casiloModels'
import {
  casiloViewCamera, casiloViewFloor, casiloViewModels, type CasiloViewId,
} from './casiloView'
import { renderCasiloPreview } from './casiloPreview.hot'
import { loadGlb } from './loadGlb'

export type CasiloPreviewState = 'loading' | 'ready' | 'fallback'

export type CasiloPreview = {
  show(view: CasiloViewId): void
  resetView(): void
  zoom(factor: number): void
  rotate(alpha: number, beta: number): void
  dispose(): void
}

const isGame = (id: CasiloModelId): id is CasiloGameId => casiloGameIds.includes(id as CasiloGameId)

function placeFallback(root: TransformNode, id: CasiloModelId) {
  if (!isGame(id)) {
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    return
  }
  const game = casiloGame(id)
  const floor = casiloFloor(game.floor)
  root.position.set(game.station.x, floor.floorY, game.station.z)
  root.rotation.set(0, game.yaw, 0)
}

function placeContainer(container: AssetContainer, id: CasiloModelId) {
  const game = isGame(id) ? casiloGame(id) : undefined
  const floorY = game ? casiloFloor(game.floor).floorY : 0
  for (const node of container.rootNodes) {
    // glTF roots are transform nodes; the container type only promises Node.
    const transform = node as TransformNode
    if (game) {
      transform.position.set(game.station.x, floorY, game.station.z)
      transform.rotation.set(0, game.yaw, 0)
    } else {
      transform.position.set(0, 0, 0)
      transform.rotation.set(0, 0, 0)
    }
  }
}

export type CasiloPreviewOptions = { motion?: boolean }

export function mountCasiloPreview(canvas: HTMLCanvasElement, onState: (state: CasiloPreviewState) => void, options: CasiloPreviewOptions = {}): CasiloPreview {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')
  const motion = options.motion !== false
  const engine = new Engine(canvas, true, { alpha: false, stencil: false, preserveDrawingBuffer: false }, false)
  try {
    const scene = new Scene(engine)
    scene.useRightHandedSystem = true
    scene.clearColor = new Color4(0.047, 0.086, 0.125, 1)

    const camera = new ArcRotateCamera('casilo orbit', -Math.PI / 2, 1.1, 38, new Vector3(0, 8, 0), scene)
    camera.fovMode = Camera.FOVMODE_HORIZONTAL_FIXED
    camera.fov = 0.9
    camera.minZ = 0.1
    camera.maxZ = 160
    camera.inertia = 0.72
    camera.panningSensibility = 0
    camera.attachControl(canvas, true)

    const sky = new HemisphericLight('casilo sky', new Vector3(0, 1, 0), scene)
    sky.intensity = 1.18
    sky.diffuse = new Color3(1, 0.96, 0.88)
    sky.groundColor = new Color3(0.36, 0.42, 0.5)
    const sun = new DirectionalLight('casilo sun', new Vector3(-0.35, -1, 0.55), scene)
    sun.intensity = 1.35
    sun.diffuse = new Color3(1, 0.91, 0.78)
    const rim = new DirectionalLight('casilo rim', new Vector3(0.7, -0.45, -0.8), scene)
    rim.intensity = 0.45
    rim.diffuse = new Color3(0.58, 0.76, 1)

    const groundMaterial = new StandardMaterial('casilo ground', scene)
    groundMaterial.diffuseColor = Color3.FromHexString('#101f2c')
    groundMaterial.specularColor = new Color3(0, 0, 0)
    const ground = MeshBuilder.CreateGround('casilo ground plane', { width: 90, height: 90 }, scene)
    ground.position.y = -0.03
    ground.material = groundMaterial

    const containers = new Map<CasiloModelId, AssetContainer>()
    const pending = new Map<CasiloModelId, Promise<AssetContainer | null>>()
    const failed = new Set<CasiloModelId>()
    let fallbacks = new Map<CasiloModelId, TransformNode>()
    let leds = new CasiloLeds()
    leds.motion = motion
    let activeView: CasiloViewId = 'exterior'
    let token = 0
    let disposed = false

    function setEnabled(container: AssetContainer, enabled: boolean) {
      for (const node of container.rootNodes) node.setEnabled(enabled)
    }

    function applyCamera(view: CasiloViewId) {
      const config = casiloViewCamera(view)
      camera.setTarget(new Vector3(config.target[0], config.target[1], config.target[2]))
      camera.alpha = config.alpha
      camera.beta = config.beta
      camera.radius = config.radius
      camera.lowerBetaLimit = config.minBeta
      camera.upperBetaLimit = config.maxBeta
      camera.lowerRadiusLimit = config.minRadius
      camera.upperRadiusLimit = config.maxRadius
      camera.lowerAlphaLimit = null
      camera.upperAlphaLimit = null
      scene.clipPlane = config.clipY === null ? null : new Plane(0, 1, 0, -config.clipY)
    }

    function ensureContainer(id: CasiloModelId): Promise<AssetContainer | null> {
      if (failed.has(id)) return Promise.resolve(null)
      const cached = containers.get(id)
      if (cached) return Promise.resolve(cached)
      const inFlight = pending.get(id)
      if (inFlight) return inFlight
      const request = loadGlb(scene, casiloModelUrls[id]).then((container) => {
        if (disposed || scene.isDisposed) {
          container.dispose()
          return null
        }
        container.addToScene()
        placeContainer(container, id)
        setEnabled(container, false)
        containers.set(id, container)
        pending.delete(id)
        return container
      }).catch(() => {
        failed.add(id)
        pending.delete(id)
        return null
      })
      pending.set(id, request)
      return request
    }

    function clearFallbacks() {
      for (const root of fallbacks.values()) root.dispose(false, false)
      fallbacks = new Map()
    }

    function show(view: CasiloViewId) {
      if (disposed) return
      activeView = view
      token += 1
      const current = token
      applyCamera(view)
      for (const container of containers.values()) setEnabled(container, false)
      clearFallbacks()
      leds = new CasiloLeds()
      leds.motion = motion
      const models = casiloViewModels(view)
      for (const id of models) {
        const fallback = buildCasiloFallback(scene, id)
        placeFallback(fallback, id)
        fallbacks.set(id, fallback)
        leds.collect(fallback.getChildMeshes())
      }
      onState('loading')
      void Promise.all(models.map((id) => ensureContainer(id))).then(() => {
        if (disposed || current !== token || scene.isDisposed) return
        let missing = false
        for (const id of models) {
          const container = containers.get(id)
          const fallback = fallbacks.get(id)
          if (container) {
            placeContainer(container, id)
            setEnabled(container, true)
            leds.collect(container.meshes)
            fallback?.setEnabled(false)
          } else {
            missing = true
            fallback?.setEnabled(true)
          }
        }
        onState(missing ? 'fallback' : 'ready')
      })
    }

    const resize = new ResizeObserver(() => engine.resize())
    resize.observe(canvas)
    engine.runRenderLoop(() => renderCasiloPreview(scene, leds, performance.now() * 0.001))
    applyCamera(activeView)

    return {
      show,
      resetView() {
        if (!disposed) applyCamera(activeView)
      },
      zoom(factor) {
        if (disposed) return
        camera.radius = Math.min(camera.upperRadiusLimit ?? 60, Math.max(camera.lowerRadiusLimit ?? 10, camera.radius * factor))
      },
      rotate(alpha, beta) {
        if (disposed) return
        camera.alpha += alpha
        camera.beta = Math.min(camera.upperBetaLimit ?? 1.5, Math.max(camera.lowerBetaLimit ?? 0.2, camera.beta + beta))
      },
      dispose() {
        if (disposed) return
        disposed = true
        token += 1
        resize.disconnect()
        camera.detachControl()
        engine.stopRenderLoop()
        scene.dispose()
        engine.dispose()
      },
    }
  } catch (error) {
    engine.dispose()
    throw error
  }
}

export { casiloViewFloor }
