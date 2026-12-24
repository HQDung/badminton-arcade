import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { bounceHeight, flagWind, frameMotion, netWave, readyDip, recoil } from './courtMotion.hot'
import { OceanSunGlint } from './oceanSunGlint'
import { flightSpin, stepSea } from './flight.hot'
import { contactShadow } from './courtFinish'
import { makeMooredShip, shipWaterline } from './mooredShip'
import { rockMooredShip } from './mooredShip.hot'
import { waitForScene } from './lobbyReady'
import { makeOceanRippleTexture } from './sunsetSky'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { makeCourtArchitecture, makeCourtSurface } from './courtArchitecture'
import { courtCloudOffset, nightTargetForStreak, stepCourtBreeze, stepNightFactor } from './atmosphere.hot'
import { returnAccent, cameraNudgeAt, cameraNudgeMs, freezeRemaining, hitStopMs, nearMissFreezeMs, nearMissFreezeRemaining, opponentTelegraph, rallyMusicLevel, shouldTriggerRecordFireworks } from './feel'
import { makeVoxelParticles } from './voxelParticles'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { SpotLight } from '@babylonjs/core/Lights/spotLight'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeBlockRival, type BlockMount, type RivalPartMount } from './blockPeople'
import { makeAthlete } from './athlete'
import type { GhostSound } from './cemeteryGhosts'
import type { CemeteryStage } from './cemeteryStage'
import type { Safari, SafariSound } from './safariSim'
import type { Appearance } from './characterAppearance'
import type { ContactPose } from './athlete'
import type { FilmSetSound } from './games/phim-truong/sound'
import type { AudioTimbre, FishingSound } from './games/sunset-catch'
import { makeCourtAudio, type StingerSound } from './audio'
import type { CityRaceHudState, RaceResult, RaceStartOptions } from './city'
import type { ChairPartId } from './raceModes'
import { makeCourtClock } from './courtClock'
import { color, makeGeometry, vector } from './geometry'
import { makeGiantShuttle } from './giantShuttle'
import { drawGiantShuttle } from './giantShuttle.hot'
import { makeStadiumLighting } from './gym'
import { makeVenue } from './venue'
import { makeLobby } from './lobby'
import { createConcertAudio } from './concertAudio'
import { concertStageAnchor } from './concertLayout'
import { shipEntry, startInside, startOutside } from './walkmap'
import { timingWindowFor } from './game'
import type { Shot, Side } from './game'
import { recoverBy } from './stroke'
import { makeGovernor, shaderFx } from './perf'
import { autoDepthTarget, clampReceiver, cornerX, guidedReceive, hasFireSmashCue, incomingContact, inRacketReach, isAtReceiver, isGiantShuttle, makeRallyMatch, openCornerLesson, openingServe, opponentRecovery, predictionFloorPoint, rallyCue, rallyLiftAt, rallyShuttle, releaseAt, receiverPosition, receiveSpacing, receiveX, returnLaunchAt, returnProgress, serveWalkProgress, splitStepTarget, swingRecoveryMs } from './rally'
import type { MatchReview, MissAttempt, Opponent, RallyReturn, RallyState, Swing } from './rally'
import type { RacketPose } from './racketOpponent'
import { makeShuttleFire } from './shuttleFire'
import { anchors as shuttleAnchors, corkAxis as shuttleCorkAxis, sceneScale as shuttleScale } from './assets/court/shuttle.json'
import type { NextShot, PlayerRole, ServerMessage } from './multiplayer/protocol'
import { PVP_CONTACT_Y, PVP_NEAR_Z, pvpShuttlePoint, pvpTimingCue, viewCornerX } from './multiplayer/pvpScene'

export type TimingCue = 'closed' | 'open' | 'precise'
export type ReceiverGuide = { inPosition: boolean; adjustX?: boolean; showCorner?: boolean; positionLesson?: 'move' | 'confirm' }

const pvpRivalZ = -5.45

export type PvpCourtView = {
  localRole: PlayerRole
  opponentPresent: boolean
  currentShot: NextShot | null
  lastResult: Extract<ServerMessage, { type: 'shot_result' }> | null
  ended: boolean
  streak: number
  getServerNow: () => number
}

type Callbacks = {
  onRally: (state: RallyState) => void
  onFinish: (review: MatchReview) => void
  onTimingWindow: (cue: TimingCue) => void
  onSwingMiss: (reason?: MissAttempt['reason']) => void
  onGuide: (guide: ReceiverGuide) => void
  onHall: (inside: boolean) => void
  onDeck: (on: boolean) => void
  onFishingSpot: (near: boolean) => void
  onStringCounter: (near: boolean) => void
  onJuiceCounter: (near: boolean) => void
  onNursingHome: (near: boolean) => void
  onWheelchairRace: (near: boolean) => void
  onGateApproach: (near: boolean) => void
  onCityStop?: (stop: import('./walkmap').CityStop | null) => void
  onEntered: () => void
  onPaused: (paused: boolean) => void
}

export type GameController = {
  ready: Promise<void>
  start: (opponent: Opponent, enter: boolean, teachMovement: boolean, quickPlaySeed?: number) => void
  startPvp: (view: PvpCourtView) => void
  updatePvp: (view: PvpCourtView) => void
  previewPvpSwing: (shotId: number, side: Side) => void
  stopPvp: () => void
  unlockAudio: () => void
  returnToHall: (spot?: 'inside' | 'outside') => void
  setGripColor: (hex?: string) => void
  setAppearance: (appearance: Appearance) => void
  setStudioOpen: (open: boolean) => void
  setBestStreak: (value: number) => void
  sipJuice: () => void
  walkToShip: (finish: (arrived: boolean) => void) => void
  walkToCity: (x: number, z: number) => boolean
  walkToStop: (x: number, z: number, finish: (arrived: boolean) => void) => void
  walkToFishing: (finish: (arrived: boolean) => void) => void
  walkToRace: (finish: (arrived: boolean) => void) => void
  setFishingOpen: (open: boolean) => void
  setFilmSetOpen: (open: boolean) => void
  filmSetSound: (event: FilmSetSound | 'unlock') => void
  fishingSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  nightSound?: (event: GhostSound) => void
  nightAmbience?: (level: number) => void
  /** The cemetery's touchable stage, once the city has been built. */
  cemetery?: () => CemeteryStage | undefined
  /** The safari's animals, cars and visitor, once someone has walked near it. */
  safari?: () => Safari | undefined
  safariSound?: (name: SafariSound) => void
  stingerSound: (kind: StingerSound) => void
  selectShipCourt: (selected: boolean) => void
  tapLobby: (x: number, y: number) => void
  rotateLobby: (dx: number, dy: number) => void
  zoomLobby: (delta: number) => void
  resetLobbyCamera: () => void
  startWheelchairRace: (opts?: RaceStartOptions) => Promise<RaceResult>
  quitWheelchairRace: () => void
  setRacePaused?: (paused: boolean) => void
  clearRaceFx?: () => void
  stepRaceFxIdle?: () => void
  setRaceUnderwaterAudio: (underwater: boolean) => void
  boostWheelchairRace: () => void
  triggerRaceAction?: () => void
  useRaceItem?: () => void
  skipRaceFlyover?: () => void
  setRaceRearView?: (down: boolean) => void
  setRaceEquippedParts?: (parts: readonly ChairPartId[]) => void
  setRaceSteer: (value: number) => void
  setRaceBoost: (down: boolean) => void
  setRaceCoinListener: (fn: ((n: number) => void) | undefined) => void
  raceHud: () => CityRaceHudState | null
  setLobbyKey: (code: string, pressed: boolean) => void
  setLobbyMove: (x: number, y: number, skipIntro?: boolean) => void
  clearLobbyKeys: () => void
  stopLobbyWalk: () => void
  /** Ends a safari trip: the visitor is put at the ticket desk. */
  leaveSafari?: () => void
  skipLobbyIntro: () => void
  social: ReturnType<typeof makeLobby>['social']
  club: Pick<ReturnType<typeof makeLobby>, 'arrive' | 'syncRemotePlayers' | 'getLocalPlayerPose' |
    'setLocalAction' | 'getPlayerPositions' | 'setLocalMusic'>
  getPlayerPosition: () => { x: number; z: number }
  getCameraHeading: () => number
  getWalkWaypoints: () => readonly { x: number; z: number }[]
  stepReceiver: (direction: -1 | 1) => void
  dragReceiver: (fraction: number) => void
  swing: (side: Side, timestamp?: number) => void
  setReducedMotion: (value: boolean) => void
  setMenuPaused: (value: boolean) => void
  setMuted: (value: boolean) => void
  dispose: () => void
}

const entryDuration = 1730
const entryZ = 7.8
const finishingFeedbackDuration = 430
const smooth = (t: number) => t * t * (3 - 2 * t)

export function mountCourt(canvas: HTMLCanvasElement, callbacks: Callbacks): GameController {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')

  // Keep one render pixel per CSS pixel. The DOM interface still uses the device's native DPR.
  const engine = new Engine(canvas, true, {
    powerPreference: 'high-performance', adaptToDeviceRatio: false, canvasTabIndex: -1,
  })
  const scene = new Scene(engine)
  scene.detachControl()
  scene.useRightHandedSystem = true
  const lighting = makeStadiumLighting(scene)
  scene.skipPointerMovePicking = true

  const camera = new FreeCamera('camera', vector(0, 5.0, 12.8), scene)
  camera.minZ = 0.1
  const courtLookAt = vector(0, 0.87, 0.2)
  camera.setTarget(courtLookAt)
  const courtCameraBase = camera.position.clone()
  const query = new URLSearchParams(location.search)
  let inLobby = true

  function frameCourt() {
    const aspect = engine.getAspectRatio(camera)
    const closeShipView = shipCourt && !inLobby && aspect < 1
    // Keep the camera on the centerline and ahead of the aft mast.
    const x = 0
    const y = shipCourt ? 5.5 : 5
    const z = shipCourt ? 10.35 : 12.8
    if (courtCameraBase.x !== x || courtCameraBase.y !== y || courtCameraBase.z !== z) {
      courtCameraBase.set(x, y, z)
      camera.position.copyFrom(courtCameraBase)
      camera.setTarget(courtLookAt)
    }
    const halfWidth = closeShipView ? 0.493 : shipCourt ? 0.54 : 0.435
    camera.fov = Math.max(shipCourt && !closeShipView ? 1.04 : 0.79, 2 * Math.atan(halfWidth / aspect))
  }

  const geometry = makeGeometry(scene)
  const { paint, box, ball, beam } = geometry
  const architecture = makeCourtArchitecture(geometry)
  const netPostFallbacks = makeCourtSurface(scene, geometry, architecture)
  const venue = makeVenue(scene, geometry, architecture)
  const courtModules = architecture.finish()
  const sharedModules = courtModules.filter(({ name }) => name === 'court-platform' || name === 'gear-cap')
  const stadiumModules = courtModules.filter((module) => !sharedModules.includes(module))
  for (const { fallback } of stadiumModules) for (const mesh of fallback) mesh.parent = venue.stadium

  const mooring = new TransformNode('court at sea', scene)
  const ship = makeMooredShip(scene, geometry, () => { needsRender = true })
  const pennants = scene.getMeshByName('wind pennants')!
  const net = scene.getMeshByName('net')!
  const tape = scene.getMeshByName('net tape')!
  ship.parent = mooring
  ship.position.y = -0.13
  const sea = CreateGround('mooring water', { width: 340, height: 340 }, scene)
  const seaMaterial = paint('mooring water', '#ffffff')
  seaMaterial.diffuseTexture = makeOceanRippleTexture(scene, 34, 34).texture
  const shipGlint = new OceanSunGlint(seaMaterial)
  sea.material = seaMaterial
  sea.position.y = ship.position.y + shipWaterline
  sea.parent = mooring
  sea.isPickable = false
  mooring.setEnabled(false)
  let shipCourt = false

  function selectShipCourt(selected: boolean) {
    shipCourt = selected
    frameCourt()
    venue.setMooredCourt(selected)
    mooring.setEnabled(selected)
  }

  const shadow = paint('opponent shadow', '#102b29', 1)
  shadow.disableLighting = true
  shadow.disableDepthWrite = true
  shadow.alpha = 0.55
  const player = new TransformNode('receiver', scene)
  const athlete = makeAthlete(scene, geometry, player, true)
  const motes = CreateLineSystem('sunlit dust', { lines: Array.from({ length: 48 }, (_, i) => {
    const x = (i % 2 ? -1 : 1) * (3.1 + (i * 0.73) % 2)
    const y = (i * 0.37) % 3.5
    const z = (i * 2.73) % 11 - 6
    return [vector(x, y, z), vector(x + 0.026, y + 0.032, z)]
  }) }, scene)
  motes.color = color('#ffda83')
  motes.setEnabled(false)
  const cast = paint('sunset silhouette', '#241c41')
  cast.alpha = 0.29
  function castShadow(root: TransformNode, z: number) {
    const shade = contactShadow(cast, 0.98, 2.68, z + 0.94)
    shade.position.x = 0.34
    shade.rotation.y = 0.35
    shade.parent = root
  }
  castShadow(player, athlete.baseZ)
  for (const x of [-3.07, 3.07]) {
    const postShade = contactShadow(cast, 0.16, 2.35, 0.88)
    postShade.position.x = x + 0.32
    postShade.rotation.y = 0.35
  }
  const entryLight = new SpotLight('entrance spotlight', vector(0, 5.8, entryZ), vector(0, -1, 0), 0.55, 7, scene)
  entryLight.intensity = 0

  const cue = CreateTorus('contact ring', { diameter: 0.73, thickness: 0.044, tessellation: 32 }, scene)
  const cueMaterial = paint('contact timing', '#d3f65a', 0.6)
  cue.material = cueMaterial
  cue.rotation.x = Math.PI / 2
  const innerCue = CreateTorus('contact pulse', { diameter: 0.48, thickness: 0.021, tessellation: 24 }, scene)
  const innerCueMaterial = paint('contact pulse', '#eff9b4', 1)
  const precisionRing = color('#ffdc79')
  const normalRing = color('#d3f65a')
  const waitingRing = color('#a6b9af')
  const stretchedRing = color('#ff9429')
  const offPositionRing = color('#ff5c52')
  innerCue.material = innerCueMaterial
  innerCue.rotation.copyFrom(cue.rotation)
  innerCue.position.copyFrom(cue.position)
  const targets = new TransformNode('open corner targets', scene)
  const cornerTargets = new Map<Side, TransformNode>()
  const targetMark = paint('open corner target', '#ffcf65', 0.88)
  const targetFill = paint('open corner target fill', '#d6ef76', 0.16)
  targetFill.alpha = 0.36
  for (const side of ['left', 'right'] as const) {
    const target = new TransformNode('open corner guide', scene)
    target.parent = targets
    const x = cornerX(side) * 0.96
    const z = -6.28
    box('aim zone', x, 0.044, z, 0.66, 0.014, 0.62, targetFill).parent = target
    for (const dx of [-1, 1]) {
      for (const dz of [-1, 1]) {
        // Lift the brackets above the net's sightline while the fill marks the floor.
        const corner = vector(x + dx * 0.33, 0.86 + dz * 0.25, z + dz * 0.31)
        beam('aim zone edge', corner, corner.add(vector(-dx * 0.19, 0, 0)), 0.066, targetMark).parent = target
        beam('aim zone edge', corner, corner.add(vector(0, -dz * 0.18, -dz * 0.22)), 0.066, targetMark).parent = target
      }
    }
    cornerTargets.set(side, target)
  }

  const shuttle = new TransformNode('shuttle', scene)
  const shuttleOrientation = Quaternion.Identity()
  shuttle.rotationQuaternion = shuttleOrientation
  const giantShuttle = makeGiantShuttle(scene, geometry)
  shuttle.scaling.setAll(shuttleScale)
  const shuttleSpin = new TransformNode('shuttle spin', scene)
  shuttleSpin.parent = shuttle
  const feathers = paint('feathers', '#eeff38', 0.72)
  const shuttleCork = paint('shuttle cork', '#ff5a36', 0.55)
  const cork = ball('cork', 0, 0, 0, 0.15, 0.15, 0.15, shuttleCork)
  cork.position.copyFromFloats(shuttleAnchors.contactCenter[0], shuttleAnchors.contactCenter[1], shuttleAnchors.contactCenter[2])
  cork.parent = shuttleSpin
  const skirt = CreateCylinder('feather skirt', { height: 0.19, diameterTop: 0.25, diameterBottom: 0.1, tessellation: 9 }, scene)
  skirt.position.y = 0.121
  skirt.material = feathers
  skirt.parent = shuttleSpin

  const trackingShadow = paint('shuttle floor shadow', '#0b2327', 0.75)
  trackingShadow.alpha = 0.65
  trackingShadow.disableLighting = true
  const shuttleShadow = contactShadow(trackingShadow, 0.57, 0.46)

  function placeShuttleShadow(x: number, y: number, z: number) {
    shuttleShadow.position.set(x, 0.014, z)
    shuttleShadow.scaling.set(0.57 + y * 0.095, 1, 0.46 + y * 0.08)
    trackingShadow.alpha = 0.77 - Math.min(y * 0.14, 0.51)
  }
  const landing = CreateTorus('landing mark', { diameter: 0.48, thickness: 0.047, tessellation: 24 }, scene)
  const landingMaterial = paint('landing marker', '#caef9c', 0.55)
  landing.material = landingMaterial
  const flash = CreateTorus('impact ripple', { diameter: 0.39, thickness: 0.026, tessellation: 24 }, scene)
  const flashMaterial = paint('impact luminous', '#f4ffba', 1.1)
  flashMaterial.disableLighting = true
  const impactColors = {
    good: color('#79ebd8'), perfect: color('#ffdb8c'), fire: color('#ff875c'), clutch: color('#d7baff'),
  }
  function tintImpact(accent: keyof typeof impactColors) {
    flashMaterial.emissiveColor.copyFrom(impactColors[accent])
    sparks.color.copyFrom(impactColors[accent])
  }
  flash.material = flashMaterial
  flash.rotation.x = Math.PI / 2

  const sparks = CreateLineSystem('precise racket sparks', { lines: [
    [vector(-0.12, 0.11, 0), vector(-0.29, 0.25, 0)],
    [vector(0.02, 0.15, 0), vector(0.03, 0.33, 0)],
    [vector(0.14, 0.07, 0), vector(0.33, 0.16, 0)],
  ] }, scene)
  sparks.color = color('#ffcf73')
  const predictionSamples = 56
  const predictionContactProgress = 0.76
  const predictionMidProgress = 0.36
  const predictionBands = [-1, -0.72, -0.4, 0, 0.4, 0.72, 1]
  const prediction = new Mesh('shuttle prediction', scene)
  const predictionPositions = new Float32Array(predictionSamples * predictionBands.length * 3)
  const predictionColors = new Float32Array(predictionSamples * predictionBands.length * 4)
  const predictionIndices: number[] = []
  for (let row = 0; row < predictionSamples - 1; row++) {
    for (let band = 0; band < predictionBands.length - 1; band++) {
      const i = row * predictionBands.length + band
      predictionIndices.push(
        i, i + 1, i + predictionBands.length,
        i + 1, i + predictionBands.length + 1, i + predictionBands.length,
      )
    }
  }
  const predictionData = new VertexData()
  predictionData.positions = predictionPositions
  predictionData.colors = predictionColors
  predictionData.indices = predictionIndices
  predictionData.applyToMesh(prediction, true)
  const predictionMaterial = new ShaderMaterial('white trajectory prediction', scene, {
    vertexSource: `
      attribute vec3 position;
      attribute vec4 color;
      uniform mat4 worldViewProjection;
      varying vec4 trajectoryColor;
      void main() {
        gl_Position = worldViewProjection * vec4(position, 1.0);
        trajectoryColor = color;
      }`,
    fragmentSource: `
      precision mediump float;
      varying vec4 trajectoryColor;
      void main() { gl_FragColor = trajectoryColor; }`,
  }, { attributes: ['position', 'color'], uniforms: ['worldViewProjection'], needAlphaBlending: true })
  predictionMaterial.backFaceCulling = false
  predictionMaterial.disableDepthWrite = true
  prediction.material = predictionMaterial
  prediction.alwaysSelectAsActiveMesh = true
  prediction.isPickable = false
  const predictionPoints = Array.from({ length: predictionSamples }, () => Vector3.Zero())
  const predictionAxis = Vector3.Zero()
  const predictionView = Vector3.Zero()
  const predictionWidth = Vector3.Zero()

  const predictionTarget = new TransformNode('prediction target', scene)
  const targetContrastMaterial = paint('prediction target contrast', '#071c22')
  targetContrastMaterial.disableLighting = true
  targetContrastMaterial.alpha = 0.56
  const targetContrast = CreateCylinder('prediction target contrast', { height: 0.004, diameter: 0.78, tessellation: 28 }, scene)
  targetContrast.position.y = 0.015
  targetContrast.material = targetContrastMaterial
  targetContrast.isPickable = false
  targetContrast.parent = predictionTarget
  const targetRingMaterial = paint('prediction target ring', '#ffffff', 1)
  targetRingMaterial.disableLighting = true
  targetRingMaterial.alpha = 0.95
  const targetRing = CreateTorus('prediction target ring', { diameter: 0.56, thickness: 0.052, tessellation: 28 }, scene)
  targetRing.position.y = 0.024
  targetRing.material = targetRingMaterial
  targetRing.isPickable = false
  targetRing.parent = predictionTarget
  const targetDot = CreateCylinder('prediction target dot', { height: 0.005, diameter: 0.15, tessellation: 18 }, scene)
  targetDot.position.y = 0.026
  targetDot.material = targetRingMaterial
  targetDot.isPickable = false
  targetDot.parent = predictionTarget
  predictionTarget.setEnabled(false)

  const fire = makeShuttleFire(scene, camera.position)
  const voxelParticles = makeVoxelParticles(scene, geometry)
  prediction.setEnabled(false)
  const flare = new PointLight('smash reflection', vector(0, 0, 0), scene)
  flare.diffuse = color('#ff6825')
  flare.range = 4.8
  flare.renderPriority = 1
  flare.setEnabled(false)
  const sweep = CreateLineSystem('racket wake', { lines: [Array.from({ length: 14 }, (_, i) => {
    const a = i / 13
    return vector(a * 0.87, -a * a * 0.61, -a * 0.37)
  })] }, scene)
  const arrow = CreateLineSystem('footwork', { lines: [
    [vector(-0.35, 0, 0), vector(0.35, 0, 0)],
    [vector(0.08, 0, -0.28), vector(0.35, 0, 0), vector(0.08, 0, 0.28)],
  ] }, scene)
  arrow.color = color('#ffff82')
  let brushedAt = -Infinity
  let lastZ = Infinity
  function resetMotion() {
    brushedAt = -Infinity
    lastZ = Infinity
    tape.position.z = net.position.z = shuttleSpin.rotation.x = 0
    flare.setEnabled(false)
    sweep.setEnabled(false)
    arrow.setEnabled(false)
  }
  const effects = [arrow, sweep, shuttle, giantShuttle.root, shuttleShadow, cue, innerCue, landing, flash, sparks, prediction, predictionTarget, fire.mesh, voxelParticles.mesh, targets]
  effects.forEach((effect) => effect.setEnabled(false))
  frameCourt()

  const audio = makeCourtAudio()
  const lobby = makeLobby(engine, callbacks.onHall, callbacks.onStringCounter, callbacks.onJuiceCounter,
    callbacks.onNursingHome, callbacks.onWheelchairRace, callbacks.onGateApproach, callbacks.onDeck, callbacks.onCityStop,
    callbacks.onFishingSpot)
  lobby.setRaceAudioListener(audio.race, audio.setRaceRoll)
  const concertAudio = createConcertAudio({
    getDistanceMeters: () => {
      const point = lobby.getPlayerPosition()
      return Math.hypot(point.x - concertStageAnchor.x, point.z - concertStageAnchor.z)
    },
    onShowMode: mode => lobby.setConcertShowMode(mode),
  })
  let lobbyReady = false
  type Rival = { root: TransformNode; pose: RacketPose & { readyOffset: Vector3 }; head: BlockMount; parts: RivalPartMount[] }
  const rivals: Partial<Record<Opponent, Rival>> = {}
  let pvpRival: Rival | undefined
  const mountedRivalKits = new Map<Rival, Promise<void>>()
  const mountedPeople = new Map<BlockMount, Promise<void>>()
  let currentRival: Rival
  let quality = 0

  function requestPerson(mount: BlockMount) {
    let pending = mountedPeople.get(mount)
    if (!pending) {
      pending = import('./blockPersonModels').then(({ loadBlockPerson }) => {
        if (!scene.isDisposed) return loadBlockPerson(scene, mount, () => { needsRender = true })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn(`Block ${mount.name} unavailable.`, error)
      })
      mountedPeople.set(mount, pending)
    }
    return pending
  }

  function requestRivalKit(rival: Rival) {
    if (!rival.parts.length) return requestPerson(rival.head)
    let pending = mountedRivalKits.get(rival)
    if (!pending) {
      pending = import('./blockPersonModels').then(async ({ loadRivalPart }) => {
        if (scene.isDisposed) return
        await Promise.all(rival.parts.map(part => loadRivalPart(scene, part, () => { needsRender = true }).catch(error => {
          if (!scene.isDisposed) console.warn(`Rival part ${part.name} unavailable.`, error)
        })))
      }).catch(error => {
        if (!scene.isDisposed) console.warn('Rival kit unavailable.', error)
      })
      mountedRivalKits.set(rival, pending)
    }
    return pending
  }

  function ensureRival(opponent: Opponent, pvp = false): Rival {
    const existing = pvp ? pvpRival : rivals[opponent]
    if (existing) return existing
    const root = new TransformNode(pvp ? 'pvp rival stage' : `${opponent} stage`, scene)
    castShadow(root, 0)
    contactShadow(shadow, 1.55, 1.12).parent = root
    const { head, parts, ...pose } = makeBlockRival(scene, geometry, root, opponent, !pvp)
    root.setEnabled(false)
    const rival = { root, pose, head, parts }
    if (pvp) pvpRival = rival
    else rivals[opponent] = rival
    return rival
  }

  let rallyMatch: ReturnType<typeof makeRallyMatch> | undefined
  let shownRally: RallyState | undefined
  let shownCornerLesson = false
  const flightDirection = Vector3.Zero()
  let origin: number | undefined
  let pvpView: PvpCourtView | undefined
  let lastPvpShotId = 0
  let pvpSwing: Shot | undefined
  let pvpPreview: { shotId: number; swing: Shot } | undefined
  let pvpFeedbackAge = Infinity
  let pvpStepDistance = 0
  const pvpContact: ContactPose = { cork: Vector3.Zero(), normal: Vector3.Zero(), age: 0 }
  const pvpImpact = Vector3.Zero()
  const courtClock = makeCourtClock()
  const courtNow = () => courtClock.at(performance.now())
  let entrance: { started: number; lastStep: number; applause: boolean } | undefined
  let receiverTarget = 0
  function depthTarget(now: number) {
    if (origin !== undefined && rallyMatch) {
      return autoDepthTarget(rallyMatch.state, now - origin)
    }
    return 0
  }
  let receiverDistance = 0
  let receiverUpdatedAt = 0
  const receiverHistory: { at: number; x: number; z: number }[] = []
  let nextStep = 0.2
  let reducedMotion = false
  let nightFactor = 0
  let appliedNight = -1
  let breezeSeconds = 0
  let atmosphereUpdatedAt = 0
  let floodlightNightFn: ((scene: Scene, night: number) => void) | undefined

  function applyAtmosphere(level: number, force = false) {
    const clamped = Math.max(0, Math.min(1, level))
    if (!force && Math.abs(clamped - appliedNight) < 0.0005) return
    appliedNight = clamped
    shipGlint.strength = Math.max(0, 1 - clamped * 1.45) * 1.22
    cast.alpha = 0.29 - 0.21 * clamped
    lighting.setAtmosphere(clamped)
    venue.setAtmosphere(clamped)
    lobby.setAtmosphere(clamped)
    architecture.setFloodlightGlow(clamped)
    floodlightNightFn?.(scene, clamped)
  }

  function updateAtmosphere(now: number) {
    const target = nightTargetForStreak(rallyMatch?.state.streak ?? 0)
    const dt = atmosphereUpdatedAt > 0 ? Math.max(0, now - atmosphereUpdatedAt) : 0
    atmosphereUpdatedAt = now
    nightFactor = stepNightFactor(nightFactor, target, dt, reducedMotion)
    applyAtmosphere(nightFactor)
  }
  applyAtmosphere(0, true)
  let timingCue: TimingCue = 'closed'
  let guide: ReceiverGuide = { inPosition: false }
  let heardServe: number | undefined
  let heardAttack: number | undefined
  let showingMiss = false
  let strokeContact: ContactPose | undefined
  let fireCheerAt = -Infinity
  let nearMissFreeze: { startedAt: number; frozenAt: number } | undefined
  let hitStop: { startedAt: number; duration: number; frozenAt: number } | undefined
  let cameraNudge: { startedAt: number; power: number } | undefined
  let previousBestStreak = 0
  let recordCelebrated = false
  const corkAxis = Vector3.FromArray(shuttleCorkAxis)

  function setTimingWindow(cue: TimingCue) {
    if (timingCue === cue) return
    timingCue = cue
    callbacks.onTimingWindow(cue)
  }

  function drawOpponent(state: RallyState, at: number) {
    let { x, y, z } = state.phase === 'incoming' ? state.launch : opponentRecovery(state)
    let stride: number | undefined
    let swingSeconds = 0.18
    let contactLift = 0
    let telegraphLean = 0
    let telegraphCrouch = 0
    if (state.phase === 'incoming') {
      const sinceLaunch = state.positionLesson ? -Infinity : at - state.feed.start
      if (state.stroke === 1 && sinceLaunch < 0) {
        const progress = serveWalkProgress(state, at)
        x = state.opponentFrom.x + (x - state.opponentFrom.x) * smooth(progress)
        z = state.opponentFrom.z + (z - state.opponentFrom.z) * smooth(progress)
        if (progress > 0 && progress < 1 && Math.hypot(x - state.launch.x, z - state.launch.z) > 0.06) stride = progress
      }
      const telegraph = opponentTelegraph(state.reply, sinceLaunch)
      telegraphLean = telegraph.lean
      telegraphCrouch = telegraph.crouch
      if (sinceLaunch >= -470) {
        swingSeconds = sinceLaunch < 0 ? 0.18 + 0.37 * (1 + sinceLaunch / 470) : 0.55
        if (sinceLaunch >= 0) {
          swingSeconds = sinceLaunch < 180 ? 0.55 + 0.22 * sinceLaunch / 180
            : 0.77 - 0.59 * Math.min(1, (sinceLaunch - 180) / 200)
        }
      }
      swingSeconds = Math.max(0.05, Math.min(0.92, swingSeconds + telegraph.swingOffset))
      contactLift = smooth(Math.max(0, 1 - Math.abs(sinceLaunch) / 265)) + telegraph.windupLift
      if (state.reply === 'lift' && sinceLaunch > 260) {
        const recovery = smooth(Math.min(1, (sinceLaunch - 260) / 720))
        const position = opponentRecovery(state, recovery)
        x = position.x
        z = position.z
        if (recovery < 1) stride = recovery
      }
      if (openingServe(state) && sinceLaunch > 260) {
        const shift = smooth(Math.min(1, (sinceLaunch - 260) / 620))
        x += (cornerX(state.cover) * 0.78 - x) * shift
        if (shift < 1) stride = shift
      }
    } else if (state.phase === 'return') {
      const progress = Math.min(1, returnProgress(state, at) / 0.78)
      x += (state.to.x - x) * smooth(progress)
      y = state.to.y
      z += (state.to.z - z) * smooth(progress)
      if (progress > 0 && progress < 1 && Math.hypot(state.to.x - state.launch.x, state.to.z - state.launch.z) > 0.1) stride = progress
      swingSeconds = 0.18 + 0.37 * Math.max(0, 1 - (state.until - at) / 320)
      contactLift = smooth(Math.max(0, 1 - (state.until - at) / 245))
    } else if (state.phase === 'winner') {
      x = state.from.x
      y = state.from.y
      z = state.from.z
      const age = at - state.struckAt
      swingSeconds = age < 160 ? 0.55 + 0.22 * age / 160 : 0.77 - 0.59 * Math.min(1, (age - 160) / 240)
      contactLift = smooth(Math.max(0, 1 - age / 340))
    } else if (state.phase === 'point' || state.phase === 'finished') {
      x = state.opponentFrom.x
      z = state.opponentFrom.z
    }
    const tellAge = state.phase === 'incoming' ? at - state.feed.start : Infinity
    const look = tellAge >= -670 && tellAge <= 220 ? Math.sin(Math.PI * (tellAge + 670) / 890) : 0
    const aim = Math.atan2(receiveX(state.receive) - x, 10) * (1 + look * 1.7) * (1 - contactLift)
    const { apply, contactOffset, readyOffset } = currentRival.pose
    const alignment = Math.max(0, Math.min(1, contactLift))
    const offsetX = readyOffset.x + (contactOffset.x - readyOffset.x) * alignment
    const offsetZ = readyOffset.z + (contactOffset.z - readyOffset.z) * alignment
    const cos = Math.cos(aim), sin = Math.sin(aim)
    currentRival.root.position.set(x - (offsetX * cos + offsetZ * sin), 0,
      z - (offsetZ * cos - offsetX * sin))
    apply(stride, swingSeconds, aim, look * state.receive * 0.18 * (1 - contactLift) + telegraphLean,
      (y - contactOffset.y) * contactLift + telegraphCrouch)
  }

  function setStrokeContact(state: RallyReturn) {
    const toward = rallyShuttle(state, returnLaunchAt(state) + 45)
    const normal = vector(toward.x - state.from.x, (toward.y - state.from.y) * 0.45,
      toward.z - state.from.z).normalize()
    strokeContact = { cork: vector(state.from.x - player.position.x, state.from.y, state.from.z - player.position.z), normal, age: 0 }
    flash.position.set(state.from.x, state.from.y, state.from.z)
    sparks.position.copyFrom(flash.position)
  }

  function animateRallySwing(state: RallyReturn) {
    setStrokeContact(state)
    const accent = returnAccent(state)
    tintImpact(accent)
    const perfect = accent === 'perfect' || accent === 'fire'
    if (state.fireSmash) {
      fireCheerAt = state.shot.at
      audio.finishingStrike()
      if (!reducedMotion) cameraNudge = { startedAt: courtNow(), power: 1 }
    } else {
      audio.swing(state.openCorner ? 1 : state.clutchSave ? 0.78 : 0.56, perfect)
    }
    if (state.clutchSave) {
      audio.step()
      if (!reducedMotion) {
        const dir = state.shot.side === 'left' ? -1 : 1
        voxelParticles.emitFootDust(player.position.x, player.position.z + athlete.baseZ, dir)
      }
    }
    if (perfect && !reducedMotion) {
      voxelParticles.emitImpactSparks(state.from.x, state.from.y, state.from.z, state.fireSmash)
    }
    if (isGiantShuttle(state) && !reducedMotion && quality < 3) {
      voxelParticles.emitGiantConfetti(state.from.x, state.from.y, state.from.z, quality >= 1)
    }
    if (shouldTriggerRecordFireworks(state.streak, previousBestStreak, recordCelebrated)) {
      recordCelebrated = true
      if (!reducedMotion) voxelParticles.emitCornerFireworks()
      audio.applause(6)
    }
  }

  function drawRally(at: number) {
    if (!rallyMatch) return
    const state = rallyMatch.advance(at, player.position.x)
    const pointResult = state.phase === 'point' || state.phase === 'finished' ? state.result : undefined
    if (state !== shownRally) {
      const enteredDrop = state.phase === 'drop' && shownRally?.phase !== 'drop'
      const fireReady = hasFireSmashCue(state)
      if (!shownRally || fireReady !== hasFireSmashCue(shownRally)) athlete.setFireReady(fireReady)
      shownRally = state
      if (state.phase === 'incoming' && guidedReceive(state)) receiverTarget = receiveX(state.receive)
      callbacks.onRally(state)
      audio.setRallyMusic(rallyMusicLevel(state.streak))
      if (pointResult) {
        const age = at - pointResult.at
        if (pointResult.applause && age < 170) audio.applause()
        if (pointResult.finishingShot && age < finishingFeedbackDuration) audio.finishingStrike()
      }
      strokeContact = undefined
      if (enteredDrop && !reducedMotion) {
        cameraNudge = { startedAt: courtNow(), power: 0.55 }
        if (!nearMissFreeze && origin !== undefined) nearMissFreeze = { startedAt: origin + at, frozenAt: at }
      }
      if (state.phase === 'return') {
        animateRallySwing(state)
        if (!state.fireSmash && state.stroke === rallyLiftAt) audio.rallyLift()
      }
    }

    if (state.phase === 'incoming' && !state.positionLesson && at >= state.feed.start && heardServe !== state.feed.start) {
      heardServe = state.feed.start
      if (at - state.feed.start < 220) {
        // Distinct audio telegraph for Drive (crisp high ping) vs Lift (softer deep scoop).
        if (state.reply === 'drive') audio.swing(0.55, true)
        else if (state.reply === 'lift') audio.swing(0.28, false)
        else audio.swing(0.35, false)
      }
    } else if (state.phase === 'winner' && heardAttack !== state.struckAt) {
      heardAttack = state.struckAt
      if (at - state.struckAt < 220) audio.swing(0.8, true)
    }

    drawRallyFrame(state, at, rallyCue(state, at, player.position.x, player.position.z), rallyMatch.lastSwing)
    if (state.phase === 'finished' && at - state.result.at >= 380) {
      origin = undefined
      hitStop = undefined
      audio.stopRallyMusic()
      lobby.warm()
      callbacks.onFinish(rallyMatch.review)
    }
  }

  function applyCameraNudge(now: number) {
    if (!cameraNudge) return
    const age = now - cameraNudge.startedAt
    const shake = cameraNudgeAt(age) * cameraNudge.power
    if (age < cameraNudgeMs) {
      camera.position.set(courtCameraBase.x + shake * 0.06, courtCameraBase.y + Math.abs(shake) * 0.03, courtCameraBase.z)
      camera.setTarget(courtLookAt)
    } else {
      cameraNudge = undefined
      camera.position.copyFrom(courtCameraBase)
      camera.setTarget(courtLookAt)
    }
    needsRender = true
  }

  function drawRallyFrame(state: RallyState, at: number, timing = rallyCue(state, at), lastSwing?: Swing) {
    const { feed } = state
    const point = rallyShuttle(state, at)
    const pointResult = state.phase === 'point' || state.phase === 'finished' ? state.result : undefined
    const groundAt = state.phase === 'drop' || (state.phase === 'return' && state.openCorner) ? state.until : Infinity
    const landed = at - (pointResult?.at ?? groundAt)
    const giant = isGiantShuttle(state) && at >= state.shot.at
    if (lastSwing && at < lastSwing.shot.at + swingRecoveryMs) timing = 'closed'
    setTimingWindow(timing)
    const firstServe = state.phase === 'incoming' && openingServe(state) && at < feed.start
    const inPosition = receiverPosition(state, player.position.x, player.position.z)
    const inReach = state.phase === 'incoming' && inRacketReach(state, at, player.position.x, player.position.z)
    const adjustX = !isAtReceiver(state.receive, player.position.x)
    const positionLesson = state.phase === 'incoming' ? state.positionLesson : undefined
    const showCorner = openCornerLesson(state, at, inPosition) && (!shownCornerLesson || guide.showCorner === true)
    if (showCorner) shownCornerLesson = true
    if (guide.positionLesson !== positionLesson || guide.inPosition !== inPosition || guide.adjustX !== adjustX ||
      guide.showCorner !== showCorner) {
      guide = { positionLesson, inPosition, adjustX, showCorner }
      callbacks.onGuide(guide)
    }
    targets.setEnabled(showCorner)
    if (showCorner) {
      for (const [side, target] of cornerTargets) target.setEnabled(side !== state.cover)
    }

    const settled = landed >= 0
    const holding = firstServe && serveWalkProgress(state, at) === 1
    const visible = !positionLesson && (holding || at >= feed.start && (!settled || landed < 440))
    shuttle.setEnabled(visible && !giant)
    shuttleShadow.setEnabled(visible && !holding)
    shuttle.position.set(point.x, point.y, point.z)
    placeShuttleShadow(point.x, point.y, point.z)
    if (settled) {
      shuttle.position.y = 0.16 + (reducedMotion ? 0 : bounceHeight(landed))
      Quaternion.RotationYawPitchRollToRef(0, 0, reducedMotion ? 1.18 : 1.18 * Math.min(1, landed / 185), shuttleOrientation)
    } else if (holding) shuttleOrientation.set(0, 0, 0, 1)
    else if (visible && !settled && !giant) {
      const before = rallyShuttle(state, at - 15)
      const after = rallyShuttle(state, at + 15)
      flightDirection.set(after.x - before.x, after.y - before.y, after.z - before.z)
      if (flightDirection.lengthSquared() > 0) {
        Quaternion.FromUnitVectorsToRef(corkAxis, flightDirection.normalize(), shuttleOrientation)
      }
      shuttleSpin.rotation.y = flightSpin(at - (state.phase === 'return' ? returnLaunchAt(state) : feed.start), reducedMotion)
    }
    drawGiantShuttle(giantShuttle, visible && giant && state, point, at, reducedMotion)
    const moving = visible && !holding && !settled && !reducedMotion
    targetRingMaterial.emissiveColor.copyFrom(inPosition ? timing === 'precise' ? precisionRing : normalRing : offPositionRing)
    drawPrediction(state, at, visible && !holding && !settled)
    fire.draw(state, at, moving)
    landing.setEnabled(settled && landed < 310)
    landing.position.set(point.x, 0.031, point.z)
    landing.scaling.setAll(reducedMotion ? 1 : 1 + Math.max(0, landed) / 480)
    landingMaterial.alpha = reducedMotion ? 0.78 : Math.max(0, 0.88 * (1 - landed / 310))

    const returned = state.phase === 'return' ? state.shot : undefined
    const impactAge = state.phase === 'return' ? at - returnLaunchAt(state) : Infinity
    const age = returned ? Math.max(0, impactAge) : 0
    const whiff = lastSwing?.miss ? lastSwing.shot : undefined
    const whiffAge = whiff ? at - whiff.at : Infinity
    const whiffing = whiffAge >= 0 && whiffAge < swingRecoveryMs
    if (showingMiss && (!lastSwing?.miss || whiffAge >= 670 || timing !== 'closed')) clearSwingMiss()
    if (strokeContact) strokeContact.age = age
    const x = receiverTarget - player.position.x
    const z = autoDepthTarget(state, at) - player.position.z
    const running = Math.hypot(x, z) > 0.012 && !whiffing && (!returned || age > 165)
    const isMissMood = state.phase === 'drop' || state.phase === 'finished' || whiffing
    const isFireMood = (state.phase === 'return' && state.fireSmash) || (at - fireCheerAt >= 0 && at - fireCheerAt < 1100)
    const balance = state.phase === 'incoming' ? Math.max(-1, Math.min(1, (point.x - player.position.x) * 0.55)) : 0
    const clutchLunge = state.phase === 'return' && state.clutchSave && age >= 0 && age < 380
      ? (state.receive !== 0 ? state.receive : state.shot.side === 'left' ? -1 : 1) * Math.sin(Math.PI * Math.min(1, age / 380))
      : 0
    if (running) athlete.walk(receiverDistance, true, Math.abs(x) > Math.abs(z) ? Math.sign(x) : 0)
    else athlete.pose(state.phase === 'incoming' ? at - feed.contact : -1000, whiffing ? whiff : returned,
      whiffing ? whiffAge : age, whiffing ? undefined : strokeContact, !reducedMotion && state.phase === 'return' && state.fireSmash ? 'jump' : 'standing', feed,
      firstServe ? smooth(Math.max(0, Math.min(1, (at - state.readyAt - 230) / 620))) : !reducedMotion && state.phase === 'incoming' ? readyDip(feed.start - at, at) : 0, whiffing, balance, isMissMood, clutchLunge)
    const lookX = (point.x - player.position.x) * 0.12
    const lookY = -(point.y - 1.55) * 0.14
    athlete.setExpression(isMissMood ? 'miss' : isFireMood ? 'fire' : 'normal', lookX, lookY, at, reducedMotion)
    drawTimingRing(state, at, timing, inPosition, inReach)
    const fireImpact = state.phase === 'return' && state.fireSmash
    const cornerImpact = state.phase === 'return' && state.openCorner
    const detailed = !reducedMotion && quality < 2
    frameMotion(camera.position, courtCameraBase, landed >= 0 ? point.x : player.position.x, age, fireImpact, landed, reducedMotion)
    if (!cameraNudge) camera.setTarget(courtLookAt)
    arrow.setEnabled(state.phase === 'incoming' && adjustX && (!holding || !!positionLesson))
    arrow.position.set(player.position.x, 0.042, player.position.z + athlete.baseZ - 0.97)
    arrow.scaling.x = receiveX(state.receive) < player.position.x ? -1 : 1
    if (moving && Number.isFinite(lastZ) && lastZ * point.z <= 0 && lastZ !== point.z && point.y < 1.73) brushedAt = at
    lastZ = moving ? point.z : Infinity
    tape.position.z = net.position.z = detailed ? netWave(at - brushedAt) : 0
    flare.setEnabled(detailed && fireImpact)
    flare.position.copyFrom(shuttle.position)
    flare.intensity = 2.2 * Math.max(0, 1 - age / 800)
    shuttleSpin.rotation.x = detailed && returned ? recoil(age) : 0
    sweep.setEnabled(detailed && impactAge >= 0 && impactAge < 190)
    if (returned && detailed && impactAge >= 0 && age < 190) {
      sweep.position.copyFrom(flash.position)
      sweep.color.copyFrom(flashMaterial.emissiveColor)
      sweep.alpha = 0.92 * (1 - age / 190)
      sweep.scaling.set((returned.side === 'left' ? -1 : 1) * Math.min(1, age / 95), 1, 1)
    }
    const impactDuration = fireImpact ? 205 : cornerImpact ? 170 : 145
    const impact = impactAge >= 0 && impactAge < impactDuration && (fireImpact || !reducedMotion)
    flash.setEnabled(impact)
    sparks.setEnabled(impact && !reducedMotion && (fireImpact || state.phase === 'return' && state.perfectCharge > 0))
    if (impact) {
      const boost = fireImpact ? 1.8 : cornerImpact ? 1.5 : 1
      const fade = 1 - impactAge / impactDuration
      flash.scaling.setAll(reducedMotion ? 1.35 : (0.8 + impactAge / impactDuration) * boost)
      flashMaterial.alpha = (reducedMotion ? 0.32 : 0.88) * fade
      sparks.rotation.z = returned?.side === 'left' ? 0.38 : -0.38
      sparks.scaling.setAll((0.86 + impactAge / (impactDuration + 30)) * boost)
      sparks.alpha = fade
    }
    drawOpponent(state, at)
    const simplified = reducedMotion || quality >= 1
    const applause = pointResult?.applause ? landed : -1
    venue.rallyCrowd(at, point, applause, simplified, false, at - fireCheerAt)
    venue.setStreakLights(state.streak, at, reducedMotion)
    venue.phoneFlashes(at, !reducedMotion && quality < 2)
  }

  function drawTimingRing(state: RallyState, at: number, timing: TimingCue, inPosition: boolean, inReach: boolean) {
    const window = timingWindowFor(state.feed)
    const untilContact = state.feed.contact - at
    const inWindow = Math.abs(untilContact) <= window
    const visible = state.phase === 'incoming' && !state.positionLesson && untilContact < 720 &&
      (untilContact >= 0 || inWindow || timing !== 'closed')
    cue.setEnabled(visible)
    innerCue.setEnabled(visible && inPosition && timing === 'precise')
    if (!visible) return
    const contact = incomingContact(state)
    cue.position.set(inPosition ? contact.x : player.position.x, contact.y, contact.z)
    innerCue.position.copyFrom(cue.position)
    const progress = Math.max(0, untilContact / 720)
    cue.scaling.setAll(reducedMotion ? 0.65 : 0.38 + progress * 0.97)
    if (inPosition) {
      cueMaterial.diffuseColor.copyFrom(timing === 'precise' ? precisionRing : timing === 'open' ? normalRing : waitingRing)
      cueMaterial.diffuseColor.scaleToRef(timing === 'closed' ? 0.18 : 0.75, cueMaterial.emissiveColor)
      cueMaterial.alpha = timing === 'closed' ? 0.72 : 0.98
    } else {
      cue.scaling.setAll(reducedMotion ? 0.65 : 0.46 + progress * 0.89)
      cueMaterial.diffuseColor.copyFrom(inReach ? stretchedRing : offPositionRing)
      cueMaterial.diffuseColor.scaleToRef(inWindow ? 0.78 : 0.38, cueMaterial.emissiveColor)
      cueMaterial.alpha = inWindow ? 0.94 : 0.72
    }
    innerCue.scaling.setAll(0.45)
  }

  function drawPrediction(state: RallyState, at: number, visible: boolean) {
    const endAt = releaseAt(state.feed)
    const active = state.phase === 'incoming' && visible && at <= endAt
    prediction.setEnabled(active)
    predictionTarget.setEnabled(active)
    if (!active) return

    const startAt = state.feed.start
    const contactAt = state.feed.contact
    const origin = state.launch
    const contact = incomingContact(state)
    const dx = contact.x - origin.x
    const dz = contact.z - origin.z
    const { xiEnd, x: floorX, y: floorY, z: floorZ } = predictionFloorPoint(state)

    const sc = predictionContactProgress
    const invSc = 1 - sc
    const a0 = invSc * invSc * invSc
    const a1 = 3 * invSc * invSc * sc
    const a2 = 3 * invSc * sc * sc
    const a3 = sc * sc * sc
    const p2Xi = 0.99 * xiEnd
    const p1Xi = (1 - a2 * p2Xi - a3 * xiEnd) / a1

    const sm = predictionMidProgress
    const invSm = 1 - sm
    const b0 = invSm * invSm * invSm
    const b1 = 3 * invSm * invSm * sm
    const b2 = 3 * invSm * sm * sm
    const b3 = sm * sm * sm
    const xiSm = b1 * p1Xi + b2 * p2Xi + b3 * xiEnd
    const midY = origin.y + (contact.y - origin.y) * xiSm + state.feed.arc * xiSm * (1 - xiSm)
    const det = a1 * b2 - a2 * b1
    const r1 = contact.y - a0 * origin.y - a3 * floorY
    const r2 = midY - b0 * origin.y - b3 * floorY
    const p1Y = (r1 * b2 - r2 * a2) / det
    const p2Y = (a1 * r2 - b1 * r1) / det

    for (let index = 0; index < predictionSamples; index++) {
      const s = index / (predictionSamples - 1)
      const inv = 1 - s
      const xi = 3 * inv * inv * s * p1Xi + 3 * inv * s * s * p2Xi + s * s * s * xiEnd
      const y = inv * inv * inv * origin.y + 3 * inv * inv * s * p1Y + 3 * inv * s * s * p2Y + s * s * s * floorY
      predictionPoints[index].set(origin.x + dx * xi, y, origin.z + dz * xi)
    }

    const flightProgress = Math.max(0, Math.min(1, (at - startAt) / Math.max(1, contactAt - startAt)))
    const lifeFade = at <= contactAt ? 1 : Math.max(0.28, 1 - (at - contactAt) / Math.max(1, endAt - contactAt))
    for (let index = 0; index < predictionSamples; index++) {
      const point = predictionPoints[index]
      predictionPoints[Math.min(predictionSamples - 1, index + 1)]
        .subtractToRef(predictionPoints[Math.max(0, index - 1)], predictionAxis)
      camera.position.subtractToRef(point, predictionView)
      Vector3.CrossToRef(predictionAxis, predictionView, predictionWidth).normalize()
      const s = index / (predictionSamples - 1)
      const wakeScale = s < flightProgress * predictionContactProgress ? 0.62 : 1
      const width = 0.013 + 0.041 * (s ** 1.32)
      const opacity = (0.1 + 0.86 * (s ** 1.55)) * wakeScale * lifeFade
      for (let band = 0; band < predictionBands.length; band++) {
        const offset = predictionBands[band]
        const absOffset = Math.abs(offset)
        const span = offset * width
        const vertex = index * predictionBands.length + band
        const posIndex = vertex * 3
        predictionPositions[posIndex] = point.x + predictionWidth.x * span
        predictionPositions[posIndex + 1] = point.y + predictionWidth.y * span
        predictionPositions[posIndex + 2] = point.z + predictionWidth.z * span
        const colIndex = vertex * 4
        const outline = absOffset >= 0.65
        predictionColors[colIndex] = outline ? 0.03 : 1
        predictionColors[colIndex + 1] = outline ? 0.14 : 1
        predictionColors[colIndex + 2] = outline ? 0.19 : 1
        predictionColors[colIndex + 3] = absOffset === 1 ? 0 : outline ? opacity * 0.72 : opacity * (offset === 0 ? 1 : 0.94)
      }
    }
    prediction.updateVerticesData(VertexBuffer.PositionKind, predictionPositions, false)
    prediction.updateVerticesData(VertexBuffer.ColorKind, predictionColors, false)

    predictionTarget.position.set(floorX, 0, floorZ)
    targetRing.scaling.setAll(reducedMotion ? 1 : 0.86 + 0.85 * Math.min(1, Math.max(0, (contactAt - at) / 720)))
    targetContrastMaterial.alpha = 0.7 * lifeFade
    targetRingMaterial.alpha = 0.95 * lifeFade
  }

  function drawEntrance(now: number) {
    const age = entrance ? now - entrance.started : 0
    const progress = entrance ? Math.min(1, age / entryDuration) : 0
    const distance = (entryZ - athlete.baseZ) * progress
    player.position.set(0, 0, -distance + entryZ - athlete.baseZ)
    const moving = Boolean(entrance) && progress < 1
    if (moving) athlete.walk(distance, true)
    else athlete.pose(-1000)
    const state = rallyMatch?.state
    if (!state) return
    const crossingAge = age - entryDuration * (entryZ - 6.68) / (entryZ - athlete.baseZ)
    entryLight.position.z = player.position.z + athlete.baseZ
    entryLight.intensity = entrance && crossingAge >= 0 && crossingAge < 1000
      ? Math.min(1, crossingAge / 90, (1000 - crossingAge) / 250) * 1.9 : 0
    if (entrance && distance - entrance.lastStep >= 0.44) {
      audio.step()
      entrance.lastStep = distance
    }
    if (entrance && !entrance.applause && crossingAge >= 0) {
      entrance.applause = true
      audio.applause(1)
    }
    venue.rallyCrowd(age, { x: 0, y: 1.2, z: entryLight.position.z },
      entrance && crossingAge >= 0 ? crossingAge : -1, reducedMotion || quality >= 1)
    drawOpponent(state, entrance ? -400 + progress * 400 : -400)
    if (progress === 1) {
      entryLight.intensity = 0
      entrance = undefined
      origin = now
      resetReceiverClock(now)
      drawRally(0)
      callbacks.onEntered()
    }
  }

  function selectRival(opponent: Opponent, pvp = false) {
    currentRival?.root.setEnabled(false)
    currentRival = ensureRival(opponent, pvp)
    currentRival.root.setEnabled(true)
    void requestRivalKit(currentRival)
  }

  function resetMatch(opponent: Opponent, enter: boolean, teachMovement: boolean, quickPlaySeed?: number) {
    resetMotion()
    rallyMatch = makeRallyMatch(opponent, { teachMovement, instant: !enter, quickPlaySeed })
    shownRally = undefined
    shownCornerLesson = false
    receiverTarget = receiverDistance = 0
    clearSwingMiss()
    nextStep = 0.2
    player.position.setAll(0)
    strokeContact = undefined
    heardServe = heardAttack = undefined
    fireCheerAt = -Infinity
    nearMissFreeze = undefined
    hitStop = undefined
    cameraNudge = undefined
    camera.position.copyFrom(courtCameraBase)
    camera.setTarget(courtLookAt)
    audio.setRallyMusic(0)
    recordCelebrated = false
    athlete.setFireReady(false)
    voxelParticles.clear()
    selectRival(opponent)
    effects.forEach((effect) => effect.setEnabled(false))
    venue.setStreakLights(0, 0, reducedMotion)
    athlete.setExpression('normal', 0, 0, 0, reducedMotion)
    setTimingWindow('closed')
    atmosphereUpdatedAt = courtNow()
  }

  function moveReceiver(target: number) {
    if (!courtClock.accepts(performance.now())) return
    const state = rallyMatch?.state
    if (origin === undefined || !state || guidedReceive(state)) return
    updateReceiver(courtNow())
    const nextTarget = clampReceiver(target)
    if (Math.abs(nextTarget - receiverTarget) >= 0.45 && !reducedMotion) {
      voxelParticles.emitFootDust(player.position.x, player.position.z + athlete.baseZ, Math.sign(nextTarget - receiverTarget))
    }
    receiverTarget = nextTarget
    rallyMatch?.clearNotice()
  }

  function updateReceiver(now: number) {
    const start = origin
    if (start === undefined || now <= receiverUpdatedAt) return
    const swing = rallyMatch?.lastSwing
    const state = rallyMatch?.state
    const swingStart = state?.phase === 'return' && state.shot === swing?.shot ? returnLaunchAt(state) : swing?.shot.at
    const lockedUntil = swingStart === undefined ? 0 : start + swingStart + (swing?.miss ? 112 : 165)
    const delta = Math.max(0, now - Math.max(receiverUpdatedAt, lockedUntil))
    const before = receiverUpdatedAt
    receiverUpdatedAt = now
    const x = receiverTarget - player.position.x
    const z = depthTarget(now) - player.position.z
    const distance = Math.hypot(x, z)
    if (distance === 0 || delta === 0) return
    recordReceiver(Math.max(before, lockedUntil))
    const stepX = Math.sign(x) * Math.min(Math.abs(x), delta * 0.0066)
    const stepZ = Math.sign(z) * Math.min(Math.abs(z), delta * 0.0072)
    player.position.x += stepX
    player.position.z += stepZ
    recordReceiver(now)
    receiverDistance += Math.hypot(stepX, stepZ)
    if (receiverDistance >= nextStep) {
      nextStep = receiverDistance + 0.56
      audio.step()
    }
  }

  function recordReceiver(at: number) {
    if (receiverHistory.at(-1)?.at === at) return
    receiverHistory.push({ at, x: player.position.x, z: player.position.z })
    if (receiverHistory.length > 48) receiverHistory.shift()
  }

  function resetReceiverClock(at: number) {
    receiverUpdatedAt = at
    receiverHistory.length = 0
    recordReceiver(at)
  }

  function receiverAt(at: number) {
    const index = receiverHistory.findIndex(sample => sample.at >= at)
    if (index < 0) return player.position
    const next = receiverHistory[index]
    const before = receiverHistory[index - 1]
    if (!before) return next
    const progress = (at - before.at) / (next.at - before.at)
    return { x: before.x + (next.x - before.x) * progress, z: before.z + (next.z - before.z) * progress }
  }

  function alignToStroke(shot: RallyReturn, at: number) {
    if (shot.receiverX === player.position.x && shot.receiverDepth === player.position.z) return
    player.position.set(shot.receiverX, 0, shot.receiverDepth)
    resetReceiverClock(at)
  }

  function clearSwingMiss() {
    if (!showingMiss) return
    showingMiss = false
    callbacks.onSwingMiss()
  }

  function swingFeedback(swing: Swing | undefined, previous: Swing | undefined) {
    if (!swing || swing === previous) return
    if (swing.miss) {
      audio.swingMiss()
      showingMiss = true
      callbacks.onSwingMiss(swing.miss)
    } else clearSwingMiss()
  }

  function recoverReceiver() {
    receiverTarget = splitStepTarget()
  }

  let needsRender = true
  let courtPropsPromise: Promise<void> | undefined
  function requestCourtProps() {
    if (courtPropsPromise) return courtPropsPromise
    void import('./amberShuttleModel').then(({ loadAmberShuttle }) => {
      if (!scene.isDisposed) return loadAmberShuttle(scene, giantShuttle, () => { needsRender = true })
    }).catch((error) => {
      if (!scene.isDisposed) console.warn('Forma amber shuttle unavailable.', error)
    })
    const tasks: Promise<unknown>[] = [
      import('./tunModel').then(({ loadTun }) => {
        if (!scene.isDisposed) return loadTun(scene, athlete, () => { needsRender = true })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Tũn unavailable in court.', error)
      }),
      import('./shuttleModel').then(({ loadShuttleModel }) => {
        if (!scene.isDisposed) return loadShuttleModel(scene, shuttleSpin, [cork, skirt], () => { needsRender = true })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Forma shuttle unavailable.', error)
      }),
      import('./racketModel').then(({ loadRacket }) => {
        if (!scene.isDisposed) return loadRacket(scene, athlete.racketMount, (recolor, readyGlow) => {
          athlete.replaceRacket(recolor, readyGlow)
          needsRender = true
        })
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Forma racket unavailable.', error)
      }),
      import('./courtProps').then(({ loadCourtProps }) => loadCourtProps(scene, {
        posts: netPostFallbacks,
      }, () => { needsRender = true })).catch((error) => {
        if (!scene.isDisposed) console.warn('Court props unavailable.', error)
      }),
    ]
    if (query.get('courtArchitecture') !== 'original') {
      tasks.push(
        import('./courtModuleModels').then(({ loadCourtModules, applyFloodlightNight }) => {
          floodlightNightFn = applyFloodlightNight
          const refresh = () => {
            applyAtmosphere(nightFactor, true)
            needsRender = true
          }
          return Promise.all([
            loadCourtModules(scene, sharedModules, refresh),
            loadCourtModules(scene, stadiumModules, refresh, venue.stadium),
          ])
        }).catch((error) => {
          if (!scene.isDisposed) console.warn('Court architecture unavailable.', error)
        }),
      )
    }
    courtPropsPromise = Promise.all(tasks).then(() => {
      if (!scene.isDisposed) venue.loadSailboats()
    })
    return courtPropsPromise
  }
  const lobbyReadyPromise = lobby.ready.then(() => {
    if (scene.isDisposed) return
    lobbyReady = true
    if (inLobby) lobby.frame()
  }).catch((error) => { console.error('lobby ready failed', error) })
  lobby.warm()
  const drawable = waitForScene(scene)
  const ready = Promise.all([drawable, lobbyReadyPromise]).then(() => undefined)

  // Quality governor: slow frames step the scene down one level at a time (see perf.ts).
  function setQuality(level: number) {
    quality = level
    engine.setHardwareScalingLevel(level >= 1 ? 1.45 : 1)
    lobby.setLite(reducedMotion || level >= 2)
    lobby.setEffects(shaderFx(level))
    lobby.setRaceQuality(level)
    venue.showCrowd(level < 2)
    venue.setFloodlightEffects(shaderFx(level).bloom)
    applyAtmosphere(nightFactor, true)
    engine.resize()
    needsRender = true
  }
  const governor = makeGovernor(setQuality)
  lobby.setEffects(shaderFx(0))
  const forced = Number(query.get('quality'))
  if (forced >= 1 && forced <= 3) {
    for (let level = 1; level <= forced; level++) setQuality(level)
  }
  const resize = new ResizeObserver(() => {
    engine.resize()
    frameCourt()
    if (lobbyReady && inLobby) lobby.frame()
    needsRender = true
  })
  resize.observe(canvas)
  let menuPaused = false
  function syncClock() {
    const hidden = document.hidden || menuPaused
    courtClock.setHidden(hidden, performance.now())
    if (!hidden) needsRender = true
    callbacks.onPaused(hidden)
  }
  function syncVisibility() {
    syncClock()
  }
  document.addEventListener('visibilitychange', syncVisibility)
  syncVisibility()

  function drawPvpFrame(view: PvpCourtView, delta = 0) {
    const blend = 1 - Math.exp(-Math.min(delta, 50) / 95)
    const serverNow = view.getServerNow()
    const shot = view.currentShot
    targets.setEnabled(false)
    prediction.setEnabled(false)
    fire.mesh.setEnabled(false)

    const rival = ensureRival('kiki', true)
    rival.root.setEnabled(view.opponentPresent)

    if (!shot || serverNow < shot.launchedAt) {
      predictionTarget.setEnabled(false)
      landing.setEnabled(false)
      flash.setEnabled(false)
      sparks.setEnabled(false)
      shuttle.setEnabled(false)
      shuttleShadow.setEnabled(false)
      cue.setEnabled(false)
      innerCue.setEnabled(false)
      player.position.x += (0 - player.position.x) * blend
      player.position.z += (0 - player.position.z) * blend
      rival.root.position.x += (0 - rival.root.position.x) * blend
      rival.root.position.z += (pvpRivalZ - rival.root.position.z) * blend
      athlete.pose(-1000)
      const missed = view.ended && view.lastResult?.hitter === view.localRole && !view.lastResult.nextShot
      athlete.setExpression(missed ? 'miss' : 'normal', 0, 0, serverNow, reducedMotion)
      setTimingWindow('closed')
      return
    }

    const point = pvpShuttlePoint(shot, view.localRole, serverNow)
    shuttle.setEnabled(true)
    shuttleShadow.setEnabled(true)
    shuttle.position.set(point.x, point.y, point.z)
    placeShuttleShadow(point.x, point.y, point.z)

    const before = pvpShuttlePoint(shot, view.localRole, serverNow - 15)
    const after = pvpShuttlePoint(shot, view.localRole, serverNow + 15)
    flightDirection.set(after.x - before.x, after.y - before.y, after.z - before.z)
    if (flightDirection.lengthSquared() > 0) {
      Quaternion.FromUnitVectorsToRef(corkAxis, flightDirection.normalize(), shuttleOrientation)
    }
    shuttleSpin.rotation.y = flightSpin(serverNow - shot.launchedAt, reducedMotion)

    const feedbackAge = pvpFeedbackAge
    pvpFeedbackAge += Math.min(delta, 75)
    const showImpact = !reducedMotion && feedbackAge >= 0 && feedbackAge < 180
    flash.setEnabled(showImpact)
    sparks.setEnabled(showImpact && view.lastResult?.quality === 'perfect')
    if (showImpact) {
      const progress = feedbackAge / 180
      flash.scaling.setAll(0.8 + progress)
      flashMaterial.alpha = 0.88 * (1 - progress)
      sparks.scaling.setAll(0.86 + progress)
      sparks.alpha = 1 - progress
    }

    const myTurn = shot.targetPlayer === view.localRole
    const swingAge = serverNow - shot.launchedAt
    const followsHit = view.lastResult?.nextShot?.launchedAt === shot.launchedAt &&
      view.lastResult.nextShot.shotId === shot.shotId
    const swinging = followsHit && swingAge < swingRecoveryMs
    const targetX = viewCornerX(shot.side, view.localRole)
    const desiredPlayerX = (myTurn ? targetX : swinging ? pvpImpact.x : 0) * 0.85
    const moveX = (desiredPlayerX - player.position.x) * blend
    player.position.x += moveX
    pvpStepDistance += Math.abs(moveX)
    player.position.z += (0 - player.position.z) * blend

    const desiredOppX = (myTurn ? swinging ? pvpImpact.x : 0 : targetX) * 0.85
    rival.root.position.x += (desiredOppX - rival.root.position.x) * blend
    rival.root.position.z += (pvpRivalZ - rival.root.position.z) * blend

    const timing = view.ended ? 'closed' : pvpTimingCue(shot, view.localRole, serverNow)
    setTimingWindow(timing)

    const untilContact = shot.contactAt - serverNow
    const showRing = myTurn && !view.ended && untilContact < 720 && (untilContact >= 0 || timing !== 'closed')
    predictionTarget.setEnabled(myTurn && !view.ended)
    predictionTarget.position.set(targetX, 0, PVP_NEAR_Z)
    landing.setEnabled(!myTurn && !view.ended)
    landing.position.set(targetX, 0.031, -PVP_NEAR_Z)
    landing.scaling.setAll(1)
    landingMaterial.alpha = 0.7
    cue.setEnabled(showRing)
    innerCue.setEnabled(showRing && timing === 'precise')
    if (showRing) {
      cue.position.set(targetX, PVP_CONTACT_Y, PVP_NEAR_Z)
      innerCue.position.copyFrom(cue.position)
      const progress = Math.max(0, untilContact / 720)
      cue.scaling.setAll(reducedMotion ? 0.65 : 0.38 + progress * 0.97)
      cueMaterial.diffuseColor.copyFrom(timing === 'precise' ? precisionRing : timing === 'open' ? normalRing : waitingRing)
      cueMaterial.diffuseColor.scaleToRef(timing === 'closed' ? 0.18 : 0.75, cueMaterial.emissiveColor)
      cueMaterial.alpha = timing === 'closed' ? 0.72 : 0.98
      innerCue.scaling.setAll(0.45)
    }

    const preview = pvpPreview?.shotId === shot.shotId ? pvpPreview.swing : undefined
    const poseAge = pvpSwing ? serverNow - pvpSwing.at : Infinity
    if (preview && serverNow - preview.at < recoverBy) {
      athlete.pose(-1000, preview, serverNow - preview.at, undefined, undefined, undefined, 0, true)
    } else if (!myTurn && followsHit && poseAge < recoverBy && pvpSwing) {
      pvpContact.cork.copyFrom(pvpImpact).subtractInPlace(player.position)
      pvpContact.age = poseAge
      athlete.pose(poseAge, pvpSwing, poseAge, pvpContact)
    } else if (!reducedMotion && Math.abs(desiredPlayerX - player.position.x) > 0.10 && !showRing) {
      athlete.walk(pvpStepDistance, true, Math.sign(moveX))
    } else {
      athlete.pose(myTurn ? serverNow - shot.contactAt : -1000)
    }
    const rivalSwing = myTurn && swinging
      ? swingAge < 160 ? 0.55 + 0.22 * swingAge / 160 : 0.77 - 0.59 * (swingAge - 160) / (swingRecoveryMs - 160)
      : 0.18
    rival.pose.apply(undefined, rivalSwing, 0, 0)
    const lookX = (point.x - player.position.x) * 0.12
    const lookY = -(point.y - PVP_CONTACT_Y) * 0.14
    athlete.setExpression('normal', lookX, lookY, serverNow, reducedMotion)
    venue.setStreakLights(view.streak, serverNow, reducedMotion)
  }

  let fishingOpen = false
  let filmSetOpen = false
  let studioOpen = false
  engine.runRenderLoop(() => {
    if (document.hidden || fishingOpen || filmSetOpen || studioOpen) return
    // The game menu freezes the clock and simulation, but keeps drawing the
    // last frame so a fullscreen resize never leaves a blank canvas behind it.
    if (menuPaused) {
      if (needsRender) {
        needsRender = false
        if (inLobby) {
          if (lobbyReady) lobby.renderFrozen()
        } else {
          scene.render()
        }
      }
      return
    }
    const delta = engine.getDeltaTime()
    if (inLobby) {
      if (lobbyReady && lobby.render(Math.min(delta / 1000, 0.1), performance.now())) governor.frame(delta)
      return
    }
    if (entrance) {
      drawEntrance(courtNow())
      needsRender = true
    } else if (pvpView) {
      drawPvpFrame(pvpView, delta)
      voxelParticles.update(delta, reducedMotion)
      needsRender = true
    } else if (origin !== undefined) {
      const now = courtNow()
      if (hitStop) {
        const remaining = freezeRemaining(hitStop.startedAt, now, hitStop.duration, reducedMotion)
        if (remaining > 0) {
          drawRally(hitStop.frozenAt)
        } else {
          if (origin !== undefined) origin += hitStop.duration
          hitStop = undefined
          updateReceiver(now)
          drawRally(now - origin)
        }
      } else if (nearMissFreeze) {
        const remaining = nearMissFreezeRemaining(nearMissFreeze.startedAt, now, reducedMotion)
        if (remaining > 0) {
          drawRally(nearMissFreeze.frozenAt)
        } else {
          origin += nearMissFreezeMs
          nearMissFreeze = undefined
          updateReceiver(now)
          drawRally(now - origin)
        }
      } else {
        updateReceiver(now)
        drawRally(now - origin)
      }
      applyCameraNudge(now)
      updateAtmosphere(now)
      voxelParticles.update(delta, reducedMotion)
      needsRender = true
    }
    if (shipCourt && (needsRender || !reducedMotion)) {
      const now = performance.now()
      stepSea(shipGlint, now, reducedMotion || quality >= 2)
      flagWind(pennants.rotation, now, reducedMotion || quality >= 2)
      rockMooredShip(ship.rotation, now, reducedMotion)
      needsRender = true
    }
    if (needsRender) {
      motes.setEnabled(!inLobby && !reducedMotion && quality === 0 && nightFactor < 0.7)
      if (motes.isEnabled()) {
        motes.alpha = 0.51 * (1 - nightFactor)
        motes.position.x = 0.21 * Math.sin(performance.now() * 0.001)
        motes.position.y = 0.12 * Math.cos(performance.now() * 0.0014)
      }
      needsRender = false
      if (venue.cloudsMesh?.isEnabled()) {
        breezeSeconds = stepCourtBreeze(breezeSeconds, delta, reducedMotion || quality >= 2)
        venue.cloudsMesh.position.x = courtCloudOffset(breezeSeconds)
      }
      scene.render()
      governor.frame(delta)
    }
  })

  return {
    ready,
    selectShipCourt,
    walkToShip: lobby.walkToShip,
    walkToCity: lobby.walkToCity,
    walkToStop: lobby.walkToStop,
    walkToFishing: lobby.walkToFishing,
    walkToRace: lobby.walkToRace,
    setFishingOpen(open) {
      fishingOpen = open
      lobby.stopWalking()
    },
    setFilmSetOpen(open) {
      filmSetOpen = open
      lobby.stopWalking()
    },
    filmSetSound: audio.filmSet,
    fishingSound: audio.fishing,
    stingerSound: audio.stinger,
    unlockAudio: audio.unlock,
    returnToHall(spot = 'inside') {
      resetMotion()
      lobby.warm()
      inLobby = true
      concertAudio.setActive(true)
      origin = undefined
      pvpView = undefined
      hitStop = undefined
      cameraNudge = undefined
      audio.stopRallyMusic()
      giantShuttle.root.setEnabled(false)
      athlete.setFireReady(false)
      voxelParticles.clear()
      entrance = undefined
      lobby.reset(spot === 'outside' ? startOutside : shipCourt ? shipEntry : startInside)
      selectShipCourt(false)
      // Draw the outside spawn before queued model loads can delay the next animation frame.
      if (lobbyReady && spot === 'outside') lobby.render(0, performance.now())
    },
    start(opponent, enter, teachMovement, quickPlaySeed) {
      lobby.stopWalking()
      lobby.liftCemetery()
      inLobby = false
      concertAudio.setActive(false)
      pvpView = undefined
      void requestCourtProps()
      entrance = undefined
      origin = undefined
      resetMatch(opponent, enter, teachMovement, quickPlaySeed)
      frameCourt()
      const now = courtNow()
      if (enter) {
        entrance = { started: now, lastStep: 0, applause: false }
        drawEntrance(now)
      } else {
        origin = now
        resetReceiverClock(now)
        drawRally(0)
      }
      needsRender = true
    },
    startPvp(view) {
      resetMotion()
      lobby.stopWalking()
      lobby.liftCemetery()
      inLobby = false
      concertAudio.setActive(false)
      entrance = undefined
      origin = undefined
      hitStop = undefined
      cameraNudge = undefined
      audio.stopRallyMusic()
      pvpView = view
      giantShuttle.root.setEnabled(false)
      athlete.setFireReady(false)
      lastPvpShotId = view.lastResult?.shotId ?? 0
      pvpPreview = undefined
      pvpFeedbackAge = Infinity
      pvpStepDistance = 0
      voxelParticles.clear()
      pvpSwing = undefined
      void requestCourtProps()
      selectRival('kiki', true)
      if (currentRival) {
        currentRival.root.setEnabled(view.opponentPresent)
        currentRival.root.position.set(0, 0, pvpRivalZ)
      }
      player.position.set(0, 0, 0)
      athlete.pose(-1000)
      frameCourt()
      drawPvpFrame(view)
      needsRender = true
    },
    previewPvpSwing(shotId, side) {
      if (!pvpView || pvpView.currentShot?.shotId !== shotId || pvpPreview?.shotId === shotId) return
      pvpPreview = { shotId, swing: { timing: 'miss', points: 0, at: pvpView.getServerNow(), side } }
      needsRender = true
    },
    updatePvp(view) {
      pvpView = view
      const result = view.lastResult
      if (result && result.shotId !== lastPvpShotId) {
        lastPvpShotId = result.shotId
        const preview = pvpPreview?.shotId === result.shotId ? pvpPreview.swing : undefined
        pvpPreview = undefined
        const next = result.nextShot
        pvpSwing = undefined
        if (next) {
          const impact = pvpShuttlePoint(next, view.localRole, next.launchedAt)
          const toward = pvpShuttlePoint(next, view.localRole, next.launchedAt + 45)
          pvpImpact.set(impact.x, impact.y, impact.z)
          pvpContact.normal.set(toward.x - impact.x, (toward.y - impact.y) * 0.45, toward.z - impact.z).normalize()
          if (result.hitter === view.localRole) {
            pvpSwing = { timing: 'hit', points: 0, at: preview?.at ?? next.launchedAt, side: result.side }
          }
        }
        if (next) {
          const perfect = result.quality === 'perfect'
          tintImpact(perfect ? 'perfect' : 'good')
          pvpFeedbackAge = 0
          flash.position.copyFrom(pvpImpact)
          sparks.position.copyFrom(pvpImpact)
          audio.swing(perfect ? 1 : 0.65, perfect)
        }
      }
      needsRender = true
    },
    stopPvp() {
      pvpView = undefined
      setTimingWindow('closed')
      needsRender = true
    },
    setGripColor(hex) {
      athlete.setGripColor(hex)
      lobby.setGripColor(hex)
      fire.setTrailColor(hex)
      needsRender = true
    },
    setAppearance(appearance) {
      athlete.setAppearance(appearance)
      lobby.setAppearance(appearance)
      needsRender = true
    },
    setStudioOpen(open) {
      studioOpen = open
      if (!open) needsRender = true
    },
    setBestStreak(value) {
      previousBestStreak = Math.max(0, value)
      lobby.setBestStreak(previousBestStreak)
    },
    sipJuice() {
      lobby.sipJuice()
    },
    tapLobby(x, y) {
      if (inLobby) lobby.tap(x, y)
    },
    rotateLobby: lobby.rotate,
    zoomLobby: lobby.zoomCamera,
    resetLobbyCamera: lobby.resetCamera,
    startWheelchairRace: lobby.startWheelchairRace,
    quitWheelchairRace: lobby.quitWheelchairRace,
    setRacePaused: lobby.setRacePaused,
    clearRaceFx: lobby.clearRaceFx,
    stepRaceFxIdle: lobby.stepRaceFxIdle,
    setRaceUnderwaterAudio(underwater) {
      audio.setMuffled(underwater)
    },
    boostWheelchairRace: lobby.boostWheelchairRace,
    triggerRaceAction: lobby.triggerRaceAction,
    useRaceItem: lobby.useRaceItem,
    skipRaceFlyover: lobby.skipRaceFlyover,
    setRaceRearView: lobby.setRaceRearView,
    setRaceEquippedParts: lobby.setRaceEquippedParts,
    setRaceSteer: lobby.setRaceSteer,
    setRaceBoost: lobby.setRaceBoost,
    setRaceCoinListener: lobby.setRaceCoinListener,
    raceHud: lobby.raceHud,
    setLobbyKey: lobby.setKey,
    setLobbyMove(x, y, skipIntro) {
      if (inLobby) lobby.setMove(x, y, skipIntro)
    },
    clearLobbyKeys: lobby.clearKeys,
    stopLobbyWalk: lobby.stopWalking,
    leaveSafari: lobby.leaveSafari,
    skipLobbyIntro: lobby.skipIntro,
    getPlayerPosition: lobby.getPlayerPosition,
    nightSound: audio.night,
    nightAmbience: audio.nightAmbience,
    cemetery: lobby.cemetery,
    safari: lobby.safari,
    safariSound: audio.safari,
    getCameraHeading: lobby.getCameraHeading,
    getWalkWaypoints: lobby.getWalkWaypoints,
    social: lobby.social,
    club: lobby,
    stepReceiver(direction) {
      moveReceiver((Math.round(receiverTarget / receiveSpacing) + direction) * receiveSpacing)
    },
    dragReceiver(fraction) {
      moveReceiver(receiverTarget + fraction * receiveSpacing * 4)
    },
    swing(side, timestamp = performance.now()) {
      if (!courtClock.accepts(timestamp)) return
      timestamp = courtClock.at(timestamp)
      if (origin === undefined || !rallyMatch) return
      updateReceiver(timestamp)
      const previous = rallyMatch.state
      const previousSwing = rallyMatch.lastSwing
      const receiver = receiverAt(timestamp)
      const state = rallyMatch.swing(timestamp - origin, side, receiver.x, receiver.z)
      swingFeedback(rallyMatch.lastSwing, previousSwing)
      if (state !== previous && state.phase === 'return' && previous.phase !== 'return') {
        alignToStroke(state, timestamp)
        recoverReceiver()
        if (!reducedMotion && (state.perfectCharge > 0 || state.fireSmash)) {
          hitStop = { startedAt: timestamp, duration: hitStopMs(state.fireSmash), frozenAt: timestamp - origin }
        }
      }
      drawRally(timestamp - origin)
      needsRender = true
    },
    setMenuPaused(value) {
      if (menuPaused === value) return
      menuPaused = value
      syncClock()
      needsRender = true
    },
    setReducedMotion(value) {
      reducedMotion = value
      lobby.setShipMotion(value)
      lobby.setLite(value || quality >= 2)
      if (value) {
        resetMotion()
        hitStop = undefined
        cameraNudge = undefined
        camera.position.copyFrom(courtCameraBase)
        camera.setTarget(courtLookAt)
        venue.phoneFlashes(0, false)
        fire.mesh.setEnabled(false)
        flash.setEnabled(false)
        sparks.setEnabled(false)
      }
      needsRender = true
    },
    setMuted(value) {
      audio.setMuted(value)
      concertAudio.setMuted(value)
      if (!value && origin !== undefined) audio.unlock()
    },
    dispose() {
      document.removeEventListener('visibilitychange', syncVisibility)
      resize.disconnect()
      lobby.dispose()
      concertAudio.dispose()
      audio.dispose()
      engine.dispose()
    },
  }
}
