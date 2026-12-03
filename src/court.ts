import { makeCourtArchitecture } from './courtArchitecture'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { SpotLight } from '@babylonjs/core/Lights/spotLight'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateLines, CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete } from './athlete'
import type { ContactPose } from './athlete'
import { makeCourtAudio } from './audio'
import { makeCourtClock } from './courtClock'
import { color, makeGeometry, vector } from './geometry'
import { makeGym } from './gym'
import { makeVenue } from './venue'
import { makeLobby } from './lobby'
import { startInside } from './walkmap'
import { isPerfect } from './game'
import type { Side } from './game'
import { makeGovernor } from './perf'
import { clampReceiver, cornerX, guidedReceive, isAtReceiver, makeRallyMatch, openCornerLesson, openingServe, oppositeSide, rallyContact, rallyCue, rallyLiftAt, rallyShuttle, receiveSpacing, receiveX, serveWalkProgress } from './rally'
import type { MatchReview, MissReplay, Opponent, RallyReturn, RallyState, ShotReplay } from './rally'
import { makeShotPractice, replayDuration, replayFrame } from './shotPractice'
import type { PracticeResult } from './shotPractice'
import { makeOfficials } from './officials'
import type { RacketPose } from './racketOpponent'

export type TimingCue = 'closed' | 'open' | 'precise'
export type ReceiverGuide = { inPosition: boolean; showCorner?: boolean; positionLesson?: 'move' | 'confirm' }

type Callbacks = {
  onRally: (state: RallyState) => void
  onFinish: (review: MatchReview) => void
  onReplayEnd: () => void
  onPracticeEnd: (result: PracticeResult) => void
  onTimingWindow: (cue: TimingCue) => void
  onGuide: (guide: ReceiverGuide) => void
  onHall: (inside: boolean) => void
  onEntered: () => void
  onPaused: (paused: boolean) => void
}

export type GameController = {
  ready: Promise<void>
  prepare: (opponent: Opponent) => Promise<void> | undefined
  start: (opponent: Opponent, enter: boolean) => void
  unlockAudio: () => void
  returnToHall: () => void
  viewReplay: (replay: ShotReplay) => void
  practiceMiss: (miss: MissReplay) => void
  closeTraining: () => void
  setGripColor: (hex?: string) => void
  tapLobby: (x: number, y: number) => void
  rotateLobby: (dx: number, dy: number) => void
  zoomLobby: (delta: number) => void
  resetLobbyCamera: () => void
  setLobbyKey: (code: string, pressed: boolean) => void
  clearLobbyKeys: () => void
  stepReceiver: (direction: -1 | 1) => void
  dragReceiver: (fraction: number) => void
  swing: (side: Side, timestamp?: number) => void
  setReducedMotion: (value: boolean) => void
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
  scene.clearColor = new Color4(0.047, 0.09, 0.105, 1)
  scene.skipPointerMovePicking = true

  const camera = new FreeCamera('camera', vector(0, 2.54, 11.4), scene)
  const playingCamera = vector(0, 2.72, 11.4)
  const cameraFocus = Vector3.Zero()
  camera.minZ = 0.1

  function frameCourt() {
    const aspect = engine.getAspectRatio(camera)
    const portrait = Math.max(0, Math.min(1, (0.92 - aspect) / 0.42))
    camera.fov = Math.max(0.79, 2 * Math.atan((0.365 - 0.057 * portrait) / aspect))
    camera.position.copyFrom(playingCamera)
    camera.position.z += 2.95 * portrait
    cameraFocus.set(0, 1.42 - 0.20 * portrait, 0)
    camera.setTarget(cameraFocus)
  }

  const geometry = makeGeometry(scene)
  const { paint, box, ball, beam } = geometry
  const architecture = makeCourtArchitecture(geometry)
  const gym = makeGym(scene, geometry, { width: 18.8, back: -14.2, front: 13 }, architecture)
  const court = paint('court', '#257367', 0.08)
  court.specularColor = color('#163a32')
  court.specularPower = 24
  const apron = paint('lit court apron', '#28585b')
  const line = paint('chalk', '#d6ebcf', 0.1)
  const metal = paint('metal', '#172c36')
  const lime = paint('lime', '#c9fa56', 0.27)

  box('court surround', 0, -0.047, 0, 8.6, 0.045, 16.35, apron)
  box('court', 0, -0.025, 0, 6.1, 0.05, 13.4, court)
  for (const x of [-3.03, -2.58, 2.58, 3.03]) box('sideline', x, 0.003, 0, 0.04, 0.007, 13.4, line)
  for (const z of [-6.68, -5.94, -1.98, 1.98, 5.94, 6.68]) {
    box('baseline', 0, 0.003, z, 6.09, 0.007, 0.04, line)
  }
  for (const z of [-4.34, 4.34]) box('center line', 0, 0.003, z, 0.04, 0.007, 4.7, line)

  const venue = makeVenue(scene, geometry, gym, architecture)
  const courtModules = architecture.finish()
  const netPostFallbacks = [-1, 1].map((side) => {
    box('post cap', side * 3.07, 1.57, 0, 0.09, 0.055, 0.09, lime)
    return box('net post', side * 3.07, 0.78, 0, 0.075, 1.56, 0.075, metal)
  })

  const netLines: Vector3[][] = []
  for (let i = 0; i <= 54; i++) {
    const x = (i / 54 - 0.5) * 6.09
    netLines.push([vector(x, 0.79, 0), vector(x, 1.54, 0)])
  }
  for (let i = 0; i <= 7; i++) {
    const y = 0.79 + i * 0.106
    netLines.push([vector(-3.05, y, 0), vector(3.05, y, 0)])
  }
  const net = CreateLineSystem('net', { lines: netLines }, scene)
  net.color = color('#b1cac4')
  net.alpha = 0.55
  box('net tape', 0, 1.55, 0, 6.12, 0.043, 0.023, line)

  const skin = paint('skin', '#c88862')
  const hair = paint('hair', '#221f2b')
  const shorts = paint('shorts', '#223649')
  const shadow = paint('opponent shadow', '#21594f')
  const player = new TransformNode('receiver', scene)
  const athlete = makeAthlete(scene, geometry, player)
  const entryLight = new SpotLight('entrance spotlight', vector(0, 5.8, entryZ), vector(0, -1, 0), 0.55, 7, scene)
  entryLight.intensity = 0
  const query = new URLSearchParams(location.search)

  const server = new TransformNode('server', scene)
  const serverShirt = paint('opponent blue jersey', '#658ac0')
  ball('server shadow', 0, 0.009, 0, 0.77, 0.018, 0.49, shadow).parent = server
  ball('server jersey', 0, 1.24, 0, 0.48, 0.47, 0.29, serverShirt).parent = server
  ball('server neck', 0, 1.47, 0, 0.13, 0.15, 0.146, skin).parent = server
  ball('server head', 0, 1.61, 0.027, 0.235, 0.294, 0.24, skin).parent = server
  ball('server hair', 0, 1.68, -0.01, 0.246, 0.196, 0.25, hair).parent = server
  for (const side of [-1, 1]) {
    const knee = vector(side * 0.19, 0.57, side * 0.1 + 0.065)
    const ankle = vector(side * 0.23, 0.15, side * 0.14)
    beam('server shorts', vector(side * 0.105, 1.025, 0), knee, 0.17, shorts).parent = server
    beam('server calf', knee, ankle, 0.104, skin).parent = server
    ball('server shoe', ankle.x, 0.087, ankle.z + 0.024, 0.175, 0.137, 0.267, line).parent = server
  }
  beam('server off arm', vector(-0.19, 1.38, 0), vector(-0.29, 1.08, 0.06), 0.11, skin).parent = server
  const serveArm = new TransformNode('server racket arm', scene)
  serveArm.parent = server
  serveArm.position.set(0.187, 1.36, 0)
  beam('server sleeve', Vector3.Zero(), vector(0.11, -0.106, 0), 0.139, serverShirt).parent = serveArm
  beam('server forearm', vector(0.1, -0.1, 0), vector(0.25, 0.057, 0.122), 0.091, skin).parent = serveArm
  beam('server racket shaft', vector(0.24, 0.046, 0.12), vector(0.29, 0.252, 0.15), 0.024, metal).parent = serveArm
  const serverRacket = CreateTorus('server racket', { diameter: 0.27, thickness: 0.026, tessellation: 16 }, scene)
  serverRacket.parent = serveArm
  serverRacket.material = metal
  serverRacket.position.set(0.31, 0.361, 0.17)
  serverRacket.rotation.x = Math.PI / 2

  const cue = CreateTorus('contact ring', { diameter: 0.73, thickness: 0.035, tessellation: 32 }, scene)
  const cueMaterial = paint('contact timing', '#d3f65a', 0.6)
  cue.material = cueMaterial
  cue.rotation.x = Math.PI / 2
  const innerCue = CreateTorus('contact pulse', { diameter: 0.48, thickness: 0.021, tessellation: 24 }, scene)
  const innerCueMaterial = paint('contact pulse', '#eff9b4', 1)
  const precisionRing = color('#ffdc79')
  const normalRing = color('#d3f65a')
  const waitingRing = color('#a6b9af')
  innerCue.material = innerCueMaterial
  innerCue.rotation.copyFrom(cue.rotation)
  innerCue.position.copyFrom(cue.position)
  const footprints = new TransformNode('receive footprints', scene)
  const footMark = paint('receive footprint guide', '#ffdc79', 0.68)
  for (const side of [-1, 1]) {
    const z = athlete.baseZ + side * 0.11
    ball('receive toe', side * 0.17, 0.022, z - 0.10, 0.155, 0.023, 0.22, footMark).parent = footprints
    ball('receive heel', side * 0.17, 0.022, z + 0.042, 0.112, 0.023, 0.105, footMark).parent = footprints
  }
  const directions = new TransformNode('shot directions', scene)
  const directionArrows = new Map<Side, TransformNode>()
  const directionMark = paint('shot direction guide', '#c6ef9b', 0.42)
  for (const side of [-1, 1]) {
    const tip = vector(side * 2.14, 0.024, -4.78)
    const arrow = new TransformNode('open corner guide', scene)
    arrow.parent = directions
    for (const tail of [vector(side * 1.38, 0.024, -3.58), vector(side * 1.68, 0.024, -4.56),
      vector(side * 2.14, 0.024, -4.27)]) {
      beam('shot direction', tail, tip, 0.066, directionMark).parent = arrow
    }
    directionArrows.set(side === -1 ? 'left' : 'right', arrow)
  }

  const shuttle = new TransformNode('shuttle', scene)
  const shuttleOrientation = Quaternion.Identity()
  shuttle.rotationQuaternion = shuttleOrientation
  shuttle.scaling.setAll(1.25)
  const feathers = paint('feathers', '#f4ffe6', 0.62)
  const cork = ball('cork', 0, 0, 0, 0.15, 0.15, 0.15, lime)
  cork.parent = shuttle
  const skirt = CreateCylinder('feather skirt', { height: 0.19, diameterTop: 0.25, diameterBottom: 0.1, tessellation: 9 }, scene)
  skirt.position.y = 0.121
  skirt.material = feathers
  skirt.parent = shuttle

  const trackingShadow = paint('shuttle floor shadow', '#0b2327', 0.75)
  trackingShadow.alpha = 0.65
  trackingShadow.disableLighting = true
  const shuttleShadow = ball('shuttle shadow', 0, 0.014, 0, 0.42, 0.011, 0.33, trackingShadow)
  const landing = CreateTorus('landing mark', { diameter: 0.48, thickness: 0.047, tessellation: 24 }, scene)
  const landingMaterial = paint('landing marker', '#caef9c', 0.55)
  landing.material = landingMaterial
  const flash = CreateTorus('impact ripple', { diameter: 0.39, thickness: 0.026, tessellation: 24 }, scene)
  const flashMaterial = paint('impact luminous', '#f4ffba', 1.1)
  flash.material = flashMaterial
  flash.rotation.x = Math.PI / 2

  const tracePoints = Array.from({ length: 15 }, () => Vector3.Zero())
  const trace = CreateLines('fourth-shot trail', { points: tracePoints, updatable: true }, scene)
  trace.color = color('#f7df81')
  trace.setEnabled(false)
  const effects = [shuttle, shuttleShadow, cue, innerCue, landing, flash, trace, footprints, directions]
  const audio = makeCourtAudio()
  const lobby = makeLobby(engine, callbacks.onHall)
  let inLobby = true
  let lobbyReady = false
  let courtAvatar: Awaited<ReturnType<typeof import('./zinnia')['loadZinnia']>> | undefined
  const avatarReady = query.get('athlete') === 'procedural' ? Promise.resolve() : import('./zinnia')
    .then(async ({ loadZinnia }) => {
      courtAvatar = await loadZinnia(scene, geometry)
      athlete.follow(courtAvatar.update, { keepRacket: true })
    })
    .catch((error) => {
      if (!scene.isDisposed) console.warn('Court avatar unavailable.', error)
    })
  const officials = makeOfficials(scene, geometry)
  officials.setEnabled(false)
  type Rival = { root: TransformNode; pose?: RacketPose }
  const rivals: Partial<Record<Opponent, Rival>> = {}
  const pendingRivals: Partial<Record<Opponent, Promise<void>>> = {}
  const models = {
    kiki: () => import('./kiki').then(({ loadKiki }) => loadKiki),
    bruno: () => import('./bruno').then(({ loadBruno }) => loadBruno),
  }
  let currentRival: Rival | undefined
  let poseUmpire: Awaited<ReturnType<typeof import('./orson')['loadOrson']>> | undefined
  let pendingUmpire: Promise<void> | undefined
  let quality = 0

  function prepare(nextOpponent: Opponent) {
    if (rivals[nextOpponent]) return
    return pendingRivals[nextOpponent] ??= (async () => {
      pendingUmpire ??= import('./orson').then(async ({ loadOrson }) => {
        poseUmpire = await loadOrson(scene, geometry, officials.umpire)
      }).catch((error) => {
        if (!scene.isDisposed) console.warn('Orson unavailable.', error)
      })
      const root = new TransformNode(`${nextOpponent} stage`, scene)
      ball('opponent shadow', 0, 0.009, 0, 0.92, 0.018, 0.56, shadow).parent = root
      root.setEnabled(false)
      let pose: RacketPose | undefined
      await Promise.all([avatarReady, pendingUmpire, models[nextOpponent]().then(async (mount) => {
        pose = await mount(scene, geometry, root)
      }).catch((error) => {
        if (!scene.isDisposed) console.warn(`${nextOpponent} unavailable.`, error)
      })])
      if (scene.isDisposed) return
      await scene.whenReadyAsync()
      rivals[nextOpponent] = { root, pose }
    })()
  }

  let rallyMatch: ReturnType<typeof makeRallyMatch> | undefined
  let shownRally: RallyState | undefined
  let training: { kind: 'replay'; replay: ShotReplay; origin: number } |
    { kind: 'practice'; session: ReturnType<typeof makeShotPractice>; origin: number } | undefined
  const flightDirection = Vector3.Zero()
  let origin: number | undefined
  const courtClock = makeCourtClock()
  const courtNow = () => courtClock.at(performance.now())
  let entrance: { started: number; lastStep: number; applause: boolean } | undefined
  let receiverTarget = 0
  let receiverDistance = 0
  let receiverUpdatedAt = 0
  let nextStep = 0.2
  let reducedMotion = false
  let timingCue: TimingCue = 'closed'
  let guide: ReceiverGuide = { inPosition: false }
  let heardServe: number | undefined
  let heardAttack: number | undefined
  let strokeContact: ContactPose | undefined
  const corkAxis = vector(0, -1, 0)

  function setTimingWindow(cue: TimingCue) {
    if (timingCue === cue) return
    timingCue = cue
    callbacks.onTimingWindow(cue)
  }

  function drawOpponent(state: RallyState, at: number) {
    let { x, y, z } = state.launch
    let stride: number | undefined
    let swingSeconds = 0.18
    let contactLift = 0
    if (state.phase === 'incoming') {
      const sinceLaunch = state.positionLesson ? -Infinity : at - state.feed.start
      if (state.stroke === 1 && sinceLaunch < 0) {
        const progress = serveWalkProgress(state, at)
        x = state.opponentFrom.x + (x - state.opponentFrom.x) * smooth(progress)
        z = state.opponentFrom.z + (z - state.opponentFrom.z) * smooth(progress)
        if (progress > 0 && progress < 1 && Math.hypot(x - state.launch.x, z - state.launch.z) > 0.06) stride = progress
      }
      if (sinceLaunch >= -470) {
        swingSeconds = sinceLaunch < 0 ? 0.18 + 0.37 * (1 + sinceLaunch / 470) : 0.55
        if (sinceLaunch >= 0) {
          swingSeconds = sinceLaunch < 180 ? 0.55 + 0.22 * sinceLaunch / 180
            : 0.77 - 0.59 * Math.min(1, (sinceLaunch - 180) / 200)
        }
      }
      contactLift = smooth(Math.max(0, 1 - Math.abs(sinceLaunch) / 265))
      if (openingServe(state) && sinceLaunch > 260) {
        const shift = smooth(Math.min(1, (sinceLaunch - 260) / 620))
        x += (cornerX(state.cover) * 0.78 - x) * shift
        if (shift < 1) stride = shift
      }
    } else if (state.phase === 'return' && !state.openCorner) {
      const progress = Math.max(0, Math.min(1, (at - state.shot.at) / ((state.until - state.shot.at) * 0.78)))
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
    const aim = Math.atan2(receiveX(state.receive) - x, 10) * (1 + look * 1.7)
    if (currentRival?.pose) {
      const { apply, contactOffset } = currentRival.pose
      if (state.opponent === 'kiki') {
        const cos = Math.cos(aim), sin = Math.sin(aim)
        currentRival.root.position.set(x - (contactOffset.x * cos + contactOffset.z * sin), 0,
          z - (contactOffset.z * cos - contactOffset.x * sin))
        apply(stride, swingSeconds, aim, look * state.receive * 0.18 * (1 - contactLift),
          (y - contactOffset.y) * contactLift)
      } else {
        currentRival.root.position.set(x, 0, z - 0.82)
        apply(stride, swingSeconds, aim, look * state.receive * 0.18)
      }
    } else {
      server.position.set(x - 0.49, 0, z - 0.4)
      server.rotation.y = aim
      serveArm.rotation.set(swingSeconds, -0.21 * swingSeconds, -0.8 * swingSeconds + look * state.receive * 0.38)
    }
  }

  function setStrokeContact(state: RallyReturn) {
    const toward = rallyShuttle(state, state.shot.at + 45)
    const normal = vector(toward.x - state.from.x, (toward.y - state.from.y) * 0.45,
      toward.z - state.from.z).normalize()
    strokeContact = { cork: vector(state.from.x - player.position.x, state.from.y, state.from.z), normal, age: 0 }
    flash.position.set(state.from.x, state.from.y, state.from.z)
  }

  function animateRallySwing(state: RallyReturn) {
    setStrokeContact(state)
    audio.swing(state.openCorner ? 1 : 0.56, isPerfect(state.feed, state.shot))
  }

  function drawRally(at: number) {
    if (!rallyMatch) return
    const state = rallyMatch.advance(at, player.position.x)
    const pointResult = state.phase === 'point' || state.phase === 'finished' ? state.result : undefined
    if (state !== shownRally) {
      const previous = shownRally
      shownRally = state
      if (state.phase === 'incoming' && guidedReceive(state)) receiverTarget = receiveX(state.receive)
      callbacks.onRally(state)
      if (state.score !== previous?.score || state.stroke !== previous?.stroke) {
        venue.updateMatchBoard(state)
      }
      const tied = state.score.player === 3 && state.score.opponent === 3
      if (pointResult) {
        const age = at - pointResult.at
        if (pointResult.applause && !tied && age < 170) audio.applause()
        if (pointResult.finishingShot && age < finishingFeedbackDuration) audio.finishingStrike()
      }
      strokeContact = undefined
      if (state.phase === 'return') {
        animateRallySwing(state)
        if (state.stroke === rallyLiftAt) audio.rallyLift()
      } else if (state.phase === 'drop' && state.shot.side && previous?.phase !== 'drop') {
        audio.swing(0, false)
      }
    }

    if (state.phase === 'incoming' && !state.positionLesson && at >= state.feed.start && heardServe !== state.feed.start) {
      heardServe = state.feed.start
      if (at - state.feed.start < 220) audio.swing(0.35, false)
    } else if (state.phase === 'winner' && heardAttack !== state.struckAt) {
      heardAttack = state.struckAt
      if (at - state.struckAt < 220) audio.swing(0.8, true)
    }

    const timing = isAtReceiver(state.receive, player.position.x) ? rallyCue(state, at) : 'closed'
    drawRallyFrame(state, at, timing)
    if (state.phase === 'finished' && at - state.result.at >= 720) {
      origin = undefined
      callbacks.onFinish(rallyMatch.review)
    }
  }

  function drawRallyFrame(state: RallyState, at: number, timing = rallyCue(state, at)) {
    const { feed } = state
    const point = rallyShuttle(state, at)
    const pointResult = state.phase === 'point' || state.phase === 'finished' ? state.result : undefined
    const groundAt = state.phase === 'drop' || (state.phase === 'return' && state.openCorner) ? state.until : Infinity
    const landed = at - (pointResult?.at ?? groundAt)
    drawTrace(pointResult?.finishingShot, landed)
    setTimingWindow(timing)
    const firstServe = state.phase === 'incoming' && openingServe(state) && at < feed.start
    const inPosition = isAtReceiver(state.receive, player.position.x)
    const positionLesson = state.phase === 'incoming' ? state.positionLesson : undefined
    const receiving = state.phase === 'incoming'
    const playing = training?.kind !== 'replay'
    const confirmed = positionLesson === 'confirm'
    const showCorner = receiving && openCornerLesson(state) && playing && inPosition && !positionLesson &&
      at >= feed.start && feed.contact - at >= 720
    if (guide.positionLesson !== positionLesson || guide.inPosition !== inPosition || guide.showCorner !== showCorner) {
      guide = { positionLesson, inPosition, showCorner }
      callbacks.onGuide(guide)
    }
    footprints.setEnabled(receiving && playing && (confirmed || (!inPosition && (!guidedReceive(state) || Boolean(training)))))
    footMark.emissiveColor.set(confirmed ? 0.72 : 0.42, confirmed ? 0.63 : 0.32, confirmed ? 0.30 : 0.12)
    footprints.position.x = receiveX(state.receive)
    directions.setEnabled(showCorner)
    if (showCorner) {
      for (const [side, arrow] of directionArrows) arrow.setEnabled(side !== state.cover)
    }

    const settled = landed >= 0
    const holding = firstServe && serveWalkProgress(state, at) === 1
    const visible = !positionLesson && (holding || at >= feed.start && (!settled || landed < 80))
    shuttle.setEnabled(visible)
    shuttleShadow.setEnabled(visible && !holding)
    shuttle.position.set(point.x, point.y, point.z)
    shuttleShadow.position.set(point.x, 0.014, point.z)
    shuttleShadow.scaling.set(1 + point.y * 0.18, 1, 1 + point.y * 0.18)
    trackingShadow.alpha = 0.73 - Math.min(point.y * 0.075, 0.23)
    if (holding) shuttleOrientation.set(0, 0, 0, 1)
    else if (visible && !settled) {
      const before = rallyShuttle(state, at - 15)
      const after = rallyShuttle(state, at + 15)
      flightDirection.set(after.x - before.x, after.y - before.y, after.z - before.z)
      if (flightDirection.lengthSquared() > 0) {
        Quaternion.FromUnitVectorsToRef(corkAxis, flightDirection.normalize(), shuttleOrientation)
      }
      skirt.rotation.y = at * 0.017
    }
    landing.setEnabled(settled && landed < 420)
    landing.position.set(point.x, 0.031, point.z)
    landing.scaling.setAll(1 + Math.max(0, landed) / 370)
    landingMaterial.alpha = Math.max(0, 1 - landed / 420)

    const shot = state.phase === 'return' || state.phase === 'drop' ? state.shot : undefined
    const age = shot ? at - shot.at : 0
    if (strokeContact) strokeContact.age = age
    const running = playing && Math.abs(player.position.x - receiverTarget) > 0.012 && (!shot || age > 165)
    courtAvatar?.walk(receiverDistance, running)
    if (running) athlete.walk(receiverDistance, true, Math.sign(receiverTarget - player.position.x))
    else athlete.pose(state.phase === 'incoming' ? at - feed.contact : -1000, shot, age,
      strokeContact, 'standing', feed, firstServe ? smooth(Math.max(0, Math.min(1, (at - state.readyAt - 230) / 620))) : 0)
    drawTimingRing(state, at, timing, inPosition)
    flash.setEnabled(state.phase === 'return' && age < 155 && !reducedMotion)
    flash.scaling.setAll(1 + age / 155)
    flashMaterial.alpha = Math.max(0, 1 - age / 155)
    drawOpponent(state, at)
    const simplified = reducedMotion || quality >= 1
    const tied = state.score.player === 3 && state.score.opponent === 3
    const applause = pointResult?.applause && !tied ? landed : -1
    venue.rallyCrowd(at, point, applause, simplified, tied && at < state.feed.start)
    officials.pose(point, at, pointResult, simplified)
    const signal = landed < 0 || landed >= 1450 ? 0
      : simplified ? 1 : Math.min(1, landed / 105, (1450 - landed) / 280)
    poseUmpire?.(pointResult?.scorer, signal)
  }

  function drawTimingRing(state: RallyState, at: number, timing: TimingCue, inPosition: boolean) {
    const untilContact = state.feed.contact - at
    const visible = state.phase === 'incoming' && !state.positionLesson && inPosition && untilContact < 720 && (untilContact >= 0 || timing !== 'closed')
    cue.setEnabled(visible)
    innerCue.setEnabled(visible && timing === 'precise')
    if (!visible) return
    athlete.racketHead(cue.position)
    cue.position.x += 0.11
    cue.position.z += 0.07
    innerCue.position.copyFrom(cue.position)
    const progress = Math.max(0, untilContact / 720)
    cue.scaling.setAll(0.38 + progress * 0.97)
    cueMaterial.diffuseColor.copyFrom(timing === 'precise' ? precisionRing : timing === 'open' ? normalRing : waitingRing)
    cueMaterial.diffuseColor.scaleToRef(timing === 'closed' ? 0.18 : 0.75, cueMaterial.emissiveColor)
    cueMaterial.alpha = timing === 'closed' ? 0.72 : 0.98
    innerCue.scaling.setAll(0.45)
  }

  function drawTraining(now: number) {
    if (!training) return
    const elapsed = now - training.origin
    if (training.kind === 'replay') {
      const { replay } = training
      const { at, state } = replayFrame(replay, elapsed)
      if (state.phase === 'return' && !strokeContact) setStrokeContact(state)
      drawRallyFrame(state, at, rallyCue(replay.incoming, at))
      if (elapsed >= replayDuration(replay)) {
        training = undefined
        callbacks.onReplayEnd()
      }
    } else {
      const { session } = training
      const at = session.start + elapsed
      updateReceiver(now)
      const state = session.advance(at)
      drawRallyFrame(state, at, isAtReceiver(state.receive, player.position.x) ? rallyCue(state, at) : 'closed')
      if (session.result) {
        training = undefined
        callbacks.onPracticeEnd(session.result)
      }
    }
  }

  function drawTrace(shot: RallyReturn | undefined, age: number) {
    trace.setEnabled(Boolean(shot && age >= 0 && age < finishingFeedbackDuration && !reducedMotion))
    if (!trace.isEnabled() || !shot) return
    const head = Math.min(1, age / 260)
    const tail = Math.max(0, head - 0.33)
    for (const [index, vertex] of tracePoints.entries()) {
      const progress = tail + (head - tail) * index / (tracePoints.length - 1)
      const point = rallyShuttle(shot, shot.shot.at + (shot.until - shot.shot.at) * progress)
      vertex.set(point.x, point.y, point.z)
    }
    trace.alpha = Math.min(0.82, (finishingFeedbackDuration - age) / 130)
    CreateLines('fourth-shot trail', { points: tracePoints, instance: trace }, scene)
  }

  function drawEntrance(now: number) {
    const age = entrance ? now - entrance.started : 0
    const progress = entrance ? Math.min(1, age / entryDuration) : 0
    const distance = (entryZ - athlete.baseZ) * progress
    player.position.set(0, 0, -distance + entryZ - athlete.baseZ)
    const moving = Boolean(entrance) && progress < 1
    courtAvatar?.walk(distance, moving)
    if (moving) athlete.walk(distance, true)
    else athlete.pose(-1000)
    frameCourt()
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
      receiverUpdatedAt = now
      drawRally(0)
      callbacks.onEntered()
    }
  }

  function selectRival(opponent: Opponent) {
    currentRival?.root.setEnabled(false)
    currentRival = rivals[opponent]
    currentRival?.root.setEnabled(Boolean(currentRival.pose))
    server.setEnabled(!currentRival?.pose)
  }

  function resetMatch(opponent: Opponent) {
    rallyMatch = makeRallyMatch(opponent, { teachMovement: true })
    shownRally = undefined
    receiverTarget = receiverDistance = 0
    nextStep = 0.2
    player.position.setAll(0)
    strokeContact = undefined
    heardServe = heardAttack = undefined
    selectRival(opponent)
    officials.setEnabled(true)
    effects.forEach((effect) => effect.setEnabled(false))
    venue.updateMatchBoard(rallyMatch.state)
    setTimingWindow('closed')
  }

  function moveReceiver(target: number) {
    if (!courtClock.accepts(performance.now())) return
    if (training?.kind !== 'practice') {
      const state = rallyMatch?.state
      if (origin === undefined || !state || guidedReceive(state)) return
    }
    updateReceiver(courtNow())
    receiverTarget = clampReceiver(target)
    rallyMatch?.clearNotice()
  }

  function updateReceiver(now: number) {
    const clock = training?.kind === 'practice' ? training : undefined
    const start = clock ? clock.origin - clock.session.start : origin
    if (start === undefined || now <= receiverUpdatedAt) return
    const state = clock?.session.state ?? rallyMatch?.state
    const lockedUntil = (state?.phase === 'return' || state?.phase === 'drop') && state.shot.side
      ? start + state.shot.at + 165 : 0
    const delta = Math.max(0, now - Math.max(receiverUpdatedAt, lockedUntil))
    receiverUpdatedAt = now
    const shift = receiverTarget - player.position.x
    const travel = Math.min(Math.abs(shift), delta * 0.0066)
    player.position.x += Math.sign(shift) * travel
    receiverDistance += travel
    if (receiverDistance >= nextStep) {
      nextStep = receiverDistance + 0.56
      audio.step()
    }
  }

  function recoverReceiver() {
    const x = player.position.x
    receiverTarget = Math.sign(x) * Math.max(0, Math.abs(x) - 0.48)
  }

  let needsRender = true
  let courtPropsRequested = false
  function requestCourtProps() {
    if (courtPropsRequested) return
    courtPropsRequested = true
    if (query.get('scoreboardShell') !== 'original') {
      void import('./courtProps').then(({ loadCourtProps }) => loadCourtProps(scene, {
        board: venue.boardFallback,
        chair: venue.chairFallback,
        posts: netPostFallbacks,
      }, query.get('scoreboardShell') === 'clipped', () => { needsRender = true }))
        .catch((error) => {
          if (!scene.isDisposed) console.warn('Court props unavailable.', error)
        })
    }
    if (query.get('courtArchitecture') !== 'original') {
      void import('./courtModuleModels').then(({ loadCourtModules }) =>
        loadCourtModules(scene, courtModules, () => { needsRender = true }))
        .catch((error) => {
          if (!scene.isDisposed) console.warn('Court architecture unavailable.', error)
        })
    }
  }
  const ready = lobby.ready.then(() => {
    if (scene.isDisposed) return
    lobby.reset()
    lobbyReady = true
  })
  // Prefetch the first opponent while the player walks to the hall.
  void prepare('kiki')?.catch((error) => {
    if (!scene.isDisposed) console.warn('Kiki preparation unavailable.', error)
  })

  // Quality governor: slow frames step the scene down one level at a time (see perf.ts).
  function setQuality(level: number) {
    quality = level
    engine.setHardwareScalingLevel(level >= 1 ? 1.45 : 1)
    lobby.setLite(reducedMotion || level >= 2)
    venue.showCrowd(level < 2)
    engine.resize()
    needsRender = true
  }
  const governor = makeGovernor(setQuality)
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
  function syncVisibility() {
    const hidden = document.hidden
    courtClock.setHidden(hidden, performance.now())
    if (!hidden) needsRender = true
    callbacks.onPaused(hidden)
  }
  document.addEventListener('visibilitychange', syncVisibility)
  syncVisibility()

  engine.runRenderLoop(() => {
    if (document.hidden) return
    const delta = engine.getDeltaTime()
    if (inLobby) {
      if (lobbyReady && lobby.render(Math.min(delta / 1000, 0.1), performance.now())) governor.frame(delta)
      return
    }
    if (entrance) {
      drawEntrance(courtNow())
      needsRender = true
    } else if (training) {
      drawTraining(courtNow())
      needsRender = true
    } else if (origin !== undefined) {
      const now = courtNow()
      updateReceiver(now)
      drawRally(now - origin)
      needsRender = true
    }
    if (needsRender) {
      needsRender = false
      scene.render()
      governor.frame(delta)
    }
  })

  return {
    ready,
    prepare,
    unlockAudio: audio.unlock,
    returnToHall() {
      inLobby = true
      training = undefined
      origin = undefined
      entrance = undefined
      lobby.reset(startInside)
    },
    start(opponent, enter) {
      lobby.stopWalking()
      inLobby = false
      requestCourtProps()
      training = undefined
      entrance = undefined
      origin = undefined
      resetMatch(opponent)
      const now = courtNow()
      if (enter) {
        entrance = { started: now, lastStep: 0, applause: false }
        drawEntrance(now)
      } else {
        frameCourt()
        origin = now
        receiverUpdatedAt = now
        drawRally(0)
      }
      needsRender = true
    },
    viewReplay(replay) {
      inLobby = false
      lobby.stopWalking()
      selectRival(replay.incoming.opponent)
      frameCourt()
      player.position.x = 'drop' in replay ? replay.drop.attempt?.playerX ?? receiveX(replay.incoming.receive) : receiveX(replay.incoming.receive)
      strokeContact = undefined
      training = { kind: 'replay', replay, origin: courtNow() }
    },
    practiceMiss(replay) {
      frameCourt()
      selectRival(replay.incoming.opponent)
      const lane = receiveX(replay.incoming.receive)
      receiverTarget = player.position.x = replay.drop.attempt?.reason === 'position' ? replay.drop.attempt.playerX : lane
      receiverDistance = 0
      nextStep = 0.2
      strokeContact = undefined
      audio.unlock()
      receiverUpdatedAt = courtNow()
      training = { kind: 'practice', session: makeShotPractice(replay), origin: receiverUpdatedAt }
    },
    closeTraining() {
      training = undefined
      const state = rallyMatch?.state
      if (state?.phase === 'finished') {
        selectRival(state.opponent)
        player.position.x = receiverTarget
        drawRallyFrame(state, state.result.at + 1300)
        needsRender = true
      }
    },
    setGripColor(hex) {
      athlete.setGripColor(hex)
      lobby.setGripColor(hex)
      needsRender = true
    },
    tapLobby(x, y) {
      if (inLobby) lobby.tap(x, y)
    },
    rotateLobby: lobby.rotate,
    zoomLobby: lobby.zoomCamera,
    resetLobbyCamera: lobby.resetCamera,
    setLobbyKey: lobby.setKey,
    clearLobbyKeys: lobby.clearKeys,
    stepReceiver(direction) {
      moveReceiver((Math.round(receiverTarget / receiveSpacing) + direction) * receiveSpacing)
    },
    dragReceiver(fraction) {
      moveReceiver(receiverTarget + fraction * receiveSpacing * 4)
    },
    swing(side, timestamp = performance.now()) {
      if (!courtClock.accepts(timestamp)) return
      timestamp = courtClock.at(timestamp)
      if (training) {
        if (training.kind === 'practice') {
          const { session } = training
          const at = session.start + timestamp - training.origin
          updateReceiver(timestamp)
          const previous = session.state
          const state = session.swing(at, side, player.position.x)
          if (state !== previous && state.phase === 'return') animateRallySwing(state)
          if (state !== previous && state.phase === 'drop' && state.shot.side) audio.swing(0, false)
          drawTraining(courtNow())
          needsRender = true
        }
        return
      }
      if (origin === undefined || !rallyMatch) return
      updateReceiver(timestamp)
      const previous = rallyMatch.state
      const state = rallyMatch.swing(timestamp - origin, side, player.position.x)
      if (state !== previous && state.phase === 'return' && previous.phase !== 'return' && !openCornerLesson(state)) recoverReceiver()
      drawRally(timestamp - origin)
      needsRender = true
    },
    setReducedMotion(value) {
      reducedMotion = value
      lobby.setLite(value || quality >= 2)
      if (value) trace.setEnabled(false)
    },
    setMuted(value) {
      audio.setMuted(value)
      if (!value && origin !== undefined) audio.unlock()
    },
    dispose() {
      document.removeEventListener('visibilitychange', syncVisibility)
      resize.disconnect()
      lobby.dispose()
      audio.dispose()
      engine.dispose()
    },
  }
}
