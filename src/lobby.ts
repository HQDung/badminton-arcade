import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { ShaderFx } from './perf'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import { color, makeGeometry, vector } from './geometry'
import { joystickWorldMove } from './joystick'
import { formatGateRecord, juiceSipProgress, lobbyIntroState } from './outdoor'
import { advanceWalkRoute, cameraCeiling, clipCamera, constrain, doorHalf, gateZ, insideFoyer, nearbyCityStop,
  nearbyStall, raceTrack, route, singlesGate, startInside, startOutside, stalls, type Stall, walkSpeed, wallZ, type Point } from './walkmap'
import { gymSign, makeGym } from './gym'
import type { EntryModule } from './entryModuleModels'
const courtWidth = 7.2
const hallWidth = 18.8
const hallBack = -10.9
const visibleFloorEnd = 19.5
const defaultPitch = 0.48
const defaultZoom = 6.8
const indoorSky = new Color4(0.05, 0.105, 0.13, 1)
const outdoorSky = new Color4(0.92, 0.50, 0.36, 1)
const outdoorNightSky = new Color4(0.047, 0.094, 0.200, 1)
const indoorFogColor = new Color3(0.05, 0.105, 0.13)
const sunsetFogColor = Color3.FromHexString('#e88a68')
const nightFogColor = Color3.FromHexString('#142242')
const signFraming = 1.55
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const identity = Matrix.Identity()

export function makeLobby(engine: Engine, onHall: (inside: boolean) => void, onStringCounter: (near: boolean) => void,
  onJuiceCounter?: (near: boolean) => void, onNursingHome?: (near: boolean) => void,
  onWheelchairRace?: (near: boolean) => void) {
  const scene = new Scene(engine)
  scene.detachControl()
  scene.useRightHandedSystem = true
  scene.clearColor = indoorSky
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = new Color3(0.05, 0.105, 0.13)
  scene.fogDensity = 0
  scene.skipPointerMovePicking = true
  const camera = new FreeCamera('lobby camera', vector(0, 21, 0), scene)
  camera.minZ = 0.1
  camera.maxZ = 220
  const geometry = makeGeometry(scene)
  const { box, paint } = geometry
  const { steel: trim, stripe, bench, shadow, ceiling } = makeGym(scene, geometry,
    { width: hallWidth, back: hallBack, front: visibleFloorEnd, trussWidth: 12.4 })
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

  gymSign(scene, geometry, 'Nhà thi đấu', '#d6e6e3', 0, 3.45, hallBack + 0.16, 3.5, 0.82)

  const gateFallback: Mesh[] = []
  {
    const x = singlesGate.x
    const accent = '#d3f65a'
    const court = paint('singles floor', '#257367', 0.13)
    const gate = paint('singles gate', accent, 0.36)
    box('singles court apron', x, -0.025, -0.85, courtWidth, 0.05, 14.8, trim)
    box('singles court', x, -0.015, -0.85, 6.1, 0.049, 13.4, court)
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
      gateFallback.push(box('gate post', x + side * 1.29, 1.12, gateZ, 0.16, 2.24, 0.2, gate))
      box('gate guide stripe', x + side * 1.29, 1.11, gateZ + 0.103, 0.071, 1.86, 0.012, gate)
      box('gate side rail', x + side * 2.48, 0.29, gateZ, 2.25, 0.58, 0.15, trim)
    }
    gateFallback.push(box('gate lintel', x, 2.22, gateZ, 2.75, 0.44, 0.22, gate))
    box('gate threshold', x, 0.005, gateZ + 0.43, 2.45, 0.019, 0.65, gate)

    box('entry lane', x, -0.018, gateZ + 1.15, 2.35, 0.012, 2.3, trim)
    for (const edge of [-1, 1]) {
      box('entry lane stripes', x + edge * 1.11, -0.009, gateZ + 1.15, 0.05, 0.012, 2.3, gate)
    }
    gymSign(scene, geometry, 'Sân đấu đơn', accent, x, 2.22, gateZ + 0.113, 2.66, 0.43)
  }

  // Blinking blocky runway guide lights leading to the Singles Court gate (2 merged static meshes).
  const runwayMatA = paint('gate runway lights A', '#d3f65a', 1)
  runwayMatA.disableLighting = true
  const runwayMatB = paint('gate runway lights B', '#9ee8ff', 1)
  runwayMatB.disableLighting = true
  const runwayPartsA: Mesh[] = []
  const runwayPartsB: Mesh[] = []
  for (let i = 0; i < 6; i++) {
    const lz = gateZ + 0.42 + i * 0.36
    const mat = i % 2 === 0 ? runwayMatA : runwayMatB
    const target = i % 2 === 0 ? runwayPartsA : runwayPartsB
    for (const side of [-1, 1]) {
      target.push(box('gate runway block', singlesGate.x + side * 1.11, 0.028, lz, 0.12, 0.044, 0.16, mat))
    }
  }
  const runwayA = Mesh.MergeMeshes(runwayPartsA, true, true)!
  runwayA.name = 'gate runway lights A'
  runwayA.material = runwayMatA
  runwayA.isPickable = false
  runwayA.freezeWorldMatrix()
  const runwayB = Mesh.MergeMeshes(runwayPartsB, true, true)!
  runwayB.name = 'gate runway lights B'
  runwayB.material = runwayMatB
  runwayB.isPickable = false
  runwayB.freezeWorldMatrix()
  const runwayLime = color('#d3f65a')
  const runwayGold = color('#ffdc79')

  // Floating 3D blocky Best Streak board mounted on top of the Singles Court gate lintel.
  const recordTexture = new DynamicTexture('gate best streak texture', { width: 512, height: 84 }, scene, true)
  let shownBestStreak = -1
  function drawGateRecord(bestStreak: number) {
    const clean = Math.max(0, Math.floor(bestStreak))
    if (clean === shownBestStreak) return
    shownBestStreak = clean
    const ctx = recordTexture.getContext()
    ctx.fillStyle = '#12242a'
    ctx.fillRect(0, 0, 512, 84)
    ctx.strokeStyle = clean > 0 ? '#ffdc79' : '#658089'
    ctx.lineWidth = 6
    ctx.strokeRect(3, 3, 506, 78)
    ctx.fillStyle = clean > 0 ? '#ffef9e' : '#cfe0da'
    ctx.font = '900 40px system-ui'
    const label = formatGateRecord(clean)
    ctx.fillText(label, (512 - Math.min(476, ctx.measureText(label).width)) / 2, 56, 476)
    recordTexture.update()
  }
  // Call update immediately so scene.whenReadyAsync() resolves without hanging.
  drawGateRecord(0)
  const recordMat = paint('gate best streak board', '#ffffff')
  recordMat.disableLighting = true
  recordMat.emissiveTexture = recordTexture
  recordMat.backFaceCulling = false
  const recordBacking = box('gate best streak frame', singlesGate.x, 2.74, gateZ + 0.08, 2.48, 0.44, 0.12, trim)
  recordBacking.freezeWorldMatrix()
  const recordBoard = CreatePlane('gate best streak board', { width: 2.34, height: 0.36 }, scene)
  recordBoard.position.set(singlesGate.x, 2.74, gateZ + 0.145)
  recordBoard.material = recordMat
  recordBoard.isPickable = false
  recordBoard.freezeWorldMatrix()

  const gateBackup = Mesh.MergeMeshes(gateFallback, true)!
  gateBackup.name = 'singles gate fallback'
  gateBackup.isPickable = false
  gateBackup.freezeWorldMatrix()
  const gateModule: EntryModule = {
    name: 'gate',
    placements: [{ position: [singlesGate.x, 0, gateZ] }],
    fallback: [gateBackup],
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
  const athlete = makeAthlete(scene, geometry, model, true)
  model.position.z = -athlete.baseZ
  // Attach voxel sling bag + stored racket on Zinnia's back (synced with equipped grip color).
  const backShoulders = scene.getTransformNodeByName('shoulder rotation')
  const storedGripMat = paint('lobby stored racket grip', '#475050')
  if (backShoulders) {
    const slingCanvas = paint('lobby sling canvas', '#263b46')
    const slingPocket = paint('lobby sling pocket', '#45636b')
    const slingTrim = paint('lobby sling trim', '#ffcc7b')
    box('lobby sling bag', 0.08, 0.24, 0.22, 0.30, 0.36, 0.16, slingCanvas).parent = backShoulders
    box('lobby sling pocket', 0.09, 0.20, 0.30, 0.22, 0.22, 0.08, slingPocket).parent = backShoulders
    geometry.blockBeam('lobby stored shaft', vector(0.02, 0.32, 0.23), vector(0.18, 0.56, 0.24), 0.022, slingTrim).parent = backShoulders
    geometry.blockBeam('lobby stored grip', vector(0.18, 0.56, 0.24), vector(0.24, 0.68, 0.25), 0.048, storedGripMat).parent = backShoulders
    box('lobby stored cap', 0.24, 0.68, 0.25, 0.06, 0.036, 0.056, slingTrim).parent = backShoulders
  }

  const walkingShadow = paint('soft lobby contact shadow', '#23373b')
  walkingShadow.alpha = 0.32
  walkingShadow.disableDepthWrite = true
  const playerShadow = box('lobby player shadow', 0, 0, 0, 0.88, 0.012, 0.62, walkingShadow)
  playerShadow.parent = player
  // Voxel square walk-destination ring (4 merged edges, 1 draw call).
  const markerMat = paint('walk destination', '#d3f65a', 0.55)
  const marker = Mesh.MergeMeshes([
    box('marker n', 0, 0, -0.26, 0.58, 0.036, 0.06, markerMat),
    box('marker s', 0, 0, 0.26, 0.58, 0.036, 0.06, markerMat),
    box('marker w', -0.26, 0, 0, 0.06, 0.036, 0.46, markerMat),
    box('marker e', 0.26, 0, 0, 0.06, 0.036, 0.46, markerMat),
  ], true, true)!
  marker.name = 'walk destination'
  marker.material = markerMat
  marker.isPickable = false

  // Voxel orange juice cup + 12 thinInstance orange bubbles for the Juice Stand sip interaction.
  const juiceCup = new TransformNode('voxel orange juice cup', scene)
  juiceCup.parent = player
  const cupGlass = paint('voxel juice cup body', '#ff9b2e', 0.35)
  const cupRim = paint('voxel juice cup rim', '#fff5dc', 0.2)
  const cupStraw = paint('voxel juice straw', '#c9fa56', 0.3)
  box('cup liquid', 0, 0, 0, 0.16, 0.20, 0.16, cupGlass).parent = juiceCup
  box('cup lid', 0, 0.11, 0, 0.18, 0.035, 0.18, cupRim).parent = juiceCup
  box('cup straw', 0.03, 0.18, 0, 0.03, 0.14, 0.03, cupStraw).parent = juiceCup
  juiceCup.setEnabled(false)

  const bubbleMat = paint('voxel juice bubbles', '#ffae38', 1)
  bubbleMat.disableLighting = true
  bubbleMat.emissiveColor = color('#ffb84d')
  const bubbleCount = 12
  const juiceBubbles = box('voxel juice bubbles', 0, -10, 0, 1, 1, 1, bubbleMat)
  juiceBubbles.isPickable = false
  juiceBubbles.alwaysSelectAsActiveMesh = true
  juiceBubbles.setEnabled(false)
  const bubbleMatrices = new Float32Array(bubbleCount * 16)
  const bubbleMatTmp = Matrix.Identity()
  const bubbleScale = Vector3.One()
  const bubbleQuat = Quaternion.Identity()
  const bubblePos = Vector3.Zero()
  let sipStartedAt: number | undefined

  const cameraTarget = Vector3.Zero()
  let inHall = false
  let atStringCounter = false
  let atJuiceCounter = false
  let atNursingHome = false
  let atWheelchairRace = false
  let raceActive = false
  const keys = new Set<string>()
  let moveX = 0
  let moveY = 0
  let walkUpdatedAt = 0
  let distance = 0
  let heading = 0
  let cameraHeading = 0
  let pitch = defaultPitch
  let zoom = defaultZoom
  let dirty = true
  let walkway: ReturnType<typeof import('./walkway').buildWalkway> | undefined
  type Walker = { setGripColor?: (hex?: string) => void; enable: (on: boolean) => void; walk: (distance: number, moving: boolean) => void }
  let walker: Walker | undefined
  let disposed = false
  let entranceRequested = false
  let gateRequested = false
  const stallsRequested = new Set<Stall>()

  function architectureChanged() {
    if (!disposed) dirty = true
  }

  function reportArchitectureError(error: unknown) {
    if (!disposed) console.warn('Entrance architecture unavailable.', error)
  }

  function requestVisibleArchitecture() {
    if (player.position.z > wallZ && !entranceRequested && walkway) {
      entranceRequested = true
      void walkway.loadArchitecture(architectureChanged).catch(reportArchitectureError)
    }
    if (walkway && player.position.z > wallZ) {
      for (const stall of ['juice', 'strings'] as const) {
        const spot = stalls[stall]
        const dx = player.position.x - spot.x
        const dz = player.position.z - spot.z
        // Leave the central path clear of stall downloads for players heading straight to court.
        if (stallsRequested.has(stall) || Math.abs(dx) > 3 || Math.hypot(dx, dz) > 6.2) continue
        stallsRequested.add(stall)
        void walkway.loadStall(stall, architectureChanged).catch(reportArchitectureError)
      }
    }
    if (inHall && !gateRequested) {
      gateRequested = true
      void import('./entryModuleModels').then(({ loadEntryModules }) => {
        if (!scene.isDisposed) return loadEntryModules(scene, [gateModule], architectureChanged)
      }).catch(reportArchitectureError)
    }
  }
  let gripColor: string | undefined
  const query = new URLSearchParams(location.search)
  const compareHuman = import.meta.env.DEV && query.get('lobbyAvatar') === 'human'
  const compareDuck = import.meta.env.DEV && query.get('lobbyAvatar') === 'duck'
  const closeView = import.meta.env.DEV && query.get('lobbyClose') === '1'
  const walkZoom = closeView ? 2.45 : defaultZoom

  function walkPose(at: number, moving: boolean) {
    if (walker) walker.walk(at, moving)
    else athlete.walk(at, moving)
  }

  function showWalker() {
    model.setEnabled(!walker)
    walker?.enable(true)
  }

  async function makeWalker(): Promise<Walker | undefined> {
    if (!compareHuman && !compareDuck) {
      // Unified Minecraft Voxel Zinnia (identical to court): load the Forma voxel fox head onto athlete.
      void import('./blockPersonModels').then(({ loadBlockPerson }) => {
        for (const mount of athlete.blockMounts) {
          if (!scene.isDisposed) void loadBlockPerson(scene, mount, () => { dirty = true })
        }
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Block Zinnia head unavailable in lobby.', error)
      })
      return undefined
    }
    const { makeDuck, makeLobbyHumanPose, makeSling } = await import('./lobbyAvatar')
    if (compareDuck) {
      const duck = makeDuck(scene, geometry, player)
      return { enable: (on) => duck.root.setEnabled(on), walk: duck.walk }
    }
    const { loadRiggedAthlete } = await import('./rigged')
    const human = await loadRiggedAthlete(scene, 'casual2')
    if (disposed) {
      human.dispose()
      throw new Error('Lobby scene closed')
    }
    human.attachWalker(player, (anchor) => makeSling(scene, geometry, anchor, false))
    return { enable: human.enable, walk: makeLobbyHumanPose(human.update) }
  }
  let open = false
  let lite = false
  let effects: ShaderFx = { bloom: false, godRays: false, reflections: false, shadows: false, waving: false }
  let lastOutside = true
  let nightLevel = 0
  let introStartedAt: number | undefined
  let introSkipped = false
  const walk = { waypoints: [] as Point[], blockedFor: 0 }
  let frameDt = 0
  let snap = true
  let camReach = 1
  let camHeight = 0
  let settled = true

  const walkwayReady = import('./walkway').then(async ({ buildWalkway }) => {
    if (disposed) return
    const built = buildWalkway(scene, geometry)
    built.setLite(lite)
    built.setEffects(effects)
    built.addShadowCaster(player)
    built.setLanternGlow(nightLevel)
    built.setEnabled(true)
    walkway = built
    await scene.whenReadyAsync()
    if (disposed) return
    open = true
    ceiling.setEnabled(false)
    frame()
    void built.loadDecorations().then(() => {
      if (!disposed) dirty = true
    }).catch((error) => {
      if (!disposed) console.warn('Club decorations unavailable.', error)
    })
  })

  function placePlayer(spot: Point) {
    player.position.set(spot.x, 0, spot.z)
    player.rotation.y = heading = cameraHeading = 0
    distance = 0
    snap = true
  }

  function frame(now = performance.now()) {
    const aspect = engine.getAspectRatio(camera)
    const { x, z } = player.position
    const intro = lobbyIntroState(introStartedAt, now, introSkipped, lite)
    const outside = intro.active || z > wallZ || Math.abs(x) >= hallWidth / 2
    if (outside !== lastOutside) {
      lastOutside = outside
      walkway?.setOutside(outside)
    }
    if (outside) {
      Color4.LerpToRef(outdoorSky, outdoorNightSky, nightLevel, scene.clearColor)
      Color3.LerpToRef(sunsetFogColor, nightFogColor, nightLevel, scene.fogColor)
    } else {
      scene.clearColor.copyFrom(indoorSky)
      scene.fogColor.copyFrom(indoorFogColor)
    }
    const dx = Math.sin(cameraHeading)
    const dz = Math.cos(cameraHeading)
    camera.fov = Math.max(0.89, 2 * Math.atan(0.57 / aspect))
    const reach = zoom * Math.cos(pitch)
    // Walls pull the camera in at once; it eases back out when the way clears.
    const wall = clipCamera({ x, z }, { x: dx * reach, z: dz * reach }, open)
    const clip = open && insideFoyer(x, z) ? clipCamera({ x, z }, { x: dx * reach, z: dz * reach }, open, true) : wall
    const rate = clip < camReach ? 10 : 5
    camReach = snap ? clip : Math.min(wall, camReach + (clip - camReach) * (1 - Math.exp(-frameDt * rate)))
    const ceilingAtCamera = cameraCeiling(x + dx * reach * camReach, z + dz * reach * camReach, open)
    const height = Math.min(1.25 + zoom * Math.sin(pitch), ceilingAtCamera)
    camHeight = snap ? height : Math.min(ceilingAtCamera, camHeight + (height - camHeight) * (1 - Math.exp(-frameDt * 8)))
    settled = !intro.active && Math.abs(clip - camReach) < 0.002 && Math.abs(height - camHeight) < 0.01
    snap = false
    const followX = x + dx * reach * camReach
    const followY = camHeight
    const followZ = z + dz * reach * camReach
    const signLift = outside && !closeView ? signFraming * clamp((z - 19.5) / 4, 0, 1) : 0
    const targetX = x - dx * 1.5
    const targetY = 0.85 + signLift
    const targetZ = z - dz * 1.5
    if (intro.active) {
      const k = intro.eased
      const startX = x + 26
      const startY = 20.5
      const startZ = z + 22
      camera.position.set(startX + (followX - startX) * k, startY + (followY - startY) * k, startZ + (followZ - startZ) * k)
      cameraTarget.set(4 + (targetX - 4) * k, 3.0 + (targetY - 3.0) * k, 22 + (targetZ - 22) * k)
    } else {
      camera.position.set(followX, followY, followZ)
      cameraTarget.set(targetX, targetY, targetZ)
    }
    // During a wheelchair race the camera leaves the player and circles the garden track.
    if (raceActive) {
      const angle = now * 0.00016
      camera.position.set(raceTrack.x + Math.cos(angle) * 9.5, 5.4, raceTrack.z + Math.sin(angle) * 9.5)
      cameraTarget.set(raceTrack.x, 0.75, raceTrack.z)
    }
    scene.fogDensity = lite ? 0 : outside ? 0.0042 : 0.008
    camera.setTarget(cameraTarget)
    dirty = true
  }

  function detectLocation() {
    const inside = insideFoyer(player.position.x, player.position.z)
    if (inside !== inHall) {
      inHall = inside
      onHall(inside)
    }
    const nearCounter = !inside && nearbyStall(player.position) === 'strings'
    if (nearCounter !== atStringCounter) {
      atStringCounter = nearCounter
      onStringCounter(nearCounter)
    }
    const nearJuice = !inside && nearbyStall(player.position) === 'juice'
    if (nearJuice !== atJuiceCounter) {
      atJuiceCounter = nearJuice
      onJuiceCounter?.(nearJuice)
    }
    const nearNursing = !inside && nearbyCityStop(player.position) === 'nursing'
    if (nearNursing !== atNursingHome) {
      atNursingHome = nearNursing
      onNursingHome?.(nearNursing)
    }
    const nearRace = !inside && nearbyCityStop(player.position) === 'race'
    if (nearRace !== atWheelchairRace) {
      atWheelchairRace = nearRace
      onWheelchairRace?.(nearRace)
    }
  }

  function reset(spot = startOutside) {
    showWalker()
    stopWalking()
    pitch = defaultPitch
    zoom = walkZoom
    introStartedAt = performance.now()
    introSkipped = lite
    placePlayer(spot)
    walkPose(0, false)
    detectLocation()
    frame()
  }

  function move(x: number, z: number, waypoints = route(player.position, { x, z }, open)) {
    walk.waypoints = waypoints
    walk.blockedFor = 0
    walkUpdatedAt = performance.now()
    marker.position.set(x, 0.03, z)
    marker.setEnabled(waypoints.length > 0)
    dirty = true
  }

  function skipIntro() {
    if (introStartedAt !== undefined && !introSkipped) {
      introSkipped = true
      frame()
    }
  }

  function tap(x: number, y: number) {
    skipIntro()
    const viewMatrix = camera.getViewMatrix()
    const projection = camera.getProjectionMatrix()
    const near = Vector3.Unproject(vector(x, y, 0), 1, 1, identity, viewMatrix, projection)
    const far = Vector3.Unproject(vector(x, y, 1), 1, 1, identity, viewMatrix, projection)
    const ray = far.subtract(near)
    if (open && Math.abs(ray.z) > 0.001 && (inHall ? ray.z > 0 : ray.z < 0)) {
      const fraction = (wallZ - near.z) / ray.z
      const height = near.y + ray.y * fraction
      if (fraction > 0 && Math.abs(near.x + ray.x * fraction) <= doorHalf && height >= 0 && height < 2.6) {
        const destination = inHall ? { x: 0, z: wallZ + 1.2 } : startInside
        move(destination.x, destination.z)
        return
      }
    }
    if (ray.y >= 0) return
    if (inHall && ray.z < 0) {
      const fraction = (gateZ - near.z) / ray.z
      const gateX = near.x + ray.x * fraction
      const gateY = near.y + ray.y * fraction
      if (fraction > 0 && gateY >= -0.45 && gateY <= 2.45 && Math.abs(gateX - singlesGate.x) <= 1.48) {
        move(singlesGate.x, singlesGate.z)
        return
      }
    }
    const point = near.addInPlace(ray.scaleInPlace(-near.y / ray.y))
    const target = constrain({ x: point.x, z: point.z }, open)
    move(target.x, target.z)
  }

  function rotate(dx: number, dy: number) {
    skipIntro()
    cameraHeading -= dx * 0.008
    pitch = clamp(pitch + dy * 0.006, 0.32, 0.87)
    frame()
  }

  function zoomCamera(delta: number) {
    skipIntro()
    zoom = clamp(zoom * Math.exp(delta * 0.0015), closeView ? 2.15 : 4.2, 9.2)
    frame()
  }

  function resetCamera() {
    skipIntro()
    cameraHeading = heading
    pitch = defaultPitch
    zoom = walkZoom
    frame()
  }

  function setKey(code: string, pressed: boolean) {
    if (!pressed) {
      if (keys.delete(code)) dirty = true
    } else {
      skipIntro()
      keys.add(code)
    }
  }

  function setMove(x: number, y: number, skip = false) {
    if (skip || x !== 0 || y !== 0) skipIntro()
    moveX = x
    moveY = y
    if (x !== 0 || y !== 0) {
      walk.waypoints.length = 0
      marker.setEnabled(false)
    }
    dirty = true
  }

  function render(elapsed: number, now: number) {
    frameDt = Math.min(elapsed, 0.1)
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown'))
    const keyboard = horizontal !== 0 || forward !== 0
    const stick = !keyboard && (moveX !== 0 || moveY !== 0)
    const direct = keyboard || stick
    if (!raceActive && (direct || walk.waypoints.length > 0)) {
      let traveled: number
      if (direct) {
        walk.waypoints.length = 0
        const move = joystickWorldMove(keyboard ? horizontal : moveX, keyboard ? forward : moveY, cameraHeading)
        const step = frameDt * walkSpeed * move.speed
        const { x, z } = player.position
        let next = constrain({ x: x + move.dx * step, z: z + move.dz * step }, open)
        if (step > 0.0001 && Math.hypot(next.x - x, next.z - z) < step * 0.15) {
          const slideX = constrain({ x: x + move.dx * step, z }, open)
          const slideZ = constrain({ x, z: z + move.dz * step }, open)
          const dxDist = Math.hypot(slideX.x - x, slideX.z - z)
          const dzDist = Math.hypot(slideZ.x - x, slideZ.z - z)
          if (Math.max(dxDist, dzDist) > Math.hypot(next.x - x, next.z - z)) {
            next = dxDist >= dzDist ? slideX : slideZ
          }
        }
        player.position.x = next.x
        player.position.z = next.z
        heading = move.heading
        traveled = Math.hypot(next.x - x, next.z - z)
      } else {
        const advance = advanceWalkRoute(player.position, walk, Math.max(0, (now - walkUpdatedAt) / 1000), open)
        traveled = advance.distance
        heading = advance.heading ?? heading
      }
      walkUpdatedAt = now
      distance += traveled
      const moving = walk.waypoints.length > 0
      if (!moving) marker.setEnabled(false)
      const turn = Math.atan2(Math.sin(heading - player.rotation.y), Math.cos(heading - player.rotation.y))
      player.rotation.y += clamp(turn, -frameDt * 11, frameDt * 11)
      walkPose(distance, traveled > 0.001 && (direct || moving))
      detectLocation()
      frame()
    } else if (!settled || raceActive) {
      frame(now)
    } else if (dirty) {
      walkPose(distance, false)
    }
    if (open && !lite && player.position.z > wallZ) dirty = walkway?.animateVisitors(now) || dirty
    // Animate blinking runway lights toward the Singles Court gate when inside the hall.
    if (inHall) {
      const pulseA = lite ? 0.9 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.006))
      const pulseB = lite ? 0.9 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.006 + Math.PI))
      runwayLime.scaleToRef(pulseA, runwayMatA.emissiveColor)
      runwayGold.scaleToRef(pulseB, runwayMatB.emissiveColor)
      if (!lite) dirty = true
    }
    // Non-blocking voxel orange juice sip animation + orange voxel bubble burst.
    if (sipStartedAt !== undefined) {
      const sip = juiceSipProgress(sipStartedAt, now)
      if (!sip.active) {
        sipStartedAt = undefined
        juiceCup.setEnabled(false)
        juiceBubbles.setEnabled(false)
        dirty = true
      } else {
        juiceCup.setEnabled(true)
        juiceCup.position.set(0.24 - sip.cupLift * 0.14, 0.95 + sip.cupLift * 0.44, -0.26 - sip.cupLift * 0.06)
        juiceCup.rotation.x = sip.cupLift * 0.48
        if (!lite) {
          for (let i = 0; i < bubbleCount; i++) {
            const angle = (i / bubbleCount) * Math.PI * 2 + sip.progress * 2.2
            const r = 0.22 + sip.progress * (0.35 + (i % 3) * 0.12)
            const y = 1.25 + sip.progress * (0.75 + (i % 4) * 0.16)
            const s = (1 - sip.progress) * (0.055 + (i % 3) * 0.018)
            Matrix.ComposeToRef(
              bubbleScale.setAll(Math.max(0.001, s)),
              bubbleQuat,
              bubblePos.set(player.position.x + Math.cos(angle) * r, y, player.position.z + Math.sin(angle) * r),
              bubbleMatTmp,
            )
            bubbleMatTmp.copyToArray(bubbleMatrices, i * 16)
          }
          juiceBubbles.thinInstanceSetBuffer('matrix', bubbleMatrices, 16, false)
          juiceBubbles.setEnabled(true)
        } else {
          juiceBubbles.setEnabled(false)
        }
        dirty = true
      }
    }
    if (effects.waving && !lite && player.position.z > wallZ) dirty = true
    if (!dirty) return false
    dirty = false
    scene.render()
    requestVisibleArchitecture()
    return true
  }

  function clearKeys() {
    if (keys.size === 0 && moveX === 0 && moveY === 0) return
    keys.clear()
    moveX = 0
    moveY = 0
    dirty = true
  }

  function stopWalking() {
    keys.clear()
    moveX = 0
    moveY = 0
    walk.waypoints.length = 0
    marker.setEnabled(false)
    dirty = true
  }

  function setEffects(fx: ShaderFx) {
    effects = fx
    walkway?.setEffects(fx)
    frame()
    dirty = true
  }

  function setLite(on: boolean) {
    lite = on
    walkway?.setLite(on)
    frame()
    dirty = true
  }

  function setGripColor(hex?: string) {
    gripColor = hex
    athlete.setGripColor(hex)
    storedGripMat.diffuseColor.copyFrom(color(hex ?? '#475050'))
    storedGripMat.diffuseColor.scaleToRef(0.18, storedGripMat.emissiveColor)
    walker?.setGripColor?.(hex)
    dirty = true
  }

  function setAtmosphere(night: number) {
    nightLevel = Math.max(0, Math.min(1, night))
    walkway?.setLanternGlow(nightLevel)
    dirty = true
  }

  function setBestStreak(value: number) {
    drawGateRecord(value)
    dirty = true
  }

  function sipJuice() {
    sipStartedAt = performance.now()
    dirty = true
  }

  function dispose() {
    disposed = true
  }

  const ready = makeWalker().then((loaded) => {
    if (disposed) return
    walker = loaded
    walker?.setGripColor?.(gripColor)
    showWalker()
    walkPose(distance, walk.waypoints.length > 0)
    dirty = true
  }).catch((error) => {
    if (!disposed) console.warn('Lobby avatar unavailable.', error)
  }).then(() => walkwayReady).then(() => disposed ? undefined : scene.whenReadyAsync())

  return { ready, reset, frame, tap, render, rotate,
    zoomCamera, resetCamera, setKey, setMove, clearKeys, stopWalking, setLite, setEffects, setGripColor, setAtmosphere, setBestStreak, sipJuice,
    async startWheelchairRace() {
      await walkwayReady
      if (!walkway) return { seconds: 0, place: 1, total: 3 }
      raceActive = true
      try {
        return await walkway.startRace()
      } finally {
        raceActive = false
        dirty = true
      }
    },
    boostWheelchairRace() {
      walkway?.boostRace()
    }, dispose }
}
