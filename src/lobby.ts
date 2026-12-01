import { Camera } from '@babylonjs/core/Cameras/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import { color, makeGeometry, vector } from './geometry'
import { gymSign, makeGym } from './gym'
import { courts, type GameMode } from './targets'

export type LobbyAction = GameMode | 'records'
export type LobbyView = 'overview' | 'walk'
export type CourtLabels = { mode: GameMode; x: number; y: number }[]

const courtWidth = 7.2
const gateZ = 6.7
const hallWidth = 18.8
const hallBack = -10.9
const hallFront = 18.5
const visibleFloorEnd = 19.5
const gateRange = 1.65
const recordsZ = 8.7
const travelMs = 700
const defaultPitch = 0.48
const defaultZoom = 6.8
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const identity = Matrix.Identity()
const viewport = new Viewport(0, 0, 1, 1)

export function makeLobby(engine: Engine, onGate: (action?: LobbyAction) => void,
  onLabels: (labels: CourtLabels) => void, onDepart: (mode: GameMode) => void, onEnter: (mode: GameMode) => void) {
  const scene = new Scene(engine)
  scene.detachControl()
  scene.useRightHandedSystem = true
  scene.clearColor = new Color4(0.05, 0.105, 0.13, 1)
  scene.skipPointerMovePicking = true
  const camera = new FreeCamera('lobby camera', vector(0, 21, 0), scene)
  camera.minZ = 0.1
  camera.maxZ = 52
  const geometry = makeGeometry(scene)
  const { box, paint, ball } = geometry
  const { steel: trim, stripe, bench, shadow, ceiling } = makeGym(scene, geometry,
    { width: hallWidth, back: hallBack, front: visibleFloorEnd })
  const aisle = paint('hall aisle markings', '#658089', 0.12)
  const line = paint('court lines', '#d3e5d7', 0.18)
  const netColor = '#b1cac4'
  for (const side of [-1, 1]) {
    for (const x of [side * 2.1, side * 8.45]) {
      box('edge of concourse', x, -0.018, 11.5, 0.045, 0.012, 10, aisle)
    }
    box('bench contact shadow', side * 8.55, -0.026, 1.9, 1.1, 0.01, 6.7, shadow)
    for (const z of [-0.3, 1.9, 4.1]) {
      box('spectator bench', side * 8.55, 0.39, z, 0.58, 0.13, 1.96, bench)
      box('spectator bench back', side * 8.8, 0.65, z, 0.1, 0.45, 1.96, bench)
      for (const offset of [-0.72, 0.72]) {
        box('bench support', side * 8.55, 0.18, z + offset, 0.45, 0.36, 0.1, trim)
      }
    }
  }

  box('records kiosk', 0, 0.99, recordsZ - 0.56, 1.85, 1.72, 0.24, trim)
  box('records kiosk base', 0, 0.07, recordsZ - 0.55, 1.96, 0.14, 0.62, stripe)
  gymSign(scene, geometry, 'Bảng thành tích', '#d6e6e3', 0, 1.48, recordsZ - 0.43, 1.72, 0.45)
  gymSign(scene, geometry, 'Nhà thi đấu', '#d6e6e3', 0, 3.45, hallBack + 0.16, 3.5, 0.82)

  for (const { mode, name, x, surface, accent } of courts) {
    const court = paint(`${mode} floor`, surface, 0.13)
    const gate = paint(`${mode} gate`, accent, 0.36)
    box(`${mode} court apron`, x, -0.025, -0.85, courtWidth, 0.05, 14.8, trim)
    box(`${mode} court`, x, -0.015, -0.85, 6.1, 0.049, 13.4, court)
    for (const offset of [-3.03, -2.57, 2.57, 3.03]) {
      box('sideline', x + offset, 0.017, -0.85, 0.036, 0.014, 13.4, line)
    }
    for (const offset of [-6.67, -5.92, -1.98, 1.98, 5.92, 6.67]) {
      box('service line', x, 0.017, -0.85 + offset, 6.09, 0.014, 0.036, line)
    }
    for (const offset of [-4.33, 4.33]) {
      box('center line', x, 0.017, -0.85 + offset, 0.036, 0.014, 4.7, line)
    }

    const netLines: Vector3[][] = []
    for (let i = -15; i <= 15; i++) {
      const u = x + i * 0.204
      netLines.push([vector(u, 0.78, -0.85), vector(u, 1.54, -0.85)])
    }
    for (let i = 0; i < 7; i++) {
      const y = 0.78 + i * 0.127
      netLines.push([vector(x - 3.06, y, -0.85), vector(x + 3.06, y, -0.85)])
    }
    const net = CreateLineSystem('net', { lines: netLines }, scene)
    net.color = color(netColor)
    net.alpha = 0.55
    box('net tape', x, 1.55, -0.85, 6.13, 0.043, 0.025, line)
    for (const side of [-1, 1]) {
      box('net post', x + side * 3.07, 0.79, -0.85, 0.084, 1.58, 0.084, trim)
      box('gate post', x + side * 1.29, 1.12, gateZ, 0.16, 2.24, 0.2, gate)
      box('gate side rail', x + side * 2.48, 0.29, gateZ, 2.25, 0.58, 0.15, trim)
    }
    box('gate lintel', x, 2.22, gateZ, 2.75, 0.44, 0.22, gate)
    box('gate threshold', x, 0.005, gateZ + 0.43, 2.45, 0.019, 0.65, gate)

    box('entry lane', x, -0.018, gateZ + 1.15, 2.35, 0.012, 2.3, trim)
    for (const edge of [-1, 1]) {
      box('entry lane stripes', x + edge * 1.11, -0.009, gateZ + 1.15, 0.05, 0.012, 2.3, gate)
    }
    gymSign(scene, geometry, name, accent, x, 2.22, gateZ + 0.113, 2.66, 0.43)
  }

  const staticBoxes = new Map<Mesh['material'], Mesh[]>()
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh) || mesh.isWorldMatrixFrozen || !mesh.material || mesh.name === 'net') continue
    const batch = staticBoxes.get(mesh.material) ?? []
    batch.push(mesh)
    staticBoxes.set(mesh.material, batch)
  }
  for (const meshes of staticBoxes.values()) {
    const mesh = meshes.length > 1 ? Mesh.MergeMeshes(meshes, true) : meshes[0]
    mesh?.freezeWorldMatrix()
  }

  const player = new TransformNode('lobby player', scene)
  const model = new TransformNode('lobby player model', scene)
  model.parent = player
  const athlete = makeAthlete(scene, geometry, model)
  model.position.z = -athlete.baseZ

  const playerShadow = ball('lobby player shadow', 0, 0, 0, 0.92, 0.011, 0.64, shadow)
  playerShadow.parent = player
  const marker = CreateTorus('walk destination', { diameter: 0.55, thickness: 0.04 }, scene)
  marker.material = paint('walk destination', '#d3f65a', 0.55)
  const cameraTarget = Vector3.Zero()
  const destination = Vector3.Zero()
  let view: LobbyView = 'overview'
  let entering: GameMode | undefined
  let nearby: LobbyAction | undefined
  let departureTimer: number | undefined
  let departureStarted = 0
  const departureFrom = Vector3.Zero()
  const keys = new Set<string>()
  let moving = false
  let walkUpdatedAt = 0
  let distance = 0
  let heading = 0
  let cameraHeading = 0
  let pitch = defaultPitch
  let zoom = defaultZoom
  let dirty = true

  function frame() {
    const aspect = engine.getAspectRatio(camera)
    if (view === 'overview') {
      const halfHeight = Math.max(13.15, 9.8 / aspect)
      camera.mode = Camera.ORTHOGRAPHIC_CAMERA
      camera.orthoTop = halfHeight
      camera.orthoBottom = -halfHeight
      camera.orthoLeft = -halfHeight * aspect
      camera.orthoRight = halfHeight * aspect
      camera.position.set(0, 24, 1.01)
      cameraTarget.set(0, 0, 1)
    } else {
      const dx = Math.sin(cameraHeading)
      const dz = Math.cos(cameraHeading)
      camera.mode = Camera.PERSPECTIVE_CAMERA
      camera.fov = Math.max(0.89, 2 * Math.atan(0.57 / aspect))
      const reach = zoom * Math.cos(pitch)
      const safeReach = Math.min(reach,
        dx > 0 ? (9.05 - player.position.x) / dx : dx < 0 ? (-9.05 - player.position.x) / dx : Infinity,
        dz > 0 ? (hallFront - 0.3 - player.position.z) / dz
          : dz < 0 ? (hallBack + 0.4 - player.position.z) / dz : Infinity)
      camera.position.set(player.position.x + dx * safeReach, 1.25 + zoom * Math.sin(pitch),
        player.position.z + dz * safeReach)
      cameraTarget.set(player.position.x - dx * 1.5, 0.85, player.position.z - dz * 1.5)
    }
    camera.setTarget(cameraTarget)
    dirty = true
  }

  function layout() {
    frame()
    if (view !== 'overview') return
    const transform = camera.getViewMatrix().multiply(camera.getProjectionMatrix(true))
    onLabels(courts.map(({ mode, x }) => {
      const point = Vector3.Project(vector(x, 0, 2.6), identity, transform, viewport)
      return { mode, x: point.x, y: point.y }
    }))
  }

  function gateNearPlayer() {
    return courts.find(({ x }) => Math.hypot(Math.max(0, Math.abs(player.position.x - x) - 0.85),
      player.position.z - (gateZ + 0.48)) <= gateRange)
  }

  function detectGate() {
    const gate = view === 'walk' ? gateNearPlayer()?.mode ??
      (Math.hypot(player.position.x, player.position.z - recordsZ) <= 1.35 ? 'records' : undefined) : undefined
    if (nearby === gate) return
    nearby = gate
    onGate(gate)
  }

  function setView(next: LobbyView) {
    if (entering) return
    view = next
    ceiling.setEnabled(view === 'walk')
    moving = false
    keys.clear()
    marker.setEnabled(false)
    cameraHeading = heading
    pitch = defaultPitch
    zoom = defaultZoom
    athlete.walk(0, false)
    detectGate()
    layout()
  }

  function reset() {
    clearTimeout(departureTimer)
    departureTimer = undefined
    entering = undefined
    player.position.set(0, 0, 10.3)
    player.rotation.y = heading = 0
    distance = 0
    setView('overview')
  }

  function move(x: number, z: number) {
    destination.set(x, 0, z)
    moving = true
    walkUpdatedAt = performance.now()
    marker.position.set(x, 0.03, z)
    marker.setEnabled(view === 'walk')
  }

  function select(mode: GameMode) {
    if (view !== 'overview' || entering) return
    const court = courts.find((court) => court.mode === mode)!
    entering = mode
    move(court.x, gateZ + 0.48)
    departureFrom.copyFrom(player.position)
    departureStarted = performance.now()
    heading = Math.atan2(departureFrom.x - court.x, departureFrom.z - destination.z)
    departureTimer = window.setTimeout(enterCourt, travelMs)
    onDepart(mode)
  }

  function tap(x: number, y: number) {
    if (entering) return
    const viewMatrix = camera.getViewMatrix()
    const projection = camera.getProjectionMatrix()
    const near = Vector3.Unproject(vector(x, y, 0), 1, 1, identity, viewMatrix, projection)
    const far = Vector3.Unproject(vector(x, y, 1), 1, 1, identity, viewMatrix, projection)
    const ray = far.subtract(near)
    if (ray.y >= 0) return
    if (view === 'walk' && ray.z < 0) {
      const fraction = (gateZ - near.z) / ray.z
      const gateX = near.x + ray.x * fraction
      const gateY = near.y + ray.y * fraction
      const court = fraction > 0 && gateY >= -0.45 && gateY <= 2.45 && courts.find(({ x }) =>
        Math.abs(gateX - x) <= 1.48)
      if (court) {
        move(court.x, gateZ + 0.48)
        return
      }
    }
    if (view === 'walk' && Math.abs(ray.z) > 0.001) {
      const fraction = (recordsZ - 0.43 - near.z) / ray.z
      const boardY = near.y + ray.y * fraction
      if (fraction > 0 && Math.abs(near.x + ray.x * fraction) < 0.92 && boardY > 0.14 && boardY < 2.05) {
        move(0, recordsZ + 0.3)
        return
      }
    }
    const point = near.addInPlace(ray.scaleInPlace(-near.y / ray.y))
    if (view === 'overview') {
      const court = courts.find(({ x }) => Math.abs(point.x - x) <= courtWidth / 2 &&
        point.z >= -8.25 && point.z <= gateZ + 0.85)
      if (court) select(court.mode)
    } else if (Math.abs(point.x) < hallWidth / 2 && point.z >= hallBack && point.z <= hallFront) {
      move(Math.min(8.2, Math.max(-8.2, point.x)), Math.min(12.25, Math.max(gateZ + 0.45, point.z)))
    }
  }

  function enterCourt() {
    const mode = entering
    if (mode === undefined) return
    clearTimeout(departureTimer)
    departureTimer = undefined
    entering = undefined
    moving = false
    player.position.copyFrom(destination)
    onEnter(mode)
  }

  function rotate(dx: number, dy: number) {
    if (view !== 'walk') return
    cameraHeading -= dx * 0.008
    pitch = clamp(pitch + dy * 0.006, 0.32, 0.87)
    frame()
  }

  function zoomCamera(delta: number) {
    if (view !== 'walk') return
    zoom = clamp(zoom * Math.exp(delta * 0.0015), 4.2, 9.2)
    frame()
  }

  function resetCamera() {
    if (view !== 'walk') return
    cameraHeading = heading
    pitch = defaultPitch
    zoom = defaultZoom
    frame()
  }

  function setKey(code: string, pressed: boolean) {
    if (!pressed) {
      if (keys.delete(code)) dirty = true
    }
    else if (view === 'walk') keys.add(code)
  }

  function render(elapsed: number, now: number) {
    if (entering) {
      const progress = clamp((now - departureStarted) / travelMs, 0, 1)
      if (progress === 1) {
        enterCourt()
        return
      }
      Vector3.LerpToRef(departureFrom, destination, progress, player.position)
      player.rotation.y = heading
      athlete.walk(progress * Vector3.Distance(departureFrom, destination), true)
      dirty = true
    } else {
      const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
        Number(keys.has('KeyA') || keys.has('ArrowLeft'))
      const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) -
        Number(keys.has('KeyS') || keys.has('ArrowDown'))
      const keyboard = horizontal !== 0 || forward !== 0
      if (keyboard || moving) {
        const sin = Math.sin(cameraHeading)
        const cos = Math.cos(cameraHeading)
        const dx = keyboard ? horizontal * cos - forward * sin : destination.x - player.position.x
        const dz = keyboard ? -horizontal * sin - forward * cos : destination.z - player.position.z
        const left = Math.hypot(dx, dz)
        const seconds = keyboard ? elapsed : Math.max(0, (now - walkUpdatedAt) / 1000)
        const step = Math.min(keyboard ? Infinity : left, seconds * 4.7)
        walkUpdatedAt = now
        const { x, z } = player.position
        if (left > 0.001) {
          player.position.x = clamp(x + dx / left * step, -8.2, 8.2)
          player.position.z = clamp(z + dz / left * step, gateZ + 0.45, 12.25)
          heading = Math.atan2(-dx, -dz)
        }
        const traveled = Math.hypot(player.position.x - x, player.position.z - z)
        distance += traveled
        moving = keyboard ? false : left - step > 0.001
        if (!moving) marker.setEnabled(false)
        player.rotation.y = heading
        athlete.walk(distance, keyboard ? traveled > 0.001 : moving)
        detectGate()
        frame()
      } else if (dirty) {
        athlete.walk(distance, false)
      }
    }
    if (dirty) {
      dirty = false
      scene.render()
    }
  }

  function clearKeys() {
    if (keys.size === 0) return
    keys.clear()
    dirty = true
  }

  function stopWalking() {
    keys.clear()
    moving = false
    marker.setEnabled(false)
    dirty = true
  }

  function dispose() {
    clearTimeout(departureTimer)
  }

  return { ready: scene.whenReadyAsync(), reset, layout, setView, select, tap, render, rotate,
    zoomCamera, resetCamera, setKey, clearKeys, stopWalking, dispose }
}
