import { constrainLobbyWalk, framePhoCamera, phoViewLayer, phoYaw } from './phoView.hot'
import { posePhoPlayerCelebration } from './phoScene.hot'
import { makeVoxelParticles } from './voxelParticles'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { nearbyPhoTarget, phoKitchen, phoKitchenApproach, phoStart, phoTableApproach, phoTables, phoTrash, type PhoShift } from './phoShift'
import { aimRaceView, raceView } from './raceView.hot'
import { encodeAppearance, readAppearance, type Appearance } from './characterAppearance'
import { tripTurnRate } from './lobbyCamera.hot'
import { animate,reactNpc,type Actor } from './social.hot'
import { stepClubAvatars, type ClubAvatar } from './clubAvatars.hot'
import type { ClubPlayerSnapshot, ClubPose } from './multiplayer/clubProtocol'
import type { Gesture,Pose } from './skyline'
import { contactShadow } from './courtFinish'
import { skyDomeRadius } from './sunsetSky'
import { rockMooredShip } from './mooredShip.hot'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { ShaderFx } from './perf'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import { color, makeGeometry, vector } from './geometry'
import { joystickWorldMove } from './joystick'
import { nearSinglesGate } from './courtMenu'
import { formatGateRecord, juiceSipProgress, lobbyIntroState } from './outdoor'
import { advanceWalkRoute, cameraCeiling, cityDoorwayAt, cityStops, clipCamera, constrain, doorHalf, fishingSpot, gateZ, insideFoyer, mooredShipHeightScale, nearFishingSpot,
  nearbyCityStop, nearbyStall, raceCameraBlockers, route, onShipDeck, shipEntry, shipDeckY, shipGangway, gangwayStartX, gangwayEndX,
  gangwaySlope, dockSurfaceY, walkSurfaceY, singlesGate, startInside, startOutside, stalls, type Stall, type CityStop, walkSpeed, wallZ, type Point, type Rect } from './walkmap'
import { gymSign, makeStadiumLighting } from './gym'
import { makeCourtArchitecture, makeCourtSurface } from './courtArchitecture'
import { makeFloodlightBeams, makeStadiumBowl } from './stadiumBowl'
import { ARENA, approachYaw, boostHeld, chaseCamY, pitchAt, raceCamBack, raceCamHeight, raceFov, raceFovKickMax } from './grandPrix'
import type { RaceResult, RaceStartOptions } from './city'
import type { ChairPartId } from './raceModes'
import type { RaceSound } from './audio'
import { cityGateCameraHeight, clipShipRig, festivalGateCameraHeight, plazaGateCameraHeight, walkElevation } from './walkCamera.hot'
import type { EntryModule } from './entryModuleModels'

// Reused each frame for the city doorway pane (no fresh array per frame).
const doorwayPanes: Rect[] = []

const orbitPitch = 0.48
const defaultZoom = 6.8
const signFraming = 1.55
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const identity = Matrix.Identity()

export function makeLobby(engine: Engine, onHall: (inside: boolean) => void, onStringCounter: (near: boolean) => void,
  onJuiceCounter?: (near: boolean) => void, onNursingHome?: (near: boolean) => void,
  onWheelchairRace?: (near: boolean) => void, onGateApproach?: (near: boolean) => void, onDeck?: (on: boolean) => void,
  onCityStop?: (stop: CityStop | null) => void, onFishingSpot?: (near: boolean) => void) {
  const scene = new Scene(engine)
  scene.detachControl()
  scene.useRightHandedSystem = true
  const lighting = makeStadiumLighting(scene)
  scene.skipPointerMovePicking = true
  const camera = new FreeCamera('lobby camera', vector(0, 21, 0), scene)
  camera.minZ = 0.1
  // Even at the edge of the race course, the far side of the fixed dome must stay visible.
  camera.maxZ = 2 * skyDomeRadius
  // Yaw controls camera roll at the poles through its up vector, even when looking straight up.
  camera.updateUpVectorFromRotation = true
  const phoCamera = new FreeCamera('pho restaurant camera', vector(0, 0, 0), scene)
  phoCamera.mode = Camera.ORTHOGRAPHIC_CAMERA
  phoCamera.layerMask = phoViewLayer
  phoCamera.minZ = 0.1
  phoCamera.maxZ = 48
  scene.activeCamera = camera
  const phoBackground = new Color4(0.16, 0.17, 0.18, 1)
  const geometry = makeGeometry(scene)
  const { box, paint } = geometry
  const architecture = makeCourtArchitecture(geometry)
  const netPostFallbacks = makeCourtSurface(scene, geometry, architecture)
  makeStadiumBowl(scene, geometry, architecture, false)
  architecture.signFrame(0, 4.35, -13.862, 4.52, 1.075)
  gymSign(scene, geometry, 'Shuttle emblem', '#e9f6ef', 0, 4.35, -13.82, 4.35, 0.92, true)
  const modules = architecture.finish()
  const setFloodlightBeams = makeFloodlightBeams(scene, geometry)
  const trim = paint('foyer trim', '#e5ddcb')

  const gateFallback: Mesh[] = []
  {
    const x = singlesGate.x
    const accent = '#d3f65a'
    const gate = paint('singles gate', accent, 0.36)
    for (const side of [-1, 1]) {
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
    gymSign(scene, geometry, 'Singles Court', accent, x, 2.22, gateZ + 0.113, 2.66, 0.43)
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
  const pivot=new TransformNode('action pivot',scene)
  pivot.parent=player
  model.parent = pivot
  const athlete = makeAthlete(scene, geometry, model, true)
  model.position.z = -athlete.baseZ
  athlete.racket.setEnabled(false)
  const backMount = new TransformNode('lobby back racket socket', scene)
  backMount.parent = athlete.shoulders
  backMount.position.set(0.23, -0.20, 0.32)
  backMount.rotation.z = 0.78
  const storedGripMat = paint('lobby stored racket grip', '#475050')
  const storedFrameMat = paint('lobby stored racket frame', '#28424b')
  const storedFallback = [
    box('lobby stored grip', 0, 0, 0, 0.060, 0.27, 0.060, storedGripMat),
    box('lobby stored shaft', 0, 0.24, 0, 0.03, 0.26, 0.03, storedFrameMat),
    box('lobby racket rim top', 0, 0.81, 0, 0.38, 0.045, 0.035, storedFrameMat),
    box('lobby racket rim bottom', 0, 0.45, 0, 0.38, 0.045, 0.035, storedFrameMat),
    box('lobby racket rim left', -0.19, 0.63, 0, 0.045, 0.36, 0.035, storedFrameMat),
    box('lobby racket rim right', 0.19, 0.63, 0, 0.045, 0.36, 0.035, storedFrameMat),
  ]
  for (const mesh of storedFallback) {
    mesh.parent = backMount
    mesh.isPickable = false
  }
  const phoApron = new TransformNode('pho service apron', scene)
  phoApron.parent = athlete.shoulders
  const apronCloth = paint('pho apron cloth', '#a1473a')
  const apronTrim = paint('pho apron strap', '#e3b78c')
  box('apron bib', 0, 0.249, -0.174, 0.34, 0.38, 0.034, apronCloth).parent = phoApron
  box('apron pocket', 0, 0.139, -0.197, 0.22, 0.1, 0.014, apronTrim).parent = phoApron
  for (const x of [-0.12, 0.12]) box('apron strap', x, 0.456, -0.162, 0.037, 0.14, 0.021, apronTrim).parent = phoApron
  phoApron.setEnabled(false)
  let recolorStoredRacket: ((hex?: string) => void) | undefined

  const fishingWood = paint('fishing rod wood', '#aa6b44', 0.2)
  const fishingRed = paint('fishing float red', '#ee513f', 0.3)
  const fishingIvory = paint('fishing float ivory', '#ffe6af', 0.3)
  const fishingTin = paint('fishing bucket tin', '#58888c', 0.2)
  const markerX = fishingSpot.x - 0.73
  const markerZ = fishingSpot.z - 0.72
  const fishingRod = box('fishing rod', markerX, dockSurfaceY + 0.93, markerZ, 0.072, 1.87, 0.072, fishingWood)
  fishingRod.rotation.z = -0.13
  fishingRod.isPickable = false
  box('fishing line', markerX + 0.13, dockSurfaceY + 1.42, markerZ, 0.022, 0.76, 0.022, fishingIvory).isPickable = false
  geometry.ball('fishing float top', markerX + 0.13, dockSurfaceY + 1.08, markerZ, 0.18, 0.14, 0.18, fishingRed).isPickable = false
  geometry.ball('fishing float bottom', markerX + 0.13, dockSurfaceY + 1.02, markerZ, 0.19, 0.12, 0.19, fishingIvory).isPickable = false
  box('fishing bucket', markerX - 0.45, dockSurfaceY + 0.17, markerZ, 0.45, 0.34, 0.45, fishingTin).isPickable = false
  box('fishing bucket rim', markerX - 0.45, dockSurfaceY + 0.33, markerZ, 0.49, 0.07, 0.49, fishingIvory).isPickable = false
  box('fishing bucket opening', markerX - 0.45, dockSurfaceY + 0.372, markerZ, 0.34, 0.022, 0.34, fishingTin).isPickable = false

  const walkingShadow = paint('soft lobby contact shadow', '#23373b')
  walkingShadow.alpha = 0.32
  walkingShadow.disableDepthWrite = true
  const playerShadow = contactShadow(walkingShadow, 1.34, 0.96)
  playerShadow.parent = player
  // Voxel square walk-destination ring (4 merged edges, 1 draw call).
  const markerMat = paint('walk destination', '#d3f65a', 0.55)
  const marker = Mesh.MergeMeshes([
    box('marker n', 0, 0, -0.26, 0.58, 0.036, 0.06, markerMat),
    box('marker s', 0, 0, 0.26, 0.58, 0.036, 0.06, markerMat),
    box('marker w', -0.26, 0, 0, 0.06, 0.036, 0.46, markerMat),
    box('marker e', 0.26, 0, 0, 0.06, 0.036, 0.46, markerMat),
  ], true, true)!
  marker.layerMask |= phoViewLayer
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
  juiceBubbles.thinInstanceSetBuffer('matrix', bubbleMatrices, 16, false)
  const bubbleMatTmp = Matrix.Identity()
  const bubbleScale = Vector3.One()
  const bubbleQuat = Quaternion.Identity()
  const bubblePos = Vector3.Zero()
  let sipStartedAt: number | undefined
  let sipSeq = 0

  let inHall = false
  let onDeckNow = false
  let atFishingSpot = false
  let reduceShipMotion = false
  let atStringCounter = false
  let atJuiceCounter = false
  let atNursingHome = false
  let atCityStop: CityStop | undefined
  let atWheelchairRace = false
  let raceActive = false
  let padSteer = 0
  let padBoost = false
  let raceCamDist = raceCamBack
  let raceCamY = 0
  let raceCamYaw = 0
  let raceCamInit = false
  // Eased boost FOV kick (0 on slopes, off with reduced motion/lite).
  let raceFovKick = 0
  let raceCamLean = 0
  let padRearView = false
  let raceStartClock = 0
  let raceAudioFn: ((event: RaceSound, param?: number) => void) | undefined
  let raceRollFn: ((speed: number, active: boolean, finalStretch: boolean) => void) | undefined
  let atSinglesGate = false
  const keys = new Set<string>()
  let moveX = 0
  let moveY = 0
  let walkUpdatedAt = 0
  let distance = 0
  let heading = 0
  let cameraHeading = 0
  let phoReturn: { x: number; z: number; yaw: number; heading: number; look: number; zoom: number; racket: boolean } | null = null
  let phoCelebrationMs: number | undefined
  let phoVictoryFx: ReturnType<typeof makeVoxelParticles> | undefined
  let fishingRoute = false
  let raceRoute = false
  let followTrip = false
  let finishPoint: Point | undefined
  let turnRate = 0
  let finishTrip: ((arrived: boolean) => void) | undefined

  function endTrip(arrived = false) {
    const finish = finishTrip
    followTrip = false
    turnRate = 0
    finishTrip = undefined
    finishPoint = undefined
    finish?.(arrived)
  }
  let look = 0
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
  let localLook: string | null = null
  const query = new URLSearchParams(location.search)
  const compareDuck = import.meta.env.DEV && query.get('lobbyAvatar') === 'duck'
  const closeView = import.meta.env.DEV && query.get('lobbyClose') === '1'
  const walkZoom = closeView ? 2.45 : defaultZoom

  function walkPose(at: number, moving: boolean) {
    if (walker && localLook === null) walker.walk(at, moving)
    else athlete.walk(at, moving)
  }

  function showWalker() {
    model.setEnabled(!walker || localLook !== null)
    walker?.enable(localLook === null)
    if (phoReturn) markPhoPlayer()
  }

  async function makeWalker(body = athlete, anchor = pivot): Promise<Walker | undefined> {
    if (!compareDuck) {
      if (body === athlete) void import('./racketModel').then(({ loadRacket }) => {
        if (!scene.isDisposed) return loadRacket(scene, backMount, (recolor) => {
          recolorStoredRacket = recolor
          recolorStoredRacket?.(gripColor)
          for (const mesh of storedFallback) mesh.setEnabled(false)
          dirty = true
        })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Stored racket unavailable.', error)
      })
      void import('./tunModel').then(({ loadTun }) => {
        if (!scene.isDisposed) return loadTun(scene, body, () => {
          body.walk(body === athlete ? distance : 0, false)
          if (body === athlete && phoReturn) markPhoPlayer()
          dirty = true
        })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Tũn unavailable in lobby.', error)
      })
      return undefined
    }
    const { makeDuck } = await import('./lobbyAvatar')
    const duck = makeDuck(scene, geometry, anchor)
    return { enable: (on) => duck.root.setEnabled(on), walk: duck.walk }
  }
  let open = false
  let lite = false
  let effects: ShaderFx = { bloom: false, reflections: false, shadows: false, waving: false }
  let raceQuality = 0
  let nightLevel = 0
  let applyFloodlightNight: ((scene: Scene, night: number) => void) | undefined
  let introStartedAt: number | undefined
  let introSkipped = false
  const walk = { waypoints: [] as Point[], blockedFor: 0 }
  let frameDt = 0
  let snap = true
  let camReach = 1
  let camHeight = 0
  let settled = true

  let warm!: () => void
  const warmed = new Promise<void>((resolve) => { warm = resolve })
  const walkwayReady = warmed.then(() => import('./walkway')).then(async ({ buildWalkway }) => {
    if (disposed) return
    const built = buildWalkway(scene, geometry, lighting.sun, architectureChanged)
    built.setLite(lite)
    built.setEffects(effects)
    built.setUnderwaterQuality(raceQuality)
    built.addShadowCaster(player)
    built.setLanternGlow(nightLevel)
    built.setEnabled(true)
    walkway = built
    if (raceAudioFn) built.setRaceAudioListener(raceAudioFn, raceRollFn)
    await scene.whenReadyAsync()
    if (disposed) return
    open = true
    frame()
    void import('./courtProps').then(({ loadCourtProps }) =>
      loadCourtProps(scene, { posts: netPostFallbacks }, architectureChanged)).catch(reportArchitectureError)
    if (query.get('courtArchitecture') !== 'original') {
      void import('./courtModuleModels').then((models) => {
        if (disposed) return
        applyFloodlightNight = models.applyFloodlightNight
        return models.loadCourtModules(scene, modules, () => setAtmosphere(nightLevel))
      }).catch(reportArchitectureError)
    }
    void built.loadDecorations().then(() => {
      if (!disposed) dirty = true
    }).catch((error) => {
      if (!disposed) console.warn('Club decorations unavailable.', error)
    })
  })

  function placePlayer(spot: Point) {
    player.position.set(spot.x, walkSurfaceY(spot.x, spot.z), spot.z)
    player.rotation.y = heading = cameraHeading = 0
    distance = 0
    snap = true
  }

  function frame(now = performance.now()) {
    if (phoReturn) {
      framePhoCamera(phoCamera, engine.getAspectRatio(phoCamera))
      settled = true
      dirty = true
      return
    }
    const aspect = engine.getAspectRatio(camera)
    const { x, z } = player.position
    const intro = lobbyIntroState(introStartedAt, now, introSkipped, lite)
    const outside = !insideFoyer(x, z)
    const dx = Math.sin(cameraHeading)
    const dz = Math.cos(cameraHeading)
    const plazaFraming = clamp((z - wallZ) / 10, 0, 1)
    const dockFraming = fishingRoute && !lite ? clamp((-x - 22) / 6.5, 0, 1) : 0
    const cameraZoom = zoom + dockFraming * Math.max(0, 8.15 - zoom)
    const walkFov = Math.max(0.89, 2 * Math.atan((0.57 + 0.16 * plazaFraming + dockFraming * 0.19) / aspect))
    // The race camera has its own field of view (capped in portrait, the same
    // as walking in landscape) and hands the walking value back once it ends.
    // The race branch below adds the eased boost kick on top of raceFov.
    if (!raceActive) {
      raceFovKick = 0
      camera.fov = walkFov
    }
    const reach = cameraZoom * Math.cos(orbitPitch)
    // Inside a shop or the nursing-home lobby its doorway is sealed, the same
    // way the club foyer seals its door: the camera stays in the room instead
    // of drifting out through the door and staring at the wall.
    doorwayPanes.length = 0
    const doorway = open ? cityDoorwayAt(x, z) : undefined
    if (doorway) doorwayPanes.push(doorway)
    // Walls pull the camera in at once; it eases back out when the way clears.
    const wall = clipCamera({ x, z }, { x: dx * reach, z: dz * reach }, open, false, doorwayPanes)
    const clip = open && insideFoyer(x, z) ? clipCamera({ x, z }, { x: dx * reach, z: dz * reach }, open, true) : wall
    const rate = clip < camReach ? 10 : 5
    camReach = snap ? clip : Math.min(wall, camReach + (clip - camReach) * (1 - Math.exp(-frameDt * rate)))
    const ceilingAtCamera = cameraCeiling(x + dx * reach * camReach, z + dz * reach * camReach, open)
    const desiredHeight = player.position.y + 1.25 + cameraZoom * Math.sin(orbitPitch)
    const plazaGateHeight = walkway?.hasPlazaGate
      ? plazaGateCameraHeight(x, z, dx * reach * camReach, dz * reach * camReach, desiredHeight)
      : desiredHeight
    const festivalHeight = walkway && open ? festivalGateCameraHeight(x, z, dx * reach * camReach, dz * reach * camReach, plazaGateHeight) : plazaGateHeight
    // Hold the camera under the door header of the nursing home or a shop: the
    // same rule the plaza and festival arches apply to their gates.
    const gateHeight = open ? cityGateCameraHeight(x, z, dx * reach * camReach, dz * reach * camReach, festivalHeight) : festivalHeight
    const height = Math.min(gateHeight, ceilingAtCamera)
    camHeight = snap ? height : Math.min(gateHeight < desiredHeight ? gateHeight : Infinity, ceilingAtCamera, camHeight + (height - camHeight) * (1 - Math.exp(-frameDt * 8)))
    settled = !intro.active && Math.abs(clip - camReach) < 0.002 && Math.abs(height - camHeight) < 0.01
    snap = false
    const offsetX = dx * reach * camReach
    const offsetZ = dz * reach * camReach
    const shoulderY = player.position.y + 1.25
    const shipClip = clipShipRig(x, (shoulderY - shipDeckY) / mooredShipHeightScale, z, offsetX,
      (camHeight - shoulderY) / mooredShipHeightScale, offsetZ)
    const followX = x + offsetX * shipClip
    const followY = shoulderY + (camHeight - shoulderY) * shipClip
    const followZ = z + offsetZ * shipClip
    // At close zoom frame the walker instead of looking over their head at the sign.
    const wide = clamp((cameraZoom - 4.2) / (defaultZoom - 4.2), 0, 1)
    const signLift = outside && !closeView ? signFraming * wide * clamp((z - 19.5) / 4, 0, 1) : 0
    const targetY = player.position.y + 0.85 + signLift
    if (intro.active) {
      const k = intro.eased
      const startX = x + 26
      const startY = 20.5
      const startZ = z + 22
      camera.position.set(startX + (followX - startX) * k, startY + (followY - startY) * k, startZ + (followZ - startZ) * k)
      const viewX = 4 + (x - dx * 1.5 - 4) * k - camera.position.x
      const viewY = 3 + (targetY - 3) * k - camera.position.y
      const viewZ = 22 + (z - dz * 1.5 - 22) * k - camera.position.z
      camera.rotation.set(Math.atan2(viewY, Math.hypot(viewX, viewZ)), Math.atan2(-viewX, -viewZ), 0)
    } else {
      camera.position.set(followX, followY, followZ)
      const base = Math.atan2(targetY - followY, reach * camReach * shipClip + 1.5 * wide)
      camera.rotation.set(walkElevation(base, look), cameraHeading, 0)
    }
    // During a Grand Prix race the camera chases the player's wheelchair.
    if (raceActive) {
      const hud = walkway?.raceHud()
      const pose = walkway?.racerPose()
      if (hud?.flyover) {
        const t = ((now - raceStartClock) / 3000) * Math.PI * 0.65
        camera.fov = raceFov(walkFov)
        camera.position.set(ARENA.x - 10 * Math.cos(t), ARENA.floorTop + 6.5, ARENA.z + 10 * Math.sin(t))
        const lx = ARENA.x - 0.5 - camera.position.x
        const ly = ARENA.floorTop + 0.9 - camera.position.y
        const lz = ARENA.z + 4.5 - camera.position.z
        camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
      } else if (hud?.podium) {
        camera.fov = raceFov(walkFov)
        camera.position.set(ARENA.x, ARENA.floorTop + 2.35, ARENA.z - 5.4)
        const lx = ARENA.x - camera.position.x
        const ly = ARENA.floorTop + 1.4 - camera.position.y
        const lz = ARENA.z - camera.position.z
        camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
      } else if (pose) {
        // Boost FOV kick: a small eased widening while boosting on the flat;
        // never on climbs/dives or with reduced motion / the light tier.
        const boosting = hud?.boost === true
        const kick = !lite && boosting && Math.abs(pitchAt(pose.dist)) < 0.08 ? raceFovKickMax : 0
        raceFovKick += (kick - raceFovKick) * (1 - Math.exp(-frameDt / 0.15))
        if (Math.abs(kick - raceFovKick) < 0.0005) raceFovKick = kick
        camera.fov = raceFov(walkFov, raceFovKick)
        // Ease the chase heading through corners instead of snapping to the
        // track yaw, so the view sweeps instead of jerking.
        aimRaceView(pose.dist, pose.yaw, lite)
        if (!raceCamInit) { raceCamYaw = raceView.yaw; raceCamY = pose.y + raceCamHeight; raceCamInit = true }
        else raceCamYaw = approachYaw(raceCamYaw, raceView.yaw, frameDt)
        const rear = padRearView || keys.has('KeyB') || keys.has('KeyR')
        const viewYaw = rear ? raceCamYaw + Math.PI : raceCamYaw
        const fx = Math.sin(viewYaw)
        const fz = Math.cos(viewYaw)
        const back = raceCamBack + (boosting && !lite ? 0.4 : 0)
        const clip = pose.y > 6 ? 1 : clipCamera({ x: pose.x, z: pose.z }, { x: -fx * back, z: -fz * back }, true, false, raceCameraBlockers)
        const target = Math.max(1.1, back * clip - 0.3)
        raceCamDist += (target - raceCamDist) * (1 - Math.exp(-frameDt * (target < raceCamDist ? 18 : 5)))
        const dist = raceCamDist
        const targetY = chaseCamY(pose.dist, dist, pose.y)
        const rate = targetY > raceCamY ? 18 : 2.5
        raceCamY += (targetY - raceCamY) * (1 - Math.exp(-frameDt * rate))
        const sinRoll = Math.sin(pose.roll)
        const cosRoll = Math.cos(pose.roll)
        const height = raceCamY - pose.y
        raceCamLean += ((lite || rear ? 0 : pose.carveLean) - raceCamLean) * Math.min(1, frameDt * 8)
        camera.position.set(pose.x - fx * dist - fz * sinRoll * height, pose.y + cosRoll * height, pose.z - fz * dist + fx * sinRoll * height)
        const lookX = pose.x + fx * 10 - fz * sinRoll * 1.1 - camera.position.x
        const lookY = pose.y + cosRoll * 1.1 + raceView.lift - camera.position.y
        const lookZ = pose.z + fz * 10 + fx * sinRoll * 1.1 - camera.position.z
        camera.rotation.set(Math.atan2(lookY, Math.hypot(lookX, lookZ)), Math.atan2(-lookX, -lookZ), -pose.roll - raceCamLean)
      } else camera.fov = raceFov(walkFov)
    }
    dirty = true
  }

  function detectLocation() {
    const inside = insideFoyer(player.position.x, player.position.z)
    if (inside !== inHall) {
      inHall = inside
      onHall(inside)
    }
    const onDeckNext = onShipDeck(player.position)
    if (onDeckNext !== onDeckNow) {
      onDeckNow = onDeckNext
      onDeck?.(onDeckNext)
    }
    const nearFishing = open && nearFishingSpot(player.position)
    if (nearFishing !== atFishingSpot) {
      atFishingSpot = nearFishing
      onFishingSpot?.(nearFishing)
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
    const nearCity = inside ? undefined : nearbyCityStop(player.position)
    if (nearCity !== atCityStop) {
      atCityStop = nearCity
      onCityStop?.(nearCity ?? null)
    }
    const nearGate = inside && nearSinglesGate(player.position)
    if (nearGate !== atSinglesGate) {
      atSinglesGate = nearGate
      onGateApproach?.(nearGate)
    }
  }

  function reset(spot = startOutside) {
    restorePhoView()
    showWalker()
    stopWalking()
    look = 0
    zoom = walkZoom
    introStartedAt = performance.now()
    introSkipped = lite
    placePlayer(spot)
    walkPose(0, false)
    detectLocation()
    frame()
  }

  function move(x: number, z: number, waypoints = route(player.position, { x, z }, open)) {
    fishingRoute = false
    endTrip()
    walk.waypoints = waypoints
    walk.blockedFor = 0
    walkUpdatedAt = performance.now()
    marker.position.set(x, walkSurfaceY(x, z) + 0.03, z)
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
    const active = phoReturn ? phoCamera : camera
    const viewMatrix = active.getViewMatrix()
    const projection = active.getProjectionMatrix()
    const near = Vector3.Unproject(vector(x, y, 0), 1, 1, identity, viewMatrix, projection)
    const far = Vector3.Unproject(vector(x, y, 1), 1, 1, identity, viewMatrix, projection)
    const ray = far.subtract(near)
    if (open && !phoReturn && Math.abs(ray.z) > 0.001 && (inHall ? ray.z > 0 : ray.z < 0)) {
      const fraction = (wallZ - near.z) / ray.z
      const height = near.y + ray.y * fraction
      if (fraction > 0 && Math.abs(near.x + ray.x * fraction) <= doorHalf && height >= 0 && height < 2.6) {
        const destination = inHall ? { x: 0, z: wallZ + 1.2 } : startInside
        move(destination.x, destination.z)
        return
      }
    }
    if (ray.y >= 0) return
    if (!phoReturn && inHall && ray.z < 0) {
      const fraction = (gateZ - near.z) / ray.z
      const gateX = near.x + ray.x * fraction
      const gateY = near.y + ray.y * fraction
      if (fraction > 0 && gateY >= -0.45 && gateY <= 2.45 && Math.abs(gateX - singlesGate.x) <= 1.48) {
        move(singlesGate.x, singlesGate.z)
        return
      }
    }
    if (phoReturn) {
      const matches = (spot: Point, height: number, halfWidth: number, halfDepth: number) => {
        const t = (height - near.y) / ray.y
        return Math.abs(near.x + ray.x * t - spot.x) <= halfWidth
          && Math.abs(near.z + ray.z * t - spot.z) <= halfDepth
      }
      const station = phoKitchen.find((spot) => matches(spot, 1.07, 0.46, 0.67)
        || (spot.id !== 'assembly' && matches(spot, 1.55, 0.38, 0.4)))
      const table = phoTables.find((spot) => matches(spot, 0.77, 0.5, 0.43))
      const bin = matches(phoTrash, phoTrash.height, phoTrash.halfWidth, phoTrash.halfDepth) ? phoTrash : null
      const spot = station ?? table ?? bin
      if (spot) {
        const destination = { x: spot.x + (station ? phoKitchenApproach : phoTableApproach), z: spot.z }
        // Use the aisle so a tap on a far table can't serve a nearer table en route.
        const aisleStart = { x: phoStart.x, z: player.position.z }
        const aisleEnd = { x: phoStart.x, z: destination.z }
        move(destination.x, destination.z, [
          ...route(player.position, aisleStart, open),
          ...route(aisleStart, aisleEnd, open),
          ...route(aisleEnd, destination, open),
        ])
        return
      }
    }
    let hit = -near.y / ray.y
    if (open && !phoReturn) {
      const deckHit = (shipDeckY - near.y) / ray.y
      const deckX = near.x + ray.x * deckHit
      const deckZ = near.z + ray.z * deckHit
      if (deckHit >= 0 && (onShipDeck({ x: deckX, z: deckZ }) ||
        (deckX >= gangwayEndX && deckX <= shipGangway.x1 && deckZ >= shipGangway.z0 && deckZ <= shipGangway.z1))) hit = deckHit

      const rampHit = (dockSurfaceY + gangwaySlope * (near.x - gangwayStartX) - near.y) / (ray.y - gangwaySlope * ray.x)
      const rampX = near.x + ray.x * rampHit
      const rampZ = near.z + ray.z * rampHit
      if (rampHit >= 0 && rampHit < hit && rampX >= gangwayStartX && rampX <= gangwayEndX &&
        rampZ >= shipGangway.z0 && rampZ <= shipGangway.z1) hit = rampHit
    }
    const point = near.addInPlace(ray.scaleInPlace(hit))
    const target = constrainLobbyWalk(point, open, phoReturn !== null)
    move(target.x, target.z)
  }

  function rotate(dx: number, dy: number) {
    if (phoReturn) return
    skipIntro()
    followTrip = false
    turnRate = 0
    cameraHeading = (cameraHeading - dx * 0.008) % (2 * Math.PI)
    look = clamp(look - dy * 0.004, -1, 1)
    frame()
  }

  function zoomCamera(delta: number) {
    if (phoReturn) return
    skipIntro()
    zoom = clamp(zoom * Math.exp(delta * 0.0015), closeView ? 2.15 : 4.2, 9.2)
    frame()
  }

  function resetCamera() {
    if (phoReturn) return
    skipIntro()
    followTrip = !!finishTrip
    turnRate = 0
    cameraHeading = player.rotation.y
    look = 0
    zoom = walkZoom
    frame()
  }

  function syncRaceKeys() {
    if (!raceActive) {
      walkway?.setSteer(0)
      walkway?.setBoost(false)
      return
    }
    // Keyboard wins while held; the on-screen pads fill in otherwise. This
    // runs on every key change AND every rendered frame during a race, so a
    // dropped keyup/keydown can never leave the chair steering itself.
    const keySteer = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    walkway?.setSteer(keySteer || padSteer)
    // The touch pad must survive the per-frame sync, or a held boost button
    // would be switched off again by the next frame's keyboard-only check.
    walkway?.setBoost(boostHeld(
      keys.has('KeyW') || keys.has('ArrowUp') || keys.has('Space'),
      padBoost,
    ))
  }

  function setKey(code: string, pressed: boolean) {
    if (!pressed) {
      if (keys.delete(code)) dirty = true
    } else {
      skipIntro()
      const fresh = !keys.has(code)
      keys.add(code)
      if (raceActive && fresh) {
        if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') walkway?.useRaceItem()
        if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') walkway?.triggerRaceAction()
      }
    }
    syncRaceKeys()
  }

  function setMove(x: number, y: number, skip = false) {
    if (skip || x !== 0 || y !== 0) skipIntro()
    moveX = x
    moveY = y
    if (x !== 0 || y !== 0) {
      endTrip()
      walk.waypoints.length = 0
      marker.setEnabled(false)
    }
    dirty = true
  }

  const local:Actor={root:pivot,body:athlete,action:null,since:0,seq:0}
  let peer:Actor|undefined, remote:Pose|null=null
  let neighbor:TransformNode|undefined, reaction:Gesture='Jump', reacted=-Infinity
  function nearby(){
    let nearest:TransformNode|undefined, distance=2.1
    for(const n of scene.transformNodes){
      if(!n.name.startsWith('neighbor:')||!n.isEnabled())continue
      const dx=n.position.x-player.position.x,dz=n.position.z-player.position.z,d=Math.hypot(dx,dz)
      if(d<distance&&dx*Math.sin(player.rotation.y)+dz*Math.cos(player.rotation.y)<.25){nearest=n;distance=d}
    }
    return nearest
  }
  function nameTag(root: TransformNode, text: string) {
    const plate=CreatePlane('social label',{width:1.24,height:.31},scene)
    plate.parent=root;plate.position.y=2.15;plate.billboardMode=Mesh.BILLBOARDMODE_ALL;plate.isPickable=false
    const label=new DynamicTexture(text,{width:256,height:64},scene,false)
    const ctx = label.getContext()
    ctx.font = 'bold 38px sans-serif'
    const size = Math.min(38, Math.floor(38 * 238 / ctx.measureText(text).width))
    label.drawText(text,null,32 + size * .36,`bold ${size}px sans-serif`,'#d3f65a','#151f33',true)
    const mat=paint('social label '+text,'#ffffff')
    mat.emissiveTexture=label;mat.disableLighting=true;plate.material=mat
    return () => plate.dispose(false, true)
  }

  type ClubWalker = ClubAvatar & { applyLook: (look: string | null) => void }
  const club: ClubWalker[] = []
  // Reuse up to seven rigs, including any still waiting for their GLB.
  const spare: ClubWalker[] = []
  let localMoving = false
  function createAvatar(target: ClubPlayerSnapshot): ClubWalker {
    const root = new TransformNode('club walker', scene)
    const skin = new TransformNode('club model', scene)
    skin.parent = root
    const body = makeAthlete(scene, geometry, skin, true)
    skin.position.z = -body.baseZ
    body.racket.setEnabled(false)
    const storedRacket = backMount.clone('club racket', body.shoulders)
    let look: string | null = null
    let alternate: Walker | undefined
    const cup = juiceCup.clone('club juice', root)!
    cup.setEnabled(false)
    function showAppearance() {
      skin.setEnabled(!alternate || look !== null)
      alternate?.enable(look === null)
      avatar.walk = alternate && look === null ? alternate.walk : body.walk
    }
    const avatar: ClubWalker = {
      root, cup, target, walk: body.walk, distance: 0, sipStart: -1, removeTag: () => {},
      applyLook(next) {
        if (next === look) return
        look = next
        const appearance = readAppearance(next)
        body.setAppearance(appearance)
        if (storedRacket) storedRacket.position.z = appearance.backpack ? .52 : .32
        showAppearance()
        avatar.walk(avatar.distance, avatar.target.moving)
      },
    }
    if (storedRacket) storedRacket.position.z = .32
    void makeWalker(body, root).then(loaded => {
      if (!loaded || disposed) return
      alternate = loaded
      showAppearance()
      dirty = true
    }).catch(() => { /* Keep the procedural walker. */ })
    return avatar
  }

  function arrive(spot: Point) {
    if (localMoving || player.position.x !== startOutside.x || player.position.z !== startOutside.z) return
    if (spot.x === startOutside.x && spot.z === startOutside.z) return
    placePlayer(constrain({ x: spot.x, z: spot.z }, true))
    detectLocation()
    frame()
    dirty = true
  }

  function syncRemotePlayers(players: ClubPlayerSnapshot[]) {
    for (let i = club.length - 1; i >= 0; i--) {
      const a = club[i]
      if (players.some(p => p.playerId === a.target.playerId)) continue
      a.removeTag()
      a.root.setEnabled(false)
      a.cup.setEnabled(false)
      a.applyLook(null)
      spare.push(a)
      club.splice(i, 1)
    }
    for (const p of players) {
      let a = club.find(item => item.target.playerId === p.playerId)
      const previous = a?.target.action
      if (!a) {
        a = spare.pop() ?? createAvatar(p)
        a.root.position.set(p.x, walkSurfaceY(p.x, p.z), p.z)
        a.root.rotation.y = p.yaw
        a.root.setEnabled(true)
        a.distance = 0
        a.sipStart = -1
        a.removeTag = nameTag(a.root, p.name)
        club.push(a)
      }
      if (p.action === 'sipJuice' && (previous !== p.action || a.target.sipSeq !== p.sipSeq)) {
        a.sipStart = performance.now()
        a.cup.setEnabled(true)
      }
      if (!previous || a.target.moving !== p.moving) a.walk(a.distance, p.moving)
      a.target = p
      a.applyLook(p.look ?? null)
    }
    dirty = true
  }

  function getLocalPlayerPose(): ClubPose {
    return { x: player.position.x, z: player.position.z, yaw: player.rotation.y, moving: localMoving,
      action: sipStartedAt === undefined ? 'idle' : 'sipJuice', sipSeq, look: localLook }
  }
  const social={
    target:()=>remote&&Math.hypot(remote.x-player.position.x,remote.z-player.position.z)<2.1?'Friend':nearby()?.name.slice(9),
    pose:():Pose=>({x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.rotation.y,action:local.action,seq:local.seq,look:localLook}),
    perform(a:Gesture|null){
      const now=performance.now()
      if(a&&now-local.since<250&&local.seq)return
      pivot.rotation.setAll(0);pivot.position.setAll(0)
      local.action=a===local.action?null:a;local.seq++;local.since=now;dirty=true
      walkPose(distance,false)
      if(!a||!local.action||now-reacted<1600)return
      if(remote&&Math.hypot(remote.x-player.position.x,remote.z-player.position.z)<2.1)return
      neighbor=nearby()
      if(neighbor){reaction=a;reacted=now;return neighbor.name.slice(9)}
    },
    receive(p:Pose|null){
      dirty=true
      if (!p) {
        peer?.root.setEnabled(false)
        peer?.body.setAppearance()
        remote = null
        return
      }
      if(!peer){
        const root=new TransformNode('city friend',scene),skin=new TransformNode('friend skin',scene)
        skin.parent=root
        nameTag(root,'Friend')
        const body=makeAthlete(scene,geometry,skin,true)
        skin.position.z=-body.baseZ;body.racket.setEnabled(false)
        peer={root,body,action:null,since:0,seq:-1}
      }
      peer.root.setEnabled(true)
      if(!remote)peer.root.position.set(p.x,p.y,p.z)
      if(!remote||peer.seq!==p.seq||!p.action){
        peer.root.rotation.set(0,p.yaw,0);peer.action=p.action;peer.seq=p.seq;peer.since=performance.now()
      }
      if (p.look !== remote?.look) peer.body.setAppearance(readAppearance(p.look ?? null))
      remote=p
    }
  }
  let lastExpression = -Infinity
  function render(elapsed: number, now: number) {
    let walking = false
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
        endTrip()
        fishingRoute = false
        walk.waypoints.length = 0
        const move = joystickWorldMove(keyboard ? horizontal : moveX, keyboard ? forward : moveY, cameraHeading)
        const step = frameDt * walkSpeed * move.speed
        const { x, z } = player.position
        let next = constrainLobbyWalk({ x: x + move.dx * step, z: z + move.dz * step }, open, phoReturn !== null)
        if (step > 0.0001 && Math.hypot(next.x - x, next.z - z) < step * 0.15) {
          const slideX = constrainLobbyWalk({ x: x + move.dx * step, z }, open, phoReturn !== null)
          const slideZ = constrainLobbyWalk({ x, z: z + move.dz * step }, open, phoReturn !== null)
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
        const advance = advanceWalkRoute(player.position, walk, Math.max(0, (now - walkUpdatedAt) / 1000), open, finishTrip ? 4 : 1)
        traveled = advance.distance
        heading = advance.heading ?? heading
      }
      player.position.y = walkSurfaceY(player.position.x, player.position.z)
      walkUpdatedAt = now
      distance += traveled
      const moving = walk.waypoints.length > 0
      if (!moving) marker.setEnabled(false)
      const turn = Math.atan2(Math.sin(heading - player.rotation.y), Math.cos(heading - player.rotation.y))
      player.rotation.y += clamp(turn, -frameDt * 11, frameDt * 11)
      if (followTrip) {
        turnRate = tripTurnRate(cameraHeading, player.rotation.y, turnRate, frameDt)
        cameraHeading += turnRate * frameDt
      }
      walking = traveled > 0.001 && (direct || moving)
      walkPose(distance, walking)
      detectLocation()
      frame()
      if (!moving && finishTrip) endTrip(fishingRoute ? nearFishingSpot(player.position) : raceRoute ? atWheelchairRace : finishPoint ? Math.hypot(player.position.x - finishPoint.x, player.position.z - finishPoint.z) <= 1.2 : onDeckNow)
    } else if (!settled || raceActive) {
      if (raceActive) {
        syncRaceKeys()
        // Advance the race before frame() places the cockpit camera, so
        // camera and chair share one pose per frame (no one-frame lag).
        walkway?.stepRaceFrame()
      }
      frame(now)
    } else {
      // Confetti keeps falling behind the result sheet after the race loop ends.
      if (walkway?.stepRaceFxIdle()) dirty = true
      if (dirty && phoCelebrationMs === undefined) walkPose(distance, false)
    }
    if ((!walker || localLook !== null) && (dirty || (!lite && now - lastExpression >= 40))) {
      lastExpression = now
      athlete.lobbyExpression(now * 0.001, walking, lite)
      dirty = true
    }
    if (open && !lite && player.position.z > wallZ) dirty = walkway?.animateVisitors(now) || dirty
    if (open && walkway) dirty = walkway.animateFestival(now, player.position.x, player.position.z, lite || reduceShipMotion) || dirty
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
          juiceBubbles.thinInstanceBufferUpdated('matrix')
          juiceBubbles.setEnabled(true)
        } else {
          juiceBubbles.setEnabled(false)
        }
        dirty = true
      }
    }
    if (effects.waving && !lite && player.position.z > wallZ) dirty = true
    if (walkway && (dirty || (onDeckNow && !reduceShipMotion))) {
      rockMooredShip(walkway.shipRotation, now, reduceShipMotion)
      if (onDeckNow && !reduceShipMotion) dirty = true
    }
    localMoving = walking
    if (stepClubAvatars(club, frameDt, now)) dirty = true
    if (phoCelebrationMs !== undefined) {
      posePhoPlayerCelebration(pivot, athlete, phoYaw + Math.PI - player.rotation.y, phoCelebrationMs, reduceShipMotion)
    } else if(animate(local,now,walking,null,frameDt))dirty=true
    if(peer&&remote){animate(peer,now,false,remote,frameDt);dirty=true}
    if(neighbor){if(!reactNpc(neighbor,reaction,(now-reacted)/1000))neighbor=undefined;dirty=true}
    if (!dirty) return false
    dirty = false
    renderLobbyScene()
    if (!phoReturn) requestVisibleArchitecture()
    return true
  }

  function clearKeys() {
    if (keys.size === 0 && moveX === 0 && moveY === 0) return
    keys.clear()
    moveX = 0
    moveY = 0
    dirty = true
    syncRaceKeys()
  }

  function stopWalking() {
    localMoving = false
    endTrip()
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
    setFloodlightBeams(nightLevel, fx.bloom && !lite)
    frame()
    dirty = true
  }

  function travelTo(target: Point, finish: (arrived: boolean) => void) {
    if (!open) {
      // Tapped before the walkway finished building (an early Fish / Race /
      // Ship tap or the ?catch=voxel auto-walk on a cold start): start the
      // build and take the trip once it opens, instead of dropping the tap.
      warm()
      walkwayReady.then(() => {
        if (!open) return finish(false)
        travelTo(target, finish)
      }).catch(() => finish(false))
      return
    }
    skipIntro()
    move(target.x, target.z)
    if (!walk.waypoints.length) return finish(false)
    fishingRoute = target === fishingSpot
    raceRoute = target === cityStops.race
    finishPoint = fishingRoute || raceRoute || target === shipEntry ? undefined : target
    followTrip = true
    finishTrip = finish
  }

  function setLite(on: boolean) {
    lite = on
    walkway?.setLite(on)
    setFloodlightBeams(nightLevel, effects.bloom && !lite)
    frame()
    dirty = true
  }

  function setRaceQuality(level: number) {
    raceQuality = level
    walkway?.setUnderwaterQuality(level)
  }

  function setAppearance(appearance: Appearance) {
    localLook = encodeAppearance(appearance)
    athlete.setAppearance(appearance)
    backMount.position.z = appearance.backpack ? .52 : .32
    showWalker()
    dirty = true
  }

  function setGripColor(hex?: string) {
    gripColor = hex
    athlete.setGripColor(hex)
    storedGripMat.diffuseColor.copyFrom(color(hex ?? '#475050'))
    storedGripMat.diffuseColor.scaleToRef(0.18, storedGripMat.emissiveColor)
    recolorStoredRacket?.(hex)
    walker?.setGripColor?.(hex)
    dirty = true
  }

  function setAtmosphere(night: number) {
    nightLevel = Math.max(0, Math.min(1, night))
    lighting.setAtmosphere(nightLevel)
    architecture.setFloodlightGlow(nightLevel)
    applyFloodlightNight?.(scene, nightLevel)
    setFloodlightBeams(nightLevel, effects.bloom && !lite)
    walkway?.setLanternGlow(nightLevel)
    dirty = true
  }

  function setBestStreak(value: number) {
    drawGateRecord(value)
    dirty = true
  }

  function sipJuice() {
    setLocalAction('sipJuice')
  }

  function setLocalAction(action: ClubPose['action']) {
    if (action === 'sipJuice') sipSeq++
    sipStartedAt = action === 'idle' ? undefined : performance.now()
    if (action === 'idle') {
      juiceCup.setEnabled(false)
      juiceBubbles.setEnabled(false)
    }
    dirty = true
  }

  function markPhoPlayer() {
    for (const mesh of player.getChildMeshes()) mesh.layerMask |= phoViewLayer
  }

  function renderLobbyScene() {
    if (!phoReturn) {
      scene.render()
      return
    }
    const background = scene.clearColor
    scene.clearColor = phoBackground
    try {
      scene.render()
    } finally {
      scene.clearColor = background
    }
  }

  const phoResize = engine.onResizeObservable.add(() => { if (phoReturn) frame() })
  scene.onDisposeObservable.addOnce(() => engine.onResizeObservable.remove(phoResize))

  function enterPhoShift() {
    if (!walkway || !open) return false
    stopWalking()
    if (!phoReturn) {
      skipIntro()
      phoReturn = { x: player.position.x, z: player.position.z, yaw: player.rotation.y, heading: cameraHeading,
        look, zoom, racket: backMount.isEnabled(false) }
      scene.activeCamera = phoCamera
      markPhoPlayer()
      backMount.setEnabled(false)
      phoApron.setEnabled(true)
      walkway.setPhoRoomActive(true)
    }
    placePlayer(phoStart)
    cameraHeading = phoYaw
    walkway.phoCarry.parent = player
    walkway.phoCarry.position.set(0.19, 1.04, -0.43)
    detectLocation()
    frame()
    return true
  }

  function restorePhoView() {
    const previous = phoReturn
    if (!previous) return
    phoReturn = null
    scene.activeCamera = camera
    backMount.setEnabled(previous.racket)
    phoApron.setEnabled(false)
    showPhoShift(null)
    walkway?.setPhoRoomActive(false)
    placePlayer(previous)
    player.rotation.y = heading = previous.yaw
    cameraHeading = previous.heading
    look = previous.look
    zoom = previous.zoom
  }

  function leavePhoShift() {
    if (!phoReturn) return
    stopWalking()
    restorePhoView()
    detectLocation()
    frame()
  }

  function showPhoShift(shift: PhoShift | null, celebrationMs?: number) {
    const { x, z } = player.position
    const near = shift ? nearbyPhoTarget(x, z, shift) : null
    walkway?.showPhoShift(shift, reduceShipMotion, near)
    const previous = phoCelebrationMs
    phoCelebrationMs = celebrationMs
    if (celebrationMs === undefined) {
      if (previous !== undefined) {
        phoVictoryFx?.clear()
        pivot.position.y = 0
        pivot.rotation.setAll(0)
        walkPose(distance, false)
      }
    } else if (!reduceShipMotion) {
      if (!phoVictoryFx) {
        phoVictoryFx = makeVoxelParticles(scene, geometry)
        phoVictoryFx.mesh.layerMask = phoViewLayer
      }
      const burst = Math.min(3, Math.floor(celebrationMs / 620))
      if (previous === undefined || burst > Math.floor(previous / 620)) {
        const side = burst % 2 === 0 ? -1 : 1
        const burstZ = Math.min(23, Math.max(15.4, z - 1.15))
        phoVictoryFx.emitImpactSparks(phoStart.x + side * 0.95, 2.45, burstZ, true)
        phoVictoryFx.emitGiantConfetti(x, 2.35, z, lite)
      }
      phoVictoryFx.update(celebrationMs - (previous ?? celebrationMs), false)
    } else {
      phoVictoryFx?.clear()
    }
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

  return { enterPhoShift, leavePhoShift, showPhoShift, social, arrive, syncRemotePlayers, getLocalPlayerPose, setLocalAction,
    // Position on the walk map; the Menu's city map measures distances from it.
    getPlayerPosition: (): Point => ({ x: player.position.x, z: player.position.z }),
    walkToShip: travelTo.bind(null, shipEntry), walkToFishing: travelTo.bind(null, fishingSpot), walkToRace: travelTo.bind(null, cityStops.race),
    // Auto-walk to any map point; finish(true) once the player is within a step of it.
    walkToStop: (x: number, z: number, finish: (arrived: boolean) => void) => travelTo({ x, z }, finish),
    // Auto-walk to a map place; false when no route exists.
    walkToCity(x: number, z: number) {
      move(x, z)
      return walk.waypoints.length > 0
    },
    setShipMotion(value: boolean) {
    reduceShipMotion = value
    dirty = true
  }, ready, warm, reset, frame, tap, render, rotate,
    zoomCamera, resetCamera, setKey, setMove, clearKeys, stopWalking, skipIntro, setLite, setEffects, setRaceQuality, setGripColor, setAppearance, setAtmosphere, setBestStreak, sipJuice,
    async startWheelchairRace(opts?: RaceStartOptions): Promise<RaceResult> {
      await walkwayReady
      // The walkway failed to build: report the race as aborted so the HUD
      // never pays a placement prize or records a 0-second best time.
      if (!walkway) return { seconds: 0, place: 1, total: 6, aborted: true }
      const prevNight = nightLevel
      if (opts?.nightLighting) setAtmosphere(1)
      raceStartClock = performance.now()
      raceActive = true
      try {
        return await walkway.startRace(opts)
      } finally {
        raceActive = false
        padSteer = 0
        padBoost = false
        padRearView = false
        raceCamInit = false
        raceFovKick = 0
        raceCamLean = 0
        if (opts?.nightLighting) setAtmosphere(prevNight)
        if (!disposed) frame()
        dirty = true
      }
    },
    boostWheelchairRace() {
      walkway?.boostRace()
    },
    triggerRaceAction() {
      walkway?.triggerRaceAction()
    },
    useRaceItem() {
      walkway?.useRaceItem()
    },
    skipRaceFlyover() {
      walkway?.skipFlyover()
    },
    setRaceRearView(down: boolean) {
      padRearView = down
      dirty = true
    },
    setRaceEquippedParts(parts: readonly ChairPartId[]) {
      walkway?.setRaceEquippedParts(parts)
      dirty = true
    },
    renderFrozen() {
      renderLobbyScene()
    },
    quitWheelchairRace() {
      walkway?.quitRace()
    },
    setRacePaused(paused: boolean) {
      walkway?.setRacePaused(paused)
    },
    clearRaceFx() {
      walkway?.clearRaceFx()
      dirty = true
    },
    stepRaceFxIdle() {
      if (walkway?.stepRaceFxIdle()) dirty = true
    },
    setRaceSteer(value: number) {
      padSteer = Math.max(-1, Math.min(1, value))
      syncRaceKeys()
    },
    setRaceBoost(down: boolean) {
      padBoost = down
      syncRaceKeys()
    },
    setRaceCoinListener(fn: ((n: number) => void) | undefined) {
      walkway?.setCoinListener(fn)
    },
    setRaceAudioListener(fn: ((event: RaceSound, param?: number) => void) | undefined, rollFn?: (speed: number, active: boolean, finalStretch: boolean) => void) {
      raceAudioFn = fn
      raceRollFn = rollFn
      walkway?.setRaceAudioListener(fn, rollFn)
    },
    raceHud() {
      return walkway?.raceHud() ?? null
    }, dispose }
}
