import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Viewport } from '@babylonjs/core/Maths/math.viewport'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { makeAthlete, landAfter, stepAt } from './athlete'
import { makeCourtAudio } from './audio'
import { color, makeGeometry, vector } from './geometry'
import { makeGym } from './gym'
import { makeVenue } from './venue'
import { makeLobby } from './lobby'
import type { CourtLabels, LobbyAction, LobbyView } from './lobby'
import { makeShuttleMotion } from './shuttle'
import { cameraBlend, chooseSmash, highlightContactAge, highlightDuration, highlightsPerRound, presentationAge } from './highlight'
import type { Smash } from './highlight'
import { dropDuration, falling, incoming, isPerfect, judge, missAt, perfectWindow, returnTime, returning, timingWindowFor } from './game'
import type { Feed, Point, Shot, Side } from './game'
import { makeGovernor } from './perf'
import { makeTargetScene } from './targetScene'
import { isBrokenTarget, isGoldTarget, judgeTarget, targetChoices } from './targets'
import type { GameMode, TargetOutcome } from './targets'

export type ShotFeedback = { x: number; y: number; perfect: boolean; streak: number; target?: TargetOutcome }
export type TimingCue = 'closed' | 'open' | 'precise'

type Callbacks = {
  onFeed: (index: number) => void
  onShot: (shot: Shot, feedback: ShotFeedback) => void
  onFinish: (score: number, mode: GameMode) => void
  onHighlight: (smash?: Smash) => void
  onTimingWindow: (cue: TimingCue) => void
  onGate: (action?: LobbyAction) => void
  onCourtLabels: (labels: CourtLabels) => void
  onDepart: (mode: GameMode) => void
  onEnter: (mode: GameMode) => void
}

export type GameController = {
  ready: Promise<void>
  start: (mode: GameMode) => void
  returnToLobby: () => void
  setLobbyView: (view: LobbyView) => void
  chooseCourt: (mode: GameMode) => void
  tapLobby: (x: number, y: number) => void
  rotateLobby: (dx: number, dy: number) => void
  zoomLobby: (delta: number) => void
  resetLobbyCamera: () => void
  setLobbyKey: (code: string, pressed: boolean) => void
  clearLobbyKeys: () => void
  stopLobbyWalk: () => void
  walkLobbyTo: (mode: GameMode) => void
  swing: (side: Side, timestamp?: number) => void
  setReducedMotion: (value: boolean) => void
  setMuted: (value: boolean) => void
  dispose: () => void
}

export function mountCourt(canvas: HTMLCanvasElement, rounds: Record<GameMode, Feed[]>, callbacks: Callbacks): GameController {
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

  const cameraBase = vector(0, 4.95, 11.35)
  const camera = new FreeCamera('camera', cameraBase.clone(), scene)
  const courtFocus = vector(0, 0.38, -1)
  const shotFocus = Vector3.Zero()
  const shotCamera = Vector3.Zero()
  const courtForward = Vector3.Zero()
  const shotForward = Vector3.Zero()
  const framing = Vector3.Zero()
  const angles = [vector(1.4, 0.67, 3.15), vector(3.07, -0.63, 2.04), vector(2.85, 0.22, 2.2)]
  let cameraOnHighlight = false
  let courtFov = 0.83
  let mode: GameMode = 'arcade'
  let feeds = rounds.arcade
  camera.minZ = 0.1

  function frameCourt() {
    const aspect = engine.getAspectRatio(camera)
    // Frame the right-hand contact and the full drop path on tall screens.
    const portrait = Math.min(1, Math.max(0, (0.95 - aspect) / 0.25))
    if (targetMode()) {
      cameraBase.set(0.77, 3.45, 9.28)
      courtFocus.set(0.36, 0.72 - 0.34 * portrait, -0.7)
      courtFov = Math.max(0.87, 2 * Math.atan(0.295 / aspect))
    } else {
      cameraBase.set(0.33 * portrait, 4.95, 11.35)
      courtFocus.set(cameraBase.x, 0.38 - 0.96 * portrait, -1)
      courtFov = Math.max(0.83 + 0.21 * portrait, 2 * Math.atan(Math.tan(0.255) / aspect))
    }
    camera.position.copyFrom(cameraBase)
    camera.setTarget(courtFocus)
    courtFocus.subtractToRef(cameraBase, courtForward).normalize()
    camera.fov = courtFov
  }

  frameCourt()

  const geometry = makeGeometry(scene)
  const { paint, box, ball, beam } = geometry
  const gym = makeGym(scene, geometry, { width: 18.8, back: -14.2, front: 13 })
  const court = paint('court', '#257367', 0.08)
  const arcadeSurface = court.diffuseColor.clone()
  const targetSurface = color('#246579')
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

  const venue = makeVenue(scene, geometry, gym)
  for (const side of [-1, 1]) {
    box('net post', side * 3.07, 0.78, 0, 0.075, 1.56, 0.075, metal)
    box('post cap', side * 3.07, 1.57, 0, 0.09, 0.055, 0.09, lime)
  }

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
  const netLitColor = color('#b1cac4')
  const netMutedColor = color('#486d68')
  net.color.copyFrom(netLitColor)
  net.alpha = 0.55
  const netTape = box('net tape', 0, 1.55, 0, 6.12, 0.043, 0.023, line)
  const mutedTape = paint('muted net tape', '#547672')

  const marks = ([-2.25, 2.25]).map((x) => {
    const mark = CreateTorus('target', { diameter: 1.0, thickness: 0.035, tessellation: 32 }, scene)
    mark.material = lime
    mark.position.set(x, 0.026, -5.45)
    return mark
  })

  const targetPlates = { left: makeTargetScene(scene, geometry), right: makeTargetScene(scene, geometry) }

  const skin = paint('skin', '#c88862')
  const hair = paint('hair', '#221f2b')
  const shorts = paint('shorts', '#223649')
  const shadow = paint('opponent shadow', '#21594f')
  const athlete = makeAthlete(scene, geometry)
  // The skinned athlete is fetched the first time someone walks the lobby, never on the way to the play button.
  // It only replaces the procedural one outside a round; any failure or delay keeps the procedural athlete.
  const query = new URLSearchParams(location.search)
  const athleteChoice = query.get('athlete')
  let rig: { enable: (on: boolean) => void; update: Parameters<typeof athlete.follow>[0] } | undefined
  let rigReach = 0
  let rigRequested = false
  let rigApplied = false
  let rigDropped = false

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
  server.position.set(feeds[0].originX - 0.49, 0, -5.85)

  const cue = CreateTorus('contact ring', { diameter: 0.73, thickness: 0.035, tessellation: 32 }, scene)
  const cueMaterial = paint('contact timing', '#d3f65a', 0.6)
  cue.material = cueMaterial
  cue.rotation.x = Math.PI / 2
  const contactPoint = incoming(feeds[0], feeds[0].contact)
  cue.position.set(contactPoint.x, contactPoint.y, contactPoint.z)
  const innerCue = CreateTorus('contact pulse', { diameter: 0.48, thickness: 0.021, tessellation: 24 }, scene)
  const innerCueMaterial = paint('contact pulse', '#eff9b4', 1)
  innerCue.material = innerCueMaterial
  innerCue.rotation.copyFrom(cue.rotation)
  innerCue.position.copyFrom(cue.position)

  const shuttle = new TransformNode('shuttle', scene)
  const shuttleMotion = makeShuttleMotion()
  shuttle.rotationQuaternion = shuttleMotion.orientation
  const feathers = paint('feathers', '#f2fed9', 0.35)
  const whiteFeathers = paint('bright feathers', '#fbfdff', 0.39)
  const whiteCork = paint('glossy white cork', '#edf4ff', 0.39)
  whiteCork.specularColor = color('#ffffff')
  whiteCork.specularPower = 25
  const cork = ball('cork', 0, -0.065, 0, 0.15, 0.15, 0.15, lime)
  cork.parent = shuttle
  const skirt = CreateCylinder('feather skirt', { height: 0.19, diameterTop: 0.25, diameterBottom: 0.1, tessellation: 9 }, scene)
  skirt.position.y = 0.056
  skirt.material = feathers
  skirt.parent = shuttle

  const trackingShadow = paint('shuttle floor shadow', '#0b2327', 0.75)
  trackingShadow.alpha = 0.65
  trackingShadow.disableLighting = true
  const shuttleShadow = ball('shuttle shadow', 0, 0.014, 0, 0.34, 0.011, 0.26, trackingShadow)
  const landing = CreateTorus('landing mark', { diameter: 0.48, thickness: 0.047, tessellation: 24 }, scene)
  const landingMaterial = paint('landing marker', '#caef9c', 0.55)
  landing.material = landingMaterial
  const flash = CreateTorus('impact ripple', { diameter: 0.39, thickness: 0.026, tessellation: 24 }, scene)
  const flashMaterial = paint('impact luminous', '#f4ffba', 1.1)
  flash.material = flashMaterial
  flash.rotation.x = Math.PI / 2

  const effects = [shuttle, shuttleShadow, cue, innerCue, landing, flash]
  const audio = makeCourtAudio()
  const lobby = makeLobby(engine, callbacks.onGate, callbacks.onCourtLabels, (mode) => {
    audio.unlock()
    callbacks.onDepart(mode)
  }, callbacks.onEnter)
  let inLobby = true
  const rigSafe = () => inLobby || origin === undefined
  function applyRig() {
    if (!rig || !rigSafe()) return
    if (rigDropped) {
      if (!rigApplied) return
      athlete.unfollow()
      rig.enable(false)
      rigApplied = false
    } else if (!rigApplied) {
      rig.enable(true)
      athlete.follow(rig.update, rigReach)
      rigApplied = true
    }
  }
  function requestRig() {
    if (rigRequested || athleteChoice === 'procedural') return
    rigRequested = true
    void import('./rigged')
      .then(async ({ loadRiggedAthlete, racketReach }) => {
        const model = await loadRiggedAthlete(scene, 'casual2')
        rig = model
        rigReach = racketReach
        if (!rigSafe()) model.enable(false)
        // Compile its shaders while the lobby is on screen so the first round does not stall.
        await scene.whenReadyAsync()
        if (rigSafe()) applyRig()
        else model.enable(false)
      })
      .catch((error) => console.warn('Skinned athlete unavailable, using the procedural one.', error))
  }
  const projected = Vector3.Zero()
  const pointVector = Vector3.Zero()
  const identity = Matrix.Identity()
  const viewport = new Viewport(0, 0, 1, 1)
  let pendingTarget: { shot: Shot; outcome: TargetOutcome } | undefined
  let origin: number | undefined
  let index = 0
  let result: Shot | undefined
  let score = 0
  let streak = 0
  let perfect = false
  let reactionAt = -Infinity
  let reactionIntensity = 0
  let playedStep = false
  let playedRecovery = false
  let playedLanding = false
  let reducedMotion = false
  let smash: Smash = chooseSmash(feeds[0])
  let highlightsShown = 0
  let previousAngle = -1
  let timingCue: TimingCue = 'closed'
  let lessonContact: { cork: Vector3; normal: Vector3 } | undefined
  let presentedShot = false
  let highlight: {
    started: number
    shotAt: number
    reduced: boolean
    angle: number
    cork: Vector3
    normal: Vector3
  } | undefined
  let highlightTimer: number | undefined
  const corkAxis = vector(0, -1, 0)

  function resetCamera() {
    camera.position.copyFrom(cameraBase)
    if (!cameraOnHighlight) return
    camera.setTarget(courtFocus)
    camera.fov = courtFov
    cameraOnHighlight = false
  }

  function finishHighlight() {
    if (!highlight) return
    if (performance.now() - highlight.started < highlightDuration) return

    window.clearTimeout(highlightTimer)
    highlightTimer = undefined
    origin = highlight.started + highlightDuration - presentationAge(highlightDuration, highlight.reduced) -
      highlight.shotAt
    highlight = undefined
    resetCamera()
    callbacks.onHighlight()
  }

  function checkHighlightDeadline() {
    finishHighlight()
    if (highlight) {
      const remaining = highlightDuration - (performance.now() - highlight.started)
      highlightTimer = window.setTimeout(checkHighlightDeadline, Math.max(0, Math.ceil(remaining)))
    }
  }

  function frameHighlight(elapsed: number) {
    if (!highlight || reducedMotion || highlight.reduced) {
      resetCamera()
      return
    }
    const blend = cameraBlend(elapsed)
    if (blend <= 0) {
      resetCamera()
      return
    }
    const { cork, angle } = highlight
    cork.addToRef(angles[angle], shotCamera)
    const lowAngle = angle === 1
    shotFocus.set(cork.x - (lowAngle ? 0.42 : 0.4), cork.y - 0.46, cork.z - (lowAngle ? 0.16 : 0.32))
    Vector3.LerpToRef(cameraBase, shotCamera, blend, camera.position)
    // Blend directions so the distant court target cannot pull the close-up off the player.
    shotFocus.subtractToRef(shotCamera, shotForward).normalize()
    Vector3.SlerpToRef(courtForward, shotForward, blend, framing)
    camera.setTarget(framing.addInPlace(camera.position))
    camera.fov = courtFov + (lowAngle ? 0.12 : 0.1) * blend
    cameraOnHighlight = true
  }

  function setTimingWindow(cue: TimingCue) {
    if (timingCue === cue) return
    timingCue = cue
    callbacks.onTimingWindow(cue)
  }

  function targetMode() {
    return mode === 'targets'
  }

  function goldTarget() {
    return targetMode() && isGoldTarget(index)
  }

  function updateBoard() {
    venue.updateBoard(score, index + 1, feeds.length, targetMode())
  }

  function showFeed(feed: Feed) {
    setTimingWindow('closed')
    lessonContact = undefined
    smash = chooseSmash(feed)
    presentedShot = false
    Object.assign(contactPoint, incoming(feed, feed.contact))
    cue.position.set(contactPoint.x, contactPoint.y, contactPoint.z)
    innerCue.position.copyFrom(cue.position)
    server.position.x = feed.originX - 0.49
    marks[0].setEnabled(!targetMode() && feed.target === 'left')
    marks[1].setEnabled(!targetMode() && feed.target === 'right')
    targetPlates.left.hide()
    targetPlates.right.hide()
    if (targetMode()) {
      for (const { side, kind } of targetChoices(feed, index)) {
        targetPlates[side].show(side, kind, feed.lessonWindow !== undefined)
      }
    }
    cueMaterial.diffuseColor = color(goldTarget() ? '#ffd66e' : '#d3f65a')
    cueMaterial.emissiveColor = cueMaterial.diffuseColor.scale(0.6)
    updateBoard()
    playedStep = false
    playedRecovery = false
    playedLanding = false
  }

  function project(point: Point) {
    pointVector.set(point.x, point.y, point.z)
    Vector3.ProjectToRef(pointVector, identity, scene.getTransformMatrix(), viewport, projected)
    return {
      x: Math.min(0.79, Math.max(0.21, projected.x)),
      y: Math.min(0.83, Math.max(0.27, projected.y)),
    }
  }

  function resolveTarget(at: number) {
    if (!pendingTarget) return
    const { shot, outcome } = pendingTarget
    const feed = feeds[index]
    const impactAt = shot.timing === 'hit' ? shot.at + returnTime(feed, shot) : shot.at
    if (at < impactAt) return
    pendingTarget = undefined
    const broken = isBrokenTarget(outcome)
    const side = shot.timing === 'hit' ? shot.side ?? feed.target : feed.target
    if (outcome !== 'wrong') targetPlates[side].impact(outcome, impactAt)
    if (broken) {
      score++
      updateBoard()
    }
    if ((broken || outcome === 'graze') && at - impactAt < 220) {
      audio.targetImpact(broken ? 'broken' : 'graze', goldTarget() || outcome === 'bonus')
      if (goldTarget() && outcome === 'broken') {
        reactionAt = impactAt
        reactionIntensity = 1
      }
    }
    const point = shot.timing === 'hit' ? returning(feed, shot, impactAt) : contactPoint
    callbacks.onShot(shot, { ...project(point), perfect, streak, target: outcome })
  }

  function setResult(shot: Shot) {
    result = shot
    setTimingWindow('closed')
    const feed = feeds[index]
    perfect = isPerfect(feed, shot)
    streak = shot.timing === 'hit' ? streak + 1 : 0
    const outcome = targetMode() ? judgeTarget(feed, shot, index) : undefined
    if (outcome) {
      pendingTarget = { shot, outcome }
    } else {
      score += shot.points
      updateBoard()
    }
    const point = shot.timing === 'hit' ? incoming(feed, shot.at) : contactPoint
    if (shot.timing === 'hit' && feed.lessonWindow !== undefined) {
      shuttleMotion.update(feed, shot.at)
      const normal = corkAxis.applyRotationQuaternion(shuttleMotion.orientation)
      lessonContact = { cork: vector(point.x, point.y, point.z).addInPlace(normal.scale(0.14 * shuttle.scaling.x)), normal }
    }
    const decisive = outcome ? goldTarget() && outcome === 'broken' : perfect
    if (decisive && highlightsShown < highlightsPerRound) {
      shuttleMotion.update(feed, shot.at)
      const normal = corkAxis.applyRotationQuaternion(shuttleMotion.orientation)
      const cork = vector(point.x, point.y, point.z).addInPlace(normal.scale(0.14))
      const preferredAngle = smash === 'standing' ? 0 : smash === 'jump' ? 1 : 2
      const angle = preferredAngle === previousAngle ? (preferredAngle + 1) % angles.length : preferredAngle
      previousAngle = angle
      presentedShot = true
      highlight = { started: performance.now(), shotAt: shot.at, reduced: reducedMotion, angle, cork, normal }
      highlightsShown++
      callbacks.onHighlight(smash)
      checkHighlightDeadline()
    }
    if (shot.side) {
      const strength = shot.timing === 'hit' ? 1 - 0.58 * Math.abs(shot.at - feed.contact) / timingWindowFor(feed) : 0
      audio.swing(strength, perfect, streak, Boolean(highlight), !targetMode())
    }
    if (shot.timing === 'hit') {
      if (!targetMode()) {
        reactionAt = shot.at
        reactionIntensity = perfect ? 1 : Math.min(0.8, 0.14 * streak)
      }
      if (lessonContact) flash.position.copyFrom(lessonContact.cork)
      else flash.position.set(point.x, point.y, point.z)
    }
    if (outcome) resolveTarget(shot.at)
    else callbacks.onShot(shot, { ...project(point), perfect, streak })
  }

  function advance(at: number, automaticMiss: boolean) {
    while (at >= feeds[index].end) {
      if (!result) setResult({ timing: 'miss', points: 0, at: missAt(feeds[index]) })
      resolveTarget(at)
      if (index === feeds.length - 1) {
        origin = undefined
        effects.forEach((effect) => effect.setEnabled(false))
        marks.forEach((mark) => mark.setEnabled(false))
        targetPlates.left.hide()
        targetPlates.right.hide()
        athlete.pose(-1000)
        resetCamera()
        callbacks.onFinish(score, mode)
        return
      }
      index++
      result = undefined
      perfect = false
      showFeed(feeds[index])
      callbacks.onFeed(index)
    }

    const feed = feeds[index]
    if (automaticMiss && !result && at >= missAt(feed)) {
      setResult({ timing: 'miss', points: 0, at: missAt(feed) })
    }
  }

  function draw(at: number, wallTime?: number) {
    const feed = feeds[index]
    const lesson = feed.lessonWindow !== undefined
    if (targetMode()) {
      resolveTarget(at)
      targetPlates.left.draw(at, reducedMotion)
      targetPlates.right.draw(at, reducedMotion)
    }
    const fromContact = at - feed.contact
    const fromShot = result ? at - result.at : 0
    const hit = result?.timing === 'hit' ? result : undefined
    const point = hit ? returning(feed, hit, at) : falling(feed, at)
    const window = timingWindowFor(feed)
    const landed = hit ? fromShot - returnTime(feed, hit) : fromContact - window - dropDuration
    shuttle.position.set(point.x, point.y, point.z)
    skirt.rotation.y = shuttleMotion.update(feed, at, hit)
    const visible = landed < (lesson && hit ? 0 : 65)
    shuttle.setEnabled(visible)
    shuttleShadow.setEnabled(visible)
    shuttleShadow.position.x = point.x
    shuttleShadow.position.z = point.z
    shuttleShadow.scaling.set(1 + point.y * 0.18, 1, 1 + point.y * 0.18)
    trackingShadow.alpha = 0.58 - Math.min(point.y * 0.082, 0.26)

    landing.setEnabled(!(lesson && hit) && landed >= 0 && landed < 420)
    landing.position.set(point.x, 0.031, point.z)
    landing.scaling.setAll(1 + Math.max(0, landed) / 370)
    landingMaterial.alpha = Math.max(0, 1 - landed / 420)

    const active = Math.abs(fromContact) <= (goldTarget() ? perfectWindow : window)
    const precise = index === 2 && lesson && Math.abs(fromContact) <= perfectWindow
    setTimingWindow(!active || result ? 'closed' : precise ? 'precise' : 'open')
    const approach = Math.min(1, Math.max(0, (fromContact + 620) / (620 - window)))
    const failed = lesson && result && !hit && fromShot < 330
    cue.setEnabled((!result && fromContact <= window) || Boolean(failed))
    innerCue.setEnabled(!result && fromContact >= -620 && fromContact <= window)
    cueMaterial.alpha = failed ? 0.52 : active ? 1 : 0.19 + 0.23 * approach
    cue.scaling.setAll(active && !reducedMotion ? 1.1 : 1)
    innerCueMaterial.alpha = active ? 0.88 : 0.3 + 0.14 * approach
    innerCue.scaling.setAll(active || reducedMotion ? 1.04 : 2.6 - 1.56 * approach)

    if (!playedStep && fromContact >= stepAt) {
      playedStep = true
      if (!result && fromContact < stepAt + 90) audio.step()
    }
    if (!playedRecovery && fromContact >= -240) {
      playedRecovery = true
      if (!result && fromContact < -150) audio.step()
    }
    const touchdown = lesson ? Infinity : presentedShot ? (smash === 'jump' ? 164 : Infinity) : landAfter
    if (hit && !playedLanding && fromShot >= touchdown) {
      playedLanding = true
      if (fromShot < touchdown + 90) audio.step(true)
    }
    const contact = highlight ?? lessonContact
    const contactPose = contact && fromShot < highlightContactAge ? {
      kind: lesson ? 'standing' as const : smash, cork: contact.cork, normal: contact.normal, age: fromShot,
    } : undefined
    athlete.pose(fromContact, result, fromShot, contactPose, !lesson && highlightsShown < highlightsPerRound ? smash : undefined,
      presentedShot || Boolean(lessonContact))
    const feedAge = at - feed.start
    const serve = Math.sin(Math.PI * Math.min(1, feedAge / 320))
    server.rotation.y = 0.18 * serve
    serveArm.rotation.set(0.53 * serve, -0.21 * serve, -0.8 * serve)
    const flashDuration = lesson ? 125 : perfect ? 320 : 180
    flash.setEnabled(Boolean(hit) && fromShot < flashDuration && !(lesson && reducedMotion))
    const ripple = fromShot / flashDuration
    flash.scaling.setAll(1 + ripple * (perfect ? 2.2 : 1.2))
    flashMaterial.alpha = Math.min(1, Math.max(0, (1 - ripple) * (perfect ? 0.95 : 0.66)))

    const cheerAge = at - reactionAt
    const reaction = Math.min(1, cheerAge / 230) * Math.max(0, 1 - cheerAge / 1250)
    venue.crowd(at, Math.max(0, reaction) * reactionIntensity)
    if (highlight && wallTime !== undefined) {
      frameHighlight(wallTime - highlight.started)
      return
    }
    const shake = perfect && !reducedMotion && !lesson ? Math.max(0, 1 - fromShot / 170) * 0.033 : 0
    camera.position.set(cameraBase.x + Math.sin(fromShot * 0.115) * shake,
      cameraBase.y + Math.sin(fromShot * 0.086) * shake * 0.53, cameraBase.z)
  }

  marks.forEach((mark) => mark.setEnabled(false))
  effects.forEach((effect) => effect.setEnabled(false))
  venue.updateBoard(0, 1, feeds.length)

  let needsRender = true
  lobby.reset()
  const ready = Promise.all([scene.whenReadyAsync(), lobby.ready]).then(() => { lobby.layout() })

  // Quality governor: slow frames step the scene down one level at a time (see perf.ts).
  function setQuality(level: number) {
    engine.setHardwareScalingLevel(level >= 1 ? 1.45 : 1)
    lobby.setLite(level >= 2)
    venue.showCrowd(level < 2)
    if (level >= 3) {
      rigDropped = true
      applyRig()
    }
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
    if (inLobby) lobby.layout()
    needsRender = true
  })
  resize.observe(canvas)
  engine.runRenderLoop(() => {
    const delta = engine.getDeltaTime()
    if (inLobby) {
      if (lobby.render(Math.min(delta / 1000, 0.1), performance.now())) governor.frame(delta)
      return
    }
    if (origin !== undefined) {
      finishHighlight()
      const now = performance.now()
      if (highlight) {
        draw(highlight.shotAt + presentationAge(now - highlight.started, highlight.reduced), now)
      } else {
        const at = now - origin
        advance(at, true)
        if (origin !== undefined) draw(at)
      }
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
    start(nextMode) {
      inLobby = false
      applyRig()
      mode = nextMode
      feeds = rounds[nextMode]
      pendingTarget = undefined
      audio.unlock()
      index = 0
      score = 0
      streak = 0
      perfect = false
      reactionAt = -Infinity
      result = undefined
      window.clearTimeout(highlightTimer)
      highlightTimer = undefined
      highlight = undefined
      highlightsShown = 0
      previousAngle = -1
      cameraOnHighlight = false
      frameCourt()
      const targets = targetMode()
      court.diffuseColor.copyFrom(targets ? targetSurface : arcadeSurface)
      court.emissiveColor.copyFrom(court.diffuseColor).scaleInPlace(0.08)
      venue.setTargetLighting(targets)
      net.alpha = targets ? 0.23 : 0.55
      net.color.copyFrom(targets ? netMutedColor : netLitColor)
      netTape.material = targets ? mutedTape : line
      cork.material = targets ? whiteCork : lime
      skirt.material = targets ? whiteFeathers : feathers
      shuttle.scaling.setAll(targets ? 1.13 : 1)
      showFeed(feeds[0])
      origin = performance.now()
      draw(0)
    },
    returnToLobby() {
      inLobby = true
      lobby.reset()
      applyRig()
    },
    setLobbyView(view) {
      if (!inLobby) return
      lobby.setView(view)
      if (view === 'walk') requestRig()
    },
    chooseCourt(mode) {
      if (inLobby) lobby.select(mode)
    },
    tapLobby(x, y) {
      if (inLobby) lobby.tap(x, y)
    },
    rotateLobby: lobby.rotate,
    zoomLobby: lobby.zoomCamera,
    resetLobbyCamera: lobby.resetCamera,
    setLobbyKey: lobby.setKey,
    clearLobbyKeys: lobby.clearKeys,
    stopLobbyWalk: lobby.stopWalking,
    walkLobbyTo: lobby.walkTo,
    swing(side, timestamp = performance.now()) {
      finishHighlight()
      if (origin === undefined || highlight) return
      const at = timestamp - origin
      if (at < feeds[index].start) return
      advance(at, false)
      if (origin !== undefined && !result) setResult(judge(feeds[index], at, side))
    },
    setReducedMotion(value) {
      reducedMotion = value
      if (value) resetCamera()
    },
    setMuted(value) {
      audio.setMuted(value)
      if (!value && origin !== undefined) audio.unlock()
    },
    dispose() {
      window.clearTimeout(highlightTimer)
      resize.disconnect()
      lobby.dispose()
      audio.dispose()
      engine.dispose()
    },
  }
}
