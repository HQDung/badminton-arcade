import { frameDiagnostics } from './frameDiagnostics'
import { noteDrawnFrame } from './FpsCounter'
import { drawDue, type RenderPacing } from './renderPacing.hot'
import type { PhoShift } from './phoShift'
import { flatWorld } from './flatTone'
import { contactShadow } from './games/badminton/rendering/court/courtFinish'
import { waitForScene } from './lobbyReady'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { makeCourtArchitecture, makeCourtSurface } from './games/badminton/rendering/court/courtArchitecture'
import { courtCloudOffset, stepCourtBreeze } from './atmosphere.hot'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import type { GhostSound } from './games/cemetery/gameplay/cemeteryGhosts'
import type { CemeteryStage } from './games/cemetery/rendering/cemeteryStage'
import type { Safari, SafariSound } from './safariSim'
import type { Appearance } from './characterAppearance'
import type { AudioTimbre, FishingSound } from './games/sunset-catch'
import { makeCourtAudio, type PhoSound, type StingerSound } from './audio'
import type { CityRaceHudState, RaceResult, RaceStartOptions } from './city'
import type { ChairPartId } from './games/wheelchair-race'
import { color, makeGeometry, vector } from './geometry'
import { makeStadiumLighting } from './games/badminton/rendering/court/gym'
import { cutScenery, makeFarLooks } from './meshCells'
import { parkShapes } from './parkedShapes'
import { makeVenue } from './games/badminton/rendering/court/venue'
import { makeLobby } from './lobby'
import { createConcertAudio } from './games/tuan-tour/audio/player'
import { concertStageAnchor } from './games/tuan-tour/layout'
import { startInside, startOutside } from './walkmap'
import { canvasSharpSteps, makeGovernor, shaderFx } from './perf'
import { news } from './games/zombie-door/gameplay/guard'
import type { Side } from './games/badminton/gameplay/game'
import type { MatchReview, MissAttempt, Opponent, RallyState } from './games/badminton/gameplay/rally'
import type { SoloMatchSnapshot } from './games/badminton/gameplay/soloMatch'
import {
  createBadmintonRuntime,
  type PvpCourtView,
  type ReceiverGuide,
  type TimingCue,
} from './games/badminton/app/badmintonRuntime'

export type { PvpCourtView, ReceiverGuide, TimingCue }

type Callbacks = {
  onRally: (state: RallyState) => void
  onFinish: (review: MatchReview) => void
  onSoloMatch: (state: SoloMatchSnapshot) => void
  onSoloFinish: (state: SoloMatchSnapshot) => void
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
  /** The walker has gone in between the curtains of the circus tent. */
  onCircus?: () => void
  onCityStop?: (stop: import('./walkmap').CityStop | null) => void
  onDoorSpot?: (spot: import('./gateLayout').GateSpot | null) => void
  onFolk?: import('./folkStage').FolkEvents
  onPark?: import('./walkway').ParkEvents
  /** Guarding the house in the other world; a view of null means nobody is over there. */
  onHouse?: import('./games/zombie-door/app/houseGuard').HouseEvents
  onEntered: () => void
  onPaused: (paused: boolean) => void
  onGokuForm?: (form: 'base' | 'gold' | 'transforming') => void
  onGokuCast?: (casting: boolean) => void
  onGokuAvailable?: (available: boolean) => void
  onHarryState?: (state: import('./harryActions').HarryLiveState) => void
}

export type GameController = {
  ready: Promise<void>
  start: (opponent: Opponent, enter: boolean, teachMovement: boolean, quickPlaySeed?: number, soloSeed?: number) => void
  startPvp: (view: PvpCourtView) => void
  updatePvp: (view: PvpCourtView) => void
  previewPvpSwing: (shotId: number, side: Side) => void
  stopPvp: () => void
  unlockAudio: () => void
  returnToHall: (spot?: 'inside' | 'outside' | 'park') => void
  setGripColor: (hex?: string) => void
  setAppearance: (appearance: Appearance) => void
  transformGoku: () => void
  kamehamehaGoku: () => void
  harryAction: (action: import('./harryActions').HarryAction) => void
  setStudioOpen: (open: boolean) => void
  setBestStreak: (value: number) => void
  sipJuice: () => void
  /** Whom one is looking for in the safari: marked there, and walked right up to. */
  seekFriend: (id: import('./friends').FriendId | null) => void
  /** A swing of the racket on the street. */
  strike: () => void
  walkToShip: (finish: (arrived: boolean) => void) => void
  walkToCity: (x: number, z: number, foe?: number) => boolean
  walkToStop: (x: number, z: number, finish: (arrived: boolean) => void) => void
  walkToFishing: (finish: (arrived: boolean) => void) => void
  walkToRace: (finish: (arrived: boolean) => void) => void
  setFishingOpen: (open: boolean) => void
  phoSound: (event: PhoSound) => void
  setFriends: (save: import('./friends').FriendsSave) => void
  setDoorLit: (on: boolean) => void
  setHouse: (level: number, held: number, fresh?: boolean) => void
  startLevel: (level: number) => void
  leaveHouse: () => void
  /** False while the other world is not ready yet. */
  enterHouse: (level: number) => boolean
  /** A level of a room, or null for one's own house again. */
  layRoom: (laid: import('./games/zombie-door/gameplay/houseProtocol').HouseLaid | null, seat: string, link: import('./games/zombie-door/app/houseMirror').HouseLink | null) => Promise<void>
  /** Raises the map of a level ahead, wherever one stands. */
  prepareRoom: (level: number) => void
  /** On from a level that is over, once everybody is ready. */
  nextInRoom: () => void
  hearRoom: (state: import('./games/zombie-door/gameplay/houseProtocol').HouseState) => void
  guardDo: () => import('./games/zombie-door/app/houseGuard').GuardAct | null
  houseSpots: () => import('./games/zombie-door/app/houseGuard').HouseSpots
  guardPick: (id: import('./friends').FighterId) => boolean
  guardUse: () => import('./games/zombie-door/app/houseGuard').GuardAct | null
  guardShoot: () => void
  guardPull: () => void
  guardDrop: () => void
  guardStart: () => void
  guardWelcome: () => void
  guardSkip: () => void
  guardDemo: () => void
  guardNext: () => void
  guardReal: () => void
  setHousePaused: (paused: boolean) => void
  setBitten: (ids: readonly string[]) => void
  playFlood: (ids: readonly string[], done: () => void, still?: readonly string[]) => void
  skipFlood: () => void
  throwFruit: () => boolean
  throwAt: (x: number, y: number) => boolean
  actPark: () => void
  fishingSound: (event: FishingSound, count?: number, weight?: number, pitch?: number, timbre?: AudioTimbre) => void
  nightSound?: (event: GhostSound) => void
  nightAmbience?: (level: number) => void
  /** The cemetery's touchable stage, once the city has been built. */
  cemetery?: () => CemeteryStage | undefined
  /** The safari's animals, cars and visitor, once someone has walked near it. */
  safari?: () => Safari | undefined
  safariSound?: (name: SafariSound) => void
  /** The walker does what it takes to befriend whatever stands there. */
  befriend?: (kind: import('./befriendFx.hot').Befriending, x: number, y: number, z: number) => void
  stingerSound: (kind: StingerSound) => void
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
  setRaceThrottle?: (value: number) => void
  setRaceBrake?: (value: number) => void
  setRaceDrift?: (down: boolean) => void
  resetRaceDrift?: () => void
  setRaceBoost: (down: boolean) => void
  setRaceCoinListener: (fn: ((n: number) => void) | undefined) => void
  raceHud: () => CityRaceHudState | null
  setLobbyKey: (code: string, pressed: boolean) => void
  setLobbyMove: (x: number, y: number, skipIntro?: boolean) => void
  clearLobbyKeys: () => void
  stopLobbyWalk: () => void
  setLobbySprint?: (sprint: boolean) => void
  /** Ends a safari trip: the visitor is put at the ticket desk. */
  leaveSafari?: () => void
  /** Ends a visit to the circus: the visitor is put before its door. */
  leaveCircus?: () => void
  skipLobbyIntro: () => void
  social: ReturnType<typeof makeLobby>['social']
  club: Pick<ReturnType<typeof makeLobby>, 'arrive' | 'pickRemotePlayer' | 'syncRemotePlayers' | 'getLocalPlayerPose' |
    'setLocalAction' | 'getPlayerPositions' | 'setLocalMusic'>
  getPlayerPosition: () => { x: number; z: number }
  enterPhoShift: () => boolean
  leavePhoShift: () => void
  showPhoShift: (shift: PhoShift | null, celebrationMs?: number) => void
  getCameraHeading: () => number
  getRadarPose: () => { x: number; z: number; yaw: number; cameraYaw: number }
  getWalkWaypoints: () => readonly { x: number; z: number }[]
  stepReceiver: (direction: -1 | 1) => void
  dragReceiver: (fraction: number) => void
  swing: (side: Side, timestamp?: number) => void
  setReducedMotion: (value: boolean) => void
  setMenuPaused: (value: boolean) => void
  setMuted: (value: boolean) => void
  setConcertMuted: (value: boolean) => void
  dispose: () => void
}

export function mountCourt(canvas: HTMLCanvasElement, callbacks: Callbacks): GameController {
  if (!Engine.isSupported) throw new Error('WebGL unavailable')

  // The scene's sharpness is set by hand below (sharpSteps), so that slow devices can give it up. The DOM interface uses the device's native DPR.
  const engine = new Engine(canvas, true, {
    powerPreference: 'high-performance', adaptToDeviceRatio: false, canvasTabIndex: -1, stencil: true,
  })
  flatWorld()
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
  let needsRender = true
  let reducedMotion = false
  let quality = 0
  let appliedNight = -1
  let breezeSeconds = 0
  let lobbyReady = false

  function frameCourt() {
    const aspect = engine.getAspectRatio(camera)
    camera.fov = Math.max(0.79, 2 * Math.atan(0.435 / aspect))
  }

  const geometry = makeGeometry(scene)
  const { paint } = geometry
  const architecture = makeCourtArchitecture(geometry)
  const netPostFallbacks = makeCourtSurface(scene, geometry, architecture)
  const venue = makeVenue(scene, geometry, architecture)
  const courtModules = architecture.finish()
  const sharedModules = courtModules.filter(({ name }) => name === 'court-platform' || name === 'gear-cap')
  const stadiumModules = courtModules.filter((module) => !sharedModules.includes(module))
  for (const { fallback } of stadiumModules) for (const mesh of fallback) mesh.parent = venue.stadium

  const net = scene.getMeshByName('net')!
  const tape = scene.getMeshByName('net tape')!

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
  frameCourt()

  const audio = makeCourtAudio()
  const lobby = makeLobby(engine, callbacks.onHall, callbacks.onStringCounter, callbacks.onJuiceCounter,
    callbacks.onNursingHome, callbacks.onWheelchairRace, callbacks.onGateApproach, callbacks.onDeck, callbacks.onCityStop,
    callbacks.onFishingSpot, callbacks.onDoorSpot, callbacks.onFolk, callbacks.onPark, callbacks.onHouse && {
      ...callbacks.onHouse,
      happened(flags) {
        if (flags & (news.rung | news.rush)) audio.race('bell')
        if (flags & news.hit) audio.race('shuttle')
        if (flags & (news.bite | news.knocked)) audio.race('rock')
        if (flags & news.drop) audio.race('coin')
        if (flags & news.lost) audio.stinger('fail')
        if (flags & news.taken) audio.stinger('dark')
        if (flags & news.relit) audio.stinger('lit')
        if (flags & news.won) audio.stinger('stamp')
        if (flags & news.placed) audio.fishing('ratchet')
        callbacks.onHouse!.happened(flags)
      },
    }, callbacks.onCircus)
  lobby.setRaceAudioListener(audio.race, audio.setRaceRoll)
  let globalMuted = false
  let concertMuted = false
  const concertAudio = createConcertAudio({
    getDistanceMeters: () => {
      const point = lobby.getPlayerPosition()
      return Math.hypot(point.x - concertStageAnchor.x, point.z - concertStageAnchor.z)
    },
    onShowMode: mode => lobby.setConcertShowMode(mode),
  })

  function applyAtmosphere(level: number, force = false) {
    const clamped = Math.max(0, Math.min(1, level))
    if (!force && Math.abs(clamped - appliedNight) < 0.0005) return
    appliedNight = clamped
    cast.alpha = 0.29 - 0.21 * clamped
    lighting.setAtmosphere(clamped)
    venue.setAtmosphere(clamped)
    lobby.setAtmosphere(clamped)
    architecture.setFloodlightGlow(clamped)
    badminton.applyFloodlightNight(clamped)
  }

  const badminton = createBadmintonRuntime({
    scene, camera, courtLookAt, courtCameraBase, geometry, player, athlete,
    audio, venue, net, tape, shadow, castShadow, netPostFallbacks,
    sharedModules, stadiumModules, query,
    onAtmosphere: applyAtmosphere,
    onNeedsRender: () => { needsRender = true },
    onWarmLobby: () => lobby.warm(),
    callbacks,
  })
  applyAtmosphere(0, true)
  // Nothing of the stadium outside the picture is drawn.
  for (const mesh of scene.meshes) if (mesh instanceof Mesh) cutScenery(mesh)

  const lobbyReadyPromise = lobby.ready.then(() => {
    if (scene.isDisposed) return
    lobbyReady = true
    if (inLobby) lobby.frame()
  }).catch((error) => { console.error('lobby ready failed', error) })
  lobby.warm()
  const drawable = waitForScene(scene)
  void drawable.then(() => makeFarLooks(scene)).catch((error) => { console.warn('Far looks unavailable.', error) })
    .then(() => lobbyReadyPromise).then(() => { if (!scene.isDisposed) parkShapes(scene) })
  const ready = Promise.all([drawable, lobbyReadyPromise]).then(() => undefined)

  // Quality governor: slow frames step the scene down one level at a time (see perf.ts).
  function setQuality(level: number) {
    quality = level
    lobby.setLite(reducedMotion || level >= 2)
    lobby.setEffects(shaderFx(level))
    lobby.setRaceQuality(level)
    venue.showCrowd(level < 2)
    venue.setFloodlightEffects(shaderFx(level).bloom)
    badminton.setQuality(level)
    sizeCanvas()
  }
  const forced = Number(query.get('quality'))
  const coarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  let deviceRatio = window.devicePixelRatio
  let sharpCeiling = forced >= 1 ? 1 : 2
  let sharp: readonly number[] = [1]
  let downgrades = 0
  let lastDowngradeReason: string | null = null
  const courtPacing: RenderPacing = { fps: 0, next: 0 }
  function syncGovernorDiag() {
    frameDiagnostics?.setGovernor({
      quality,
      sharp: quality >= 1 ? 1 / 1.45 : sharp[sharp.length - 1],
      downgrades,
      lastReason: lastDowngradeReason,
    })
  }
  const governor = makeGovernor(setQuality, 0, step => {
    sharpCeiling = sharp[step]
    sizeCanvas()
  }, (reason, value) => {
    downgrades++
    lastDowngradeReason = `${reason}:${value}`
    syncGovernorDiag()
  })

  function sizeCanvas() {
    deviceRatio = window.devicePixelRatio
    const width = canvas.clientWidth, height = canvas.clientHeight
    if (width > 0 && height > 0) {
      sharp = canvasSharpSteps(width, height, deviceRatio, coarsePointer, sharpCeiling)
      governor.setSpare(quality >= 1 ? 0 : sharp.length - 1)
      const scale = quality >= 1 ? 1.45 : 1 / sharp[sharp.length - 1]
      if (engine.getHardwareScalingLevel() !== scale) engine.setHardwareScalingLevel(scale)
      else engine.resize()
    }
    syncGovernorDiag()
    needsRender = true
  }
  sizeCanvas()
  lobby.setEffects(shaderFx(0))
  if (forced >= 1 && forced <= 3) {
    for (let level = 1; level <= forced; level++) setQuality(level)
  }
  const resize = new ResizeObserver(() => {
    sizeCanvas()
    frameCourt()
    if (lobbyReady && inLobby) lobby.frame()
  })
  resize.observe(canvas)
  let menuPaused = false
  let drewLobby = false
  function syncClock() {
    drewLobby = false
    const hidden = document.hidden || menuPaused
    badminton.setClockHidden(hidden)
    if (!hidden) needsRender = true
  }
  function syncVisibility() {
    syncClock()
  }
  document.addEventListener('visibilitychange', syncVisibility)
  syncVisibility()

  let fishingOpen = false
  let studioOpen = false
  let gokuActive = false
  let reportedGokuForm: 'base' | 'gold' | 'transforming' = 'base'
  let reportedGokuCast = false
  let reportedGokuAvailable = false
  let harryActive = false
  let reportedHarryAvailable = false
  let reportedHarryAiming = false
  let reportedHarryBusy = false
  function currentGokuForm(): 'base' | 'gold' | 'transforming' {
    if (!gokuActive) return 'base'
    return inLobby ? lobby.gokuState() : athlete.gokuState()
  }
  function currentGokuCasting(): boolean {
    if (!gokuActive) return false
    return inLobby ? lobby.gokuCasting() : athlete.gokuCasting()
  }
  function currentGokuAvailable(): boolean {
    if (!gokuActive) return false
    return inLobby ? lobby.gokuAvailable() : badminton.canGokuAct
  }
  function notifyGokuForm(force = false) {
    const form = currentGokuForm()
    if (!force && form === reportedGokuForm) return
    reportedGokuForm = form
    callbacks.onGokuForm?.(form)
  }
  function notifyGokuState(force = false) {
    const casting = currentGokuCasting()
    if (force || casting !== reportedGokuCast) {
      reportedGokuCast = casting
      callbacks.onGokuCast?.(casting)
    }
    const available = currentGokuAvailable()
    if (force || available !== reportedGokuAvailable) {
      reportedGokuAvailable = available
      callbacks.onGokuAvailable?.(available)
    }
  }
  function cancelGokuCast() {
    if (!gokuActive) return
    athlete.cancelGokuKamehameha()
    lobby.cancelGokuKamehameha()
    if (reportedGokuCast) {
      reportedGokuCast = false
      callbacks.onGokuCast?.(false)
    }
  }
  function copyGokuForm(fromLobby: boolean) {
    const form = (fromLobby ? lobby.gokuState() : athlete.gokuState()) === 'gold' ? 'gold' : 'base'
    athlete.setGokuForm(form)
    lobby.setGokuForm(form)
    reportedGokuForm = form
    callbacks.onGokuForm?.(form)
  }
  function notifyHarryState(force = false) {
    const state = inLobby && harryActive ? lobby.harryState() : { available: false, aiming: false, busy: false }
    if (!force && state.available === reportedHarryAvailable && state.aiming === reportedHarryAiming && state.busy === reportedHarryBusy) return
    reportedHarryAvailable = state.available
    reportedHarryAiming = state.aiming
    reportedHarryBusy = state.busy
    callbacks.onHarryState?.(state)
  }
  engine.runRenderLoop(() => {
    if (deviceRatio !== window.devicePixelRatio) sizeCanvas()
    if (document.hidden || fishingOpen || studioOpen) {
      drewLobby = false
      return
    }
    // The game menu freezes the clock and simulation, but keeps drawing the
    // last frame so a fullscreen resize never leaves a blank canvas behind it.
    if (menuPaused) {
      if (needsRender) {
        needsRender = false
        if (inLobby) {
          if (lobbyReady) lobby.renderFrozen()
        } else {
          scene.render()
          noteDrawnFrame()
          frameDiagnostics?.draw('badminton')
        }
      }
      return
    }
    const delta = engine.getDeltaTime()
    if (inLobby) {
      // Sample the engine tick after a draw, never the interval between paced draws.
      const measured = drewLobby
      const force = needsRender
      needsRender = false
      drewLobby = lobbyReady && lobby.render(delta / 1000, performance.now(), coarsePointer, force)
      if (measured && !force) governor.frame(delta)
      if (gokuActive) {
        notifyGokuForm()
        notifyGokuState()
      } else if (reportedGokuCast || reportedGokuAvailable) notifyGokuState()
      notifyHarryState()
      return
    }
    drewLobby = false
    badminton.step(delta)
    if (needsRender && drawDue(courtPacing, performance.now(), 60, false)) {
      const nightFactor = badminton.nightFactor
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
      const renderStarted = frameDiagnostics ? performance.now() : 0
      scene.render()
      noteDrawnFrame()
      if (frameDiagnostics) frameDiagnostics.recordRender(performance.now() - renderStarted)
      frameDiagnostics?.draw('badminton')
      governor.frame(delta)
    }
    if (gokuActive) {
      notifyGokuForm()
      notifyGokuState()
    } else if (reportedGokuCast || reportedGokuAvailable) notifyGokuState()
    notifyHarryState()
  })

  return {
    ready,
    walkToShip: lobby.walkToShip,
    walkToCity: lobby.walkToCity,
    walkToStop: lobby.walkToStop,
    walkToFishing: lobby.walkToFishing,
    walkToRace: lobby.walkToRace,
    setFishingOpen(open) {
      fishingOpen = open
      if (!open) needsRender = true
      lobby.stopWalking()
    },
    phoSound: audio.pho,
    setFriends: lobby.setFriends,
    setDoorLit: lobby.setDoorLit,
    setHouse: lobby.setHouse,
    startLevel: lobby.startLevel,
    leaveHouse: lobby.leaveHouse,
    enterHouse: lobby.enterHouse,
    layRoom: lobby.layRoom,
    prepareRoom: lobby.prepareRoom,
    hearRoom: lobby.hearRoom,
    nextInRoom: lobby.nextInRoom,
    guardDo: lobby.guardDo,
    houseSpots: lobby.houseSpots,
    guardPick: lobby.guardPick,
    guardUse: lobby.guardUse,
    guardShoot: lobby.guardShoot,
    guardPull: lobby.guardPull,
    guardDrop: lobby.guardDrop,
    guardStart: lobby.guardStart,
    guardWelcome: lobby.guardWelcome,
    guardSkip: lobby.guardSkip,
    guardDemo: lobby.guardDemo,
    guardNext: lobby.guardNext,
    guardReal: lobby.guardReal,
    setHousePaused: lobby.setHousePaused,
    setBitten: lobby.setBitten,
    playFlood: lobby.playFlood,
    skipFlood: lobby.skipFlood,
    throwFruit: lobby.throwFruit,
    throwAt: lobby.throwAt,
    actPark: lobby.actPark,
    fishingSound: audio.fishing,
    stingerSound: audio.stinger,
    unlockAudio: audio.unlock,
    returnToHall(spot = 'inside') {
      if (gokuActive) { copyGokuForm(false); cancelGokuCast() }
      if (harryActive) { athlete.cancelHarryActions(); lobby.cancelHarryActions() }
      lobby.warm()
      inLobby = true
      concertAudio.setActive(true)
      badminton.resetForLobby()
      lobby.reset(spot === 'park' ? lobby.getLocalPlayerPose()
        : spot === 'outside' ? startOutside : startInside)
      // Draw the outside spawn before queued model loads can delay the next animation frame.
      if (lobbyReady && spot === 'outside') lobby.render(0, performance.now(), coarsePointer, true)
    },
    start(opponent, enter, teachMovement, quickPlaySeed, soloSeed) {
      if (gokuActive) { copyGokuForm(true); cancelGokuCast() }
      if (harryActive) { athlete.cancelHarryActions(); lobby.cancelHarryActions() }
      lobby.stopWalking()
      lobby.liftCemetery()
      inLobby = false
      concertAudio.setActive(false)
      badminton.start(opponent, enter, teachMovement, quickPlaySeed, frameCourt, soloSeed)
    },
    startPvp(view) {
      if (gokuActive) { copyGokuForm(true); cancelGokuCast() }
      if (harryActive) { athlete.cancelHarryActions(); lobby.cancelHarryActions() }
      lobby.stopWalking()
      lobby.liftCemetery()
      inLobby = false
      concertAudio.setActive(false)
      badminton.startPvp(view, frameCourt)
    },
    previewPvpSwing: badminton.previewPvpSwing,
    updatePvp: badminton.updatePvp,
    stopPvp: badminton.stopPvp,
    setGripColor(hex) {
      athlete.setGripColor(hex)
      lobby.setGripColor(hex)
      badminton.setGripColor(hex)
      needsRender = true
    },
    setAppearance(appearance) {
      badminton.setAppearance(appearance)
      lobby.setAppearance(appearance)
      const active = appearance.character === 'goku'
      if (gokuActive !== active) {
        gokuActive = active
        athlete.setGokuReduced(reducedMotion)
        lobby.setGokuReduced(reducedMotion)
        athlete.setGokuForm('base')
        lobby.setGokuForm('base')
        reportedGokuForm = 'base'
        callbacks.onGokuForm?.('base')
        reportedGokuCast = false
        callbacks.onGokuCast?.(false)
        reportedGokuAvailable = false
        callbacks.onGokuAvailable?.(false)
      }
      const harry = appearance.character === 'harry'
      if (harryActive !== harry) {
        harryActive = harry
        athlete.cancelHarryActions()
        lobby.cancelHarryActions()
        athlete.setHarryReduced(reducedMotion)
        lobby.setHarryReduced(reducedMotion)
        reportedHarryAvailable = false
        reportedHarryAiming = false
        reportedHarryBusy = false
        callbacks.onHarryState?.({ available: false, aiming: false, busy: false })
      }
      needsRender = true
    },
    harryAction(action) {
      if (!harryActive || !inLobby) return
      if (lobby.harryAction(action, performance.now())) needsRender = true
    },
    transformGoku() {
      if (!gokuActive || currentGokuForm() !== 'base' || currentGokuCasting()) return
      const now = performance.now()
      athlete.setGokuForm('base')
      lobby.setGokuForm('base')
      const started = inLobby ? lobby.startGokuTransform(now) : athlete.startGokuTransform(now)
      if (!started) return
      reportedGokuForm = 'transforming'
      callbacks.onGokuForm?.('transforming')
      needsRender = true
    },
    kamehamehaGoku() {
      if (!gokuActive || currentGokuForm() === 'transforming' || currentGokuCasting()) return
      if (!inLobby && !badminton.canGokuAct) return
      const now = performance.now()
      const started = inLobby ? lobby.startGokuKamehameha(now) : athlete.startGokuKamehameha(now)
      if (!started) return
      reportedGokuCast = true
      callbacks.onGokuCast?.(true)
      needsRender = true
    },
    setStudioOpen(open) {
      studioOpen = open
      if (!open) needsRender = true
    },
    setBestStreak(value) {
      badminton.setBestStreak(value)
      lobby.setBestStreak(Math.max(0, value))
    },
    sipJuice: lobby.sipJuice,
    strike: lobby.strike,
    seekFriend: lobby.seekFriend,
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
    setRaceThrottle: lobby.setRaceThrottle,
    setRaceBrake: lobby.setRaceBrake,
    setRaceDrift: lobby.setRaceDrift,
    resetRaceDrift: lobby.resetRaceDrift,
    setRaceBoost: lobby.setRaceBoost,
    setRaceCoinListener: lobby.setRaceCoinListener,
    raceHud: lobby.raceHud,
    setLobbyKey: lobby.setKey,
    setLobbyMove(x, y, skipIntro) {
      if (inLobby) lobby.setMove(x, y, skipIntro)
    },
    clearLobbyKeys: lobby.clearKeys,
    stopLobbyWalk: lobby.stopWalking,
    setLobbySprint: lobby.setSprint,
    leaveSafari: lobby.leaveSafari,
    leaveCircus: lobby.leaveCircus,
    skipLobbyIntro: lobby.skipIntro,
    getPlayerPosition: lobby.getPlayerPosition,
    enterPhoShift: lobby.enterPhoShift,
    leavePhoShift: lobby.leavePhoShift,
    showPhoShift: lobby.showPhoShift,
    nightSound: audio.night,
    nightAmbience: audio.nightAmbience,
    cemetery: lobby.cemetery,
    safari: lobby.safari,
    safariSound: audio.safari,
    befriend: lobby.befriend,
    getCameraHeading: lobby.getCameraHeading,
    getRadarPose: lobby.getRadarPose,
    getWalkWaypoints: lobby.getWalkWaypoints,
    social: lobby.social,
    club: lobby,
    stepReceiver: badminton.stepReceiver,
    dragReceiver: badminton.dragReceiver,
    swing: badminton.swing,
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
      badminton.setReducedMotion(value)
      lobby.setGokuReduced(value)
      athlete.setGokuReduced(value)
      lobby.setHarryReduced(value)
      athlete.setHarryReduced(value)
      needsRender = true
    },
    setMuted(value) {
      globalMuted = value
      audio.setMuted(value)
      concertAudio.setMuted(globalMuted || concertMuted)
      if (!value && badminton.active) audio.unlock()
    },
    setConcertMuted(value) {
      concertMuted = value
      concertAudio.setMuted(globalMuted || concertMuted)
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
