import { frameDiagnostics } from './frameDiagnostics'
import { noteDrawnFrame } from './FpsCounter'
import { installCandidateFilter } from './activeCandidates'
import type { HouseLaid } from './games/zombie-door/gameplay/houseProtocol'
import type { HouseLink } from './games/zombie-door/app/houseMirror'
import { raceDiagnostics } from './games/wheelchair-race/app/raceDiagnostics'
import { collectLobbyCandidates, type MeshCandidates } from './lobbyCandidates.hot'
import { concertNeedsFullRate, drawDue, lobbyRenderFps } from './renderPacing.hot'
import { neonRaceViewLayer } from './games/wheelchair-race/rendering/neon/raceNeon'
import { constrainLobbyWalk, framePhoCamera, phoViewLayer, phoYaw } from './phoView.hot'
import { posePhoPlayerCelebration } from './phoScene.hot'
import { makeVoxelParticles } from './voxelParticles'
import { Camera } from '@babylonjs/core/Cameras/camera'
import { nearbyPhoTarget, phoKitchen, phoKitchenApproach, phoStart, phoTableApproach, phoTables, phoTrash, type PhoShift } from './phoShift'
import { createNameTag } from './nameTag'
import { approachesGate, gateArrival, nearbyGate, type GateSpot } from './gateLayout'
import { flatWorld } from './flatTone'
import { aimRaceView, computePodiumCameraDistance, raceView } from './games/wheelchair-race/rendering/racers/raceView.hot'
import { waitForScene } from './lobbyReady'
import { encodeAppearance, readAppearance, type Appearance } from './characterAppearance'
import { diffGokuPresence, initialGokuPresence, resetGokuPresence } from './gokuClub'
import { tripTurnRate } from './lobbyCamera.hot'
import { animate,reactNpc,type Actor } from './social.hot'
import { befriendAt, makeBefriendFx } from './befriendFx'
import { playBefriend, type BefriendFx, type Befriending } from './befriendFx.hot'
import { stepClubAvatars, stepCrew, type ClubAvatar, type CrewAvatar } from './clubAvatars.hot'
import type { ClubGoku, ClubPlayerSnapshot, ClubPose } from './multiplayer/clubProtocol'
import type { Gesture,Pose } from './skyline'
import { contactShadow } from './games/badminton/rendering/court/courtFinish'
import { skyDomeRadius } from './sunsetSky'
import { rockMooredShip } from './mooredShip.hot'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import '@babylonjs/core/Culling/ray'
import type { ShaderFx } from './perf'
import type { Engine } from '@babylonjs/core/Engines/engine'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import { color, makeGeometry, vector } from './geometry'
import * as items from './itemShapes'
import { juiceCup as juiceCupPieces, racketOnEnd, waitingRod } from './clubShapes'
import { cutData, loftData, placed, ringData, roundedRect, slabData, turnedData } from './roundShapes'
import { joystickWorldMove } from './joystick'
import { nearSinglesGate } from './games/badminton/app/courtMenu'
import { formatGateRecord, juiceSipProgress, lobbyIntroState } from './outdoor'
import { circusDoor, insideCircus } from './circusLayout'
import { beam } from './games/zombie-door/gameplay/guard'
import { GOKU_KAME_CHARGE_END, GOKU_KAME_MAX_METERS, GOKU_KAME_START_OFFSET } from './gokuPose'
import { advanceWalkRoute, cemeteryBridgeFoot, cemeteryGateIn, cityStops, clipCamera, clipKamehameha, constrain, doorHalf, fishingSpot, gateZ, insideFoyer, mooredShipHeightScale, nearFishingSpot,
  nearbyCityStop, nearbyStall, raceCameraBlockers, route, onShipDeck, shipEntry, shipMooring, shipDeckY, shipGangway, gangwayStartX, gangwayEndX,
  cameraCeiling, gangwaySlope, inRoofedRoom, resolveLobbyWalkPace, dockSurfaceY, walkSurfaceY, singlesGate, startInside, startOutside, stalls, type Stall, type CityStop, walkStep, walkSpeed, wallZ, type Point, type Rect } from './walkmap'
import { gymSign, makeStadiumLighting } from './games/badminton/rendering/court/gym'
import { cemeteryGloom } from './games/cemetery/gameplay/cemetery'
import { emptyFriends, heartsOf, parkPlantIds, plantFriend, type FriendId, type FriendsSave, type FighterId, type ParkPlantId } from './friends'
import type { FolkEvents } from './folkStage'
import type { ParkEvents } from './walkway'
import { makeCourtArchitecture, makeCourtSurface } from './games/badminton/rendering/court/courtArchitecture'
import { makeFloodlightBeams, makeStadiumBowl } from './stadiumBowl'
import { ARENA, SEA_Y, approachYaw, raceCameraEase, boostHeld, chaseCamY, pitchAt, raceCamBack, raceCamHeight, raceChaseBack, raceChaseLookDrop, raceFov } from './games/wheelchair-race/track/grandPrix'
import {
  RACE_CAMERA_TUNING,
  computeArcadeCameraLag,
  computeArcadeFovExtra,
  computeArcadeTurnRoll,
  dampExp,
  dampTau,
  sampleMicroShakeInto,
} from './games/wheelchair-race/gameplay/raceTuning'
import type { RaceResult, RaceStartOptions } from './city'
import type { ChairPartId } from './games/wheelchair-race/modes/raceModes'
import { neonAtmosphereFor, neonModeFromQuery, neonNightLevelFor } from './games/wheelchair-race/track/raceNeonTrack'
import type { RaceSound } from './audio'
import { clipShipRig, walkElevation, walkFollowFraming } from './walkCamera.hot'
import type { FollowFraming } from './walkCamera.hot'
import { makeFarLooks } from './meshCells'
import { parkShapes } from './parkedShapes'
import { adoptThings, makeSeeThrough, warmGhosts, noteWalking } from './seeThrough'
import { blockBounds, groupBlocks } from './sceneObjects'
import type { EntryModule } from './entryModuleModels'
import { tripRoute } from './streetTrip'
import { mothers } from './safariFriends'
import { groundY, hitLand, onSafari, safariDesk, safariGateX, safariLand, safariOpen } from './safariLand'
import type { SafariStage } from './safariStage'
import { otherAir } from './games/zombie-door/rendering/otherAir'
import type { OtherStage } from './games/zombie-door/rendering/otherStage'
import { crossing, mapNow, onOtherSide, otherGate, seenOver, useMap, type MapId } from './otherSide'
import { makePortal } from './gatePortal'
import { drawPortal, nearGate, stepPortal } from './gatePortal.hot'
import { cars as safariCars } from './safariKinds'
import { driveTo, stepOut, nearestTo, swat } from './safariSim'
import { animalReach, pickReach, safariPlantIds } from './safariFriends'
import { animalKinds, type AnimalId } from './safariKinds'
import { heroOf } from './games/zombie-door/gameplay/heroes'
import { makeHouseGuard, type GuardAct, type HouseEvents } from './games/zombie-door/app/houseGuard'
import { downFor, gateStart, news, swingHits, swingRest } from './games/zombie-door/gameplay/guard'
import { racketFar } from './games/zombie-door/gameplay/guard'
import { demoLevel, demoMates, levels, matesFor } from './games/zombie-door/gameplay/levels'
import { onFoot } from './safariSim.hot'


const orbitPitch = 0.48
const defaultZoom = 6.8
const signFraming = 1.55
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const identity = Matrix.Identity()

export function makeLobby(engine: Engine, onHall: (inside: boolean) => void, onStringCounter: (near: boolean) => void,
  onJuiceCounter?: (near: boolean) => void, onNursingHome?: (near: boolean) => void,
  onWheelchairRace?: (near: boolean) => void, onGateApproach?: (near: boolean) => void, onDeck?: (on: boolean) => void,
  onCityStop?: (stop: CityStop | null) => void, onFishingSpot?: (near: boolean) => void, onDoorSpot?: (spot: GateSpot | null) => void, folkEvents?: FolkEvents, parkEvents?: ParkEvents, houseEvents?: HouseEvents, onCircus?: () => void) {
  flatWorld()
  const scene = new Scene(engine)
  installCandidateFilter(scene)
  const candidates: MeshCandidates = { data: [], length: 0 }
  const origGetCandidates = scene.getActiveMeshCandidates
  scene.getActiveMeshCandidates = () => collectLobbyCandidates(origGetCandidates().data, candidates)
  if (frameDiagnostics) {
    const rawEval = (scene as unknown as { _evaluateActiveMeshes: () => void })._evaluateActiveMeshes.bind(scene)
    ;(scene as unknown as { _evaluateActiveMeshes: () => void })._evaluateActiveMeshes = () => {
      const t0 = performance.now()
      rawEval()
      frameDiagnostics?.recordActiveMeshes(performance.now() - t0)
    }
  }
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
  const seeThrough = makeSeeThrough(scene)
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
      gateFallback.push(geometry.shaped('gate post', x + side * 1.29, 0, gateZ, turnedData([[0, 0], [0.17, 0], [0.165, 0.06], [0.1, 0.12], [0.085, 2.14], [0.12, 2.2], [0, 2.26]], 18), gate))
      const from = Math.min(side * 1.355, side * 3.605)
      geometry.shaped('gate side rail', x, 0, gateZ, loftData([[from, 0.28, 0, 0.07, 0.28], [from + 2.25, 0.28, 0, 0.07, 0.28]], { sides: 14, square: 6, ends: 0.1 }), trim)
      geometry.shaped('gate side rail', x, 0, gateZ, loftData([[from - 0.02, 0.56, 0, 0.1, 0.045], [from + 2.27, 0.56, 0, 0.1, 0.045]], { sides: 12, ends: 0.5 }), trim)
    }
    gateFallback.push(geometry.shaped('gate lintel', x, 2.22, gateZ, cutData(roundedRect(2.86, 0.5, 0.2, 6), 0.22), gate))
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
      target.push(geometry.shaped('gate runway light', singlesGate.x + side * 1.11, 0, lz, turnedData([[0, 0], [0.075, 0], [0.07, 0.02], [0.045, 0.045], [0, 0.054]], 16), mat))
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
  const recordBacking = geometry.shaped('gate best streak frame', singlesGate.x, 2.74, gateZ + 0.08, cutData(roundedRect(2.52, 0.5, 0.12, 5), 0.12), trim)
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
  // Light is no wall: the lamps' beams stay out, or they would be drawn solid.
  // The hall goes piece by piece, so it stays a hall around the walker.
  const hall = scene.meshes.filter((mesh) => mesh.isWorldMatrixFrozen && mesh.material && mesh.name !== 'net' && mesh.name !== 'stadium floodlight beams')
  adoptThings(scene, hall, groupBlocks(blockBounds(hall), 4))

  const player = new TransformNode('lobby player', scene)
  const model = new TransformNode('lobby player model', scene)
  // The cemetery's ghosts lift, turn and rock the visitor through this node.
  const haunted=new TransformNode('ghost prank',scene)
  haunted.parent=player
  const pivot=new TransformNode('action pivot',scene)
  pivot.parent=haunted
  model.parent = pivot
  const athlete = makeAthlete(scene, geometry, model, true)
  model.position.z = -athlete.baseZ
  athlete.racket.setEnabled(false)
  const backMount = new TransformNode('lobby back racket socket', scene)
  backMount.parent = athlete.shoulders
  backMount.position.set(0.23, -0.20, 0.32)
  backMount.rotation.z = 0.78
  const storedPaint = paint('lobby stored racket', '#ffffff')
  const storedFallback = [geometry.item('lobby stored racket', racketOnEnd('#28424b', '#dfe8e4', '#475050'), 0, -0.135, 0, storedPaint)]
  for (const mesh of storedFallback) {
    mesh.parent = backMount
    mesh.isPickable = false
  }
  const phoApron = new TransformNode('pho service apron', scene)
  phoApron.parent = athlete.shoulders
  const apronCloth = paint('pho apron cloth', '#a1473a')
  const apronTrim = paint('pho apron strap', '#e3b78c')
  geometry.shaped('apron bib', 0, 0.249, -0.174, cutData([[-0.17, -0.19], [0.17, -0.19], [0.12, 0.19], [-0.12, 0.19]], 0.034), apronCloth).parent = phoApron
  geometry.shaped('apron pocket', 0, 0.139, -0.197, cutData(roundedRect(0.22, 0.1, 0.026, 4), 0.014), apronTrim).parent = phoApron
  for (const x of [-0.12, 0.12]) geometry.shaped('apron strap', x, 0.456, -0.162, cutData(roundedRect(0.037, 0.14, 0.014, 4), 0.021), apronTrim).parent = phoApron
  phoApron.setEnabled(false)
  let recolorStoredRacket: ((hex?: string) => void) | undefined

  const markerX = fishingSpot.x - 0.73
  const markerZ = fishingSpot.z - 0.72
  // A rod leaning by the spot, its float hanging from the tip, and a bucket for the catch.
  const fishingKit = geometry.item('fishing kit', [...waitingRod(), ...items.move(items.bucket(0.22, 0.34, '#58888c', '#ffe6af'), -0.45, 0, 0)], markerX, dockSurfaceY, markerZ, paint('fishing kit', '#ffffff', 0.2))
  fishingKit.isPickable = false

  const walkingShadow = paint('soft lobby contact shadow', '#23373b')
  walkingShadow.alpha = 0.32
  walkingShadow.disableDepthWrite = true
  const playerShadow = contactShadow(walkingShadow, 1.34, 0.96)
  playerShadow.parent = player
  // The ring that marks where the walk ends: a hoop with four pointers.
  const markerMat = paint('walk destination', '#d3f65a', 0.55)
  const marker = geometry.surface('walk destination', [ringData(0.27, 0.026, 36, 8), ...[0, 1, 2, 3].map((i) => {
    const a = i * Math.PI / 2, c = Math.cos(a), s = Math.sin(a)
    return loftData([[c * 0.19, 0, s * 0.19, 0.045, 0.014], [c * 0.09, 0, s * 0.09, 0.004]], { sides: 8 })
  })], markerMat)
  marker.layerMask |= phoViewLayer
  marker.isPickable = false

  // A cup of orange juice, and twelve bubbles for the sip at the juice stand.
  const juiceCup = new TransformNode('orange juice cup', scene)
  juiceCup.parent = player
  geometry.item('juice cup', juiceCupPieces(), 0, 0, 0, paint('juice cup', '#ffffff', 0.3)).parent = juiceCup
  juiceCup.setEnabled(false)

  const bubbleMat = paint('juice bubbles', '#ffae38', 1)
  bubbleMat.disableLighting = true
  bubbleMat.emissiveColor = color('#ffb84d')
  const bubbleCount = 12
  const juiceBubbles = geometry.ball('juice bubbles', 0, -10, 0, 1.15, 1.15, 1.15, bubbleMat, 6)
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
  let atDoor: GateSpot | null = null, doorPots: ParkPlantId[] = [], doorLit = false
  let bittenIds: readonly string[] = [], friendsNow: FriendsSave | null = null
  let inCircus = false
  let atWheelchairRace = false
  let raceActive = false
  // While a Neon Circuit race runs, its variant owns sky, fog and ambient;
  // late architecture modules and quality steps call setAtmosphere() too.
  let neonRaceAtmosphere: NonNullable<RaceStartOptions['neonVariant']> | null = null
  let padSteer = 0
  let padThrottle = 0
  let padBrake = 0
  let padDrift = false
  let padBoost = false
  let raceCamDist = raceCamBack
  let raceCamY = 0
  let raceCamYaw = 0
  let raceCamInit = false
  // Eased arcade FOV widening (speed + boost, faded on slopes, off in reduced motion/rear view).
  let raceFovKick = 0
  let raceCamLag = 0
  let raceCamLean = 0
  let raceShakeRemaining = 0
  let raceShakeAmp = 0
  let raceLastBoostSeq = 0
  let raceLastPadSeq = 0
  const raceShakeOut = { x: 0, y: 0, roll: 0 }
  let padRearView = false
  let raceStartClock = 0
  let raceBlendAt: number | undefined
  let raceFrameReady = false
  const raceLastEye = new Vector3()
  const raceLastAngles = new Vector3()
  const raceBlendEye = new Vector3()
  const raceBlendAngles = new Vector3()
  let raceLastFov = 0
  let raceBlendFov = 0
  let raceAudioFn: ((event: RaceSound, param?: number) => void) | undefined
  let raceRollFn: ((speed: number, active: boolean, finalStretch: boolean) => void) | undefined
  let atSinglesGate = false
  // The safari island, built in the background once the city stands.
  let island: SafariStage | undefined
  let islandAsked = false
  let reachWide = 1
  let turnedAt = -Infinity
  // The other side of the old gate, built while the visitor crosses its bridge.
  let over: OtherStage | undefined
  let overAsked = false
  // The level that waits there, and how many have been held.
  // `houseFresh`: a newcomer, who comes into the empty map of the lesson first.
  let houseFresh = false, houseLevel = 1, houseHeld = 0
  // Seconds the view still turns to the street after a wave is started.
  let streetTurn = 0
  let racketAsked = false
  const guardSpot = { x: 0, z: 0, yaw: 0 }
  const lampSpot = { x: 0, z: 0 }
  const toured = new Vector3()
  const house = makeHouseGuard({
    view(view) {
      holdRacket()
      if (alone !== fightsAlone()) sightClub()
      dirty = true
      air.storm(!!view?.storm)
      houseEvents?.view(view)
    },
    happened(flags) {
      if (flags & news.rung) {
        streetTurn = 1.6
      }
      if (flags & news.knocked) stopWalking()
      dirty = true
      houseEvents?.happened(flags)
    },
  })
  const houseMates = (level: number) => matesFor(friendsNow ?? emptyFriends(), level)
  /** `came` just now through the gate: then one stands where one stands. */
  function layLevel(level: number, came = false) {
    houseLevel = level
    const next = houseFresh ? demoLevel : levels[level - 1] ?? levels[0]
    house.start(next, houseFresh ? demoMates : houseMates(level), Math.floor(Math.random() * 2 ** 31))
    // Always from the great gate, with it behind one (owner, 2027-01-01).
    if (!came && overThere) {
      stopWalking()
      placePlayer(house.guard!.me)
    }
    layMap()
  }
  /** The lesson has an empty map of its own; the level that waits is laid out again after it. */
  function layDemo() {
    const lay = () => {
      const far = Math.hypot(player.position.x - otherGate.x, player.position.z - otherGate.z) > 12
      const moved = house.guard?.level.map !== demoLevel.map
      house.demo(Math.floor(Math.random() * 2 ** 31))
      // An eye that is far behind has not followed through the arch yet, and the night of the lesson lies on this side only.
      if (portal.state.lag) {
        portal.state.lag = false
        portal.state.wash = 1
      }
      if (far || moved) {
        stopWalking()
        placePlayer({ x: otherGate.x, z: otherGate.z - 3 })
        heading = cameraHeading = 0
        snap = true
      }
      layMap()
      dirty = true
    }
    if (!over || over.has(demoLevel.map)) return lay()
    void over.raise(demoLevel.map, async () => scene.isDisposed ? null : 40).then((stands) => { if (stands && overThere) lay() })
  }
  /** Over there the racket is in the hand, unless the hands carry somebody or one wears somebody who fights with something else. */
  function holdRacket(goku = athlete.goku()?.active === true, harry = athlete.harry()?.active === true) {
    const preset = goku || harry, carries = !!house.guard?.carrying, inHand = (overThere || struckAt !== null) && !carries && !preset
    athlete.carry(overThere && carries)
    if (athlete.racket.isEnabled(false) !== inHand) athlete.racket.setEnabled(inHand)
    backMount.setEnabled(!inHand && !preset)
    if (!inHand || racketAsked) return
    racketAsked = true
    void import('./games/badminton/rendering/racket/racketModel').then(({ loadRacket }) => {
      if (scene.isDisposed) return
      // Prepared at the origin: this far out the loader's check of the face would drown in rounding.
      const socket = new TransformNode('hand racket socket', scene)
      return loadRacket(scene, socket, (recolor, glow) => {
        socket.parent = athlete.racketMount
        athlete.replaceRacket(recolor, glow)
        athlete.setGripColor(gripColor)
        dirty = true
      })
    }).catch(reportArchitectureError)
  }
  // A blow on the street, for fun: the racket comes off the back, swings as it does beyond the gate and goes back.
  let struckAt: number | null = null, landed = false
  /** When the shot of Harry's pistol gets there. */
  let shotAt = 0
  // A blow turns to whoever is nearest by itself, so that one only has to press (owner, 2027-01-02).
  let facing: number | null = null, facingUntil = 0
  const racketGets = racketFar + 0.5, shotGets = 8
  /** Which way whoever is nearest within reach stands, or null. What flies is stopped by walls, so nobody behind one counts. */
  function towardsNearest(far: number, flies = false): number | null {
    const { x, z } = player.position, yawTo = (at: Point) => Math.atan2(x - at.x, z - at.z)
    const clear = flies ? (at: Point) => GOKU_KAME_START_OFFSET + kamehamehaClipAt(x, z, yawTo(at)).stopMeters > Math.hypot(at.x - x, at.z - z) - 0.5 : undefined
    const near = [walkway?.folk.nearest(x, z, far, clear), island?.awake ? nearestTo(island.safari, x, z, far, clear) : null]
      .filter((at) => !!at).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]
    return near ? yawTo(near) : null
  }
  function faceNearest(now: number, seconds: number, far: number, flies = false) {
    facing = towardsNearest(far, flies)
    facingUntil = now + seconds * 1000
  }
  function strike() {
    const now = performance.now()
    if (overThere || phoReturn || island?.safari.visitor.car || island?.safari.visitor.inAir || athlete.goku()?.active || (struckAt !== null && now - struckAt < swingRest * 1000)) return
    if (athlete.harry()?.active) {
      // The same Fire as his own button had; it reaches whoever stands ahead just as the flash goes off.
      if (!athlete.harryAction('fire', now)) return
      social.perform(null)
      shotAt = now + 180
      faceNearest(now, 0.18, shotGets, true)
      wakeDraw = dirty = true
      return
    }
    social.perform(null)
    struckAt = now
    landed = false
    // Somebody walking by may be within reach by the time it lands.
    faceNearest(now, swingHits, racketGets + 0.5)
    wakeDraw = dirty = true
    holdRacket()
  }
  /** When the beam of the street goes off, and how far it gets. */
  let beamAt = 0, beamFar = 0, beamBlows = 0
  function stepStrike(now: number) {
    const { x, z } = player.position
    if (facing !== null) {
      const turn = Math.atan2(Math.sin(facing - player.rotation.y), Math.cos(facing - player.rotation.y)), most = now >= facingUntil ? Math.PI : frameDt * 30
      player.rotation.y += clamp(turn, -most, most)
      if (now >= facingUntil) facing = null
      dirty = true
    }
    if (beamAt && now >= beamAt) {
      // As long as it shines, for somebody may walk into it.
      const shines = !overThere && athlete.gokuCasting()
      beamAt = shines && ++beamBlows < 4 ? now + beam.every * 1000 : 0
      if (shines) {
        walkway?.folk.strike(x, z, player.rotation.y, beamFar, beam.wide + 0.3, 1.5)
        if (island?.awake) swat(island.safari, x, z, player.rotation.y, beamFar, beam.wide + 0.8)
      }
    }
    if (shotAt && now >= shotAt) {
      shotAt = 0
      if (!overThere && !phoReturn && !raceActive) {
        walkway?.folk.strike(x, z, player.rotation.y, shotGets, 0.7)
        if (island?.awake) swat(island.safari, x, z, player.rotation.y, shotGets, 1)
      }
    }
    if (struckAt === null) return
    const t = (now - struckAt) / 1000
    // Before anything else, or a slow frame would swing past everybody.
    if (!landed && t >= swingHits && !overThere && !phoReturn && !raceActive) {
      landed = true
      player.rotation.y = towardsNearest(racketGets) ?? player.rotation.y
      walkway?.folk.strike(x, z, player.rotation.y, racketGets)
      if (island?.awake) swat(island.safari, x, z, player.rotation.y, racketFar + 0.9)
    }
    if (overThere || phoReturn || raceActive || t > 1.5) {
      struckAt = null
      athlete.swing(-1)
      holdRacket()
    } else athlete.swing(t < 0.36 ? t / 0.36 : -1)
    dirty = true
  }
  /** One frame of the fight, before the walker moves. */
  function stepHouse() {
    if (!open || !overThere || !over) return
    guardSpot.x = player.position.x
    guardSpot.z = player.position.z
    guardSpot.yaw = player.rotation.y
    // Not on slow devices: a tour cut into still pictures is no tour.
    house.setCut(reduceShipMotion)
    const looked = house.look.on > 0
    house.step(frameDt, guardSpot)
    // Both the way out and the way home are drawn, and nothing walks meanwhile.
    if (looked || house.look.on) {
      dirty = true
      walkUpdatedAt = performance.now()
      frame()
    }
    const g = house.guard
    if (g?.me.hero.beam && !g.me.changed && athlete.gokuState() === 'gold') house.change()
    if (guardSpot.x !== player.position.x || guardSpot.z !== player.position.z || guardSpot.yaw !== player.rotation.y) {
      player.position.set(guardSpot.x, walkSurfaceY(guardSpot.x, guardSpot.z), guardSpot.z)
      player.rotation.y = guardSpot.yaw
      frame()
    }
    if (g?.me.down && athlete.gokuCasting()) athlete.cancelGokuKamehameha()
    const swung = g?.me.hero.beam && athlete.goku()?.active || g?.me.hero.gun && athlete.harry()?.active ? 9 : (g?.me.swing ?? 9) / 0.36
    athlete.swing(swung < 1 ? swung : -1)
    if (swung < 1.4) dirty = true
    if (streetTurn > 0) {
      streetTurn -= frameDt
      cameraHeading -= Math.atan2(Math.sin(cameraHeading), Math.cos(cameraHeading)) * (1 - Math.exp(-frameDt * 3.2))
      frame()
    }
  }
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

  /** Somebody of the safari one is looking for, and where a car is on its way to with the trip still to end. */
  let seeking: { plant: Point | null; kind: AnimalId | null } | null = null, rideTo: Point | null = null, soughtAt = 0
  function seekFriend(id: FriendId | null) {
    const [kind, name] = id?.split(':') ?? [], plant = kind === 'plant' && safariPlantIds.find((one) => one === name)
    seeking = plant ? { plant: mothers(safariLand())[plant], kind: null } : kind === 'animal' ? { plant: null, kind: name as AnimalId } : null
    if (island) island.safari.sought = null
    soughtAt = 0
    dirty = true
  }
  /** Where they are right now: the nearest of its kind for an animal, the same one until it is given up. */
  function soughtSpot(): Point | null {
    if (!seeking || seeking.plant || !island) return seeking?.plant ?? null
    const { safari } = island
    if (!safari.sought) {
      let near = Infinity
      for (const one of safari.animals) {
        const far = Math.hypot(one.x - player.position.x, one.z - player.position.z)
        if (one.id !== seeking.kind || far >= near) continue
        near = far
        safari.sought = one
      }
    }
    return safari.sought
  }
  /** Out of the car and the rest of the way on foot. */
  function walkOn() {
    const to = (seeking && soughtSpot()) ?? rideTo!
    rideTo = null
    if (island!.safari.visitor.car) leaveRide()
    const { x, y, z } = island!.safari.visitor
    player.position.set(x, y, z)
    walk.waypoints = route(player.position, to, open)
    walk.blockedFor = 0
    walkUpdatedAt = performance.now()
    finishPoint = walk.waypoints[walk.waypoints.length - 1]
    followTrip = true
    if (!walk.waypoints.length) endTrip(true)
  }
  /** On foot towards somebody: after them when they move, and to a stop right before them. */
  function stepSought(now: number) {
    if (!seeking || !finishTrip || rideTo || !island || island.safari.visitor.car) return
    const at = soughtSpot()
    if (!at) return
    const dx = at.x - player.position.x, dz = at.z - player.position.z
    if (Math.hypot(dx, dz) < (seeking.plant ? pickReach : animalReach) - 0.9) {
      walk.waypoints.length = 0
      marker.setEnabled(false)
      player.rotation.y = heading = Math.atan2(-dx, -dz)
      endTrip(true)
      dirty = true
    } else if (seeking.kind && onSafari(player.position.x, player.position.z) && now - soughtAt > 600) {
      soughtAt = now
      const way = route(player.position, at, open)
      if (!way.length) return
      walk.waypoints = way
      finishPoint = way[way.length - 1]
    }
  }
  function endTrip(arrived = false) {
    rideTo = null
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
  let wakeDraw = true
  let pendingDraw = false
  const pacing = { fps: 0, next: 0 }
  let walkway: ReturnType<typeof import('./walkway').buildWalkway> | undefined
  type Walker = { setGripColor?: (hex?: string) => void; enable: (on: boolean) => void; walk: (distance: number, moving: boolean) => void }
  let walker: Walker | undefined
  let disposed = false
  let cancelDecorationLoad: (() => void) | undefined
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
  let localGoku = false
  let gokuTransformSeq = 0
  let gokuKamehamehaSeq = 0
  const kamehamehaClipAt = (x: number, z: number, yaw: number) => {
    const hit = clipKamehameha(
      { x, z },
      -Math.sin(yaw),
      -Math.cos(yaw),
      GOKU_KAME_START_OFFSET + GOKU_KAME_MAX_METERS,
      open,
    )
    if (!hit.hit) return { stopMeters: GOKU_KAME_MAX_METERS, hitObstacle: false }
    return {
      stopMeters: Math.max(-GOKU_KAME_START_OFFSET, hit.distance - GOKU_KAME_START_OFFSET),
      hitObstacle: true,
    }
  }
  /** In a fight the beam begins with the hands already charged, so that it goes off when the rules say (`beam.from`): milliseconds. */
  const castAhead = (GOKU_KAME_CHARGE_END - beam.from) * 1000
  /** Turned to where the fight has aimed it. */
  function castInFight() {
    const { me } = house.guard!
    player.rotation.y = me.yaw
    const clip = kamehamehaClipAt(player.position.x, player.position.z, me.yaw)
    athlete.startGokuKamehameha(performance.now() - castAhead, clip.stopMeters, clip.hitObstacle)
    dirty = true
  }
  /** The pistol goes up as the fight says; the bullets are drawn by the fight (shotArt.hot.ts). */
  function shootInFight() {
    player.rotation.y = house.guard!.me.yaw
    athlete.cancelHarryActions()
    athlete.harryAction('fire', performance.now())
    dirty = true
  }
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
      if (body === athlete) void import('./games/badminton/rendering/racket/racketModel').then(({ loadRacket }) => {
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
  let onRide = false
  let lite = false
  let effects: ShaderFx = { bloom: false, reflections: false, shadows: false, waving: false }
  let raceQuality = 0
  let nightLevel = 0
  let concertShowMode: 'show' | 'idle' = 'show'
  // Atmosphere values as set for the current night level; the cemetery gloom
  // scales them down and restores them exactly when the visitor walks out.
  let sunBase = lighting.sun.intensity
  let ambientBase = lighting.ambient.intensity
  let rimBase = lighting.rim.intensity
  const sunBaseColor = lighting.sun.diffuse.clone()
  const ambientBaseColor = lighting.ambient.diffuse.clone()
  const groundBaseColor = lighting.ambient.groundColor.clone()
  const rimBaseColor = lighting.rim.diffuse.clone()
  let gloomApplied = -1
  let applyFloodlightNight: ((scene: Scene, night: number) => void) | undefined
  let introStartedAt: number | undefined
  let introSkipped = false
  let introActive = false
  const walk = { waypoints: [] as Point[], blockedFor: 0 }
  let frameDt = 0
  let snap = true
  // How much of its usual distance the camera keeps in a room with a roof.
  const roofedReach = 0.72
  let camReach = 1
  let camHeight = 0
  let settled = true
  const follow: FollowFraming = { height: 0, pitch: 0 }

  let warm!: () => void
  const warmed = new Promise<void>((resolve) => { warm = resolve })
  const walkwayReady = warmed.then(() => import('./walkway')).then(async ({ buildWalkway }) => {
    if (disposed) return
    const built = buildWalkway(scene, geometry, lighting.sun, architectureChanged, neonModeFromQuery(query.get('neon')) !== 'off', folkEvents, parkEvents)
    built.setLite(lite)
    built.setEffects(effects)
    built.setUnderwaterQuality(raceQuality)
    built.addShadowCaster(player)
    built.setLanternGlow(nightLevel)
    built.setConcertShowMode(concertShowMode)
    built.setEnabled(true)
    walkway = built
    built.gateThings.setPots(doorPots)
    built.gate.setLit(doorLit)
    built.folk.show(bittenIds)
    if (friendsNow) built.park.setFriends(friendsNow)
    if (raceAudioFn) built.setRaceAudioListener(raceAudioFn, raceRollFn)
    // In pieces, while the page is still loading: nobody sees the island missing, and the page never stands still for it.
    await built.cemetery.raise(slices(() => true))
    if (disposed) return
    await waitForScene(scene)
    if (disposed) return
    open = true
    dirty = true
    // Draw the first lobby frame before requesting any decoration model.
    frame()
    void import('./games/badminton/rendering/court/courtProps').then(({ loadCourtProps }) =>
      loadCourtProps(scene, { posts: netPostFallbacks }, architectureChanged)).catch(reportArchitectureError)
    if (query.get('courtArchitecture') !== 'original') {
      void import('./games/badminton/rendering/court/courtModuleModels').then((models) => {
        if (disposed) return
        applyFloodlightNight = models.applyFloodlightNight
        return models.loadCourtModules(scene, modules, () => setAtmosphere(nightLevel))
      }).catch(reportArchitectureError)
    }
    // Decoration models stay off the loading critical path: load them in an
    // idle slot after the first drawn frame and swap them in as they land.
    // The shaders for see-through scenery are built then too, before anyone walks
    // behind a building, and again for whatever the decorations bring.
    const loadDecorations = () => {
      cancelDecorationLoad = undefined
      if (disposed || scene.isDisposed) return
      // Exterior Neon Circuit skin: light the whole track once the city is
      // walkable (the first race can also start from this same layer).
      built.setCityNeon(neonModeFromQuery(query.get('neon')) !== 'off')
      askIsland()
      void warmGhosts(scene).catch(reportArchitectureError)
      void built.loadDecorations().then(() => {
        if (disposed) return
        dirty = true
        return warmGhosts(scene)
      }).then(() => { if (!disposed) return makeFarLooks(scene) }).catch((error) => {
        if (!disposed) console.warn('Club decorations unavailable.', error)
      }).then(() => { if (!disposed) parkShapes(scene) })
    }
    if (typeof window.requestIdleCallback === 'function' && typeof window.cancelIdleCallback === 'function') {
      const id = window.requestIdleCallback(loadDecorations, { timeout: 4000 })
      cancelDecorationLoad = () => window.cancelIdleCallback(id)
    } else {
      const id = window.setTimeout(loadDecorations, 400)
      cancelDecorationLoad = () => window.clearTimeout(id)
    }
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
    introActive = intro.active
    const outside = !insideFoyer(x, z)
    const dx = Math.sin(cameraHeading)
    const dz = Math.cos(cameraHeading)
    const framingZ = onShipDeck(player.position) ? z - shipMooring.z + 31 : z
    const plazaFraming = clamp((framingZ - wallZ) / 10, 0, 1)
    const dockFraming = fishingRoute && !lite ? clamp((-z - 20) / 8, 0, 1) : 0
    // A little further back from a car, eased in and out.
    reachWide += ((island?.safari.visitor.car ? 1.42 : 1) - reachWide) * (1 - Math.exp(-frameDt * 4))
    const cameraZoom = (zoom + dockFraming * Math.max(0, 8.15 - zoom)) * reachWide
    const walkFov = Math.max(0.89, 2 * Math.atan((0.57 + 0.16 * plazaFraming + dockFraming * 0.19) / aspect))
    // The race camera has its own field of view (capped in portrait, the same
    // as walking in landscape) and hands the walking value back once it ends.
    // The race branch below adds the eased boost kick on top of raceFov.
    if (!raceActive) {
      raceFovKick = 0
      camera.fov = walkFov
    }
    const reach = cameraZoom * Math.cos(orbitPitch)
    // Walls and gates turn see-through (seeThrough.ts), so they do not move the
    // camera. In a room with a roof it comes closer and stays under the ceiling,
    // which keeps the roof in the picture. The closed hall, before the outside
    // is built, still holds the camera indoors.
    const roofed = open && inRoofedRoom(x, z)
    const clip = open ? (roofed ? roofedReach : 1) : clipCamera({ x, z }, { x: dx * reach, z: dz * reach }, false)
    const eased = camReach + (clip - camReach) * (1 - Math.exp(-frameDt * 5))
    camReach = snap ? clip : open ? eased : Math.min(clip, eased)
    let freeHeight = player.position.y + 1.25 + cameraZoom * Math.sin(orbitPitch)
    // Over the hills of the safari, never inside one.
    if (x < safariGateX) freeHeight = Math.max(freeHeight, groundY(x + dx * reach, z + dz * reach) + 0.9)
    const height = roofed ? Math.min(freeHeight, cameraCeiling(x, z, true)) : freeHeight
    camHeight = snap ? height : camHeight + (height - camHeight) * (1 - Math.exp(-frameDt * 8))
    settled = !intro.active && Math.abs(clip - camReach) < 0.002 && Math.abs(height - camHeight) < 0.01
    snap = false
    const offsetX = dx * reach * camReach
    const offsetZ = dz * reach * camReach
    const shoulderY = player.position.y + 1.25
    const shipClip = clipShipRig(x, (shoulderY - shipDeckY) / mooredShipHeightScale, z, offsetX,
      (camHeight - shoulderY) / mooredShipHeightScale, offsetZ)
    const followX = x + offsetX * shipClip
    const followZ = z + offsetZ * shipClip
    // At close zoom frame the walker instead of looking over their head at the sign.
    const wide = clamp((cameraZoom - 4.2) / (defaultZoom - 4.2), 0, 1)
    const signLift = outside && !closeView ? signFraming * wide * clamp((framingZ - 19.5) / 4, 0, 1) : 0
    const targetY = player.position.y + 0.85 + signLift
    // The ship rig clips only the horizontal follow: keep the camera at its
    // full follow height and look down the court instead of sliding it into
    // the walker's head (see walkFollowFraming).
    walkFollowFraming(follow, camHeight, targetY, reach * camReach, shipClip, wide)
    const followY = follow.height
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
      camera.rotation.set(walkElevation(follow.pitch, look), cameraHeading, 0)
    }
    // On a first visit and as a level is lost, the camera leaves the walker for a moment.
    const away = house.look
    if (away.on) {
      const { x: turn, y: yaw } = camera.rotation, { x: ex, y: ey, z: ez } = camera.position, k = away.share, near = 6 * Math.cos(turn)
      camera.position.set(ex + (away.eyeX - ex) * k, ey + (away.eyeY - ey) * k, ez + (away.eyeZ - ez) * k)
      const fromX = ex - Math.sin(yaw) * near, fromY = ey + 6 * Math.sin(turn), fromZ = ez - Math.cos(yaw) * near
      const lx = fromX + (away.atX - fromX) * k - camera.position.x, ly = fromY + (away.atY - fromY) * k - camera.position.y, lz = fromZ + (away.atZ - fromZ) * k - camera.position.z
      camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
    }
    // The flood after a lost level is a film: the player only watches.
    const film = walkway?.folk.movie
    if (film?.on) {
      const [ex, ey, ez] = film.eye, lx = film.look[0] - ex, ly = film.look[1] - ey, lz = film.look[2] - ez
      camera.position.set(ex, ey, ez)
      camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
    }
    // During a Grand Prix race the camera chases the player's wheelchair.
    if (raceActive) {
      const hud = walkway?.raceHud()
      const pose = walkway?.racerPose()
      if (raceBlendAt !== hud?.cameraBlendAt) {
        raceBlendAt = hud?.cameraBlendAt
        raceBlendEye.copyFrom(raceLastEye)
        raceBlendAngles.copyFrom(raceLastAngles)
        raceBlendFov = raceLastFov
      }
      if (hud?.flyover) {
        const t = ((now - raceStartClock) / 3000) * Math.PI * 0.65
        camera.fov = raceFov(walkFov)
        const sky = hud.trackId === 'skySerpent' && pose
        const centreX = sky ? pose.x : ARENA.x
        const centreY = sky ? pose.y : ARENA.floorTop
        const centreZ = sky ? pose.z : ARENA.z
        camera.position.set(centreX - 10 * Math.cos(t), centreY + 6.5, centreZ + 10 * Math.sin(t))
        const lx = centreX - 0.5 - camera.position.x
        const ly = centreY + 0.9 - camera.position.y
        const lz = centreZ + 4.5 - camera.position.z
        camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
      } else if (hud?.podium) {
        const fov = raceFov(walkFov)
        const rw = Math.max(1, engine.getRenderWidth())
        const rh = Math.max(1, engine.getRenderHeight())
        const frame = computePodiumCameraDistance(rw / rh, fov, rh)
        camera.fov = fov
        camera.position.set(ARENA.x, ARENA.floorTop + frame.camY, ARENA.z - frame.distance)
        const lx = ARENA.x - camera.position.x
        const ly = ARENA.floorTop + frame.targetY - camera.position.y
        const lz = ARENA.z - camera.position.z
        camera.rotation.set(Math.atan2(ly, Math.hypot(lx, lz)), Math.atan2(-lx, -lz), 0)
      } else if (pose) {
        const rear = padRearView || keys.has('KeyB') || keys.has('KeyR')
        const boosting = hud?.boost === true || pose.boost === true
        const absSpeed = Math.abs(pose.speed ?? hud?.speed ?? 0)
        // Smooth speed-proportional & boost FOV widening (stationary stays near standard FOV).
        const fovTarget = computeArcadeFovExtra(absSpeed, boosting, pitchAt(pose.dist), rear, lite)
        const fovTau = fovTarget > raceFovKick ? RACE_CAMERA_TUNING.fovOpenTau : RACE_CAMERA_TUNING.fovCloseTau
        raceFovKick = dampTau(raceFovKick, fovTarget, frameDt, fovTau)
        const baseRaceFov = raceFov(walkFov)
        camera.fov = Math.min(baseRaceFov + RACE_CAMERA_TUNING.fovExtraCap, baseRaceFov + raceFovKick)
        // Follow the car's actual heading (including 360° turns across ±π); track look-ahead fades on sharp turns.
        aimRaceView(pose.dist, pose.yaw, lite)
        if (!raceCamInit) {
          raceCamYaw = raceView.yaw
          raceCamY = pose.y + raceCamHeight
          raceCamLag = 0
          raceCamLean = 0
          raceShakeRemaining = 0
          raceShakeAmp = 0
          raceLastBoostSeq = pose.boostStartSeq ?? 0
          raceLastPadSeq = pose.padBoostSeq ?? 0
          raceCamInit = true
        } else {
          const fastYaw = Math.abs(pose.yawRate ?? 0) > 0.6 || (pose.speed ?? 0) < -0.1
          const yawRate = fastYaw ? RACE_CAMERA_TUNING.yawFollowRateFast : RACE_CAMERA_TUNING.yawFollowRate
          raceCamYaw = approachYaw(raceCamYaw, raceView.yaw, frameDt, yawRate)
          const boostSeq = pose.boostStartSeq ?? 0
          const padSeq = pose.padBoostSeq ?? 0
          if (padSeq !== raceLastPadSeq) {
            raceLastPadSeq = padSeq
            if (!lite) {
              raceShakeRemaining = RACE_CAMERA_TUNING.shakeDurationSec
              raceShakeAmp = RACE_CAMERA_TUNING.shakePosPad
            }
          } else if (boostSeq !== raceLastBoostSeq) {
            raceLastBoostSeq = boostSeq
            if (!lite) {
              raceShakeRemaining = RACE_CAMERA_TUNING.shakeDurationSec
              raceShakeAmp = Math.max(raceShakeAmp, RACE_CAMERA_TUNING.shakePosBoost)
            }
          }
          if (boostSeq !== raceLastBoostSeq) raceLastBoostSeq = boostSeq
        }
        const viewYaw = rear ? raceCamYaw + Math.PI : raceCamYaw
        const fx = Math.sin(viewYaw)
        const fz = Math.cos(viewYaw)
        const airLiftPeek = (pose as { flightLift?: number }).flightLift ?? 0
        const neonChase = neonRaceAtmosphere !== null && !rear
        const wingFraming = neonChase ? pose.wingOpen : 0
        // FPS-independent acceleration/boost lag & catch-up.
        const lagTarget = computeArcadeCameraLag(pose.speed ?? hud?.speed ?? 0, pose.accel ?? 0, boosting, rear, lite)
        const lagTau = lagTarget > raceCamLag ? RACE_CAMERA_TUNING.lagOutTau : RACE_CAMERA_TUNING.lagReturnTau
        raceCamLag = dampTau(raceCamLag, lagTarget, frameDt, lagTau)
        const back = (rear ? raceCamBack : raceChaseBack(aspect) * (neonChase ? 0.85 : 1)) + raceCamLag + (airLiftPeek > 0 ? Math.min(2.2, airLiftPeek * 0.28) : 0) + wingFraming * 1.35
        const clip = pose.y > 6 || neonChase ? 1 : clipCamera({ x: pose.x, z: pose.z }, { x: -fx * back, z: -fz * back }, true, false, raceCameraBlockers)
        const target = Math.max(1.1, back * clip - 0.3)
        raceCamDist += (target - raceCamDist) * (1 - Math.exp(-frameDt * (target < raceCamDist ? 18 : 5)))
        const dist = raceCamDist
        const targetY = chaseCamY(pose.dist, dist, pose.y, undefined, neonChase ? 2.65 : raceCamHeight)
        const rate = targetY > raceCamY ? 18 : (Math.abs(pose.roll) < 0.15 ? 4.2 : 2.5)
        raceCamY += (targetY - raceCamY) * (1 - Math.exp(-frameDt * rate))
        const sinRoll = Math.sin(pose.roll)
        const cosRoll = Math.cos(pose.roll)
        const airLift = airLiftPeek
        const airBoostH = airLift > 0 ? Math.min(2.4, airLift * 0.28) : 0
        const airLookDip = airLift > 0 ? Math.min(1.8, airLift * 0.22) : 0
        const height = raceCamY - pose.y + airBoostH
        const targetLean = computeArcadeTurnRoll(pose.yawRate ?? 0, absSpeed, pose.carveLean, rear, lite)
        raceCamLean = dampExp(raceCamLean, targetLean, frameDt, RACE_CAMERA_TUNING.rollRate)
        if (raceShakeRemaining > 0) {
          raceShakeRemaining = Math.max(0, raceShakeRemaining - frameDt)
          if (raceShakeRemaining === 0) raceShakeAmp = 0
        }
        sampleMicroShakeInto(raceShakeOut, raceShakeRemaining, raceShakeAmp, lite)
        const shakeX = -fz * raceShakeOut.x
        const shakeZ = fx * raceShakeOut.x
        camera.position.set(pose.x - fx * dist - fz * sinRoll * height + shakeX, pose.y + cosRoll * height + raceShakeOut.y, pose.z - fz * dist + fx * sinRoll * height + shakeZ)
        const lookDrop = rear ? 0 : raceChaseLookDrop(aspect) + (neonChase ? (aspect < 0.75 ? 2.0 : 1.3) : 0)
        const localAim = 1.1 - lookDrop
        const lookX = pose.x + fx * 10 - fz * sinRoll * localAim - camera.position.x
        const lookY = pose.y + cosRoll * localAim + raceView.lift - airLookDip + wingFraming * 1.15 - camera.position.y
        const lookZ = pose.z + fz * 10 + fx * sinRoll * localAim - camera.position.z
        camera.rotation.set(Math.atan2(lookY, Math.hypot(lookX, lookZ)), Math.atan2(-lookX, -lookZ), -pose.roll - raceCamLean + raceShakeOut.roll)
      } else camera.fov = raceFov(walkFov)
      if (raceFrameReady && raceBlendAt !== undefined) {
        const k = raceCameraEase(now - raceBlendAt, hud?.podium ? 500 : 700, lite)
        if (k < 1) {
          const yaw = camera.rotation.y - raceBlendAngles.y
          const heading = raceBlendAngles.y + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * k
          const pitch = raceBlendAngles.x + (camera.rotation.x - raceBlendAngles.x) * k
          if (hud?.podium && pose) {
            // Move the optical centre with the riders, and orbit it rather than
            // passing the eye through the track between opposite viewpoints.
            const fromDist = Math.hypot(pose.x - raceBlendEye.x, pose.z - raceBlendEye.z)
            const toDist = ARENA.z - camera.position.z
            const radius = fromDist + (toDist - fromDist) * k
            const fromX = raceBlendEye.x - Math.sin(raceBlendAngles.y) * fromDist
            const fromZ = raceBlendEye.z - Math.cos(raceBlendAngles.y) * fromDist
            const fromY = raceBlendEye.y + Math.tan(raceBlendAngles.x) * fromDist
            const toY = camera.position.y + Math.tan(camera.rotation.x) * toDist
            camera.position.set(
              fromX + (ARENA.x - fromX) * k + Math.sin(heading) * radius,
              fromY + (toY - fromY) * k - Math.tan(pitch) * radius,
              fromZ + (ARENA.z - fromZ) * k + Math.cos(heading) * radius,
            )
          } else {
            Vector3.LerpToRef(raceBlendEye, camera.position, k, camera.position)
          }
          camera.rotation.set(pitch, heading, raceBlendAngles.z + (camera.rotation.z - raceBlendAngles.z) * k)
          camera.fov = raceBlendFov + (camera.fov - raceBlendFov) * k
        }
      }
      raceLastEye.copyFrom(camera.position)
      raceLastAngles.copyFrom(camera.rotation)
      raceLastFov = camera.fov
      raceFrameReady = true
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
    const nearDoor = inside ? null : nearbyGate(player.position)
    if (nearDoor !== atDoor) {
      atDoor = nearDoor
      onDoorSpot?.(nearDoor)
    }
    const nowInCircus = !inside && insideCircus(player.position)
    if (nowInCircus !== inCircus) {
      inCircus = nowInCircus
      if (inCircus) onCircus?.()
    }
    const nearGate = inside && nearSinglesGate(player.position)
    if (nearGate !== atSinglesGate) {
      atSinglesGate = nearGate
      onGateApproach?.(nearGate)
    }
  }

  function reset(spot = startOutside) {
    wakeDraw = true
    restorePhoView()
    if (island) leaveRide()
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

  // The show is over: out through the velvet and a few steps down the carpet, facing the street. The view stays as it was.
  function leaveCircus() {
    stopWalking()
    const from = cameraHeading
    placePlayer(circusDoor)
    cameraHeading = from
    walkPose(0, false)
    detectLocation()
    // Nobody moves now, so the camera would stay where it was, inside the tent.
    frame()
  }

  // The safari trip is over: from the island's gate straight to the ticket desk.
  function leaveSafari() {
    leaveRide()
    stopWalking()
    placePlayer(safariDesk)
    walkPose(0, false)
    detectLocation()
    dirty = true
  }

  // Out of the car, or down from a tumble, wherever that was.
  function leaveRide() {
    if (!island) return
    const { visitor } = island.safari
    stepOut(island.safari)
    visitor.inAir = false
    visitor.spin = 0
    haunted.setEnabled(true)
    haunted.rotation.x = 0
    playerShadow.setEnabled(true)
  }

  // Somewhere picked on the map of the other world is run to; a zombie picked there is run after.
  const mapDash = 3.5
  let dash = 1, hunted = -1, huntedAt = 0
  let sprint = false
  function chase(now: number) {
    const foe = house.foe(hunted)
    if (!foe || Math.hypot(foe.x - player.position.x, foe.z - player.position.z) < 1.5) { stopWalking(); return }
    if (now - huntedAt < 400) return
    huntedAt = now
    walk.waypoints = route(player.position, { x: foe.x, z: foe.z }, open)
    marker.position.set(foe.x, walkSurfaceY(foe.x, foe.z) + 0.03, foe.z)
  }

  function move(x: number, z: number, waypoints?: Point[]) {
    wakeDraw = true
    dash = 1
    hunted = -1
    const riding = island?.safari.visitor.car
    fishingRoute = false
    endTrip()
    if (island && riding) {
      if (onSafari(x, z)) {
        driveTo(island.safari, x, z, seeking ? 7 : 2.5)
        dirty = true
        return
      }
      leaveRide()
      player.position.set(island.safari.visitor.x, island.safari.visitor.y, island.safari.visitor.z)
    }
    waypoints ??= route(player.position, { x, z }, open, phoReturn !== null)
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

  /** A tap on somebody bitten throws a fruit at them; on the plant at hand it does what its button would. */
  function throwAt(x: number, y: number) {
    const folk = walkway?.folk
    if (!folk || folk.movie.on) return false
    const viewMatrix = camera.getViewMatrix(), projection = camera.getProjectionMatrix()
    const far = Vector3.Unproject(vector(x, y, 1), 1, 1, identity, viewMatrix, projection)
    const ray = far.subtractInPlace(camera.position), id = folk.at(camera.position, ray)
    return (id !== null && folk.throwFruit(id)) || walkway!.park.touch(camera.position, ray)
  }

  function tap(x: number, y: number) {
    skipIntro()
    if (!phoReturn) {
      if (throwAt(x, y)) return
      // Poking a ghost takes nothing from the controls: the click still walks there.
      walkway?.cemetery.tap(x, y)
    }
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
          ...route(player.position, aisleStart, open, true),
          ...route(aisleStart, aisleEnd, open, true),
          ...route(aisleEnd, destination, open, true),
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
    if (open && player.position.x < -150) {
      const spot = hitLand(near.x, near.y, near.z, ray.x, ray.y, ray.z)
      if (spot) return move(spot.x, spot.z)
    }
    const point = near.addInPlace(ray.scaleInPlace(hit))
    const target = constrainLobbyWalk(point, open, phoReturn !== null)
    move(target.x, target.z)
  }

  function rotate(dx: number, dy: number) {
    if (phoReturn) return
    wakeDraw = true
    skipIntro()
    followTrip = false
    turnRate = 0
    turnedAt = performance.now()
    streetTurn = 0
    cameraHeading = (cameraHeading - dx * 0.008) % (2 * Math.PI)
    look = clamp(look - dy * 0.004, -1, 1)
    frame()
  }

  function zoomCamera(delta: number) {
    if (phoReturn) return
    wakeDraw = true
    skipIntro()
    zoom = clamp(zoom * Math.exp(delta * 0.0015), closeView ? 2.15 : 4.2, 9.2)
    frame()
  }

  function resetCamera() {
    if (phoReturn) return
    wakeDraw = true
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
      walkway?.setThrottle(0)
      walkway?.setBrake(0)
      walkway?.setBoost(false)
      return
    }
    // Keyboard wins while held; the on-screen pads fill in otherwise. This
    // runs on every key change AND every rendered frame during a race, so a
    // dropped keyup/keydown can never leave the chair steering itself.
    const keySteer = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const keyThrottle = Number(keys.has('KeyW') || keys.has('ArrowUp'))
    const keyBrake = Number(keys.has('KeyS') || keys.has('ArrowDown'))
    const keyDrift = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space')
    walkway?.setSteer(keySteer || padSteer)
    walkway?.setThrottle(keyThrottle || padThrottle)
    walkway?.setBrake(keyBrake || padBrake)
    walkway?.setDrift?.(Boolean(keyDrift || padDrift))
    // The touch pad must survive the per-frame sync, or a held boost button
    // would be switched off again by the next frame's keyboard-only check.
    walkway?.setBoost(boostHeld(
      false,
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
      if (fresh) wakeDraw = true
      if (raceActive && fresh) {
        if (code === 'KeyE') walkway?.useRaceItem()
        if (code === 'Space') {
          const hud = walkway?.raceHud()
          if (hud?.flyover || hud?.countdown || hud?.podium) {
            walkway?.triggerRaceAction()
          }
        }
      }
    }
    syncRaceKeys()
  }

  function setMove(x: number, y: number, skip = false) {
    if (skip || x !== 0 || y !== 0) skipIntro()
    if ((moveX === 0 && moveY === 0) !== (x === 0 && y === 0)) wakeDraw = true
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

  type ClubWalker = CrewAvatar & {
    applyLook: (look: string | null) => void
    applyGoku: (goku: ClubGoku | undefined, reset?: boolean) => void
  }
  const club: ClubWalker[] = []

  let removeMusicTag: (() => void) | undefined
  function setLocalMusic(playing: boolean) {
    if (!!removeMusicTag === playing) return
    removeMusicTag?.()
    removeMusicTag = playing ? createNameTag(player, '♪ DJ', paint) : undefined
    dirty = true
  }

  /** Over there nobody of the park is seen once one's own round is on, nor in a room, where everybody is drawn from the fight. */
  let alone = false
  const fightsAlone = () => overThere && (house.together() || house.guard?.phase === 'wave' || house.guard?.phase === 'lost')
  function sightClub() {
    alone = fightsAlone()
    for (const a of club) a.root.setEnabled(seenOver(a.target.x, a.target.land) && !(alone && onOtherSide(a.target.x)))
    dirty = true
  }
  function getPlayerPositions() {
    const remotes = new Map<string, Vector3>()
    for (const a of club) remotes.set(a.target.playerId, a.root.position)
    return { self: player.position, remotes }
  }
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
    let appearance = readAppearance(null)
    let shownGokuForm: 'base' | 'gold' | undefined
    const gokuPresence = initialGokuPresence()
    let alternate: Walker | undefined
    const cup = juiceCup.clone('club juice', root)!
    cup.setEnabled(false)
    function showAppearance() {
      skin.setEnabled(!alternate || look !== null)
      alternate?.enable(look === null)
      avatar.walk = alternate && look === null ? alternate.walk : body.walk
    }
    const avatar: ClubWalker = {
      root, cup, target, who: 0, struck: 9, walk: body.walk, distance: 0,
      act(swing, carries) {
        body.swing(swing)
        body.carry(carries)
        const holds = !carries && !appearance.character
        if (body.racket.isEnabled(false) !== holds) body.racket.setEnabled(holds)
        if (storedRacket?.isEnabled(false)) storedRacket.setEnabled(false)
        if (swing >= 0) avatar.walk(avatar.distance, avatar.target.moving)
      }, sipStart: -1, removeTag: () => {},
      cast() {
        const { x, z, yaw } = avatar.target
        root.position.set(x, walkSurfaceY(x, z), z)
        root.rotation.y = yaw
        if (appearance.character === 'harry') {
          body.cancelHarryActions()
          body.harryAction('fire', performance.now())
          return
        }
        const clip = kamehamehaClipAt(x, z, yaw)
        body.cancelGokuKamehameha()
        body.startGokuKamehameha(performance.now() - castAhead, clip.stopMeters, clip.hitObstacle)
      },
      tickGoku: now => body.tickGoku(now),
      applyLook(next) {
        if (next === look) return
        look = next
        appearance = readAppearance(next)
        if (appearance.character !== 'goku') shownGokuForm = undefined
        body.setAppearance(appearance)
        if (storedRacket) storedRacket.position.z = appearance.backpack ? .52 : .32
        showAppearance()
        avatar.walk(avatar.distance, avatar.target.moving)
      },
      applyGoku(goku, reset = false) {
        if (reset) {
          resetGokuPresence(gokuPresence, goku)
          shownGokuForm = undefined
          if (appearance.character === 'goku' && goku) {
            body.setGokuForm(goku.form)
            shownGokuForm = goku.form
          }
          return
        }
        const event = diffGokuPresence(gokuPresence, goku)
        if (appearance.character !== 'goku' || !goku) return
        const now = performance.now()
        if (event.transform) {
          body.startGokuTransform(now)
          shownGokuForm = 'base'
        } else if (event.applyForm && body.gokuState() !== 'transforming') {
          body.setGokuForm(event.applyForm)
          shownGokuForm = event.applyForm
        }
        if (event.kamehameha) {
          root.position.set(avatar.target.x, walkSurfaceY(avatar.target.x, avatar.target.z), avatar.target.z)
          root.rotation.y = avatar.target.yaw
          const clip = kamehamehaClipAt(avatar.target.x, avatar.target.z, avatar.target.yaw)
          body.cancelGokuKamehameha()
          body.startGokuKamehameha(now, clip.stopMeters, clip.hitObstacle)
        }
        if (body.gokuState() !== 'transforming' && shownGokuForm !== goku.form) {
          body.setGokuForm(goku.form)
          shownGokuForm = goku.form
        }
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

  function pickRemotePlayer(x: number, y: number) {
    if (!club.length) return
    const viewport = scene.getEngine().getRenderingCanvas()?.getBoundingClientRect()
    if (!viewport) return
    const nearby = club.filter(({ root }) =>
      Math.hypot(root.position.x - player.position.x, root.position.z - player.position.z) <= 5)
    if (!nearby.length) return
    const hit = scene.pick(x * viewport.width, y * viewport.height, mesh => mesh.isEnabled() && mesh.isVisible
      && nearby.some(avatar => mesh.isDescendantOf(avatar.root)))
    return nearby.find(avatar => hit?.pickedMesh?.isDescendantOf(avatar.root))?.target.playerId
  }

  function syncRemotePlayers(players: ClubPlayerSnapshot[]) {
    for (let i = club.length - 1; i >= 0; i--) {
      const a = club[i]
      if (players.some(p => p.playerId === a.target.playerId)) continue
      a.removeTag()
      a.root.setEnabled(false)
      a.cup.setEnabled(false)
      a.applyLook(null)
      a.applyGoku(undefined, true)
      spare.push(a)
      club.splice(i, 1)
    }
    for (const p of players) {
      let a = club.find(item => item.target.playerId === p.playerId)
      const fresh = !a
      const previous = a?.target.action
      if (!a) {
        a = spare.pop() ?? createAvatar(p)
        a.root.position.set(p.x, walkSurfaceY(p.x, p.z), p.z)
        a.root.rotation.y = p.yaw
        a.root.setEnabled(true)
        a.distance = 0
        a.sipStart = -1
        club.push(a)
      }
      if (!previous || a.target.name !== p.name || !!a.target.music?.playing !== !!p.music?.playing) {
        if (previous) a.removeTag()
        a.removeTag = createNameTag(a.root, p.music?.playing ? `♪ ${p.name}` : p.name, paint)
      }
      if (p.action === 'sipJuice' && (previous !== p.action || a.target.sipSeq !== p.sipSeq)) {
        a.sipStart = performance.now()
        a.cup.setEnabled(true)
      }
      if (!previous || a.target.moving !== p.moving) a.walk(a.distance, p.moving)
      a.target = p
      a.applyLook(p.look ?? null)
      a.applyGoku(p.goku, fresh)
    }
    sightClub()
  }

  // Everybody else in the room one guards the house with, and where one stood before it.
  const crew: ClubWalker[] = []
  let cameFrom: Point | null = null, laying = 0
  function callCrew(laid: HouseLaid | null, seat: string) {
    const others = laid?.people.flatMap((one, who) => one.seat === seat ? [] : [{ ...one, who }]) ?? []
    for (let i = crew.length - 1; i >= 0; i--) if (!others.some((one) => one.seat === crew[i].target.playerId)) {
      crew[i].removeTag()
      crew[i].root.dispose()
      crew.splice(i, 1)
    }
    for (const { seat: playerId, name = '', look, who } of others) {
      let a = crew.find((one) => one.target.playerId === playerId)
      if (!a) {
        a = createAvatar({ playerId, name, look, x: 0, z: 0, yaw: 0, moving: false, action: 'idle', music: null })
        a.removeTag = createNameTag(a.root, name, paint)
        a.applyLook(look ?? null)
        crew.push(a)
      }
      a.who = who
    }
  }
  /** A level the room has laid out: straight there, wherever one stands. Null brings one back to where one was. */
  /** The other world and one of its maps, from wherever one stands. False when `late`, or when the lobby is gone. */
  async function raiseLand(map: MapId, late = () => disposed || scene.isDisposed) {
    landAhead = map
    askOver()
    while (!over && !late()) {
      await new Promise((resolve) => { window.setTimeout(resolve, 60) })
      askOver()
    }
    const stands = !late() && await over!.raise(map, async () => scene.isDisposed ? null : 40)
    // The host may look at one level after the other: only the last one is kept.
    if (stands) over!.keepOnly(wantedMaps())
    return stands && !late()
  }
  async function layRoom(laid: HouseLaid | null, seat: string, link: HouseLink | null) {
    const nth = ++laying
    if (!laid) {
      // The room was only looked at, or left before it began: the level one plays alone stands as it was.
      if (!house.together()) return
      const over = overThere
      house.room(null)
      callCrew(null, '')
      if (over) {
        if (cameFrom) placePlayer(cameFrom)
        else {
          layLevel(houseLevel)
          placePlayer(house.guard!.me)
        }
        keepSide()
      }
      cameFrom = null
      layMap()
      dirty = true
      return
    }
    const { map } = levels[laid.level - 1], late = () => nth !== laying || disposed || scene.isDisposed
    if (!await raiseLand(map, late)) return
    const again = house.together() && overThere
    if (!house.together() && !overThere) cameFrom = { x: player.position.x, z: player.position.z }
    stopWalking()
    house.room(laid, seat, link)
    callCrew(laid, seat)
    placePlayer(house.guard!.me)
    if (!again) keepSide()
    layMap()
    sightClub()
    walkPose(0, false)
    detectLocation()
    frame()
    dirty = true
  }

  function getLocalPlayerPose(): ClubPose {
    const pose: ClubPose = { x: player.position.x, z: player.position.z, yaw: player.rotation.y, moving: localMoving,
      action: sipStartedAt === undefined ? 'idle' : 'sipJuice', sipSeq, look: localLook, land: onOtherSide(player.position.x) ? mapNow() : undefined }
    if (localGoku) pose.goku = {
      form: athlete.gokuState() === 'gold' ? 'gold' : 'base',
      transformSeq: gokuTransformSeq, kamehamehaSeq: gokuKamehamehaSeq,
    }
    return pose
  }
  const social={
    target:()=>remote&&Math.hypot(remote.x-player.position.x,remote.z-player.position.z)<2.1?'Friend':nearby()?.name.slice(9),
    pose:():Pose=>({x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.rotation.y,action:local.action,seq:local.seq,look:localLook}),
    perform(a:Gesture|null){
      const now=performance.now()
      if(a&&now-local.since<250&&local.seq)return
      // Pressed again in the air, a jump goes on to its end.
      if(a==='Jump'&&local.action===a)return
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
        createNameTag(root, 'Friend', paint)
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
  // Runs before the walking: true while a car or a tumble carries the visitor.
  function rideAlong() {
    if (!island || raceActive) return false
    const { visitor, drive } = island.safari
    // The car is gone from under them: the rest of the way is walked.
    if (rideTo && !visitor.car && !visitor.inAir) walkOn()
    if (!visitor.car && !visitor.inAir) return false
    const across = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const ahead = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'))
    drive.steer = across || moveX
    drive.gas = ahead || moveY
    if (rideTo && visitor.car) {
      if (Math.abs(drive.steer) + Math.abs(drive.gas) > 0.1) endTrip(false)
      else if (!drive.goal) {
        // Right up to somebody, or to where no car gets through, it goes on on foot; anywhere else the car just stands there.
        if (!drive.there) endTrip(false)
        else if (seeking || Math.hypot(rideTo.x - visitor.car.x, rideTo.z - visitor.car.z) > 9) { walkOn(); return false }
        else endTrip(true)
      }
    }
    walk.waypoints.length = 0
    marker.setEnabled(false)
    return true
  }

  // Milliseconds of the next frames for something built on the way there: a share of what a
  // frame takes on this device, so slow ones get there in time too, and more when it is urgent.
  const slices = (urgent: () => boolean) => async () => {
    const asked = performance.now()
    await new Promise((resolve) => { window.setTimeout(resolve, 12) })
    if (disposed || scene.isDisposed) return null
    return clamp((performance.now() - asked) * (urgent() ? 1.5 : 0.5), 6, 60)
  }
  // Gets the island ready long before anyone can run there: as soon as the city
  // stands, a few milliseconds in each frame, then its shaders and its models.
  function askIsland() {
    if (islandAsked || !walkway || disposed || scene.isDisposed) return
    islandAsked = true
    const { oceanMat } = walkway
    const pause = slices(() => player.position.x < -40)
    void import('./safariStage').then(async ({ raiseSafariStage }) => {
      const stage = await raiseSafariStage([scene, paint, oceanMat, architectureChanged], pause)
      if (!stage) return
      island = stage
      island.setLite(lite)
      island.setStill(reduceShipMotion)
      // No animal is drawn as blocks on the way to its model.
      island.awaitModels()
      dirty = true
      await stage.warm()
      const { dressSafari } = await import('./safariModels')
      if (await pause() !== null) await dressSafari(scene, stage)
    }).catch((error) => {
      // Whatever is there by then stays; without an island it is tried again.
      island?.awaitModels(false)
      if (!island) window.setTimeout(() => { islandAsked = false }, 5000)
      reportArchitectureError(error)
    })
  }

  // Runs after it: the island takes its own step, then puts the visitor where a
  // car or a tumble has taken them.
  function stepIsland(riding: boolean, now: number) {
    const { x } = player.position
    if (!open || !walkway || overThere) return
    if (x < -70) askIsland()
    if (!island) return
    const { safari } = island
    const { visitor } = safari
    // A run to a place picked on the map is not broken off by any animal.
    safari.run = !visitor.car && finishTrip !== undefined && walk.waypoints.length > 0
    if (!visitor.car && !visitor.inAir) {
      visitor.x = player.position.x
      visitor.y = player.position.y
      visitor.z = player.position.z
      visitor.yaw = player.rotation.y + Math.PI
    }
    if (island.step(player.position.x, player.position.y, player.position.z, camera.position, nightLevel, raceActive ? 0 : frameDt,
      camera.rotation.y, Math.tan(camera.fov / 2) * engine.getAspectRatio(camera))) dirty = true
    const sign = seeking && safariOpen() ? soughtSpot() : null
    island.setSign(sign, seeking?.kind ? 2.2 + animalKinds[seeking.kind].size * 1.4 : 3.2, seeking?.kind ? animalReach : pickReach, camera.position)
    if (sign) dirty = true
    const carried = visitor.car !== null || visitor.inAir
    if (carried || riding) {
      const seat = visitor.car ? 0.72 : 0
      player.position.x = visitor.x + (visitor.car ? Math.sin(visitor.yaw) * 0.35 : 0)
      player.position.y = visitor.y + seat
      player.position.z = visitor.z + (visitor.car ? Math.cos(visitor.yaw) * 0.35 : 0)
      player.rotation.y = heading = visitor.yaw + Math.PI
      if (visitor.car && now - turnedAt > 1400) {
        const turn = Math.atan2(Math.sin(player.rotation.y - cameraHeading), Math.cos(player.rotation.y - cameraHeading))
        // Swings round after the car, softly.
        cameraHeading += clamp(turn * (1 - Math.exp(-frameDt * 2.2)), -frameDt * 1.6, frameDt * 1.6)
      }
      walkPose(distance, false)
      detectLocation()
      walkUpdatedAt = now
      frame(now)
      dirty = true
    }
    haunted.setEnabled(!visitor.car || safariCars[visitor.car.id === 'parked' ? 'jeep' : visitor.car.id].open)
    haunted.rotation.x = -visitor.spin
    if (visitor.inAir) haunted.position.y = 0.6
    playerShadow.setEnabled(!visitor.car && !visitor.inAir)
    const share = clamp((-70 - player.position.x) / 60, 0, 1)
    walkway.followSky(camera.position.x, camera.position.z, share * share * (3 - 2 * share), island.on > 0.995)
  }
  const air = otherAir(scene, camera, lighting)
  let overThere = false
  let gateNear = false
  const portal = makePortal(scene, geometry, camera, player, (world) => {
    air.turn(world === 1)
    if (world) return air.light()
    gloomApplied = -1
    applyCemeteryGloom(0)
  })
  const mapOf = (level: number): MapId => (levels[level - 1] ?? levels[0]).map
  const waiting = (): MapId => houseFresh ? demoLevel.map : mapOf(houseLevel)
  /** Puts the map of the level that waits, or that is being held, beyond the gate. */
  function layMap() {
    const map = overThere && house.guard ? house.guard.level.map : waiting()
    useMap(map)
    sightClub()
    if (!over?.has(map)) return
    over.lay(map)
    over.keepOnly(wantedMaps())
    airNow()
    dirty = true
  }
  /** The air of the level beyond the gate: the last one of a map may have its own. */
  function airNow() {
    const level = overThere || house.guard?.level.id === houseLevel ? house.guard?.level : undefined
    air.of(level?.map ?? waiting(), !!(level ?? (houseFresh ? demoLevel : levels[houseLevel - 1]))?.free)
  }
  /** The maps that may be walked on next: the one that waits, the one after it, so that whoever holds the last level of one walks straight on, and the one a room gets ready. */
  const wantedMaps = (): MapId[] => [waiting(), mapOf(houseLevel), mapOf(houseLevel + 1), house.guard?.level.map ?? 1, ...landAhead === undefined ? [] : [landAhead]]
  let landAhead: MapId | undefined
  function askMaps() {
    if (!over) return
    for (const map of wantedMaps()) if (!over.has(map)) void over.raise(map, slices(() => true)).then((stands) => { if (stands) layMap() })
  }
  function askOver() {
    if (overAsked || !walkway || disposed || scene.isDisposed) return
    overAsked = true
    void import('./games/zombie-door/rendering/otherStage').then(async ({ raiseOtherStage }) => {
      const stage = await raiseOtherStage(scene, geometry, slices(() => true), waiting())
      if (!stage) return
      await stage.warm()
      stage.setHeld(houseHeld)
      over = stage
      layMap()
      portal.ready(!lite && !coarseInput)
      portal.ahead = 2
      askMaps()
    }).catch((error) => {
      window.setTimeout(() => { overAsked = false }, 5000)
      reportArchitectureError(error)
    })
  }
  /** After every step on foot: through the arch into the other world, or back. The gate holds until that world stands. */
  function crossOver(x: number, z: number) {
    const { position } = player, out = crossing({ x, z }, position)
    if (!out) return
    if (out.side === 'other' && !over?.has(waiting())) {
      position.x = x
      position.z = z
      return
    }
    // Running back to hold the gate is no way out of the lesson.
    if (out.side === 'city' && house.closed()) {
      position.x = x
      position.z = z
      stopWalking()
      house.bump()
      return
    }
    position.x = out.x
    position.z = out.z
    walk.waypoints.length = 0
    marker.setEnabled(false)
    // The eye comes through after the walker, so nothing about it jumps.
    portal.state.crossed = true
    keepSide()
  }
  /** Which world the walker stands in, however they got there. */
  function keepSide() {
    const there = onOtherSide(player.position.x)
    if (there === overThere) return
    overThere = there
    sightClub()
    if (there) {
      // Whoever sat in a car of the safari is seen again; it waits where it stood.
      haunted.setEnabled(true)
      haunted.position.y = haunted.rotation.x = 0
      playerShadow.setEnabled(true)
      if (!house.together() && !house.resume(houseLevel, houseMates(houseLevel))) layLevel(houseLevel, true)
      house.enter(player.position)
    } else {
      house.leave()
      layMap()
      streetTurn = 0
      athlete.swing(-1)
      haunted.rotation.x = 0
    }
    holdRacket()
    walkway?.followSky(camera.position.x, camera.position.z, 0, false)
    dirty = true
  }
  const archStep = { x: otherGate.x, y: 0, z: otherGate.z - 1 }
  /** After the camera has taken its place: which world is round the arch, and which shows in it. */
  function stepGate() {
    const near = nearGate(player.position)
    if (near && !gateNear) portal.ready(!lite && !coarseInput)
    gateNear = near
    if (!over) portal.state.crossed = false
    // The one that gets through is followed into the arch, which opens for it as it does for a walker.
    stepPortal(portal.state, camera.position, house.look.on === 2 ? archStep : player.position, frameDt)
    const { shown, wash, lag } = portal.state
    // Shut during the lesson, so nothing of the city shows in it until the crowd is followed through.
    if (!over || house.closed() && house.look.on !== 2) portal.state.open = 0
    over?.setEnabled(overThere || near || portal.ahead > 0)
    if (portal.ahead) dirty = true
    if (wash || lag) dirty = true
    if (air.on === (shown === 1)) return
    air.set(shown === 1)
    gloomApplied = -1
    dirty = true
  }
  function stepOver(now: number) {
    const { x, z } = player.position
    keepSide()
    if (approachesGate(player.position) || overThere) askOver()
    if (!over || !overThere) return
    over.show(house.guard, house.look)
    airNow()
    air.rise(house.look.on === 1 ? house.look.share : 0)
    over.setReduced(lite || reduceShipMotion)
    if (over.step(frameDt, now / 1000, camera.position, x, z)) dirty = true
    if (over.teach(house.sight(lampSpot), lampSpot, player, frameDt)) dirty = true
    // Knocked over backwards, until they get up there.
    const left = house.guard?.me.down ?? 0, lie = left ? Math.min(1, (downFor - left) * 4) : 0
    haunted.rotation.x = lie * Math.PI / 2
    haunted.position.y += lie * 0.16
  }
  let islandLit = false
  const islandSky = new Color3(0.85, 0.93, 1)
  const islandGround = new Color3(0.86, 0.76, 0.6)
  const islandSun = new Color3()
  // The light of the habitat instead of the city's evening, by as much as the
  // bridge has been crossed; at night only a shade of it.
  function applyIslandLight() {
    const on = island?.on ?? 0
    if (!on) {
      if (islandLit) {
        islandLit = false
        gloomApplied = -1
      }
      return
    }
    islandLit = true
    gloomApplied = 0
    const air = island!.airNow
    const day = on * (1 - nightLevel * 0.8)
    lighting.sun.intensity = sunBase * (1 + (air[9] * 0.8 - 1) * on)
    lighting.ambient.intensity = ambientBase * (1 + (air[10] * 1.32 - 1) * day)
    lighting.rim.intensity = rimBase * (1 - 0.55 * day)
    Color3.LerpToRef(sunBaseColor, islandSun.set(air[6], air[7], air[8]), day, lighting.sun.diffuse)
    Color3.LerpToRef(ambientBaseColor, islandSky, day, lighting.ambient.diffuse)
    Color3.LerpToRef(groundBaseColor, islandGround, day, lighting.ambient.groundColor)
    Color3.LerpToRef(rimBaseColor, islandSun, day, lighting.rim.diffuse)
  }
  // The other world is wide and there is no time to stroll: there one runs.
  const overRun = 2.2
  // Longer strides on the island, and a run when something is after the visitor.
  function pace() {
    if (onOtherSide(player.position.x)) return overRun * house.boost()
    const safariPace = island && onFoot(island.safari, player.position.x)
    if (safariPace) return safariPace / walkSpeed
    if (phoReturn || raceActive || introActive) return 1
    return resolveLobbyWalkPace(player.position, open, sprint, !finishTrip && !rideAlong() && hunted < 0 && dash <= 1)
  }

  const coarseInput = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  let lastExpression = -Infinity
  let idleSince = 0
  let lastVisualAt = 0
  let visualPending = false
  let lastWalking = false
  let lastConcert = false
  let lastActive = false
  let lastMoving = false
  let lastOutdoors = false
  let lastBefriending = false

  function stepVisual(now: number, visDt: number, walking: boolean, concert: boolean) {
    if ((!walker || localLook !== null) && (dirty || (!lite && now - lastExpression >= 40))) {
      lastExpression = now
      athlete.lobbyExpression(now * 0.001, walking, lite)
      dirty = true
    }
    if (open && !lite && (raceActive || player.position.z > wallZ)) dirty = walkway?.animateVisitors(now) || dirty
    if (concert) dirty = true
    if (open && walkway) dirty = walkway.animateFlight(now, player.position.x, player.position.z, reduceShipMotion) || dirty
    if (open && walkway) dirty = walkway.animateFestival(now, player.position.x, player.position.z, lite || reduceShipMotion) || dirty
    if (open && walkway && !neonRaceAtmosphere) {
      const ghosts = walkway.cemetery
      // The walker faces -z at rotation 0; the ghosts count from +z.
      ghosts.face(player.rotation.y + Math.PI)
      dirty = walkway.animateCemetery(now, player.position.x, player.position.z, lite || reduceShipMotion) || dirty
      const { x, y, roll, spin } = ghosts.visitor
      haunted.position.x = -x
      haunted.position.y = y
      haunted.rotation.y = spin
      haunted.rotation.z = roll
    }
    // Whatever stands between the camera and the walker turns see-through, or the place or gate a map's tour is at.
    const watching = house.look.on > 0
    const filming = walkway?.folk.movie.on === true
    const touring = house.look.on === 1 && house.look.beat > 1
    // Up to a little before it: the thing itself and the arch stay solid.
    if (touring) toured.set(house.look.atX, 0, house.look.atZ + (house.look.place < 0 ? 4 : 2.6))
    if (seeThrough.step(camera.position, touring ? toured : player.position, open && !raceActive && !introActive && !filming && (!watching || touring) && !portal.state.lag && portal.state.open < 0.5, visDt)) dirty = true
    // Animate blinking runway lights toward the Singles Court gate when inside the hall.
    if (inHall) {
      const pulseA = lite ? 0.9 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.006))
      const pulseB = lite ? 0.9 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.006 + Math.PI))
      runwayLime.scaleToRef(pulseA, runwayMatA.emissiveColor)
      runwayGold.scaleToRef(pulseB, runwayMatB.emissiveColor)
      if (!lite) dirty = true
    }
    if (effects.waving && !lite && player.position.z > wallZ) dirty = true
    // Exterior neon: the track's rails keep flowing while the circuit is in
    // view from the city, so walking frames redraw around it.
    if (open && !lite && !raceActive && player.position.z > wallZ && walkway?.stepCityNeon(now)) dirty = true
    if (walkway && (dirty || (onDeckNow && !reduceShipMotion))) {
      rockMooredShip(walkway.shipRotation, now, reduceShipMotion)
      if (onDeckNow && !reduceShipMotion) dirty = true
    }
    walkway?.setReflectionThrottle?.(lastOutdoors && !lastMoving && !lastActive ? 2 : 1)
  }

  function step(elapsed: number, now: number, mobile: boolean) {
    let walking = false
    frameDt = Math.min(elapsed, 0.1)
    const casting = athlete.gokuCasting()
    const horizontal = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) -
      Number(keys.has('KeyS') || keys.has('ArrowDown'))
    const keyboard = horizontal !== 0 || forward !== 0
    const stick = !keyboard && (moveX !== 0 || moveY !== 0)
    stepHouse()
    stepStrike(now)
    const watching = house.look.on > 0
    const direct = (keyboard || stick) && !house.down() && !casting && !watching
    if (direct) streetTurn = 0
    const riding = rideAlong()
    stepSought(now)
    onRide = riding
    athlete.setHarrySuppressed(riding || raceActive)
    const filming = walkway?.folk.movie.on === true
    const movingAtStart = walk.waypoints.length > 0
    let raceFx = false
    if (open && walkway && !raceActive) walkway.updateCityZones(player.position.x, player.position.z)
    if (open && walkway && walkway.folk.step(frameDt, player.position.x, player.position.z)) dirty = true
    if (open && walkway && !raceActive && walkway.park.step(frameDt, player.position.x, player.position.z, player.rotation.y)) dirty = true
    // Nor does the player stand in the way of a tour or of the crowd; they are back as the view comes home.
    const unseen = filming || raceActive || ((house.look.on >= 1 && house.look.on <= 3) && house.look.share === 1)
    if (player.isEnabled(false) === unseen) player.setEnabled(!unseen)
    if (filming || watching) frame(now)
    else if (!riding && !raceActive && !casting && (direct || walk.waypoints.length > 0)) {
      if (direct) { dash = 1; hunted = -1 } else if (hunted >= 0) chase(now)
      let traveled: number
      const { x: fromX, z: fromZ } = player.position
      if (direct) {
        endTrip()
        fishingRoute = false
        walk.waypoints.length = 0
        const move = joystickWorldMove(keyboard ? horizontal : moveX, keyboard ? forward : moveY, cameraHeading)
        const step = frameDt * walkSpeed * pace() * move.speed
        const { x, z } = player.position
        let next = phoReturn ? constrainLobbyWalk({ x: x + move.dx * step, z: z + move.dz * step }, open, true) : walkStep(player.position, x + move.dx * step, z + move.dz * step, open)
        if (step > 0.0001 && Math.hypot(next.x - x, next.z - z) < step * 0.15) {
          const slideX = phoReturn ? constrainLobbyWalk({ x: x + move.dx * step, z }, open, true) : walkStep(player.position, x + move.dx * step, z, open)
          const slideZ = phoReturn ? constrainLobbyWalk({ x, z: z + move.dz * step }, open, true) : walkStep(player.position, x, z + move.dz * step, open)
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
        const advance = advanceWalkRoute(player.position, walk, Math.max(0, (now - walkUpdatedAt) / 1000), open, Math.max(finishTrip ? 4 : 1, pace(), dash))
        traveled = advance.distance
        heading = advance.heading ?? heading
      }
      crossOver(fromX, fromZ)
      player.position.y = walkSurfaceY(player.position.x, player.position.z)
      walkUpdatedAt = now
      distance += traveled
      const moving = walk.waypoints.length > 0
      if (!moving) marker.setEnabled(false)
      const turn = Math.atan2(Math.sin(heading - player.rotation.y), Math.cos(heading - player.rotation.y))
      if (facing === null) player.rotation.y += clamp(turn, -frameDt * 11, frameDt * 11)
      if (followTrip) {
        turnRate = tripTurnRate(cameraHeading, player.rotation.y, turnRate, frameDt)
        cameraHeading += turnRate * frameDt
      }
      walking = traveled > 0.001 && (direct || moving)
      if (walking) noteWalking(now)
      walkPose(distance, walking)
      detectLocation()
      frame()
      if (!moving && finishTrip) endTrip(fishingRoute ? nearFishingSpot(player.position) : raceRoute ? atWheelchairRace : finishPoint ? Math.hypot(player.position.x - finishPoint.x, player.position.z - finishPoint.z) <= 1.2 : onDeckNow)
    } else if (!riding && (!settled || raceActive)) {
      if (raceActive) {
        syncRaceKeys()
        // Advance the race before frame() places the cockpit camera, so
        // camera and chair share one pose per frame (no one-frame lag).
        walkway?.stepRaceFrame()
      }
      frame(now)
    } else {
      // Confetti keeps falling behind the result sheet after the race loop ends.
      raceFx = walkway?.stepRaceFxIdle() === true
      if (raceFx) dirty = true
      if (dirty && phoCelebrationMs === undefined) walkPose(distance, false)
    }
    // Lite quality keeps the concert stage show, its light beams and its
    // fireworks; only the reduced-motion setting calms the show down.
    const concert = open && walkway?.animateConcert(now, player.position.x, player.position.z, reduceShipMotion) === true
    stepIsland(riding, now)
    walkway?.setRaceSkyHidden(raceActive && neonRaceAtmosphere !== null && camera.position.y < SEA_Y)
    // The walker stands still while the close view eases in, so nothing else asks for a frame.
    if (open) {
      stepOver(now)
      stepGate()
    }
    applyIslandLight()
    if (air.on) air.light()
    else if (!islandLit) applyCemeteryGloom(open ? cemeteryGloom(player.position.x, player.position.z) : 0)
    const befriending = friendFx !== null && playBefriend(friendFx, frameDt)
    if (befriending) dirty = true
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
    localMoving = walking
    if (athlete.goku()?.active || athlete.harry()?.active) {
      holdRacket()
      walkPose(distance, walking)
      dirty = true
    }
    if (stepClubAvatars(club, frameDt, now)) dirty = true
    if (crew.length && overThere && house.guard) {
      stepCrew(crew, house.guard)
      // The film at the gate belongs to the zombies alone.
      if (house.look.on === 2) for (const { root } of crew) root.setEnabled(false)
      if (stepClubAvatars(crew, frameDt, now)) dirty = true
    }
    if (phoCelebrationMs !== undefined) {
      posePhoPlayerCelebration(pivot, athlete, phoYaw + Math.PI - player.rotation.y, phoCelebrationMs, reduceShipMotion)
    } else if(animate(local,now,walking,null,frameDt))dirty=true
    if(peer&&remote){animate(peer,now,false,remote,frameDt);dirty=true}
    if(neighbor){if(!reactNpc(neighbor,reaction,(now-reacted)/1000))neighbor=undefined;dirty=true}
    const outdoors = open && player.position.z > wallZ && !inHall && !inCircus && !onDeckNow &&
      !phoReturn && !overThere && !onSafari(player.position.x, player.position.z)
    const moving = direct || movingAtStart || walk.waypoints.length > 0
    const active = riding || watching || filming || introActive || (!moving && !settled) ||
      gateNear || portal.state.open > 0 || portal.state.wash > 0 || portal.state.lag ||
      raceFx || concertNeedsFullRate(concert, player.position.x, player.position.z) ||
      casting || athlete.gokuState() === 'transforming' || !!local.action || struckAt !== null ||
      !!neighbor || befriending || sipStartedAt !== undefined
    lastWalking = walking
    lastConcert = concert
    lastActive = active
    lastMoving = moving
    lastOutdoors = outdoors
    lastBefriending = befriending
    visualPending = (open && walkway !== undefined && !lite && player.position.z > wallZ) || concert || inHall || (onDeckNow && !reduceShipMotion)
    if (moving || active || !outdoors || wakeDraw || idleSince === 0) idleSince = now
    return lobbyRenderFps(mobile, raceActive, outdoors, active, moving, now - idleSince)
  }

  function render(elapsed: number, now: number, mobile: boolean, force = false) {
    const stepStarted = frameDiagnostics ? performance.now() : 0
    const fps = step(elapsed, now, mobile)
    if (frameDiagnostics) frameDiagnostics.recordStep(performance.now() - stepStarted)
    const changed = dirty
    pendingDraw ||= changed || force || wakeDraw || visualPending
    dirty = false
    if (!pendingDraw) return false
    if (!drawDue(pacing, now, fps, force || wakeDraw)) {
      if (changed) scene.animate()
      return false
    }
    const visDt = lastVisualAt > 0 ? Math.min(0.25, Math.max(0.001, (now - lastVisualAt) / 1000)) : frameDt
    lastVisualAt = now
    stepVisual(now, visDt, lastWalking, lastConcert)
    dirty = false
    void lastBefriending
    pendingDraw = false
    wakeDraw = false
    const drawStarted = frameDiagnostics || (raceDiagnostics && raceActive) ? performance.now() : 0
    if (phoReturn) renderLobbyScene()
    else {
      portal.fit()
      if (neonRaceAtmosphere) scene.render()
      else drawPortal(portal)
      requestVisibleArchitecture()
    }
    noteDrawnFrame()
    if (frameDiagnostics) frameDiagnostics.recordRender(performance.now() - drawStarted)
    frameDiagnostics?.draw(raceActive ? 'race' : 'lobby')
    if (raceDiagnostics && raceActive) raceDiagnostics.record('draw', performance.now(), { durationMs: performance.now() - drawStarted, targetFps: fps, hidden: document.hidden })
    return true
  }

  function clearKeys() {
    if (raceActive) {
      padDrift = false
      keys.delete('Space')
      keys.delete('ShiftLeft')
      keys.delete('ShiftRight')
      walkway?.resetDrift?.()
    }
    if (keys.size === 0 && moveX === 0 && moveY === 0) {
      if (raceActive) syncRaceKeys()
      return
    }
    keys.clear()
    moveX = 0
    moveY = 0
    dirty = true
    syncRaceKeys()
  }

  function stopWalking() {
    dash = 1
    hunted = -1
    localMoving = false
    if (rideTo && island) Object.assign(island.safari.drive, { goal: false, auto: false, there: true })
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
    // A trip picked over there starts back at the gate.
    if (onOtherSide(player.position.x) && !onOtherSide(target.x)) {
      const facing = player.rotation.y
      placePlayer(gateArrival)
      player.rotation.y = heading = facing
      keepSide()
    }
    // Loaded on the way, so that it shows in the arch as soon as one gets there.
    if (target.x === gateArrival.x && target.z === gateArrival.z) askOver()
    // On foot along the streets, just as the map shows it.
    if (seeking && onSafari(target.x, target.z)) target = soughtSpot() ?? target
    move(target.x, target.z, island?.safari.visitor.car ? undefined : tripRoute(player.position, target, open))
    if (island?.safari.visitor.car && onSafari(target.x, target.z)) {
      // By car there: it stops by itself, and the trip is over then.
      rideTo = { x: target.x, z: target.z }
      finishTrip = finish
      return
    }
    if (!walk.waypoints.length) return finish(false)
    fishingRoute = target === fishingSpot
    raceRoute = target === cityStops.race
    finishPoint = fishingRoute || raceRoute || target === shipEntry ? undefined : walk.waypoints[walk.waypoints.length - 1]
    followTrip = true
    finishTrip = (arrived) => {
      if (arrived && target.x === cemeteryBridgeFoot.x && target.z === cemeteryBridgeFoot.z) {
        // The route ends on the city bank. Face across the bridge for the next step on foot.
        heading = Math.atan2(player.position.x - cemeteryGateIn.x, player.position.z - cemeteryGateIn.z)
        player.rotation.y = cameraHeading = heading
        look = 0
        frame()
        dirty = true
      }
      finish(arrived)
    }
  }

  function setLite(on: boolean) {
    lite = on
    walkway?.setLite(on)
    island?.setLite(on)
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
    localGoku = appearance.character === 'goku'
    house.setHero(heroOf(localLook))
    athlete.setAppearance(appearance)
    backMount.position.z = appearance.backpack ? .52 : .32
    holdRacket(appearance.character === 'goku', appearance.character === 'harry')
    showWalker()
    dirty = true
  }

  function setGripColor(hex?: string) {
    gripColor = hex
    athlete.setGripColor(hex)
    recolorStoredRacket?.(hex)
    walker?.setGripColor?.(hex)
    dirty = true
  }

  // Neon Circuit (phase 3): each Festival Cup variant keeps the shared neon
  // material set but its own sky, fog and ambient tint from NEON_ATMOSPHERES.
  // setAtmosphere() restores the plaza palette when the race ends.
  function applyNeonAtmosphere(variant: RaceStartOptions['neonVariant']) {
    const key = variant ?? 'lanternNight'
    const atm = neonAtmosphereFor('lanternNight')
    scene.clearColor = new Color4().fromHexString(atm.skyMid + 'FF')
    scene.fogColor = Color3.FromHexString(atm.fog)
    lighting.ambient.diffuse = Color3.FromHexString(atm.ambient)
    lighting.ambient.groundColor = Color3.FromHexString(atm.fog)
    lighting.ambient.intensity = atm.ambientIntensity
    walkway?.setNeonSky(key)
    dirty = true
  }
  function setAtmosphere(night: number) {
    // A Neon Circuit race swaps the sky dome for its variant's painted sky and
    // keeps it until the race ends; anything that nudges the atmosphere mid-race
    // (a quality step, a late architecture module) re-applies the race palette.
    const race = neonRaceAtmosphere
    nightLevel = race ? neonNightLevelFor(race) : Math.max(0, Math.min(1, night))
    lighting.setAtmosphere(nightLevel)
    if (race) lighting.sun.intensity *= neonAtmosphereFor('lanternNight').citySunGain
    // Outside a race the sunset dome is always the sky.
    if (!race) walkway?.setNeonSky(null)
    if (race) applyNeonAtmosphere(race)
    sunBase = lighting.sun.intensity
    ambientBase = lighting.ambient.intensity
    rimBase = lighting.rim.intensity
    sunBaseColor.copyFrom(lighting.sun.diffuse)
    ambientBaseColor.copyFrom(lighting.ambient.diffuse)
    groundBaseColor.copyFrom(lighting.ambient.groundColor)
    rimBaseColor.copyFrom(lighting.rim.diffuse)
    gloomApplied = -1
    // If the plot is under its dusk right now, tint the new fog, not the old.
    walkway?.rebaseCemeteryFog()
    island?.rebase()
    air.rebase()
    architecture.setFloodlightGlow(nightLevel)
    applyFloodlightNight?.(scene, nightLevel)
    setFloodlightBeams(nightLevel, effects.bloom && !lite)
    walkway?.setLanternGlow(nightLevel)
    dirty = true
  }

  // The cemetery pulls the daylight down into a cold overcast as the visitor
  // crosses the bridge (see cemeteryGloom); everywhere else the stored
  // atmosphere comes back untouched, colours included.
  const gloomSun = new Color3(0.62, 0.71, 0.78)
  const gloomAmbient = new Color3(0.55, 0.65, 0.73)
  const gloomGround = new Color3(0.11, 0.16, 0.21)
  const gloomRim = new Color3(0.5, 0.69, 0.82)
  function applyCemeteryGloom(gloom: number) {
    if (Math.abs(gloom - gloomApplied) < 0.005) return
    gloomApplied = gloom
    const g = Math.max(0, Math.min(1, gloom))
    lighting.sun.intensity = sunBase * (1 - 0.48 * g)
    lighting.ambient.intensity = ambientBase * (1 - 0.46 * g)
    lighting.rim.intensity = rimBase * (1 - 0.32 * g)
    Color3.LerpToRef(sunBaseColor, gloomSun, g * 0.8, lighting.sun.diffuse)
    Color3.LerpToRef(ambientBaseColor, gloomAmbient, g * 0.75, lighting.ambient.diffuse)
    Color3.LerpToRef(groundBaseColor, gloomGround, g * 0.8, lighting.ambient.groundColor)
    Color3.LerpToRef(rimBaseColor, gloomRim, g * 0.8, lighting.rim.diffuse)
  }

  // Off to a match from the island: its dusk stays behind.
  function liftCemetery() {
    applyCemeteryGloom(0)
    walkway?.liftCemetery()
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

  let friendFx: BefriendFx | null = null
  function befriend(kind: Befriending, x: number, y: number, z: number) {
    friendFx ??= makeBefriendFx(geometry, player)
    // The cemetery's ground is the city's.
    befriendAt(friendFx, kind, x, y || walkSurfaceY(x, z), z)
    dirty = true
  }

  function dispose() {
    disposed = true
    cancelDecorationLoad?.()
    cancelDecorationLoad = undefined
    candidates.data.length = candidates.length = 0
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
  }).then(() => walkwayReady).then(() => {
    if (disposed) return
    // Resolve on the first drawn lobby frame instead of a final
    // scene.whenReadyAsync(): the walkway await above already gated the
    // drawable lobby, so in-flight decoration and prop models never hold the
    // loading screen. Draw once more now that the walker is in place.
    dirty = true
    frame()
  })

  // TEMP-CAM-HOOK (remove before commit): jump the walking camera for captures.
  if (import.meta.env.DEV) {
    const debug = globalThis as typeof globalThis & { __lobbyCam?: unknown }
    const hook = {
      scene,
      folk: () => walkway?.folk,
      park: () => walkway?.park,
      house: () => house,
      go(x: number, z: number, yaw: number, zoomTo = zoom, pitch = look) {
        introSkipped = true
        followTrip = false
        placePlayer({ x, z })
        heading = cameraHeading = yaw
        player.rotation.y = yaw
        zoom = zoomTo
        look = pitch
        snap = true
        walkPose(0, false)
        dirty = true
        frame()
      },
    }
    debug.__lobbyCam = hook
    scene.onDisposeObservable.addOnce(() => {
      if (debug.__lobbyCam === hook) delete debug.__lobbyCam
    })
  }

  return { strike, seekFriend, enterPhoShift, leavePhoShift, showPhoShift, befriend, social, arrive, pickRemotePlayer, syncRemotePlayers, getLocalPlayerPose, setLocalAction, getPlayerPositions, setLocalMusic,
    // Position on the walk map; the Menu's city map measures distances from it.
    getPlayerPosition: (): Point => ({ x: player.position.x, z: player.position.z }),
    getCameraHeading: (): number => cameraHeading,
    getRadarPose: () => ({ x: player.position.x, z: player.position.z, yaw: player.rotation.y, cameraYaw: cameraHeading }),
    getWalkWaypoints: (): readonly Point[] => walk.waypoints,
    walkToShip: travelTo.bind(null, shipEntry), walkToFishing: travelTo.bind(null, fishingSpot), walkToRace: travelTo.bind(null, cityStops.race),
    // Auto-walk to any map point; finish(true) once the player is within a step of it.
    walkToStop: (x: number, z: number, finish: (arrived: boolean) => void) => travelTo({ x, z }, finish),
    // Auto-walk to a map place; false when no route exists.
    walkToCity(x: number, z: number, foe?: number) {
      move(x, z)
      dash = mapDash
      hunted = foe ?? -1
      huntedAt = performance.now()
      return walk.waypoints.length > 0
    },
    setShipMotion(value: boolean) {
    reduceShipMotion = value
    island?.setStill(value)
    dirty = true
  }, ready, warm, reset, frame, tap, render, rotate,
    zoomCamera, resetCamera, setKey, setMove, clearKeys, stopWalking, setSprint(value: boolean) { sprint = value; wakeDraw = true; dirty = true }, leaveSafari, leaveCircus, skipIntro, setLite, setEffects, setRaceQuality, setGripColor, setAppearance, setAtmosphere, liftCemetery, setBestStreak, sipJuice,
    setGokuForm(form: 'base' | 'gold') { athlete.setGokuForm(form) },
    setGokuReduced(reduced: boolean) { athlete.setGokuReduced(reduced) },
    startGokuTransform(now: number) {
      const started = athlete.startGokuTransform(now)
      if (started) gokuTransformSeq++
      dirty = true
      return started
    },
    startGokuKamehameha(now: number) {
      if (overThere && house.guard?.me.hero.beam) {
        if (!house.strike()) return false
        castInFight()
        return true
      }
      const towards = overThere ? null : towardsNearest(GOKU_KAME_START_OFFSET + GOKU_KAME_MAX_METERS, true)
      const clip = kamehamehaClipAt(player.position.x, player.position.z, towards ?? player.rotation.y)
      const started = athlete.startGokuKamehameha(now, clip.stopMeters, clip.hitObstacle)
      if (started) {
        facing = towards
        facingUntil = performance.now() + 300
        gokuKamehamehaSeq++
        beamAt = performance.now() + GOKU_KAME_CHARGE_END * 1000
        beamBlows = 0
        beamFar = GOKU_KAME_START_OFFSET + clip.stopMeters
      }
      dirty = true
      return started
    },
    gokuCasting: () => athlete.gokuCasting(),
    gokuAvailable: () => athlete.goku()?.active === true,
    cancelGokuKamehameha: () => athlete.cancelGokuKamehameha(),
    goku: () => athlete.goku(),
    gokuState: () => athlete.gokuState(),
    harryState: () => ({
      available: athlete.harry()?.active === true && !raceActive && !onRide && !overThere,
      aiming: athlete.harryAiming(),
      busy: athlete.harryBusy(),
      flash: athlete.harryFlash(),
    }),
    harryAction(action: import('./harryActions').HarryAction, now: number) {
      if (!athlete.harry()?.active || raceActive || onRide || overThere) return false
      const started = athlete.harryAction(action, now)
      if (started) dirty = true
      return started
    },
    setHarrySuppressed: (on: boolean) => athlete.setHarrySuppressed(on),
    setHarryFinish: (finish: import('./characterAppearance').HarryFinish) => athlete.setHarryFinish(finish),
    setHarryReduced: (reduced: boolean) => athlete.setHarryReduced(reduced),
    cancelHarryActions: () => athlete.cancelHarryActions(),
    setConcertShowMode(mode: 'show' | 'idle') {
      concertShowMode = mode
      walkway?.setConcertShowMode(mode)
      dirty = true
    },
    async startWheelchairRace(opts?: RaceStartOptions): Promise<RaceResult> {
      await walkwayReady
      // The walkway failed to build: report the race as aborted so the HUD
      // never pays a placement prize or records a 0-second best time.
      if (!walkway || opts?.online?.active === false) return { seconds: 0, place: 1, total: 6, aborted: true }
      const prevNight = nightLevel
      // Neon Circuit (phase 3): every race runs the shared neon material set
      // under its variant atmosphere; `?neon=off` races keep the old night rule.
      const neonOn = opts?.neon !== false
      const neonVariant = opts?.neonVariant ?? 'lanternNight'
      const previousCameraLayers = camera.layerMask
      if (neonOn) {
        neonRaceAtmosphere = neonVariant
        camera.layerMask = previousCameraLayers | neonRaceViewLayer
        setAtmosphere(neonNightLevelFor(neonVariant))
      } else if (opts?.nightLighting) setAtmosphere(1)
      raceFrameReady = false
      raceBlendAt = undefined
      raceStartClock = performance.now()
      raceActive = true
      try {
        return await walkway.startRace(opts)
      } finally {
        raceActive = false
        padSteer = 0
        padThrottle = 0
        padBrake = 0
        padDrift = false
        padBoost = false
        padRearView = false
        walkway?.resetDrift?.()
        raceCamInit = false
        raceFovKick = 0
        raceCamLag = 0
        raceCamLean = 0
        raceShakeRemaining = 0
        raceShakeAmp = 0
        raceLastBoostSeq = 0
        raceLastPadSeq = 0
        neonRaceAtmosphere = null
        walkway.setRaceSkyHidden(false)
        if (neonOn) camera.layerMask = previousCameraLayers
        if (neonOn || opts?.nightLighting) setAtmosphere(prevNight)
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
      noteDrawnFrame()
      frameDiagnostics?.draw(raceActive ? 'race' : 'lobby')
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
    setRaceThrottle(value: number) {
      padThrottle = Math.max(0, Math.min(1, value))
      syncRaceKeys()
    },
    setRaceBrake(value: number) {
      padBrake = Math.max(0, Math.min(1, value))
      syncRaceKeys()
    },
    setRaceDrift(down: boolean) {
      padDrift = down
      syncRaceKeys()
    },
    resetRaceDrift() {
      padDrift = false
      keys.delete('Space')
      keys.delete('ShiftLeft')
      keys.delete('ShiftRight')
      walkway?.resetDrift?.()
      syncRaceKeys()
    },
    setRaceBoost(down: boolean) {
      padBoost = down
      syncRaceKeys()
    },
    setRaceCoinListener(fn: ((n: number) => void) | undefined) {
      walkway?.setCoinListener(fn)
    },
    cemetery: () => walkway?.cemetery,
    setFriends(save: FriendsSave) {
      friendsNow = save
      house.setBook(save.open)
      walkway?.park.setFriends(save)
      doorPots = parkPlantIds.filter((id) => heartsOf(save, plantFriend(id)))
      walkway?.gateThings.setPots(doorPots)
      dirty = true
    },
    /** Who is a zombie now, after a lost level. */
    setBitten(ids: readonly string[]) {
      bittenIds = ids
      if (!walkway?.folk.movie.on) walkway?.folk.show(ids)
      dirty = true
    },
    /** The flood: `done` runs when the film is over. */
    playFlood(ids: readonly string[], done: () => void, still: readonly string[] = []) {
      bittenIds = [...still, ...ids]
      if (!walkway) return done()
      const back = () => {
        dirty = snap = true
        done()
      }
      walkway.folk.play(ids, back, still)
      dirty = true
    },
    skipFlood() {
      walkway?.folk.skip()
      // Back behind the player at once, who may well stand still.
      snap = true
      dirty = true
      frame()
    },
    throwFruit() { return walkway?.folk.throwFruit() ?? false },
    throwAt,
    actPark() { walkway?.park.act() },
    setDoorLit(on: boolean) {
      doorLit = on
      walkway?.gate.setLit(on)
      dirty = true
    },
    /** Which level waits in the other world, and how many are held. */
    setHouse(level: number, held: number, fresh = false) {
      houseFresh = fresh
      houseLevel = level
      houseHeld = held
      over?.setHeld(held)
      askMaps()
      layMap()
      dirty = true
    },
    /** Lost: back in the city, in front of the gate. */
    leaveHouse() {
      if (!onOtherSide(player.position.x)) return
      placePlayer(gateArrival)
      keepSide()
      walkPose(0, false)
      detectLocation()
      frame()
      dirty = true
    },
    /** To try a level again: straight to the great gate. */
    enterHouse(level: number) {
      askOver()
      if (!over?.has(mapOf(level))) return false
      houseFresh = false
      houseLevel = level
      layMap()
      placePlayer(gateStart)
      keepSide()
      walkPose(0, false)
      detectLocation()
      frame()
      return dirty = true
    },
    /** Lays this level out now, for the visitor who is over there. */
    startLevel(level: number) {
      const map = mapOf(level), lay = () => {
        layLevel(level)
        dirty = true
      }
      if (!over || over.has(map)) return lay()
      // Asked for before its map stands: all at once now, a moment's wait.
      void over.raise(map, async () => scene.isDisposed ? null : 40).then((stands) => { if (stands && overThere) lay() })
    },
    guardDo(): GuardAct | null {
      if (house.guard?.me.hero.beam && athlete.gokuState() === 'transforming') return null
      const did = house.act(), me = house.guard?.me
      if (did === 'swing' && me?.hero.beam && me.swing === 0) castInFight()
      if (did === 'swing' && me?.hero.gun && me.swing === 0) shootInFight()
      return did
    },
    /** The small button of a skin that has a second skill: one bullet. */
    guardShoot() { if (house.shoot()) shootInFight() },
    guardPick: (id: FighterId) => house.pick(id),
    guardUse: () => house.use(),
    guardPull: () => house.pull(),
    guardDrop: () => house.drop(),
    guardStart: () => house.begin(),
    /** Shows whoever is new to a map the way they come and the gate to hold. */
    guardWelcome: () => house.welcome(),
    guardDemo: layDemo,
    guardNext: () => house.next(),
    /** From the lesson to the level that waits. */
    guardReal() {
      houseFresh = false
      const map = mapOf(houseLevel), lay = () => {
        layLevel(houseLevel)
        dirty = true
        frame()
      }
      if (!over || over.has(map)) return lay()
      void over.raise(map, async () => scene.isDisposed ? null : 40).then((stands) => { if (stands && overThere) lay() })
    },
    guardSkip() {
      house.skip()
      // The view comes home at once, not with the next step.
      dirty = true
      frame()
    },
    layRoom,
    /** Raised ahead, while one waits in a room for the others. */
    prepareRoom(level: number) { void raiseLand(mapOf(level)) },
    hearRoom: house.hear,
    nextInRoom: house.onward,
    houseSpots: () => house.spots(),
    setHousePaused: (on: boolean) => house.setPaused(on),
    safari: () => island?.safari,
    setRaceAudioListener(fn: ((event: RaceSound, param?: number) => void) | undefined, rollFn?: (speed: number, active: boolean, finalStretch: boolean) => void) {
      raceAudioFn = fn
      raceRollFn = rollFn
      walkway?.setRaceAudioListener(fn, rollFn)
    },
    raceHud() {
      return walkway?.raceHud() ?? null
    }, dispose }
}
