import { poseRacerTrick } from '../rendering/racers/raceTrickPose'
import { cancelRaceJump, createRaceJump, raceJumpButton, raceJumpLift, raceJumpSpin, raceRampPositions, stepRaceJump, RACE_JUMP_TUNING } from '../gameplay/raceJump'
import { raceDiagnostics } from './raceDiagnostics'
import { raceProgressAt, shortRaceStart, useShortRaceTrial } from '../gameplay/shortRace'
import { raceRenderOrder, type OnlineRaceRound } from '../gameplay/onlineRaceRound'
import { raceTickMs } from '../gameplay/raceSimulation'
import { interpolateRaceCar } from './onlineRace.hot'
import { bubbleInterval, racerRigPose, rockGuide, sampleRacerRig } from '../rendering/racers/raceView.hot'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { clearRaceFx, emitDriftRelease, emitFinishConfetti, emitKiteWingBurst, emitPickup, raceFxColors, raceFxMatrices, raceFxOrigin, stepRaceFx } from '../rendering/fx/raceFx.hot'
import {
  ARENA, SEABED_TOP, approachYaw, countdownSeconds, createRaceClock,
  raceCameraEase, driftLat, shiftRaceClock, shiftRaceContactDeadlines, shiftRaceItemDeadlines, pitchAt as rawPitchAt, pointAt as rawPointAt, raceCamBack, rockBlocks, rockObstacles, rollAt as rawRollAt, SEA_Y,
  seaSurfaceAlpha, sectorAt, slopeFactor, streetHalfWidth, trackLength, turnDelta,
} from '../track/grandPrix'
import type { TrackPoint, TrackSample } from '../track/grandPrix'
import { trackPathFor, trackRollFor, type RaceTrackId } from '../track/tracks'
import type { makeGeometry } from '../../../geometry'
import type { RaceSound } from '../../../audio'
import { loadGlb } from '../../../loadGlb'
import binhMinhKiteUrl from '../../../assets/race/binh-minh-kite.glb?url'
import { loftData } from '../../../roundShapes'
import { cuts, solid } from '../../../blockShapes'
import { shade } from '../../../peopleShapes'
import { readAppearance, wearsClubShirt, type Appearance } from '../../../characterAppearance'
import { createNameTag } from '../../../nameTag'
import {
  createProceduralRaceModels,
  createProceduralRacerModels,
  loadRaceModels,
  loadRacerModels,
  type KartModelKey,
  type KartModelTemplates,
  type RacerModelKey,
  type RacerModelTemplates,
} from '../rendering/racers/raceModels'
import { buildGhostIdentifierMesh, buildRacerCharacterMeshes, buildRacerNumberMesh, buildRacerTireMarks, ELDER_LOOKS, lookFromAppearance, racerArm, type RacerLook } from '../rendering/racers/raceRacerArt'
import {
  advanceRaceCar, applySteadyHands, BELL_RANGE_M, CARVE_BOOST_MS, computeTopSpeed, createCarveState,
  closestDraftTarget, decideBotItemUse, DRAFT_BOOST_MS, DRAFT_REQUIRED_SEC, PUSH_OFF_WINDOW, driftBranchCount, evaluatePushOff, extendBoostUntil, hitsTailwindStrip, inSeabedShortcut,
  isInRumbleZone, isPushOffWindowOpen, KITE_TOW_MS, lanternRows, LANTERN_RESPAWN_MS,
  PEEL_WOBBLE_MS, PUSH_OFF_BOOST_MS, PUSH_OFF_EARLY_WOBBLE_MS, RACER_PROFILES, resetCarveState,
  resolveChairContact, stepChairContactMotion, ROCK_WOBBLE_MS, ROCK_XU_DROP, rollRaceItem, rubberBandFactor, seabedShortcutRange,
  shortcutCueState, SHUTTLE_WOBBLE_MS, startLightStateForCountdown, stepBotDecisionInto, stepCarve, stepDraft, stepEdgeRule, TAILWIND_BOOST_MS, tailwindStrips,
  THERMOS_BOOST_MS, wrappedDist,
  type BotDecision, type BotDecisionContext, type CarveLevel, type PaceClass, type RaceItemId,
} from '../gameplay/raceRules'
import {
  RACE_ANIM_TUNING,
  pickupMagnetStrength, pickupSameSurface, magnetPickupInRange,
  createManualDriftState,
  createRacerAnimState,
  driftTurboMultiplier,
  resetManualDriftState,
  resetRacerAnimState,
  DRIVE_PRESETS, type DrivePreset,
  applyRoadTurn,
  stepFreeDrive,
  stepManualDrift,
  stepRacerAnim,
  racerTorsoLean, racerWorldYawRate,
  type RacerAnimState,
} from '../gameplay/raceTuning'
import { GHOST_INTERVAL_SEC, sampleGhostAt, type ChairPartId, type CupRaceVariant, type RaceMode } from '../modes/raceModes'
import { inNeonTrial, NEON_TRIAL_BOOST_MS, trialSteer } from '../gameplay/raceNeonTrial'
import {
  canReopenKiteAfterTow,
  computeKiteSegment,
  evaluateTakeoffSpeed,
  isInKiteFlightGap,
  KITE_COLORS,
  KITE_CUE_ARROW_COUNT,
  KITE_FAIL_REASON_SPEED,
  KITE_MAX_SCREEN_WIDTH_RATIO,
  KITE_OPEN_RAD,
  KITE_RESCUE_FALL_SEC,
  KITE_RESCUE_SPEED_FACTOR,
  KITE_WIND_BOOST_MS,
  kiteFlightLift,
  kiteFlightPitch,
  kiteLaneOffsetForLap,
  kiteSpeedCue,
  resolveMissedTakeoffOutcome,
  sampleKiteStateInto,
  type GlideSpeedCue,
  type KiteSample,
  type KiteSampleInput,
} from '../gameplay/raceKite'
import { neonRaceViewLayer, DRIFT_TIERS, NEON, neonAccent, neonFx as neonFxForQuality, neonQualityForGovernor, rivalNeon, type NeonQuality } from '../rendering/neon/raceNeon'
import { createNeonTrackLayer, type NeonTrackLayer } from '../rendering/neon/raceNeonTrackLayer'
import { pushTrailSample } from '../rendering/fx/raceTrails.hot'

const driveSampleA: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const driveSampleB: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseSample: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
const poseYawQuat = new Quaternion()
const posePitchQuat = new Quaternion()
const poseRollQuat = new Quaternion()
const alongDeck = new Vector3(0, 0, 1)

export type RaceStartOptions = {
  online?: OnlineRaceRound
  readPreset?: () => DrivePreset
  shortTrial?: boolean
  trackId?: RaceTrackId
  mode?: RaceMode
  paceClass?: PaceClass
  laps?: number
  nightLighting?: boolean
  extraLanterns?: boolean
  classicEdge?: boolean
  steadyHands?: boolean
  flyover?: boolean
  podium?: boolean
  ghostSamples?: readonly [number, number][] | null
  equippedParts?: readonly ChairPartId[]
  playerColors?: { jersey?: string; skin?: string }
  playerAppearance?: Partial<Appearance>
  seed?: number
  // Phase 3 Neon Circuit: the whole-track neon skin runs for every race unless
  // `?neon=off` turns it off. `neonVariant` picks the shared material set's
  // emissive gain (and the lobby applies its atmosphere while racing).
  neon?: boolean
  neonVariant?: CupRaceVariant
  // `?neon=trial`: the same neon skin plus a repeatable keep-centre autopilot
  // so the lap can be captured hands-free.
  trialNeon?: boolean
  trialBloom?: boolean
  trialBounce?: boolean
  // P0.3 A/B toggle: `false` runs control A (no festival kite / wind lane).
  kite?: boolean
}

export type RaceResult = {
  seconds: number
  place: number
  total: number
  bestLap?: number
  coins?: number
  aborted?: boolean
  order?: number[]
  pinkCarves?: number
  tricksLanded?: number
  drifts?: number
  driftBoosts?: number
  playerParticipated?: boolean
  xuCount?: number
  ghostSamples?: [number, number][]
  sectorSplits?: number[]
  failed?: boolean
  failReason?: string
}

export type CityRaceHudState = {
  lap: number
  laps: number
  place: number
  total: number
  sector: number
  progress: number[]
  edge: boolean
  guide: string
  rock: boolean
  underwater: boolean
  countdown: number
  pushOffOpen: boolean
  pushOffClosesAt?: number
  flyover: boolean
  finalStretch: boolean
  cameraBlendAt?: number
  podium: boolean
  boost: boolean
  carveLevel: CarveLevel
  driftGuide?: boolean
  carveSign: number
  drafting: boolean
  draftFill?: number
  draftSuccess?: boolean
  finish?: { place: number; seconds: number; show: boolean }
  trickOpen: boolean
  wobble: boolean
  xuCount?: number
  item: RaceItemId | null
  itemCharges: number
  itemSpinning: boolean
  incomingThreat: boolean
  callout: string
  speed: number
  trackId?: RaceTrackId
  elapsedSec: number
  glideCue: GlideSpeedCue
  glideSpeedPct: number
  gliding: boolean
}

export type UnderwaterHandles = {
  uwPlants: { node: TransformNode; phase: number; amp: number }[]
  uwAnemones: { node: TransformNode; phase: number }[]
  uwFish: { node: TransformNode; tail: Mesh; cx: number; cy: number; cz: number; r: number; speed: number; phase: number; bobPhase: number }[]
  uwCrabs: { node: TransformNode; hx: number; hz: number; x: number; z: number }[]
  uwJellies: { node: TransformNode; cx: number; cy: number; cz: number; r: number; phase: number }[]
  uwRay?: { node: TransformNode; wingL: Mesh; wingR: Mesh }
  uwTurtle?: TransformNode
  uwCausticTex?: DynamicTexture
  uwCausticMesh?: Mesh
  uwNeonFloor?: Mesh
  uwSnellTex?: DynamicTexture
  uwSnellMesh?: Mesh
  uwGodrayMat?: StandardMaterial
  uwGodrays: Mesh[]
}

export type CityRaceHost = {
  scene: Scene
  geometry: ReturnType<typeof makeGeometry>
  extra: Mesh[]
  coinMeshes: Mesh[]
  gpStats: { slabs: number; railParts: number; coins: number[] }
  neonTrack: boolean
  startLightsMesh: Mesh[]
  startWait: StandardMaterial
  startGo: StandardMaterial
  onSeaSurfaceAlpha?: (alpha: number) => void
  underwater: UnderwaterHandles
}

export function createCityRace(host: CityRaceHost) {
  const { scene, geometry, extra, coinMeshes, gpStats, neonTrack, startLightsMesh, startWait, startGo, onSeaSurfaceAlpha, underwater } = host
  let activeTrackId: RaceTrackId = 'city'
  let grandPrixPath: readonly TrackPoint[] = trackPathFor('city')
  let activeRollFn: (s: number) => number = trackRollFor('city')
  const pointAt = (s: number, _pts?: readonly TrackPoint[], out?: TrackSample) => rawPointAt(s, grandPrixPath, out)
  const pitchAt = (s: number, _pts?: readonly TrackPoint[], span?: number) => rawPitchAt(s, grandPrixPath, span)
  const rollAt = (s: number) => activeRollFn(s)
  const { paint, box } = geometry
  const {
    uwPlants, uwAnemones, uwFish, uwCrabs, uwJellies,
    uwRay, uwTurtle, uwCausticTex, uwCausticMesh, uwNeonFloor, uwSnellTex, uwSnellMesh, uwGodrayMat, uwGodrays,
  } = underwater

  // --- Dynamic racers: the player and two residents race the Grand Prix loop ---
  const materials = new Map<string, StandardMaterial>()
  const racerMat = (hex: string, glow = 0) => {
    const key = glow ? `${hex}|${glow}` : hex
    let material = materials.get(key)
    if (!material) {
      material = paint(`racer ${key}`, hex, glow)
      materials.set(key, material)
    }
    return material
  }
  // Soft radial contact shadow keeps the chair planted on the deck instead of
  // floating over it; it pitches with the deck because it rides the root.
  const racerShadowMat = paint('racer shadow', '#000000')
  {
    const texture = new DynamicTexture('racer shadow texture', { width: 64, height: 64 }, scene, true)
    const ctx = texture.getContext()
    const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31)
    gradient.addColorStop(0, 'rgba(4,10,20,0.62)')
    gradient.addColorStop(0.55, 'rgba(4,10,20,0.4)')
    gradient.addColorStop(1, 'rgba(4,10,20,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    texture.hasAlpha = true
    texture.update()
    racerShadowMat.diffuseTexture = texture
    racerShadowMat.useAlphaFromDiffuseTexture = true
  }
  // Player-only lime ring on the deck under the chair (alpha, emissive) so
  // "which one is me" reads at a glance even in a pack.
  const racerRingMat = paint('racer player ring', '#d3f65a', 0.5)
  racerRingMat.alpha = 0.5
  racerRingMat.backFaceCulling = false
  // Shared vertex-color material for baked racer character parts (torso, head, legs).
  const racerCharMat = new StandardMaterial('racer char mat', scene)
  racerCharMat.diffuseColor = Color3.White()
  racerCharMat.emissiveColor = new Color3(0.13, 0.15, 0.19)
  racerCharMat.specularColor = Color3.Black()

  // Forma 3D racer models (sport wheelchair frame, spoked wheel, elder headgear/scarf) + fallbacks.
  let racerTemplates: RacerModelTemplates = createProceduralRacerModels(scene)

  // Neon Circuit racer accents: the player defaults to Electric Cyan until they
  // pick a custom outfit colour; each rival keeps its own jersey hue lifted into
  // a luminous neon so its wheels, tail light, number and trail identify it.
  const racerAccents: string[] = []
  // Selective bloom plumbing; declared before the racer builders because
  // makeCity mounts racer meshes before the trial layer installs the hook.
  let glowHook: ((mesh: Mesh, factor: number) => void) | undefined
  let unglowHook: ((mesh: Mesh) => void) | undefined
  // Meshes mounted with the per-racer neon/energy materials that should join
  // the selective glow layer once it exists (and leave it when rebuilt).
  const racerGlowMeshes = new Map<Mesh, number>()

  function racerAccentFor(index: number): string {
    return index === 0 ? NEON.cyan : rivalNeon(index)
  }
  function applyRacerAccent(index: number, hex: string) {
    racerAccents[index] = hex
  }

  const plateMat = racerMat('#181e27')
  const digitMat = new StandardMaterial('racer number ink', scene)
  digitMat.disableLighting = true
  digitMat.emissiveColor = Color3.FromHexString('#e4ecee').scale(0.78)

  // Rolling wheels per racer, spun from the distance driven so the
  // chair reads as a wheelchair in motion from the chase camera.
  const racerBlur: Mesh[][] = []
  const racerBoostRims: Mesh[][] = []
  const racerWheels: TransformNode[][] = []
  const racerVisuals: TransformNode[] = []
  const rigs: { torso: TransformNode; shoulders: TransformNode[]; elbows: TransformNode[] }[] = []
  type RacerVisualSlots = {
    root: TransformNode
    index: number
    torso: TransformNode
    chairSlot: TransformNode
    frontWheel: TransformNode
    wheelSlots: TransformNode[]
    headMesh?: Mesh
    charSlot: TransformNode
    legsSlot: TransformNode
    hatSlot: TransformNode
    scarfSlot: TransformNode
    sleeveMeshes: Mesh[]
    skinMeshes: Mesh[]
    look: RacerLook
    isPlayer: boolean
  }
  const racerSlots: RacerVisualSlots[] = []

  function registerRacerGlow(mesh: Mesh, factor: number) {
    racerGlowMeshes.set(mesh, factor)
    glowHook?.(mesh, factor)
  }
  function unregisterRacerGlow(mesh: Mesh) {
    if (!racerGlowMeshes.delete(mesh)) return
    unglowHook?.(mesh)
  }
  function disposeSlotChildren(slot: TransformNode) {
    for (const child of slot.getChildMeshes()) {
      unregisterRacerGlow(child as Mesh)
      child.dispose()
    }
    for (const child of slot.getChildTransformNodes()) child.dispose()
  }

  function mountRacerFormaPart(
    key: RacerModelKey,
    parent: TransformNode,
    teamMat: StandardMaterial,
    teamMeshName?: string,
    rimGlow = 1.65,
  ) {
    const tpl = racerTemplates[key]
    const base = tpl.base.clone(`${key}_base`)
    base.parent = parent
    base.setEnabled(true)
    base.isPickable = false
    if (tpl.team) {
      const team = tpl.team.clone(teamMeshName ?? `${key}_team`)
      team.name = teamMeshName ?? `${key}_team`
      team.parent = parent
      team.material = teamMat
      team.setEnabled(true)
      team.isPickable = false
      if (neonTrack && rimGlow > 0 && (key === 'chairWheel' || key === 'chairFrame')) registerRacerGlow(team, rimGlow)
    }
  }

  function mountFrontWheel(parent: TransformNode, material?: StandardMaterial, rimGlow = 1.65) {
    const tpl = racerTemplates.chairWheel
    const wheel = tpl.base.clone('racer front wheel')
    wheel.parent = parent
    wheel.scaling.setAll(0.714)
    wheel.isPickable = false
    wheel.setEnabled(true)
    if (tpl.team) {
      const team = tpl.team.clone('front push rim')
      team.name = 'front push rim'
      team.parent = parent
      team.scaling.setAll(0.714)
      if (material) team.material = material
      team.isPickable = false
      team.setEnabled(true)
      if (neonTrack && rimGlow > 0) registerRacerGlow(team, rimGlow)
    }
  }

  function populateRacerVisuals(slot: RacerVisualSlots) {
    const { look } = slot
    const accent = racerAccents[slot.index] ?? NEON.cyan
    const teamMat = neonTrack ? racerMat('#1A2236') : racerMat(look.jersey, 0.2)
    const accentMat = racerMat(accent, 0.9)
    const skinMat = racerMat(look.skin)

    // Opaque painted frame and separate, freely rolling front wheel.
    disposeSlotChildren(slot.chairSlot)
    mountRacerFormaPart('chairFrame', slot.chairSlot, neonTrack ? accentMat : racerMat('#626b75'), undefined, slot.isPlayer ? 0.85 : 0)
    disposeSlotChildren(slot.frontWheel)
    mountFrontWheel(slot.frontWheel, neonTrack ? accentMat : racerMat('#8a949d'), slot.isPlayer ? 2.15 : 1.15)

    // 2) Twin spoked racing wheels (keep team mesh named 'push rim' for tests)
    for (let w = 0; w < slot.wheelSlots.length; w++) {
      disposeSlotChildren(slot.wheelSlots[w])
      mountRacerFormaPart('chairWheel', slot.wheelSlots[w], neonTrack ? accentMat : racerMat('#8a949d'), 'push rim', slot.isPlayer ? 2.15 : 1.15)
      if (neonTrack) buildRacerTireMarks(scene, look, racerCharMat).parent = slot.wheelSlots[w]
    }

    // 3) Baked character torso, head, and seated legs
    disposeSlotChildren(slot.charSlot)
    disposeSlotChildren(slot.legsSlot)
    const kit = neonTrack ? { ...look, jersey: shade(look.jersey, 0.39), trim: '#526685' } : look
    const charMeshes = buildRacerCharacterMeshes(scene, `${look.number}_${slot.isPlayer ? 'p' : 'e'}_${slot.index}`, kit, racerCharMat, neonTrack, accent)
    charMeshes.torsoMesh.parent = slot.charSlot
    charMeshes.headMesh.parent = slot.charSlot
    slot.headMesh = charMeshes.headMesh
    charMeshes.legsMesh.parent = slot.legsSlot
    if (neonTrack) {
      // Keep the plate upright independently of shoulder lean.
      const plate = buildRacerNumberMesh(scene, `${look.number}_${slot.index}`, look.number, plateMat, digitMat)
      plate.parent = slot.chairSlot
      plate.position.set(0, 0.32, -0.15)
    }

    disposeSlotChildren(slot.hatSlot)
    if (!neonTrack && look.headgear !== 'none') {
      mountRacerFormaPart(look.headgear, slot.hatSlot, teamMat)
    }
    disposeSlotChildren(slot.scarfSlot)
    if (!neonTrack && look.scarf) {
      mountRacerFormaPart('elderScarf', slot.scarfSlot, teamMat)
    }

    // 5) Articulated arm sleeves & forearms
    for (const m of slot.sleeveMeshes) m.material = teamMat
    for (const m of slot.skinMeshes) m.material = skinMat
    if (neonTrack) {
      for (const part of [slot.charSlot, slot.legsSlot, slot.chairSlot, slot.frontWheel, ...slot.wheelSlots]) {
        for (const mesh of part.getChildMeshes()) mesh.layerMask |= neonRaceViewLayer
      }
    }
  }

  function makeRacer(profile: (typeof RACER_PROFILES)[number]) {
    const isPlayer = profile.index === 0
    const look: RacerLook = isPlayer
      ? lookFromAppearance(undefined, profile.jersey, profile.ink)
      : (ELDER_LOOKS[profile.id] ?? lookFromAppearance(undefined, profile.jersey, profile.ink))
    const root = new TransformNode(`wheelchair racer ${profile.number}`, scene)
    const shadow = CreateGround('racer shadow', { width: 1.42, height: 1.97 }, scene)
    shadow.position.set(0, neonTrack ? 0.055 : 0.026, 0.23)
    shadow.material = racerShadowMat
    shadow.isPickable = false
    shadow.parent = root

    const visual = new TransformNode(`racer ${profile.number} trick visual`, scene)
    visual.parent = root
    racerVisuals.push(visual)
    const chairSlot = new TransformNode(`racer ${profile.number} chair`, scene)
    chairSlot.parent = visual

    // Twin cambered spoked racing wheels (~8 deg athletic inward tilt at top).
    const wheels: TransformNode[] = []
    const wheelSlots: TransformNode[] = []
    for (const side of [-1, 1]) {
      const camber = new TransformNode(`racer ${profile.number} camber`, scene)
      camber.parent = visual
      camber.position.set(side * 0.38, 0.335, -0.02)
      camber.rotation.z = side * Math.PI / 15
      const spin = new TransformNode(`racer ${profile.number} wheel`, scene)
      spin.parent = camber
      const holder = new TransformNode(`racer ${profile.number} wheel holder`, scene)
      holder.parent = spin
      if (side < 0) holder.rotation.y = Math.PI
      wheels.push(spin)
      wheelSlots.push(holder)
    }
    const frontWheel = new TransformNode(`racer ${profile.number} front axle`, scene)
    frontWheel.parent = visual
    frontWheel.position.set(0, 0.244, 1.08)
    wheels.push(frontWheel)
    racerWheels.push(wheels)

    const legsSlot = new TransformNode(`racer ${profile.number} legs`, scene)
    legsSlot.parent = visual

    const torso = new TransformNode('racer torso', scene)
    torso.parent = visual
    torso.position.set(0, 0.49, -0.03)
    const shoulders: TransformNode[] = []
    const elbows: TransformNode[] = []
    rigs.push({ torso, shoulders, elbows })

    const charSlot = new TransformNode(`racer ${profile.number} char`, scene)
    charSlot.parent = torso

    const hatSlot = new TransformNode(`racer ${profile.number} hat`, scene)
    hatSlot.parent = torso
    hatSlot.position.set(0, 0.72, 0.05)

    const scarfSlot = new TransformNode(`racer ${profile.number} scarf`, scene)
    scarfSlot.parent = torso
    scarfSlot.position.set(0, 0.41, 0.04)

    const sleeveMeshes: Mesh[] = []
    const skinMeshes: Mesh[] = []
    const gloveMat = neonTrack ? racerMat(racerAccentFor(profile.index), isPlayer ? 1.05 : 0.7) : racerMat('#ffffff')
    for (const side of [-1, 1]) {
      const shoulder = new TransformNode('shoulder', scene)
      shoulder.parent = torso
      shoulder.position.set(side * 0.345, 0.32, 0)
      shoulders.push(shoulder)
      // Trims are a shade in the corners, so the jersey and the skin keep following their materials.
      const sleeve = geometry.figure('racer upper arm', racerArm.sleeve(side, '#ffffff'), racerMat(look.jersey, 0.2))
      sleeve.parent = shoulder
      sleeveMeshes.push(sleeve)
      const elbow = new TransformNode('elbow', scene)
      elbow.parent = shoulder
      elbow.position.y = -0.23
      elbows.push(elbow)
      const fore = geometry.figure('racer forearm', racerArm.forearm('#ffffff'), racerMat(look.skin))
      fore.parent = elbow
      skinMeshes.push(fore)
      const glove = geometry.figure('racer glove', racerArm.glove(side, neonTrack && isPlayer ? '#91c4d0' : undefined), gloveMat)
      glove.parent = elbow
      if (neonTrack && isPlayer) registerRacerGlow(glove, 1.65)
    }

    if (isPlayer && !neonTrack) {
      // Sleek circular ground ring under the player's chair (replaces old ski bars).
      const ring = CreateTorus('racer player ring', { diameter: 1.22, thickness: 0.032, tessellation: 20 }, scene)
      ring.parent = root
      ring.position.y = neonTrack ? 0.062 : 0.035
      ring.scaling.y = 0.2
      ring.material = racerRingMat
      ring.isPickable = false
    }

    const accent = racerAccentFor(profile.index)
    applyRacerAccent(profile.index, accent)
    const slot: RacerVisualSlots = {
      root,
      index: profile.index,
      torso,
      chairSlot,
      frontWheel,
      wheelSlots,
      charSlot,
      legsSlot,
      hatSlot,
      scarfSlot,
      sleeveMeshes,
      skinMeshes,
      look,
      isPlayer,
    }
    racerSlots.push(slot)
    populateRacerVisuals(slot)

    root.scaling.setAll(1.12)
    extra.push(...root.getChildMeshes() as Mesh[])
    return root
  }
  const racers = RACER_PROFILES.map((p) => makeRacer(p))
  const raceRoot = new TransformNode('race props root', scene)

  // Forma 3D race models (thermos, shuttlecock, mango peel, kite, bell, pouch,
  // lantern, tailwind strip, podium, chair shop parts, and obstacle) + fallbacks.
  let raceTemplates: KartModelTemplates = createProceduralRaceModels(scene)
  const raceModelsAbort = new AbortController()
  scene.onDisposeObservable.addOnce(() => raceModelsAbort.abort())

  // Carve spark ring around the player's shadow (blue -> orange -> pink).
  const carveRingMat = paint('carve spark ring', '#42b8ff', 0.7)
  carveRingMat.alpha = 0.72
  carveRingMat.backFaceCulling = false
  const carveRingMesh = CreateTorus('carve spark ring', { diameter: 1.56, thickness: 0.06, tessellation: 18 }, scene)
  carveRingMesh.parent = racers[0]
  carveRingMesh.position.y = 0.045
  carveRingMesh.scaling.y = 0.25
  carveRingMesh.material = carveRingMat
  carveRingMesh.isPickable = false
  carveRingMesh.setEnabled(false)
  // Rim spark branches created lazily in ensureZoneProps() so initial walkway mesh count stays exact.
  let carveBranchMat: StandardMaterial | null = null
  const carveSparkBranches: { mesh: Mesh; side: number; tier: number }[] = []

  // Translucent ghost chair for Time Trial (uses cloned racing wheelchair silhouette).
  const ghostRoot = new TransformNode('wheelchair ghost', scene)
  ghostRoot.parent = raceRoot
  const ghostMat = paint('wheelchair ghost mat', '#9fe8ff', 0.5)
  ghostMat.alpha = 0.42
  ghostMat.backFaceCulling = false
  // Ghost identifier: a pale cyan-white rim light distinct from every racer
  // accent, so the Time Trial replay reads as a translucent hologram.
  const ghostNeonMat = new StandardMaterial('wheelchair ghost neon', scene)
  ghostNeonMat.diffuseColor = Color3.Black()
  ghostNeonMat.specularColor = Color3.Black()
  ghostNeonMat.disableLighting = true
  ghostNeonMat.emissiveColor = Color3.FromHexString('#C8F6FF').scale(1.15)
  const ghostEnergyMat = new StandardMaterial('wheelchair ghost energy', scene)
  ghostEnergyMat.diffuseColor = Color3.Black()
  ghostEnergyMat.specularColor = Color3.Black()
  ghostEnergyMat.disableLighting = true
  ghostEnergyMat.disableDepthWrite = true
  ghostEnergyMat.backFaceCulling = false
  ghostEnergyMat.alphaMode = Constants.ALPHA_ADD
  ghostEnergyMat.alpha = 0.34
  ghostEnergyMat.emissiveColor = Color3.FromHexString('#9FDFFF')
  function mountGhostLayer(tpl: { neon: Mesh | null; energy: Mesh | null }, parent: TransformNode) {
    if (tpl.neon) {
      const neon = tpl.neon.clone('ghost_neon')
      neon.parent = parent
      neon.material = ghostNeonMat
      neon.setEnabled(true)
      neon.isPickable = false
      registerRacerGlow(neon, 0.7)
    }
    if (tpl.energy) {
      const energy = tpl.energy.clone('ghost_energy')
      energy.parent = parent
      energy.material = ghostEnergyMat
      energy.setEnabled(true)
      energy.isPickable = false
      registerRacerGlow(energy, 0.5)
    }
  }
  function rebuildGhostVisuals() {
    disposeSlotChildren(ghostRoot)
    const fBase = racerTemplates.chairFrame.base.clone('ghost_frame')
    fBase.parent = ghostRoot
    fBase.material = ghostMat
    fBase.setEnabled(true)
    mountGhostLayer(racerTemplates.chairFrame, ghostRoot)
    for (const side of [-1, 1]) {
      const wBase = racerTemplates.chairWheel.base.clone('ghost_wheel')
      wBase.parent = ghostRoot
      wBase.position.set(side * 0.38, 0.335, -0.02)
      wBase.rotation.z = side * Math.PI / 15
      if (side < 0) wBase.rotation.y = Math.PI
      wBase.material = ghostMat
      wBase.setEnabled(true)
      mountGhostLayer(racerTemplates.chairWheel, wBase)
    }
    const frontAxle = new TransformNode('ghost front axle', scene)
    frontAxle.parent = ghostRoot
    frontAxle.position.set(0, 0.244, 1.08)
    mountFrontWheel(frontAxle, ghostMat)
    const gBody = geometry.shaped('ghost body', 0, 0.78, 0.04, solid('#ffffff', cuts.block, [[-0.21, 0.36, 0.22], [0.13, 0.4, 0.232], [0.21, 0.24, 0.18]], 0.026).shape, ghostMat)
    gBody.parent = ghostRoot
    gBody.isPickable = false
    const gHead = geometry.shaped('ghost head', 0, 1.15, 0.06, solid('#ffffff', cuts.block, [[-0.155, 0.28, 0.26], [-0.08, 0.3, 0.28], [0.17, 0.33, 0.31]], 0.028).shape, ghostMat)
    gHead.parent = ghostRoot
    gHead.isPickable = false
    const gId = buildGhostIdentifierMesh(scene, 'ghost', ghostNeonMat)
    gId.parent = ghostRoot
    gId.position.set(0, 0.56, -0.14)
    gId.isPickable = false
    registerRacerGlow(gId, 0.9)
  }
  rebuildGhostVisuals()
  ghostRoot.setEnabled(false)

  // Equipped chair shop part nodes (arrays so dual-wheel parts like rimGold mount on both wheels).
  const playerPartNodes = new Map<ChairPartId, Mesh[]>()
  let activeEquippedParts: ChairPartId[] = []
  let playerKiteMesh: Mesh | null = null
  let podiumMesh: Mesh | null = null
  let podiumMedalsRoot: TransformNode | null = null
  let podiumMedalRimMat: StandardMaterial | null = null
  const podiumMedalMats: StandardMaterial[] = []
  function ensurePodiumMedals(): TransformNode {
    if (podiumMedalsRoot) return podiumMedalsRoot
    // Front-facing podium medallions matching 2-1-3 left-to-right (right-handed -Z camera):
    // 1st (center) Gold, 2nd (+X, screen left) Silver, 3rd (-X, screen right) Bronze.
    // Built lazily so initial walkway mesh/material counts stay exact and reused across replays.
    podiumMedalsRoot = new TransformNode('podium medals', scene)
    podiumMedalsRoot.parent = raceRoot
    const medalSpecs = [
      { name: 'podium medal 1', x: ARENA.x, y: ARENA.floorTop + 0.90, z: ARENA.z - 0.785, d: 0.58, rimExtra: 0.14, hex: '#F7C948', glow: 0.38 },
      { name: 'podium medal 2', x: ARENA.x + 1.48, y: ARENA.floorTop + 0.58, z: ARENA.z - 0.74, d: 0.48, rimExtra: 0.08, hex: '#D6DCE5', glow: 0.28 },
      { name: 'podium medal 3', x: ARENA.x - 1.48, y: ARENA.floorTop + 0.40, z: ARENA.z - 0.74, d: 0.46, rimExtra: 0.08, hex: '#CD7F32', glow: 0.28 },
    ]
    podiumMedalRimMat ??= paint('podium medal rim', '#151B24', 0.1)
    for (let i = 0; i < medalSpecs.length; i++) {
      const ms = medalSpecs[i]
      const rim = CreateCylinder(`${ms.name} rim`, { diameter: ms.d + ms.rimExtra, height: 0.04, tessellation: 20 }, scene)
      rim.parent = podiumMedalsRoot
      rim.position.set(ms.x, ms.y, ms.z + 0.015)
      rim.rotation.x = Math.PI / 2
      rim.material = podiumMedalRimMat
      rim.isPickable = false
      const discMat = podiumMedalMats[i] ?? (podiumMedalMats[i] = paint(`${ms.name} mat`, ms.hex, ms.glow))
      const disc = CreateCylinder(ms.name, { diameter: ms.d, height: 0.05, tessellation: 20 }, scene)
      disc.parent = podiumMedalsRoot
      disc.position.set(ms.x, ms.y, ms.z)
      disc.rotation.x = Math.PI / 2
      disc.material = discMat
      disc.isPickable = false
    }
    podiumMedalsRoot.setEnabled(false)
    return podiumMedalsRoot
  }
  const stripMeshes: Mesh[] = []
  const obstacleMeshes: Mesh[] = []
  const obstacleRingMeshes: Mesh[] = []

  // P0.3-B Diều Én Bình Minh (two swept low-arch swallow wings mounted under the shoulders,
  // central V-notch, no strings/tail, cream #F4E6C4 fabric, outer half-sun #F79C18 edges,
  // charcoal #151B24 ribs) + 2 cyan #2BE8E0 wind-gate arrows with dark outline and flag.
  // Built lazily on the first kite-enabled race so initial walkway mesh count stays exact.
  let kiteSegment = computeKiteSegment(grandPrixPath)
  let festivalKiteRoot: TransformNode | null = null
  let festivalKiteFrame: TransformNode | null = null
  let kiteWingPivotL: TransformNode | null = null
  let kiteWingPivotR: TransformNode | null = null
  let kiteFabricGroupL: TransformNode | null = null
  let kiteFabricGroupR: TransformNode | null = null
  let kiteCueRoot: TransformNode | null = null
  const kiteCueArrows: TransformNode[] = []
  let kiteWindRing: Mesh | null = null
  let kiteRingFlareUntil = 0
  let glideWindRoot: TransformNode | null = null
  const glideWindStreaks: { mesh: Mesh; x: number; y: number; phase: number; speed: number }[] = []
  let kiteGlbState: 'idle' | 'loading' | 'loaded' | 'failed' = 'idle'
  let kiteFallbackFrame: TransformNode | null = null
  let kiteCueLapPlaced = -1
  let kiteOpenAtMs = -1
  let kiteOpenLap = -1
  let kiteTowWasActive = false
  let kiteReopenBlockedLap = -1
  let kiteResolvedLap = -1
  let kitePrevWrappedS = 0
  // Peak takeoff speed-check & multi-colored rival glider canopies (lazy-built).
  let glideLaunchLap = -1
  let glideLaunchOk = true
  let glideFallActive = false
  let glideFallElapsed = 0
  let glideFallX = 0
  let glideFallY = 0
  let glideFallZ = 0
  let glideFallYaw = 0
  const rivalGliders: (TransformNode | null)[] = []
  const RIVAL_GLIDER_COLORS = ['#F4E6C4', '#2BE8E0', '#FF6B4A', '#A855F7', '#4ADE80', '#FACC15']
  const kiteSampleInput: KiteSampleInput = {
    enabled: false,
    wrappedS: 0,
    totalM: 0,
    prevWrappedS: 0,
    lat: 0,
    lap: 0,
    segment: kiteSegment,
    awardedLap: -1,
    resolvedLap: -1,
    kiteTowActive: false,
    reopenBlocked: false,
    openElapsedMs: 0,
    reducedMotion: false,
    timeSec: 0,
  }
  const kiteSampleOut: KiteSample = {
    phase: 'off',
    openFactor: 0,
    fabricFactor: 0,
    fabricFlutter: 0,
    laneOffset: 0,
    inWindLane: false,
    showCue: false,
    shouldAward: false,
    shouldResolve: false,
  }

  function ensureKiteVisuals() {
    if (festivalKiteRoot && kiteCueRoot) return
    festivalKiteRoot = new TransformNode('festival kite root', scene)
    festivalKiteRoot.parent = racers[0]
    // Mounted directly behind the upper backrest / under the shoulders (below head/cap)
    // so both wings hug outside the shoulders and the central V-notch stays clear.
    festivalKiteRoot.position.set(0, 0.94, -0.38)
    festivalKiteRoot.setEnabled(false)
    festivalKiteFrame = new TransformNode('festival kite frame', scene)
    festivalKiteFrame.parent = festivalKiteRoot
    kiteFallbackFrame = festivalKiteFrame

    const kiteRibMat = paint('festival kite rib', KITE_COLORS.rib, 0.2)
    const kiteFabricMat = paint('festival kite fabric', KITE_COLORS.fabric, neonTrack ? 0.68 : 0.35)
    kiteFabricMat.alpha = 0.96
    kiteFabricMat.backFaceCulling = false
    const kiteSunMat = paint('festival kite sun', KITE_COLORS.sun, neonTrack ? 0.72 : 0.5)
    kiteSunMat.alpha = 0.96
    kiteSunMat.backFaceCulling = false

    // Compact shoulder yoke / mount hub (central V-notch gap between left & right wings).
    const yoke = CreateCylinder('festival kite yoke', { diameter: 0.055, height: 0.32, tessellation: 8 }, scene)
    yoke.parent = festivalKiteFrame
    yoke.rotation.z = Math.PI / 2
    yoke.position.set(0, -0.02, 0.02)
    yoke.material = kiteRibMat
    yoke.isPickable = false

    // Left and right hinged wing assemblies anchored outside shoulders.
    kiteWingPivotL = new TransformNode('festival kite wing L pivot', scene)
    kiteWingPivotL.parent = festivalKiteFrame
    kiteWingPivotL.position.set(-0.18, 0, 0)
    kiteWingPivotR = new TransformNode('festival kite wing R pivot', scene)
    kiteWingPivotR.parent = festivalKiteFrame
    kiteWingPivotR.position.set(0.18, 0, 0)

    kiteFabricGroupL = new TransformNode('festival kite fabric L group', scene)
    kiteFabricGroupL.parent = kiteWingPivotL
    kiteFabricGroupR = new TransformNode('festival kite fabric R group', scene)
    kiteFabricGroupR.parent = kiteWingPivotR

    for (const side of [-1, 1] as const) {
      const pivot = side < 0 ? kiteWingPivotL : kiteWingPivotR
      const fabGroup = side < 0 ? kiteFabricGroupL : kiteFabricGroupR
      const tag = side < 0 ? 'L' : 'R'
      const sweepY = side < 0 ? 0.34 : -0.34

      // Leading edge spar (wingspan ~1.54m total = ~1.6x chair width).
      const leadSpar = CreateCylinder(`festival kite lead spar ${tag}`, { diameter: 0.032, height: 0.66, tessellation: 6 }, scene)
      leadSpar.parent = pivot
      leadSpar.rotation.z = Math.PI / 2
      leadSpar.rotation.y = sweepY
      leadSpar.position.set(side * 0.31, 0.02, -0.08)
      leadSpar.material = kiteRibMat
      leadSpar.isPickable = false

      // Outer swept-back wingtip rib.
      const tipRib = CreateCylinder(`festival kite tip rib ${tag}`, { diameter: 0.026, height: 0.36, tessellation: 6 }, scene)
      tipRib.parent = pivot
      tipRib.rotation.x = Math.PI / 2
      tipRib.rotation.y = side * -0.45
      tipRib.position.set(side * 0.54, 0.0, -0.26)
      tipRib.material = kiteRibMat
      tipRib.isPickable = false

      // Subtle mid rib for bamboo/swallow kite structure.
      const midRib = CreateCylinder(`festival kite mid rib ${tag}`, { diameter: 0.022, height: 0.34, tessellation: 6 }, scene)
      midRib.parent = pivot
      midRib.rotation.x = Math.PI / 2
      midRib.rotation.y = side * -0.25
      midRib.position.set(side * 0.28, 0.0, -0.18)
      midRib.material = kiteRibMat
      midRib.isPickable = false

      // Main cream wing panel (swept low-arch triangle/swallow shape, V-notch inside).
      const panel = CreateCylinder(`festival kite fabric ${tag}`, { diameterTop: 0.02, diameterBottom: 0.58, height: 0.62, tessellation: 3 }, scene)
      panel.parent = fabGroup
      panel.rotation.x = Math.PI / 2
      panel.rotation.y = side * -0.48
      panel.scaling.set(0.95, 1.0, 0.06)
      panel.position.set(side * 0.28, 0.01, -0.15)
      panel.material = kiteFabricMat
      panel.isPickable = false

      // Outer half-sun orange accent along the swept wingtip edge.
      const sunAccent = CreateCylinder(`festival kite sun ${tag}`, { diameterTop: 0.02, diameterBottom: 0.34, height: 0.32, tessellation: 3 }, scene)
      sunAccent.parent = fabGroup
      sunAccent.rotation.x = Math.PI / 2
      sunAccent.rotation.y = side * -0.58
      sunAccent.scaling.set(1.0, 1.0, 0.075)
      sunAccent.position.set(side * 0.46, 0.02, -0.22)
      sunAccent.material = kiteSunMat
      sunAccent.isPickable = false
    }

    kiteCueRoot = new TransformNode('kite wind cue root', scene)
    kiteCueRoot.parent = raceRoot
    kiteCueRoot.setEnabled(false)
    const kiteCueMat = paint('kite wind cue', KITE_COLORS.cue, 0.96)
    kiteCueMat.alpha = 0.95
    kiteCueMat.backFaceCulling = false
    const kiteRingMat = paint('kite wind ring', KITE_COLORS.cue, 0.92)
    kiteRingMat.alpha = 0.9

    for (let i = 0; i < KITE_CUE_ARROW_COUNT; i++) {
      const group = new TransformNode(`kite arrow group ${i}`, scene)
      group.parent = kiteCueRoot
      const arrow = CreateCylinder(`kite arrow ${i}`, { diameterTop: 0, diameterBottom: 1.38, height: 1.82, tessellation: 3 }, scene)
      arrow.parent = group
      arrow.rotation.x = Math.PI / 2
      arrow.scaling.set(1, 1, 0.09)
      arrow.material = kiteCueMat
      arrow.isPickable = false
      kiteCueArrows.push(group)
    }
    kiteWindRing = CreateTorus('kite wind ring', { diameter: 2.2, thickness: 0.14, tessellation: 24 }, scene)
    kiteWindRing.parent = kiteCueRoot
    kiteWindRing.material = kiteRingMat
    kiteWindRing.isPickable = false
    if (neonTrack) {
      for (const root of [festivalKiteRoot, kiteCueRoot]) {
        for (const mesh of root.getChildMeshes()) mesh.layerMask |= neonRaceViewLayer
      }
    }
  }

  function ensureGlideWindFx() {
    if (glideWindRoot) return
    glideWindRoot = new TransformNode('glide wind fx root', scene)
    glideWindRoot.parent = racers[0]
    glideWindRoot.setEnabled(false)
    const streakMatCyan = paint('glide wind cyan', '#2BE8E0', 0.95)
    streakMatCyan.alpha = 0.65
    streakMatCyan.backFaceCulling = false
    const streakMatCream = paint('glide wind cream', '#F4E6C4', 0.88)
    streakMatCream.alpha = 0.52
    streakMatCream.backFaceCulling = false
    const streakCount = 12
    for (let i = 0; i < streakCount; i++) {
      const m = CreatePlane(`glide wind streak ${i}`, { width: 0.055, height: 1.9 + (i % 3) * 0.65 }, scene)
      m.parent = glideWindRoot
      m.rotation.x = Math.PI / 2
      m.material = i % 2 === 0 ? streakMatCyan : streakMatCream
      m.isPickable = false
      const side = i % 2 === 0 ? 1 : -1
      const x = side * (1.2 + ((i * 0.73) % 2.8))
      const y = 0.4 + ((i * 0.57) % 2.4)
      if (neonTrack) m.layerMask |= neonRaceViewLayer
      glideWindStreaks.push({ mesh: m, x, y, phase: i / streakCount, speed: 1.15 + (i % 4) * 0.2 })
    }
  }

  function ensureRivalGliders() {
    if (rivalGliders.length > 0) return
    for (let i = 0; i < racers.length; i++) {
      if (i === 0) {
        rivalGliders.push(null)
        continue
      }
      const root = new TransformNode(`rival glider ${i}`, scene)
      root.parent = racers[i]
      root.position.set(0, 1.38, -0.15)
      const color = RIVAL_GLIDER_COLORS[i % RIVAL_GLIDER_COLORS.length]
      const canopyMat = paint(`rival glider canopy ${i}`, color, 0.72)
      canopyMat.backFaceCulling = false
      // The cloth can pass between the chase camera and a car during a close fly-by.
      canopyMat.alpha = neonTrack ? 0.8 : 0.42
      const ribMat = paint(`rival glider rib ${i}`, '#151B24', 0.15)
      for (const side of [-1, 1] as const) {
        const wing = CreatePlane(`rival glider wing ${i} ${side < 0 ? 'L' : 'R'}`, { width: 1.9, height: 1.15 }, scene)
        wing.parent = root
        wing.position.set(side * 0.92, 0.12 - 0.04, 0)
        wing.rotation.set(Math.PI / 2 - 0.14, 0, side * -0.18)
        wing.material = canopyMat
        wing.isPickable = false
        const riser = CreateCylinder(`rival glider riser ${i} ${side < 0 ? 'L' : 'R'}`, { diameter: 0.04, height: 0.95, tessellation: 6 }, scene)
        riser.parent = root
        riser.position.set(side * 0.42, -0.35, 0)
        riser.rotation.z = side * 0.35
        riser.material = ribMat
        riser.isPickable = false
      }
      root.setEnabled(false)
      if (neonTrack) {
        for (const mesh of root.getChildMeshes()) mesh.layerMask |= neonRaceViewLayer
      }
      rivalGliders.push(root)
    }
  }

  function loadKiteGlbOnce() {
    if (kiteGlbState !== 'idle' || !kiteEnabled || !festivalKiteRoot) return
    kiteGlbState = 'loading'
    void loadGlb(scene, binhMinhKiteUrl).then((container) => {
      if (!festivalKiteRoot || festivalKiteRoot.isDisposed()) {
        container.dispose()
        return
      }
      container.addAllToScene()
      for (const root of container.rootNodes) root.parent = festivalKiteRoot
      for (const mesh of container.meshes) {
        mesh.isPickable = false
        if (neonTrack) mesh.layerMask |= neonRaceViewLayer
      }
      for (const mat of container.materials) {
        if (mat.name !== 'fabric' && mat.name !== 'sun') continue
        mat.backFaceCulling = false
        if (neonTrack && mat instanceof PBRMaterial) {
          mat.emissiveColor.copyFrom(mat.albedoColor)
          mat.emissiveIntensity = 0.72
        }
      }
      const frame = container.transformNodes.find((n) => n.name === 'festival_kite_frame')
      const pL = container.transformNodes.find((n) => n.name === 'kite_wing_L_pivot')
      const pR = container.transformNodes.find((n) => n.name === 'kite_wing_R_pivot')
      const fL = container.transformNodes.find((n) => n.name === 'kite_fabric_L_group')
      const fR = container.transformNodes.find((n) => n.name === 'kite_fabric_R_group')
      if (frame && pL && pR && fL && fR) {
        // glTF loader sets identity rotationQuaternion on nodes, which would ignore Euler .rotation updates.
        frame.rotationQuaternion = null
        pL.rotationQuaternion = null
        pR.rotationQuaternion = null
        fL.rotationQuaternion = null
        fR.rotationQuaternion = null
        festivalKiteFrame = frame
        kiteWingPivotL = pL
        kiteWingPivotR = pR
        kiteFabricGroupL = fL
        kiteFabricGroupR = fR
        // Remove procedural fallback so there are never duplicate wings.
        if (kiteFallbackFrame && !kiteFallbackFrame.isDisposed()) {
          kiteFallbackFrame.dispose(false, true)
        }
        kiteFallbackFrame = null
        kiteGlbState = 'loaded'
      } else {
        container.dispose()
        kiteGlbState = 'failed'
      }
    }).catch(() => {
      kiteGlbState = 'failed'
    })
  }

  function placeKiteCue(lap: number) {
    if (kiteCueLapPlaced === lap || !kiteWindRing) return
    kiteCueLapPlaced = lap
    const lat = kiteLaneOffsetForLap(kiteSegment, lap)
    const startS = kiteSegment.openS + 2.2
    const endS = kiteSegment.awardS
    for (let i = 0; i < kiteCueArrows.length; i++) {
      const t = kiteCueArrows.length > 1 ? i / (kiteCueArrows.length - 1) : 0.5
      const s = startS + (endS - startS) * t
      const pt = pointAt(s)
      const roll = rollAt(s)
      const across = lat * Math.cos(roll)
      const arrow = kiteCueArrows[i]
      // Hover both arrows along the actual mid-air soaring arc over the empty gap so the
      // active wind lane reads unmistakably from launch lip to gate (portrait & landscape).
      const arcLift = neonTrack ? kiteFlightLift(s, kiteSegment) : 0
      const arcPitch = neonTrack ? kiteFlightPitch(s, kiteSegment) : 0
      const lift = arcLift + (i === 0 ? 1.35 : 0.95)
      arrow.position.set(pt.x + Math.cos(pt.yaw) * across, pt.y + lift + lat * Math.sin(roll), pt.z - Math.sin(pt.yaw) * across)
      arrow.rotation.set(-(pitchAt(s) + arcPitch) - 0.12, pt.yaw, 0)
    }
    const gPt = pointAt(endS)
    const gRoll = rollAt(endS)
    const gAcross = lat * Math.cos(gRoll)
    const gLift = neonTrack ? kiteFlightLift(endS, kiteSegment) : 0
    const gPitch = neonTrack ? kiteFlightPitch(endS, kiteSegment) : 0
    // Open mid-air wind gate ring replaces the old pole + solid triangle so it never blocks
    // the view behind "Final stretch!" or stabs down through the water surface.
    kiteWindRing.position.set(gPt.x + Math.cos(gPt.yaw) * gAcross, gPt.y + gLift + 0.95 + lat * Math.sin(gRoll), gPt.z - Math.sin(gPt.yaw) * gAcross)
    kiteWindRing.rotation.set(Math.PI / 2 - (pitchAt(endS) + gPitch), gPt.yaw, 0)
  }

  // Track features & item pools.
  let gpLength = trackLength(grandPrixPath)
  let gpRocks = rockObstacles(grandPrixPath)
  let gpStrips = tailwindStrips(grandPrixPath)
  let gpRamps = raceRampPositions(grandPrixPath)
  const rampMeshes: Mesh[] = []
  let baseLanternRows = lanternRows(grandPrixPath)
  let gpShortcut = seabedShortcutRange(grandPrixPath)
  const coinBase = new Float32Array(coinMeshes.length * 3)
  const allLanternSlots: { s: number; lat: number; extraNight: boolean; respawnAt: number; mesh: Mesh | null; baseX: number; baseY: number; baseZ: number }[] = []
  function populateLanternSlots() {
    for (const slot of allLanternSlots) {
      if (slot.mesh) {
        unregisterRacerGlow(slot.mesh)
        slot.mesh.dispose()
        slot.mesh = null
      }
    }
    allLanternSlots.length = 0
    for (const row of baseLanternRows) {
      for (const lat of row.lats) allLanternSlots.push({ s: row.s, lat, extraNight: false, respawnAt: 0, mesh: null, baseX: 0, baseY: 0, baseZ: 0 })
    }
    // Extra night lantern rows for Cup Race 2 ("Lantern night").
    for (const extraS of [gpLength * (145 / 749.27), gpLength * (455 / 749.27)]) {
      for (const lat of [-1.55, 0, 1.55]) allLanternSlots.push({ s: extraS, lat, extraNight: true, respawnAt: 0, mesh: null, baseX: 0, baseY: 0, baseZ: 0 })
    }
  }
  populateLanternSlots()
  function applyActiveTrack(nextId: RaceTrackId) {
    if (nextId === activeTrackId) return false
    activeTrackId = nextId
    grandPrixPath = trackPathFor(nextId)
    activeRollFn = trackRollFor(nextId)
    gpLength = trackLength(grandPrixPath)
    gpRocks = rockObstacles(grandPrixPath)
    gpStrips = tailwindStrips(grandPrixPath)
    gpRamps = raceRampPositions(grandPrixPath)
    baseLanternRows = lanternRows(grandPrixPath)
    gpShortcut = seabedShortcutRange(grandPrixPath)
    kiteSegment = computeKiteSegment(grandPrixPath)
    kiteSampleInput.segment = kiteSegment
    kiteCueLapPlaced = -1
    populateLanternSlots()
    rebuildRaceModelProps()
    return true
  }

  const shuttlePool: { active: boolean; owner: number; s: number; lat: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 6 }, () => ({ active: false, owner: 0, s: 0, lat: 0, life: 0, mesh: null }))
  const peelPool: { active: boolean; owner: number; s: number; lat: number; safeUntil: number; life: number; mesh: Mesh | null }[] =
    Array.from({ length: 8 }, () => ({ active: false, owner: 0, s: 0, lat: 0, safeUntil: 0, life: 0, mesh: null }))

  function applyEquippedParts(ids: readonly ChairPartId[]) {
    activeEquippedParts = [...ids]
    const equipped = new Set(ids)
    for (const [partId, meshes] of playerPartNodes) {
      const on = equipped.has(partId)
      for (const mesh of meshes) mesh.setEnabled(on)
    }
  }

  const lanternNeonMat = new StandardMaterial('gp gift lantern neon', scene)
  lanternNeonMat.diffuseColor = Color3.White()
  lanternNeonMat.emissiveColor = Color3.FromHexString('#FF4566').scale(0.58)
  lanternNeonMat.specularColor = Color3.Black()
  lanternNeonMat.alpha = 0.72

  const neonRockMat = neonTrack ? (() => {
    const m = new StandardMaterial('race obstacle neon rock', scene)
    m.diffuseColor = Color3.White()
    m.linkEmissiveWithDiffuse = true
    m.emissiveColor = new Color3(0.26, 0.27, 0.31)
    m.specularColor = Color3.Black()
    return m
  })() : undefined
  const neonRockRingMat = neonTrack ? (() => {
    const m = new StandardMaterial('race obstacle danger ring', scene)
    m.diffuseColor = Color3.Black()
    m.emissiveColor = Color3.FromHexString(NEON.red).scale(1.25)
    m.specularColor = Color3.Black()
    m.disableLighting = true
    m.alpha = 0.94
    return m
  })() : undefined
  const neonRockFillMat = neonTrack ? (() => {
    const m = new StandardMaterial('race obstacle danger fill', scene)
    m.diffuseColor = Color3.Black()
    m.emissiveColor = Color3.FromHexString(NEON.red).scale(0.85)
    m.specularColor = Color3.Black()
    m.disableLighting = true
    m.alpha = 0.28
    return m
  })() : undefined
  function rebuildRaceModelProps() {
    const clonePart = (key: KartModelKey, name: string): Mesh => {
      const m = raceTemplates[key].clone(name)
      m.isPickable = false
      if (neonTrack) m.layerMask |= neonRaceViewLayer
      return m
    }
    // Rebuild Forma 3D road obstacles flush on the deck.
    for (const m of obstacleRingMeshes) {
      unregisterRacerGlow(m)
      m.dispose()
    }
    obstacleRingMeshes.length = 0
    for (const m of obstacleMeshes) m.dispose()
    obstacleMeshes.length = 0
    for (let i = 0; i < gpRocks.length; i++) {
      const rock = gpRocks[i]
      const p = pointAt(rock.s)
      const quat = Quaternion.RotationAxis(Vector3.Up(), p.yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(rock.s)))
        .multiply(Quaternion.RotationAxis(alongDeck, rollAt(rock.s)))
      const off = new Vector3(rock.lat, 0.09, 0).applyRotationQuaternion(quat)
      const mesh = clonePart('obstacle', `race obstacle ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(p.x + off.x, p.y + off.y, p.z + off.z)
      mesh.rotationQuaternion = quat
      if (neonRockMat) {
        mesh.material = neonRockMat
      }
      mesh.setEnabled(true)
      obstacleMeshes.push(mesh)
      if (neonRockRingMat) {
        mesh.refreshBoundingInfo()
        const center = mesh.getBoundingInfo().boundingBox.center
        const ring = CreateTorus(`race obstacle ring ${i}`, { diameter: 1.96, thickness: 0.125, tessellation: 28 }, scene)
        ring.parent = mesh
        ring.position.set(center.x, 0.048, center.z)
        ring.scaling.set(1, 0.25, 1)
        ring.material = neonRockRingMat
        ring.isPickable = false
        ring.layerMask |= neonRaceViewLayer
        if (neonRockFillMat) {
          const fill = CreateCylinder(`race obstacle fill ${i}`, { diameter: 1.84, height: 0.02, tessellation: 28 }, scene)
          fill.parent = ring
          fill.position.set(0, -0.02, 0)
          fill.material = neonRockFillMat
          fill.isPickable = false
          fill.layerMask |= neonRaceViewLayer
        }
        registerRacerGlow(ring, 0.95)
        obstacleRingMeshes.push(ring)
      }
    }

    for (const mesh of rampMeshes) mesh.dispose()
    rampMeshes.length = 0
    for (const [i, lip] of gpRamps.entries()) {
      const position = pointAt(lip - 1.1)
      const mesh = clonePart('tailwindStrip', `jump ramp ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(position.x, position.y + 0.12, position.z)
      mesh.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), position.yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(lip) - 0.09))
        .multiply(Quaternion.RotationAxis(alongDeck, rollAt(lip)))
      mesh.scaling.set(2.4, 1, 2.2)
      rampMeshes.push(mesh)
    }

    // Rebuild static tailwind strip visuals (hidden in Neon Circuit where
    // raceNeonTrackLayer draws sleek glowing cyan chevrons instead).
    for (const m of stripMeshes) m.dispose()
    stripMeshes.length = 0
    for (let i = 0; i < gpStrips.length; i++) {
      const st = gpStrips[i]
      const sample = pointAt(st.s)
      const mesh = clonePart('tailwindStrip', `tailwind strip ${i}`)
      mesh.parent = raceRoot
      mesh.position.set(sample.x + Math.cos(sample.yaw) * st.lat, sample.y + 0.1, sample.z - Math.sin(sample.yaw) * st.lat)
      mesh.rotation.set(-pitchAt(st.s), sample.yaw, 0)
      mesh.scaling.set(1.45, 1.0, 4.2)
      mesh.setEnabled(!neonTrack)
      stripMeshes.push(mesh)
    }

    for (const slot of allLanternSlots) {
      if (slot.mesh) {
        unregisterRacerGlow(slot.mesh)
        slot.mesh.dispose()
      }
      const sample = pointAt(slot.s)
      const roll = rollAt(slot.s)
      const across = slot.lat * Math.cos(roll)
      const m = clonePart('giftLantern', 'gift lantern')
      m.parent = raceRoot
      const height = neonTrack ? 0.68 : 0.85
      m.position.set(sample.x + Math.cos(sample.yaw) * across, sample.y + height + slot.lat * Math.sin(roll), sample.z - Math.sin(sample.yaw) * across)
      slot.baseX = m.position.x; slot.baseY = m.position.y; slot.baseZ = m.position.z
      m.scaling.setAll(neonTrack ? 0.58 : 0.82)
      if (neonTrack) {
        m.material = lanternNeonMat
        registerRacerGlow(m, 0.62)
      }
      m.setEnabled(false)
      slot.mesh = m
    }

    podiumMesh?.dispose()
    podiumMesh = clonePart('podium', 'arena podium')
    podiumMesh.parent = raceRoot
    podiumMesh.position.set(ARENA.x, ARENA.floorTop, ARENA.z)
    podiumMesh.rotationQuaternion = null
    podiumMesh.rotation.y = Math.PI
    podiumMesh.scaling.setAll(1.65)
    podiumMesh.setEnabled(false)

    // Podium medallions are created lazily in ensurePodiumMedals() and reused across replays.

    playerKiteMesh?.dispose()
    playerKiteMesh = clonePart('kiteTow', 'player kite tow')
    playerKiteMesh.parent = racers[0]
    playerKiteMesh.position.set(0, 2.35, 1.2)
    playerKiteMesh.scaling.setAll(0.95)
    playerKiteMesh.setEnabled(false)

    for (const meshes of playerPartNodes.values()) {
      for (const m of meshes) m.dispose()
    }
    playerPartNodes.clear()
    const rimLeft = clonePart('rimGold', 'part rimGold L')
    rimLeft.parent = racerWheels[0][0]
    rimLeft.position.set(-0.07, 0, 0)
    rimLeft.setEnabled(false)
    const rimRight = clonePart('rimGold', 'part rimGold R')
    rimRight.parent = racerWheels[0][1]
    rimRight.position.set(0.07, 0, 0)
    rimRight.setEnabled(false)
    playerPartNodes.set('rimGold', [rimLeft, rimRight])

    const cushionAttach = clonePart('cushionLotus', 'part cushionLotus')
    cushionAttach.parent = racerVisuals[0]
    cushionAttach.position.set(0, 0.56, -0.02)
    cushionAttach.setEnabled(false)
    playerPartNodes.set('cushionLotus', [cushionAttach])

    const flagAttach = clonePart('flagBinhMinh', 'part flagBinhMinh')
    flagAttach.parent = racerVisuals[0]
    flagAttach.position.set(-0.22, 0.86, -0.26)
    flagAttach.rotation.y = Math.PI / 2
    flagAttach.setEnabled(false)
    playerPartNodes.set('flagBinhMinh', [flagAttach])

    const bellAttach = clonePart('bellBrass', 'part bellBrass')
    bellAttach.parent = racerVisuals[0]
    bellAttach.position.set(0.24, 0.56, 0.30)
    bellAttach.setEnabled(false)
    playerPartNodes.set('bellBrass', [bellAttach])

    applyEquippedParts(activeEquippedParts)

    for (const s of shuttlePool) {
      s.mesh?.dispose()
      s.mesh = clonePart('shuttlecock', 'active shuttlecock')
      s.mesh.parent = raceRoot
      s.mesh.scaling.setAll(0.8)
      s.mesh.setEnabled(false)
    }
    for (const p of peelPool) {
      p.mesh?.dispose()
      p.mesh = clonePart('mangoPeel', 'active mango peel')
      p.mesh.parent = raceRoot
      p.mesh.scaling.setAll(0.85)
      p.mesh.setEnabled(false)
    }
  }
  rebuildRaceModelProps()
  // Draw the procedural racers first so GLB parsing cannot hold up scene readiness.
  scene.onAfterRenderObservable.addOnce(() => {
    void loadRaceModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      raceTemplates = templates
      rebuildRaceModelProps()
    }).catch(() => {})
    void loadRacerModels(scene, raceModelsAbort.signal).then(({ templates, source }) => {
      if (scene.isDisposed || source !== 'forma') return
      racerTemplates = templates
      for (const slot of racerSlots) populateRacerVisuals(slot)
      rebuildGhostVisuals()
    }).catch(() => {})
  })

  // Race state.
  let raceMode: RaceMode = 'quick'
  let paceClass: PaceClass = 'brisk'
  let laps = 1
  let raceDistance = laps * gpLength
  let raceStartOffset = 0
  let readPreset: RaceStartOptions['readPreset']
  let shortTrialActive = false
  let extraLanternRace = false
  let trialAuto = false
  let trialBoostArmed = true
  // Phase 3 whole-track neon layer: built lazily on the first neon race and
  // reused across runs while the racer accents stay the same.
  let neonLayer: NeonTrackLayer | undefined
  let neonLayerAccent = ''
  let neonLayerVisible = false
  // Walking-mode neon: once the city is walkable the same whole-track skin
  // stays lit from the outside, not just between the race grid and finish.
  let cityNeonOn = false
  let raceNeonOn = true
  let raceNeonVariant: CupRaceVariant = 'lanternNight'
  let raceBloomOn = true
  let trialBounceOn = true
  let kiteEnabled = true
  let kiteAwardedLap = -1
  const prevDriftActive = new Uint8Array(6)
  const prevDriftLevel = new Int32Array(6)
  const prevRumble = new Uint8Array(6)
  let classicEdge = false
  let steadyHands = false
  let podiumEnabled = false
  let ghostSamples: readonly [number, number][] | null = null
  let recordedGhost: [number, number][] = []
  let sectorSplitsSec: number[] = []
  let nextGhostAt = 0
  let raceSeed = 73129
  let botBaseSeed = 73129
  const botDecisionOut: BotDecision = { targetLat: 0, carveSteer: 0, action: 'cruise' }
  const botDecisionCtx: BotDecisionContext = { activeCount: 6, draftBoosting: false, carveActive: false, turnNow: 0, turnAhead: 0, seed: 73129 }

  const drive = RACER_PROFILES.map((p) => ({
    total: 0,
    lat: 0,
    speed: 0,
    heading: 0,
    yawRate: 0,
    velS: 0,
    velLat: 0,
    stuck: false,
    visYaw: 0,
    yawTrack: 0,
    xuCount: 0,
    pickupSeq: 0,
    boostUntil: 0,
    wobbleUntil: 0,
    wobbleCooldownUntil: 0,
    kiteUntil: 0,
    draftTimer: 0,
    draftBoostUntil: 0,
    drafting: false,
    rumble: false,
    rumbleClock: 0,
    jump: createRaceJump(),
    trickLeftSec: 0,
    pushOffLeftSec: 0,
    lastTrickZone: -1,
    lastStripIdx: -1,
    item: null as RaceItemId | null,
    itemCharges: 0,
    itemSpinUntil: 0,
    botItemWaitUntil: 0,
    carve: createCarveState(),
    manualDrift: createManualDriftState(),
    anim: createRacerAnimState() as RacerAnimState,
    lastAnimAt: 0,
    turboUntil: 0,
    turboLevel: 0 as 0 | 1 | 2,
    finishPlace: 0,
    weight: p.weight,
    bumpVel: 0,
    bumpLean: 0,
    yieldLat: 0,
    yieldUntil: 0,
  }))
  const contactCooldowns = new Map<number, number>()
  const playerPose = {
    x: 0, y: 0, z: 0, yaw: 0, dist: 0, roll: 0, carveLean: 0, flightLift: 0, wingOpen: 0,
    speed: 0, accel: 0, yawRate: 0, boost: false, boostStartSeq: 0, padBoostSeq: 0,
  }
  let prevPlayerSpeed = 0
  let prevPlayerBoost = false
  let prevOnlineYaw = 0
  let prevOnlineYawValid = false
  let onlineItemUseCount: number | undefined
  let onlineRound: OnlineRaceRound | undefined
  let onlineCoinTotal = 0
  let renderOrder: number[] = []
  const onlineNameTags: (() => void)[] = []
  const previousRaceLooks: RacerLook[] = []
  let steerInput = 0
  let throttleInput = 0
  let brakeInput = 0
  let driftInput = false
  let racing = false
  const finishSpeeds = new Float32Array(racers.length)
  let finishingStage: 'none' | 'slowmo' | 'podium' = 'none'
  let stageUntil = 0
  const clock = createRaceClock()
  let raceStartAt = 0
  let lastFrameAt = 0
  let flyoverUntil = 0
  let countdownUntil = 0
  let pausedAt = 0
  let lastCountdownSent = 0
  let pushOffAttempted = false
  let queuedPushOff: 'boost' | 'wobble' | 'none' = 'none'
  let finalStretchTriggered = false
  let pinkCarvesCount = 0
  let tricksLandedCount = 0
  let driftCount = 0
  let driftBoostCount = 0
  let playerParticipated = false
  let firstCurve = Infinity
  let coinCombo = 0
  let lastPlace = 1
  let calloutText = ''
  let calloutUntil = 0
  // Third start-gate light material: bright cyan strictly during the 1350..1600 ms push-off window.
  const startPush = paint('gp start push', '#47f6ff', 1.0)
  let startLights = 0
  const setStartLights = (state: number) => {
    if (startLights === state) return
    startLights = state
    const material = state === 2 ? startGo : state === 3 ? startPush : startWait
    for (const mesh of startLightsMesh) mesh.material = material
  }
  // Grid Terminal animated start-gate flags (lazy so initial walkway mesh count stays exact).
  let gridFlagsRoot: TransformNode | null = null
  const gridFlagPivots: { node: TransformNode; baseYaw: number; phase: number }[] = []
  function ensureGridFlags() {
    if (gridFlagsRoot) return
    gridFlagsRoot = new TransformNode('grid terminal flags', scene)
    gridFlagsRoot.parent = raceRoot
    const poleMat = paint('grid flag pole', '#151B24', 0.15)
    const orangeFlagMat = paint('grid flag orange', '#F79C18', 0.55)
    orangeFlagMat.backFaceCulling = false
    const cyanFlagMat = paint('grid flag cyan', '#2BE8E0', 0.55)
    cyanFlagMat.backFaceCulling = false
    const gate = pointAt(0, grandPrixPath)
    const perpX = Math.cos(gate.yaw)
    const perpZ = -Math.sin(gate.yaw)
    const offset = streetHalfWidth + 0.95
    for (const side of [-1, 1] as const) {
      const x = gate.x + perpX * (side * offset)
      const z = gate.z + perpZ * (side * offset)
      const pole = CreateCylinder(`grid flag pole ${side < 0 ? 'L' : 'R'}`, { diameter: 0.08, height: 3.4, tessellation: 8 }, scene)
      pole.parent = gridFlagsRoot
      pole.position.set(x, gate.y + 1.7, z)
      pole.material = poleMat
      pole.isPickable = false
      const pivot = new TransformNode(`grid flag pivot ${side < 0 ? 'L' : 'R'}`, scene)
      pivot.parent = gridFlagsRoot
      pivot.position.set(x, gate.y + 3.05, z)
      const baseYaw = gate.yaw + (side < 0 ? -Math.PI / 2 : Math.PI / 2)
      pivot.rotation.y = baseYaw
      const pennant = CreatePlane(`grid flag pennant ${side < 0 ? 'L' : 'R'}`, { width: 0.95, height: 0.52 }, scene)
      pennant.parent = pivot
      pennant.position.set(0.48, 0, 0)
      pennant.material = side < 0 ? orangeFlagMat : cyanFlagMat
      pennant.isPickable = false
      gridFlagPivots.push({ node: pivot, baseYaw, phase: side < 0 ? 0 : 1.4 })
    }
  }
  function animateGridFlags(now: number, goSurge: boolean) {
    if (!gridFlagsRoot || !gridFlagsRoot.isEnabled()) return
    if (reducedMotion) {
      for (let i = 0; i < gridFlagPivots.length; i++) {
        const f = gridFlagPivots[i]
        f.node.rotation.y = f.baseYaw
        f.node.rotation.z = 0
      }
      return
    }
    const t = now * 0.0042
    const surge = goSurge ? Math.max(0, Math.min(1, (now - raceStartAt) / 180, (1800 - now + raceStartAt) / 300)) : 0
    const amp = 0.18 + 0.1 * surge
    for (let i = 0; i < gridFlagPivots.length; i++) {
      const f = gridFlagPivots[i]
      f.node.rotation.y = f.baseYaw + Math.sin(t + f.phase) * amp
      f.node.rotation.z = Math.cos(t * 1.3 + f.phase) * (amp * 0.35)
    }
  }
  // P1.1 Neon Highway (Chợ trên mây s90..150m + draft slipstream streaks) & Helix Core (dragon kite s300..330m + turn cues < s360m).
  let cloudScenery: TransformNode | undefined
  let zonePropsRoot: TransformNode | null = null
  const draftStreaks: Mesh[] = []
  let draftStreakMat: StandardMaterial | null = null
  let playerDraftTarget = -1
  let playerDraftFlashUntil = 0
  const dragonSegments: { mesh: Mesh; baseY: number; phase: number }[] = []
  const cloudSpectators: { mesh: Mesh; baseY: number; phase: number }[] = []
  const victoryFlagPivots: { node: TransformNode; pole: Mesh; blocksPodium: boolean; baseYaw: number; phase: number }[] = []
  function setVictoryPodiumClear(clear: boolean) {
    for (let i = 0; i < victoryFlagPivots.length; i++) {
      const vf = victoryFlagPivots[i]
      if (!vf.blocksPodium) continue
      vf.pole.setEnabled(!clear)
      vf.node.setEnabled(!clear)
    }
  }
  const shortcutBadges: { mesh: Mesh; hollowMat: StandardMaterial; solidMat: StandardMaterial }[] = []
  function ensureZoneProps() {
    ensurePodiumMedals()
    if (zonePropsRoot) return
    zonePropsRoot = new TransformNode('p1 zone props root', scene)
    zonePropsRoot.parent = raceRoot
    const creamMat = paint('zone cream', '#F4E6C4', 0.22)
    creamMat.backFaceCulling = false
    const orangeMat = paint('zone orange', '#F79C18', 0.48)
    orangeMat.backFaceCulling = false
    const deckMat = paint('zone bridge deck', '#1E293B', 0.15)

    cloudScenery = new TransformNode('cloud bridge scenery', scene)
    cloudScenery.parent = zonePropsRoot
    cloudScenery.setEnabled(!raceNeonOn)
    // 1) Neon Highway double-deck bridge outside the -Z curve (12.5m from centerline, s90..150m)
    // so both the bridge structure and market link sit inside portrait 375×844 view before the curve.
    for (let s = 92; s <= 148; s += 14) {
      const p = pointAt(s)
      const perpX = Math.cos(p.yaw)
      const perpZ = -Math.sin(p.yaw)
      const bx = p.x - perpX * 12.5
      const bz = p.z - perpZ * 12.5
      for (const lift of [-0.25, 3.6]) {
        const deck = CreatePlane(`cloud bridge deck ${s} ${lift}`, { width: 15.5, height: 3.4 }, scene)
        deck.parent = cloudScenery
        deck.position.set(bx, p.y + lift, bz)
        deck.rotation.set(Math.PI / 2, p.yaw + Math.PI / 2, 0)
        deck.material = deckMat
        deck.isPickable = false
      }
      const pillar = CreateCylinder(`cloud bridge pillar ${s}`, { diameter: 0.78, height: 9.0, tessellation: 6 }, scene)
      pillar.parent = cloudScenery
      pillar.position.set(bx, p.y - 0.9, bz)
      pillar.material = creamMat
      pillar.isPickable = false
    }

    // 2) Grounded cream/orange market stalls & spectators at s105 and s135 (>= 5.5m from centerline on -Z side),
    // each with a solid floor platform, support piers, canopy columns, and a link deck to the double-deck bridge.
    for (const s of [105, 135]) {
      const p = pointAt(s)
      const perpX = Math.cos(p.yaw)
      const perpZ = -Math.sin(p.yaw)
      const fwdX = Math.sin(p.yaw)
      const fwdZ = Math.cos(p.yaw)
      const cx = p.x - perpX * 6.4
      const cz = p.z - perpZ * 6.4

      const floor = box(`cloud market floor ${s}`, cx, p.y - 0.22, cz, 2.8, 0.48, 5.2, deckMat)
      floor.parent = cloudScenery
      floor.rotation.y = p.yaw
      floor.isPickable = false

      const link = box(`cloud market link ${s}`, p.x - perpX * 9.45, p.y - 0.24, p.z - perpZ * 9.45, 6.4, 0.42, 2.0, deckMat)
      link.parent = cloudScenery
      link.rotation.y = p.yaw
      link.isPickable = false

      for (const side of [-1, 1]) {
        const px = cx + fwdX * side * 1.9
        const pz = cz + fwdZ * side * 1.9
        const post = CreateCylinder(`cloud canopy post ${s} ${side}`, { diameter: 0.24, height: 2.55, tessellation: 6 }, scene)
        post.parent = cloudScenery
        post.position.set(px, p.y + 1.25, pz)
        post.material = creamMat
        post.isPickable = false
        const pier = CreateCylinder(`cloud market pier ${s} ${side}`, { diameter: 0.48, height: 4.8, tessellation: 6 }, scene)
        pier.parent = cloudScenery
        pier.position.set(px, p.y - 2.6, pz)
        pier.material = deckMat
        pier.isPickable = false
      }

      const canopy = CreateCylinder(`cloud canopy ${s}`, { diameter: 4.8, height: 4.4, arc: 0.5, tessellation: 10 }, scene)
      canopy.parent = cloudScenery
      canopy.position.set(cx, p.y + 2.4, cz)
      canopy.rotation.set(Math.PI / 2, p.yaw, 0)
      canopy.material = s === 105 ? orangeMat : creamMat
      canopy.isPickable = false
      const trim = CreateCylinder(`cloud canopy trim ${s}`, { diameter: 4.92, height: 0.45, arc: 0.5, tessellation: 10 }, scene)
      trim.parent = cloudScenery
      trim.position.set(cx, p.y + 2.45, cz)
      trim.rotation.set(Math.PI / 2, p.yaw, 0)
      trim.material = s === 105 ? creamMat : orangeMat
      trim.isPickable = false
      for (let i = -1; i <= 1; i++) {
        const sp = pointAt(s + i * 1.4)
        const sx = sp.x - Math.cos(sp.yaw) * 6.0
        const sz = sp.z + Math.sin(sp.yaw) * 6.0
        const spec = CreateCylinder(`cloud spectator ${s} ${i}`, { diameterTop: 0.34, diameterBottom: 0.46, height: 1.05, tessellation: 6 }, scene)
        spec.parent = cloudScenery
        spec.position.set(sx, p.y + 0.54, sz)
        spec.material = i === 0 ? orangeMat : creamMat
        spec.isPickable = false
        cloudSpectators.push({ mesh: spec, baseY: p.y + 0.54, phase: s * 0.1 + i * 1.1 })
      }
    }

    // The legacy dragon is made of detached spheres. The Neon helix keeps
    // the track and sky clear; its turn chevrons are built below.
    if (!neonTrack) {
      const segCount = 10
      for (let i = 0; i < segCount; i++) {
        const t = i / (segCount - 1)
        const scale = i === 0 ? 1.35 : 1 - t * 0.6
        const seg = CreateSphere(`helix dragon seg ${i}`, { diameter: 1.65 * scale, segments: 6 }, scene)
        seg.parent = zonePropsRoot
        seg.scaling.set(1.0, 0.72, 1.35)
        seg.material = i % 2 === 0 ? orangeMat : creamMat
        seg.isPickable = false
        dragonSegments.push({ mesh: seg, baseY: 0, phase: i * 0.65 })
      }
      placeDragonAlong(292, 0)
    }

    // 4) Abyss shortcut boost badge rings at 16m and 6m before gpShortcut.startS.
    // Boost pads are the only road arrows; the orange shortcut cones are gone.
    const scHollowMat = paint('shortcut boost hollow', '#7cf2ff', 0.55)
    scHollowMat.alpha = 0.35
    scHollowMat.wireframe = true
    const scSolidMat = paint('shortcut boost solid', '#2BE8E0', 1.0)
    scSolidMat.alpha = 0.95
    for (const lead of [16, 6]) {
      const sCue = gpShortcut.startS - lead
      const p = pointAt(sCue)
      const perpX = Math.cos(p.yaw)
      const perpZ = -Math.sin(p.yaw)
      const latCue = gpShortcut.minLat + 0.35
      const badge = CreateTorus(`shortcut boost badge ${lead}`, { diameter: 0.7, thickness: 0.12, tessellation: 14 }, scene)
      badge.parent = zonePropsRoot
      badge.position.set(p.x + perpX * latCue, p.y + 1.55, p.z + perpZ * latCue)
      badge.rotation.y = p.yaw
      badge.material = scHollowMat
      badge.isPickable = false
      shortcutBadges.push({ mesh: badge, hollowMat: scHollowMat, solidMat: scSolidMat })
    }

    // 4c) Victory Gate sequential waving pennant flags (s730..finish).
    const vOrange = paint('victory flag orange', '#F79C18', 0.55)
    vOrange.backFaceCulling = false
    const vCyan = paint('victory flag cyan', '#2BE8E0', 0.55)
    vCyan.backFaceCulling = false
    for (let i = 0; i < 6; i++) {
      const sV = 730 + i * 7.5
      if (sV >= gpLength - 1) continue
      const p = pointAt(sV)
      const side = i % 2 === 0 ? -1 : 1
      const perpX = Math.cos(p.yaw)
      const perpZ = -Math.sin(p.yaw)
      const x = p.x + perpX * (side * (streetHalfWidth + 0.95))
      const z = p.z + perpZ * (side * (streetHalfWidth + 0.95))
      const pole = CreateCylinder(`victory flag pole ${i}`, { diameter: 0.08, height: 3.2, tessellation: 6 }, scene)
      pole.parent = zonePropsRoot
      pole.position.set(x, p.y + 1.6, z)
      pole.material = deckMat
      pole.isPickable = false
      const pivot = new TransformNode(`victory flag pivot ${i}`, scene)
      pivot.parent = zonePropsRoot
      pivot.position.set(x, p.y + 2.85, z)
      const baseYaw = p.yaw + (side < 0 ? -Math.PI / 2 : Math.PI / 2)
      pivot.rotation.y = baseYaw
      const pennant = CreatePlane(`victory flag pennant ${i}`, { width: 0.9, height: 0.5 }, scene)
      pennant.parent = pivot
      pennant.position.set(0.45, 0, 0)
      pennant.material = i % 2 === 0 ? vOrange : vCyan
      pennant.isPickable = false
      const blocksPodium = Math.abs(x - ARENA.x) < 3.2 && z < ARENA.z + 0.5 && z > ARENA.z - 15
      victoryFlagPivots.push({ node: pivot, pole, blocksPodium, baseYaw, phase: i * 0.75 })
    }

    // 4d) Rim spark branches right by each rear wheel (blue/orange/pink = 1/2/3 branches matching DRIFT_TIERS).
    carveBranchMat = paint('carve rim spark mat', DRIFT_TIERS[0], 0.95)
    carveBranchMat.backFaceCulling = false
    for (const side of [-1, 1] as const) {
      for (let tier = 0; tier < 3; tier++) {
        const spark = CreateCylinder(`carve rim spark ${side < 0 ? 'L' : 'R'} ${tier + 1}`, { diameterTop: 0.005, diameterBottom: 0.045, height: 0.34, tessellation: 4 }, scene)
        spark.parent = racers[0]
        spark.position.set(side * (0.46 + tier * 0.055), 0.22 + tier * 0.085, -0.26 - tier * 0.1)
        spark.rotation.set(-Math.PI / 2 - 0.18 - tier * 0.18, 0, side * (0.28 + tier * 0.22))
        spark.material = carveBranchMat
        spark.isPickable = false
        spark.setEnabled(false)
        carveSparkBranches.push({ mesh: spark, side, tier })
      }
    }

    // 5) Two low ice-blue draft slipstream streaks from the closest valid rival to the player's wheels.
    draftStreakMat = paint('draft slipstream streak', '#7cf2ff', 0.95)
    draftStreakMat.alpha = 0.0
    draftStreakMat.backFaceCulling = false
    for (let i = 0; i < 2; i++) {
      const streak = CreateCylinder(`draft slipstream ${i}`, { diameter: 0.07, height: 1.0, tessellation: 4 }, scene)
      streak.parent = zonePropsRoot
      streak.material = draftStreakMat
      streak.isPickable = false
      streak.setEnabled(false)
      draftStreaks.push(streak)
    }
  }
  const dragonPt: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 }
  let dragonFrameNow = 0
  // Pure 3D world-space dragon kite gliding along an ascending helix arc ahead of the racer.
  // Never anchored to camPos/NDC so parallax, segment spacing, and apparent size stay physically consistent.
  function placeDragonAlong(sRef: number, rippleT: number) {
    pointAt(sRef, grandPrixPath, dragonPt)
    const soarT = Math.max(0, (sRef - 300) / 30)
    // Glide sweeps gently across the sky with real parallax as the helical curve turns underneath.
    const glideYaw = dragonPt.yaw - 0.14 - 0.10 * Math.sin((sRef - 260) * 0.045)
    const gx = Math.sin(glideYaw)
    const gz = Math.cos(glideYaw)
    // Right-handed screen-right axis orthogonal to flight direction: forward × up = (-gz, 0, gx).
    const drx = -gz
    const drz = gx
    // Distance stays >= 28m and climbs smoothly away after s=300 so the kite never balloons or piles up.
    const distAhead = 28 + Math.max(0, 278 - sRef) * 0.35 + soarT * soarT * 30
    // Narrow portrait screens have a much narrower horizontal frustum while chase-cam lookahead
    // lags on the spiral; shift the whole world-space trajectory smoothly left without anchoring to camPos.
    const eng = scene.getEngine()
    const aspect = eng.getRenderWidth() / Math.max(1, eng.getRenderHeight())
    const narrowBlend = Math.max(0, Math.min(1, (0.85 - aspect) / 0.45))
    const narrowShift = narrowBlend * 7.2
    const latOff = -4.2 + (sRef - 260) * 0.12 - Math.max(0, sRef - 290) * 0.08 - narrowShift
    const cx = dragonPt.x + gx * distAhead + drx * latOff
    const cz = dragonPt.z + gz * distAhead + drz * latOff
    const cy = dragonPt.y + 6.9 + (sRef - 260) * 0.02 + soarT * 10.5
    const segCount = Math.max(1, dragonSegments.length - 1)
    for (let i = 0; i < dragonSegments.length; i++) {
      const d = dragonSegments[i]
      const t = i / segCount
      const along = (0.5 - t) * 5.4
      const waveDepth = Math.sin(t * Math.PI * 2) * 0.72
      const waveY = Math.sin(t * Math.PI * 2) * 0.88 + (0.5 - t) * 0.38
      const ripple = reducedMotion ? 0 : Math.sin(rippleT + d.phase) * 0.28
      d.baseY = cy + waveY
      d.mesh.position.set(
        cx + drx * along + gx * waveDepth,
        d.baseY + ripple,
        cz + drz * along + gz * waveDepth,
      )
    }
  }
  function alignDragonToCamera(now: number) {
    if (!racing || !zonePropsRoot || !zonePropsRoot.isEnabled() || dragonSegments.length === 0) return
    const wrapped0 = ((drive[0].total % gpLength) + gpLength) % gpLength
    const inWindow = wrapped0 >= 240 && wrapped0 <= 336
    if (!inWindow) {
      for (let i = 0; i < dragonSegments.length; i++) dragonSegments[i].mesh.setEnabled(false)
      return
    }
    const rippleT = reducedMotion ? 0 : now * 0.0032
    placeDragonAlong(wrapped0, rippleT)
    for (let i = 0; i < dragonSegments.length; i++) dragonSegments[i].mesh.setEnabled(true)
  }
  const dragonRenderObs = scene.onBeforeRenderObservable.add(() => {
    alignDragonToCamera(dragonFrameNow)
  })
  function updateZoneEffects(now: number) {
    dragonFrameNow = now
    if (!zonePropsRoot || !zonePropsRoot.isEnabled()) return
    const wrapped0 = ((drive[0].total % gpLength) + gpLength) % gpLength
    // Dragon tail ripple & cloud spectator cheer (static when reducedMotion).
    if (!reducedMotion) {
      const t = now * 0.0032
      for (let i = 0; i < cloudSpectators.length; i++) {
        const sp = cloudSpectators[i]
        sp.mesh.position.y = sp.baseY + Math.abs(Math.sin(t * 1.4 + sp.phase)) * 0.18
      }
      for (let i = 0; i < victoryFlagPivots.length; i++) {
        const vf = victoryFlagPivots[i]
        vf.node.rotation.y = vf.baseYaw + Math.sin(t * 1.5 - vf.phase) * 0.22
      }
    }
    // Shortcut boost badges: hollow when lacking boost/kiteActive, solid when ready.
    const hasBoostOrKite = now < drive[0].boostUntil || now < drive[0].kiteUntil
    const scState = shortcutCueState(wrapped0, hasBoostOrKite, gpShortcut)
    for (let i = 0; i < shortcutBadges.length; i++) {
      const b = shortcutBadges[i]
      b.mesh.material = scState.filled ? b.solidMat : b.hollowMat
    }
    // Draft slipstream lines strictly between closest valid rival and player wheels.
    if (!draftStreakMat) return
    const p0 = racers[0].position
    const showDraft = racing && finishingStage === 'none' && playerDraftTarget >= 0 && now >= drive[0].kiteUntil
    if (!showDraft) {
      for (let i = 0; i < draftStreaks.length; i++) draftStreaks[i].setEnabled(false)
      return
    }
    const target = racers[playerDraftTarget].position
    const dx = target.x - p0.x
    const dy = target.y - p0.y
    const dz = target.z - p0.z
    const dist = Math.hypot(dx, dy, dz)
    if (dist < 0.5) {
      for (let i = 0; i < draftStreaks.length; i++) draftStreaks[i].setEnabled(false)
      return
    }
    const flash = !reducedMotion && now < playerDraftFlashUntil ? 1.0 : 0.0
    const intensity = Math.min(1, drive[0].draftTimer / DRAFT_REQUIRED_SEC)
    draftStreakMat.alpha = flash > 0 ? 0.92 : Math.max(0.18, 0.22 + intensity * 0.58)
    draftStreakMat.emissiveColor.set(0.49 + flash * 0.51, 0.95, 1.0)
    const yaw = Math.atan2(dx, dz)
    const pitch = Math.atan2(dy, Math.hypot(dx, dz))
    const perpX = Math.cos(yaw)
    const perpZ = -Math.sin(yaw)
    for (let i = 0; i < draftStreaks.length; i++) {
      const side = i === 0 ? -0.34 : 0.34
      const streak = draftStreaks[i]
      streak.setEnabled(true)
      streak.position.set((p0.x + target.x) * 0.5 + perpX * side, (p0.y + target.y) * 0.5 + 0.14, (p0.z + target.z) * 0.5 + perpZ * side)
      streak.scaling.set(1 + flash * 0.5, dist, 1 + flash * 0.5)
      streak.rotation.set(Math.PI / 2 - pitch, yaw, 0)
    }
  }
  let crossedOrder: number[] = []
  let coinListener: ((n: number) => void) | undefined
  let raceAudioListener: ((event: RaceSound, param?: number) => void) | undefined
  let raceRollListener: ((speed: number, active: boolean, finalStretch: boolean) => void) | undefined
  const collectedCoins = gpStats.coins.map(() => false)
  let coinsCollected = 0
  let playerLap = 0
  let lapStartAt = 0
  const lapTimes: number[] = []
  const hudState: CityRaceHudState = {
    lap: 1,
    laps: 1,
    place: 1,
    total: 6,
    sector: 0,
    progress: RACER_PROFILES.map(() => 0),
    edge: false,
    guide: '',
    rock: false,
    underwater: false,
    countdown: 0,
    pushOffOpen: false,
    flyover: false,
    finalStretch: false,
    podium: false,
    boost: false,
    carveLevel: 0,
    carveSign: 0,
    drafting: false,
    trickOpen: false,
    wobble: false,
    xuCount: 0,
    item: null,
    itemCharges: 0,
    itemSpinning: false,
    incomingThreat: false,
    callout: '',
    speed: 0,
    elapsedSec: 0,
    glideCue: 'none',
    glideSpeedPct: 0,
    gliding: false,
  }
  function setCoinListener(fn: ((n: number) => void) | undefined) {
    coinListener = fn
  }
  function setRaceAudioListener(
    fn: ((event: RaceSound, param?: number) => void) | undefined,
    rollFn?: (speed: number, active: boolean, finalStretch: boolean) => void,
  ) {
    raceAudioListener = fn
    raceRollListener = rollFn
  }
  function raceHud() {
    return hudState
  }
  function restorePickupPositions() {
    for (let i = 0; i < coinMeshes.length; i++) coinMeshes[i].position.set(coinBase[i * 3], coinBase[i * 3 + 1], coinBase[i * 3 + 2])
    for (const slot of allLanternSlots) slot.mesh?.position.set(slot.baseX, slot.baseY, slot.baseZ)
  }
  function positionPickup(mesh: Mesh, x: number, y: number, z: number, pull: number, racer: Vector3) {
    const nextX = x + (racer.x - x) * pull
    const nextY = y + (racer.y + 0.5 - y) * pull
    const nextZ = z + (racer.z - z) * pull
    if (Math.abs(mesh.position.x - nextX) > 0.0001 || Math.abs(mesh.position.y - nextY) > 0.0001 || Math.abs(mesh.position.z - nextZ) > 0.0001) {
      mesh.position.set(nextX, nextY, nextZ)
    }
  }
  function updatePickupMagnet() {
    const d = drive[0]
    const racer = racers[0].position
    const wrapped = ((d.total % gpLength) + gpLength) % gpLength
    const gapOn = kiteEnabled && (neonTrack || !!onlineRound)
    const target = onlineRound?.snapshot.cars[renderOrder[0]]
    const canGetItem = onlineRound ? !target?.item && target?.fallSec === undefined && target?.finishTick === null : !d.item && !glideFallActive
    const eligible = racing && !pausedAt && !reducedMotion && d.total >= 0 && !glideFallActive && target?.fallSec === undefined && (!onlineRound || target?.finishTick === null)
    const canGetCoin = onlineRound ? (target?.velS ?? 0) > 0 : d.velS > 0
    for (let i = 0; i < coinMeshes.length; i++) {
      const mesh = coinMeshes[i], s = gpStats.coins[i]
      const sameSurface = pickupSameSurface(wrapped, s, kiteSegment.gapStartS, kiteSegment.gapEndS, gapOn, gpLength)
      const pull = eligible && canGetCoin && mesh.isEnabled() ? pickupMagnetStrength(wrappedDist(wrapped, s, gpLength), d.lat, sameSurface) : 0
      const x = coinBase[i * 3], y = coinBase[i * 3 + 1], z = coinBase[i * 3 + 2]
      positionPickup(mesh, x, y, z, pull, racer)
    }
    for (const slot of allLanternSlots) {
      const mesh = slot.mesh
      if (!mesh) continue
      const sameSurface = pickupSameSurface(wrapped, slot.s, kiteSegment.gapStartS, kiteSegment.gapEndS, gapOn, gpLength)
      const pull = eligible && canGetItem && mesh.isEnabled() ? pickupMagnetStrength(wrappedDist(wrapped, slot.s, gpLength), d.lat - slot.lat, sameSurface) : 0
      positionPickup(mesh, slot.baseX, slot.baseY, slot.baseZ, pull, racer)
    }
  }
  function resetLapCoinMeshes() {
    collectedCoins.fill(false)
    coinMeshes.forEach((m) => m.setEnabled(true))
  }
  function resetCoins() {
    resetLapCoinMeshes()
    coinsCollected = 0
  }
  let settle: ((result: RaceResult) => void) | undefined
  let racePromise: Promise<RaceResult> | undefined

  // Splash droplets and the underwater bubble trail: fixed-size pools of
  // voxel bits reused every burst (no allocation in the frame loop).
  let uwQuality = 0
  const splashes: { mesh: Mesh; vel: Vector3; life: number; maxLife: number }[] = []
  const bubbles: { mesh: Mesh; vel: Vector3; life: number; maxLife: number; seed: number }[] = []
  let bubbleCursor = 0
  let bubbleTimer = 0
  {
    const splashMat = paint('uw splash', '#dff4ff', 0.35)
    for (let i = 0; i < 26; i++) {
      const mesh = geometry.ball('uw splash drop', 0, -50, 0, 0.14, 0.14, 0.14, splashMat, 6)
      mesh.isPickable = false
      if (neonTrack) mesh.layerMask |= neonRaceViewLayer
      mesh.setEnabled(false)
      splashes.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1 })
    }
    const bubbleMat = paint('uw bubble', '#bfe8ff', 0.25)
    bubbleMat.alpha = 0.5
    bubbleMat.backFaceCulling = false
    for (let i = 0; i < 40; i++) {
      const mesh = geometry.ball('uw bubble', 0, -50, 0, 0.16, 0.16, 0.16, bubbleMat, 8)
      mesh.isPickable = false
      if (neonTrack) mesh.layerMask |= neonRaceViewLayer
      mesh.setEnabled(false)
      bubbles.push({ mesh, vel: new Vector3(), life: 0, maxLife: 1, seed: i * 1.7 })
    }
  }
  // Foam curtain right in front of the lens on the dive.
  const foam: { mesh: Mesh; rise: number; size: number; life: number; maxLife: number }[] = []
  {
    const froth = paint('uw foam', '#f2fbff', 0.6)
    const clear = paint('uw foam bubble', '#cdeeff', 0.45)
    froth.alpha = 0.48
    clear.alpha = 0.32
    for (let i = 0; i < 28; i++) {
      const mesh = geometry.ball('uw foam', 0, -50, 0, 0.17, 0.17, 0.17, i % 3 ? froth : clear, 6)
      if (neonTrack) mesh.layerMask |= neonRaceViewLayer
      mesh.setEnabled(false)
      foam.push({ mesh, rise: 0, size: 1, life: 0, maxLife: 1 })
    }
  }
  function triggerFoam() {
    const camera = scene.activeCamera
    if (!camera) return
    const count = uwQuality < 2 ? foam.length : foam.length / 2
    for (let i = 0; i < count; i++) {
      const puff = foam[i]
      puff.maxLife = 0.25 + Math.random() * 0.15
      puff.life = puff.maxLife
      puff.rise = 1.2 + Math.random() * 2.2
      puff.size = 0.32 + Math.random() * 0.55
      puff.mesh.parent = camera
      const z = 1.4 + Math.random()
      const halfWidth = Math.tan(camera.fov / 2) * scene.getEngine().getAspectRatio(camera) * z
      puff.mesh.position.set((i % 2 ? 1 : -1) * halfWidth * (0.68 + Math.random() * 0.32), z * (Math.random() - 0.65), -z)
      puff.mesh.scaling.setAll(puff.size)
      puff.mesh.setEnabled(true)
    }
  }
  function stepFoam(dt: number) {
    for (const puff of foam) {
      if (puff.life <= 0) continue
      puff.life -= dt
      puff.mesh.position.y += puff.rise * dt
      puff.mesh.scaling.setAll(puff.size * Math.min(1, (puff.life / puff.maxLife) * 2))
      if (puff.life <= 0) puff.mesh.setEnabled(false)
    }
  }

  // Race particles: one thin-instance pool (raceFx.hot.ts).
  const raceFxMat = paint('race fx', '#ffffff', 0)
  raceFxMat.disableLighting = true
  raceFxMat.emissiveColor.copyFromFloats(1, 1, 1)
  const raceFxPool = geometry.ball('race fx pool', 0, 0, 0, 1.15, 1.15, 1.15, raceFxMat, 6)
  raceFxPool.isPickable = false
  raceFxPool.alwaysSelectAsActiveMesh = true
  raceFxPool.thinInstanceSetBuffer('matrix', raceFxMatrices, 16, false)
  raceFxPool.thinInstanceSetBuffer('color', raceFxColors, 4, false)
  raceFxPool.freezeWorldMatrix()
  raceFxPool.setEnabled(false)
  let raceFxAlive = 0
  let raceFxLast = 0
  function stepRaceParticles(dt: number, now: number) {
    if (raceFxSuppressed) return
    raceFxLast = now
    const d0 = drive[0]
    raceFxAlive = stepRaceFx(
      dt,
      now,
      hudState.boost,
      hudState.edge && !reducedMotion,
      hudState.rock,
      hudState.speed,
      hudState.underwater,
      d0.carve.level,
      d0.carve.active ? d0.carve.sign : 0,
      hudState.drafting,
      hudState.wobble,
      d0.carve.active,
      d0.lat < 0 ? -1 : 1,
    )
    if (raceFxAlive === 0) {
      if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
      return
    }
    raceFxPool.thinInstanceBufferUpdated('matrix')
    raceFxPool.thinInstanceBufferUpdated('color')
    if (!raceFxPool.isEnabled()) raceFxPool.setEnabled(true)
  }
  function stepRaceFxIdle(): boolean {
    if (raceFxAlive === 0) return false
    const now = performance.now()
    const dt = raceFxLast ? Math.min(0.05, Math.max(0, (now - raceFxLast) / 1000)) : 0.016
    stepRaceParticles(dt, now)
    return raceFxAlive > 0
  }
  let reducedMotion = false
  let raceFxSuppressed = false
  function setRaceFxEnabled(on: boolean, reduced = false) {
    reducedMotion = reduced
    raceFxSuppressed = !on
    raceBloomOn = on
    syncNeonFx()
    if (!on) {
      raceFxAlive = 0
      clearRaceFx()
      raceFxPool.setEnabled(false)
    }
  }
  function clearRaceParticles() {
    clearRaceFx()
    raceFxPool.setEnabled(false)
  }

  let lastSplashTotal = -99
  function triggerSplash(x: number, z: number, yaw = 0) {
    const perpX = Math.cos(yaw)
    const perpZ = -Math.sin(yaw)
    for (let i = 0; i < splashes.length; i++) {
      const drop = splashes[i]
      // Split splash strictly to left/right sides of the wheel axle, keeping central 40% clear.
      const side = i % 2 === 0 ? 1 : -1
      const lat = side * (0.48 + (i % 4) * 0.14)
      const spreadV = side * (1.2 + (i % 3) * 0.55)
      drop.maxLife = 0.45 + (i % 3) * 0.08
      drop.life = drop.maxLife
      drop.vel.set(perpX * spreadV, 1.8 + (i % 3) * 0.7, perpZ * spreadV)
      drop.mesh.position.set(x + perpX * lat, SEA_Y + 0.1, z + perpZ * lat)
      drop.mesh.scaling.setAll(0.75 + (i % 3) * 0.22)
      drop.mesh.setEnabled(true)
    }
  }

  function poseDrive(index: number, now = performance.now(), onlineFallSec?: number) {
    const d = drive[index]
    const sample = pointAt(d.total, grandPrixPath, poseSample)
    const lat = d.lat
    const wrappedRacer = ((d.total % gpLength) + gpLength) % gpLength
    const inGap = racing && kiteEnabled && (neonTrack || onlineRound) && d.total >= 0 && isInKiteFlightGap(wrappedRacer, kiteSegment)
    const playerFalling = index === 0 && glideFallActive
    const falling = playerFalling || onlineFallSec !== undefined
    const flightLift = inGap && !falling && (index !== 0 || glideLaunchOk)
      ? kiteFlightLift(wrappedRacer, kiteSegment)
      : 0
    const flightPitch = flightLift > 0 ? kiteFlightPitch(wrappedRacer, kiteSegment) : 0
    // Level out while soaring through the empty sky gap instead of rolling with the removed deck.
    const landBlend = (wrappedRacer >= kiteSegment.gapEndS && wrappedRacer < kiteSegment.gapEndS + 6)
      ? Math.max(0, Math.min(1, (wrappedRacer - kiteSegment.gapEndS) / 6))
      : 1
    const roll = (inGap && flightLift > 0) ? 0 : rollAt(d.total) * landBlend
    const across = lat * Math.cos(roll) - 0.09 * Math.sin(roll)
    const x = playerFalling ? glideFallX : sample.x + Math.cos(sample.yaw) * across
    const z = playerFalling ? glideFallZ : sample.z - Math.sin(sample.yaw) * across
    const fallSec = playerFalling ? glideFallElapsed : onlineFallSec ?? 0
    const fallDrop = -7.5 * (fallSec / KITE_RESCUE_FALL_SEC) ** 2
    const hopLift = d.manualDrift.hopLift + raceJumpLift(d.jump)
    const poseY = playerFalling
      ? glideFallY + fallDrop
      : sample.y + flightLift + hopLift + fallDrop + lat * Math.sin(roll) + 0.09 * Math.cos(roll)
    racers[index].position.set(x, poseY, z)
    if (index > 0 && inGap && flightLift > 0) {
      ensureRivalGliders()
      const rg = rivalGliders[index]
      if (rg) {
        rg.setEnabled(true)
        rg.rotation.z = reducedMotion ? 0 : Math.sin(now / 650 + index * 1.1) * 0.08
      }
    } else if (index > 0 && rivalGliders[index]) {
      rivalGliders[index]!.setEnabled(false)
    }

    const rig = rigs[index]
    const boosting = now < d.boostUntil || now < d.kiteUntil || now < d.turboUntil
    const wobbleLeft = d.wobbleUntil > now ? (d.wobbleUntil - now) / 1000 : 0
    sampleRacerRig(
      d.total,
      d.speed,
      boosting,
      reducedMotion,
      d.carve.active ? d.carve.sign : 0,
      d.carve.active,
      wobbleLeft,
      d.rumble ? d.rumbleClock : 0,
      d.trickLeftSec,
      d.pushOffLeftSec,
      d.finishPlace,
      racing && (flyoverUntil > 0 || countdownUntil > 0),
      hudState.pushOffOpen,
      now * 0.001 + index * 0.48,
    )

    const yaw = d.yawTrack + (index === 0 ? d.heading + d.visYaw : d.heading) + racerRigPose.yawOffset
    Quaternion.RotationAxisToRef(Vector3.Up(), yaw, poseYawQuat)
    const boostingNow = now < d.boostUntil || now < d.kiteUntil || now < d.turboUntil
    const animDt = d.lastAnimAt > 0 ? Math.min(0.05, Math.max(0.001, (now - d.lastAnimAt) / 1000)) : 1 / 60
    d.lastAnimAt = now
    stepRacerAnim(d.anim, {
      speed: d.speed,
      yawRate: d.yawRate,
      steerHint: index === 0 ? steerInput : undefined,
      driftActive: d.carve.active,
      driftSign: d.carve.sign,
      hopActive: hopLift > 0.001,
      airborne: Boolean((inGap && flightLift > 0) || d.jump.active),
      boosting: boostingNow,
      racing,
      dt: animDt,
      reducedMotion,
      pickupSeq: d.pickupSeq,
    })
    const pitch = pitchAt(d.total) + flightPitch + racerRigPose.pitchOffset + d.anim.pitchKick
    Quaternion.RotationAxisToRef(Vector3.Right(), -pitch, posePitchQuat)
    const rotation = racers[index].rotationQuaternion ?? (racers[index].rotationQuaternion = Quaternion.Identity())
    poseYawQuat.multiplyToRef(posePitchQuat, rotation)
    // Visual chassis lean tilts inward on turns/drifts (negative alongDeck roll leans right side down for +yawRate).
    const visualRoll = roll + (reducedMotion || falling ? 0 : -d.anim.chassisRoll)
    if (visualRoll) {
      Quaternion.RotationAxisToRef(alongDeck, visualRoll, poseRollQuat)
      rotation.multiplyInPlace(poseRollQuat)
    }

    poseRacerTrick(racerVisuals[index], raceJumpSpin(d.jump), !reducedMotion && !falling && d.jump.trickAt >= 0)

    const slot = racerSlots[index]
    const glance = reducedMotion ? 0 : Math.max(-0.17, Math.min(0.17, -roll * 0.65 - (racerTorsoLean(racerRigPose.leanZ, d.anim.riderTurnLean)) * 0.4))
    if (slot.headMesh) slot.headMesh.rotation.y = glance
    slot.hatSlot.rotation.y = glance
    for (let side = 0; side < 2; side++) {
      racerBlur[index]?.[side].setEnabled(neonTrack && !reducedMotion && d.speed > 11 && !falling)
      racerBoostRims[index]?.[side].setEnabled(neonTrack && !reducedMotion && boosting && !falling)
    }
    const combinedScaleY = Math.min(RACE_ANIM_TUNING.scaleMaxY, Math.max(RACE_ANIM_TUNING.scaleMinY, (d.anim.pickupVisible ? 1 : racerRigPose.squashY) * d.anim.scaleY))
    const combinedScaleXZ = d.anim.scaleXZ
    racers[index].scaling.set(1.12 * combinedScaleXZ, 1.12 * combinedScaleY, 1.12 * combinedScaleXZ)
    rig.torso.rotation.set(racerRigPose.leanX, 0, racerTorsoLean(racerRigPose.leanZ, d.anim.riderTurnLean))
    rig.shoulders[0].rotation.x = racerRigPose.leftShoulder
    rig.elbows[0].rotation.x = racerRigPose.leftElbow
    rig.shoulders[1].rotation.x = racerRigPose.rightShoulder
    rig.elbows[1].rotation.x = racerRigPose.rightElbow

    const wheels = racerWheels[index]
    const wheelDistance = d.total / 1.12
    const rearAngle = wheelDistance / 0.342
    wheels[0].rotation.x = rearAngle
    wheels[1].rotation.x = rearAngle
    wheels[2].rotation.x = wheelDistance / 0.244
    wheels[2].rotation.y = reducedMotion ? 0 : d.anim.frontSteer

    if (neonLayer && neonLayerVisible && racing && !falling) {
      if (flightLift < 0.25) {
        neonLayer.sampleWheelTrails(index, d.total, lat, now)
      } else {
        // Wingtip wind ribbons share the wheel trails' fixed buffers.
        const rx = Math.cos(yaw)
        const rz = -Math.sin(yaw)
        const tipOff = index === 0 ? 1.55 : 1.72
        const tipY = racers[index].position.y + (index === 0 ? 1.02 : 1.46)
        pushTrailSample(index * 2, x + rx * tipOff, tipY, z + rz * tipOff, rx, rz, now)
        pushTrailSample(index * 2 + 1, x - rx * tipOff, tipY, z - rz * tipOff, rx, rz, now)
      }
    }

    if (index === 0) {
      const wasUnder = playerPose.y < SEA_Y
      playerPose.x = x
      playerPose.y = racers[0].position.y
      playerPose.roll = roll
      playerPose.z = z
      playerPose.yaw = yaw
      playerPose.dist = d.total
      playerPose.carveLean = reducedMotion ? 0 : (d.carve.active ? d.carve.sign * 0.07 : 0) + d.bumpLean
      playerPose.flightLift = flightLift
      playerPose.speed = d.speed
      playerPose.yawRate = d.yawRate
      playerPose.boost = boosting
      if (!onlineRound) {
        if (!prevPlayerBoost && boosting && racing) playerPose.boostStartSeq++
        prevPlayerBoost = boosting
      }
      raceFxOrigin.x = x
      raceFxOrigin.y = racers[0].position.y
      raceFxOrigin.z = z
      raceFxOrigin.yaw = yaw
      raceFxOrigin.roll = roll
      raceFxOrigin.pitch = pitch
      if (racing && d.total > 0 && wasUnder !== (playerPose.y < SEA_Y) && Math.abs(d.total - lastSplashTotal) >= 6) {
        lastSplashTotal = d.total
        triggerSplash(x, z, yaw)
        raceAudioListener?.('splash')
      }
      if (playerKiteMesh) playerKiteMesh.setEnabled(now < d.kiteUntil)
      // P0.3-B Diều Én Bình Minh (separate frame & fabric wings; hides immediately on tow-kite item).
      const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
      const wrappedPlayer = ((d.total % gpLength) + gpLength) % gpLength
      const kiteTowActive = now < d.kiteUntil
      if (kiteTowWasActive && !kiteTowActive && !canReopenKiteAfterTow(wrappedPlayer, kiteSegment)) {
        kiteReopenBlockedLap = lapNow
      }
      kiteTowWasActive = kiteTowActive

      const inKiteWindow = racing && kiteEnabled && !kiteTowActive && kiteReopenBlockedLap !== lapNow &&
        wrappedPlayer >= kiteSegment.openS && wrappedPlayer < kiteSegment.foldEndS
      if (inKiteWindow) {
        if (kiteOpenLap !== lapNow || kiteOpenAtMs < 0) {
          kiteOpenLap = lapNow
          kiteOpenAtMs = now
        }
      } else if (wrappedPlayer < kiteSegment.openS || kiteTowActive) {
        kiteOpenAtMs = -1
        kiteOpenLap = -1
      }

      const started = d.total >= 0
      const kiteWrappedS = started ? wrappedPlayer : 0
      kiteSampleInput.segment = kiteSegment
      kiteSampleInput.enabled = racing && kiteEnabled && started && glideLaunchOk && !falling
      kiteSampleInput.wrappedS = kiteWrappedS
      kiteSampleInput.totalM = d.total
      kiteSampleInput.prevWrappedS = kitePrevWrappedS
      kiteSampleInput.lat = d.lat
      kiteSampleInput.lap = lapNow
      kiteSampleInput.awardedLap = kiteAwardedLap
      kiteSampleInput.resolvedLap = kiteResolvedLap
      kiteSampleInput.kiteTowActive = kiteTowActive
      kiteSampleInput.reopenBlocked = kiteReopenBlockedLap === lapNow
      kiteSampleInput.openElapsedMs = kiteOpenAtMs >= 0 ? Math.max(0, now - kiteOpenAtMs) : 0
      kiteSampleInput.reducedMotion = reducedMotion
      kiteSampleInput.timeSec = now / 1000
      const kiteState = sampleKiteStateInto(kiteSampleOut, kiteSampleInput)
      // Keep visible fabric on the final approach through water entry. Award
      // timing and the flight trajectory still use the original kite sample.
      const landingHold = raceNeonOn && neonTrack && inGap && kiteSampleInput.enabled &&
        !kiteTowActive && !kiteSampleInput.reopenBlocked && wrappedPlayer >= kiteSegment.foldStartS
        ? 0.7
        : 0
      const wingOpen = Math.max(kiteState.openFactor, landingHold)
      playerPose.wingOpen = wingOpen
      kitePrevWrappedS = kiteWrappedS
      if (wingOpen > 0.01) {
        ensureKiteVisuals()
        loadKiteGlbOnce()
        if (festivalKiteRoot && festivalKiteFrame && kiteWingPivotL && kiteWingPivotR && kiteFabricGroupL && kiteFabricGroupR) {
          festivalKiteRoot.setEnabled(true)
          // Right-handed glTF/Babylon: left +sweep, right -sweep folds both wings DOWN hugging the back.
          const sweep = (1 - wingOpen) * KITE_OPEN_RAD
          const bank = reducedMotion ? 0 : d.visYaw * 0.35
          const aspect = scene.getEngine().getRenderWidth() / Math.max(1, scene.getEngine().getRenderHeight())
          const maxSpanScale = aspect < 0.85 ? Math.min(1, KITE_MAX_SCREEN_WIDTH_RATIO / 0.56) : 1
          festivalKiteFrame.rotation.z = bank
          // Negative X rotation in RHS tilts the leading edge (+Z) up and the wing surface
          // normal (+Y) back toward the rear chase camera (-Z) so cream fabric & orange suns read clearly.
          festivalKiteFrame.rotation.x = neonTrack ? -0.43 : maxSpanScale < 1 ? -0.34 : -0.26
          kiteWingPivotL.rotation.z = sweep + bank * 0.3 + kiteState.fabricFlutter * 0.4
          kiteWingPivotR.rotation.z = -sweep + bank * 0.3 - kiteState.fabricFlutter * 0.4
          const fabScale = Math.max(0.01, kiteState.fabricFactor, landingHold)
          kiteFabricGroupL.scaling.set(fabScale, 1, 0.35 + 0.65 * fabScale)
          kiteFabricGroupR.scaling.set(fabScale, 1, 0.35 + 0.65 * fabScale)
          kiteFabricGroupL.rotation.x = kiteState.fabricFlutter * 0.6
          kiteFabricGroupR.rotation.x = -kiteState.fabricFlutter * 0.6
          festivalKiteRoot.scaling.setAll(maxSpanScale)
        }
      } else {
        festivalKiteRoot?.setEnabled(false)
      }
      if (kiteState.showCue) {
        ensureKiteVisuals()
        placeKiteCue(lapNow)
        kiteCueRoot?.setEnabled(true)
        if (kiteWindRing) {
          const flaring = now < kiteRingFlareUntil
          const pulse = reducedMotion ? 1 : 1 + 0.09 * Math.sin(now / 115)
          const ringScale = flaring ? 1.32 : pulse
          kiteWindRing.scaling.setAll(ringScale)
        }
      } else {
        kiteCueRoot?.setEnabled(false)
      }
      if (racing && inGap && !falling && glideLaunchOk && !reducedMotion) {
        ensureGlideWindFx()
        if (glideWindRoot) {
          glideWindRoot.setEnabled(true)
          const tSec = now / 1000
          for (let w = 0; w < glideWindStreaks.length; w++) {
            const st = glideWindStreaks[w]
            const prog = (tSec * st.speed + st.phase) % 1
            st.mesh.position.set(st.x, st.y, 8.5 - prog * 17.5)
          }
        }
      } else {
        glideWindRoot?.setEnabled(false)
      }
      if (racing && kiteState.shouldResolve) {
        kiteResolvedLap = lapNow
      }
      if (racing && kiteState.shouldAward) {
        kiteAwardedLap = lapNow
        kiteRingFlareUntil = now + 480
        if (!onlineRound) d.boostUntil = extendBoostUntil(d.boostUntil, now, KITE_WIND_BOOST_MS)
        if (!raceFxSuppressed) emitKiteWingBurst()
        raceAudioListener?.('boost', 2)
      }
    }
  }

  function showCallout(label: string, now: number, durationMs = 1500) {
    calloutText = label
    calloutUntil = now + durationMs
  }

  function spawnShuttle(owner: number, now: number) {
    const slot = shuttlePool.find((s) => !s.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = drive[owner].total + 1.1
    slot.lat = drive[owner].lat
    slot.life = 2.6
    void now
    raceAudioListener?.('shuttle')
  }

  function spawnPeel(owner: number, now: number) {
    const slot = peelPool.find((p) => !p.active)
    if (!slot) return
    slot.active = true
    slot.owner = owner
    slot.s = (((drive[owner].total - 1.0) % gpLength) + gpLength) % gpLength
    slot.lat = drive[owner].lat
    slot.safeUntil = now + 500
    slot.life = 14
    raceAudioListener?.('peel')
  }

  function activateItem(racerIdx: number, now: number) {
    const d = drive[racerIdx]
    if (!d.item || now < d.itemSpinUntil) return
    const item = d.item
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    if (racerIdx === 0) showCallout('itemUsed', now, 1100)

    if (item === 'thermos' || item === 'thermos3') {
      d.boostUntil = extendBoostUntil(d.boostUntil, now, THERMOS_BOOST_MS)
      if (racerIdx === 0) raceAudioListener?.('thermos')
      d.itemCharges = Math.max(0, d.itemCharges - 1)
      if (d.itemCharges <= 0) d.item = null
      return
    }
    d.item = null
    d.itemCharges = 0

    if (item === 'xuPouch') {
      d.xuCount += 3
      if (racerIdx === 0) {
        raceAudioListener?.('coin', 5)
        emitPickup(racers[0].position.x, racers[0].position.y + 0.9, racers[0].position.z)
      }
      return
    }
    if (item === 'kiteTow') {
      d.kiteUntil = now + KITE_TOW_MS
      if (racerIdx === 0) raceAudioListener?.('kite')
      return
    }
    if (item === 'bicycleBell') {
      if (racerIdx === 0) raceAudioListener?.('bell')
      for (let i = 0; i < activeCount; i++) {
        if (i === racerIdx) continue
        const gap = drive[i].total - d.total
        if (gap > 0 && gap <= BELL_RANGE_M) {
          const away = drive[i].lat >= d.lat ? 0.9 : -0.9
          drive[i].lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, drive[i].lat + away))
        }
      }
      // Clear one incoming shuttlecock near this racer.
      for (const sh of shuttlePool) {
        if (!sh.active || sh.owner === racerIdx) continue
        const gap = d.total - sh.s
        if (gap >= -2 && gap <= 12) {
          sh.active = false
          sh.mesh?.setEnabled(false)
          break
        }
      }
      return
    }
    if (item === 'shuttlecock') {
      spawnShuttle(racerIdx, now)
      return
    }
    if (item === 'mangoPeel') {
      spawnPeel(racerIdx, now)
    }
  }

  function useRaceItem() {
    if (onlineRound?.active) { onlineRound.useItem(); return }
    if (onlineRound) return
    if (!racing || pausedAt || countdownUntil > 0 || flyoverUntil > 0 || finishingStage !== 'none') return
    playerParticipated = true
    activateItem(0, performance.now())
  }

  function skipFlyover() {
    if (!racing || flyoverUntil <= 0) return
    const now = performance.now()
    flyoverUntil = 0
    countdownUntil = now + 3000
    lastFrameAt = now
    hudState.cameraBlendAt = now
    hudState.flyover = false
    hudState.pushOffOpen = false
    hudState.countdown = countdownSeconds(3000)
    lastCountdownSent = hudState.countdown
    setStartLights(1)
    raceAudioListener?.('countdown')
  }

  function triggerRaceAction() {
    if (onlineRound) { if (onlineRound.active && onlineRound.snapshot.phase === 'running') onlineRound.trick(); return }
    if (!racing || pausedAt) return
    const now = performance.now()
    if (flyoverUntil > 0) {
      skipFlyover()
      return
    }
    if (finishingStage === 'podium') {
      stageUntil = now
      return
    }
    if (finishingStage !== 'none') return
    playerParticipated = true
    if (countdownUntil > 0) {
      if (pushOffAttempted) return
      pushOffAttempted = true
      queuedPushOff = evaluatePushOff(countdownUntil - now)
      return
    }

  }

  // Compatibility tap.
  function boostRace() {
    triggerRaceAction()
  }
  function isTrickZoneActive(): boolean {
    const jump = drive[0].jump
    return racing && !pausedAt && jump.active && jump.trickAt < 0 && jump.elapsed <= RACE_JUMP_TUNING.inputWindowSec
  }
  function setSteer(value: number) {
    if (value !== 0 && racing && !onlineRound && !pausedAt && flyoverUntil <= 0 && finishingStage === 'none') playerParticipated = true
    steerInput = -Math.max(-1, Math.min(1, value))
    if (onlineRound?.active) onlineRound.steer(steerInput, performance.now(), throttleInput, brakeInput, driftInput)
  }
  function setThrottle(value: number) {
    const clamped = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
    if (clamped > 0 && racing && !onlineRound && !pausedAt && flyoverUntil <= 0 && finishingStage === 'none') playerParticipated = true
    throttleInput = clamped
    if (onlineRound?.active) onlineRound.steer(steerInput, performance.now(), throttleInput, brakeInput, driftInput)
  }
  function setBrake(value: number) {
    const clamped = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
    if (clamped > 0 && racing && !onlineRound && !pausedAt && flyoverUntil <= 0 && finishingStage === 'none') playerParticipated = true
    brakeInput = clamped
    if (onlineRound?.active) onlineRound.steer(steerInput, performance.now(), throttleInput, brakeInput, driftInput)
  }
  function setDrift(down: boolean) {
    const next = Boolean(down)
    if (next && racing && !onlineRound && !pausedAt && flyoverUntil <= 0 && finishingStage === 'none') playerParticipated = true
    if (!onlineRound && raceJumpButton(drive[0].jump, next)) {
      resetManualDriftState(drive[0].manualDrift)
      resetCarveState(drive[0].carve)
      drive[0].trickLeftSec = RACE_JUMP_TUNING.spinSec
    }
    driftInput = next
    if (onlineRound?.active) onlineRound.steer(steerInput, performance.now(), throttleInput, brakeInput, driftInput)
  }
  function resetDrift() {
    driftInput = false
    raceJumpButton(drive[0].jump, false, true)
    resetManualDriftState(drive[0].manualDrift)
    drive[0].carve.active = false
    drive[0].carve.level = 0
    drive[0].carve.sign = 0
    if (onlineRound?.active) onlineRound.steer(steerInput, performance.now(), throttleInput, brakeInput, false, true)
  }
  let lastBoostPad = false
  function setBoost(down: boolean) {
    if (down && !lastBoostPad) triggerRaceAction()
    lastBoostPad = down
  }
  function racerPose() {
    return playerPose
  }

  function stepDrive(dt: number, now = performance.now()) {
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    let playerRockHit = false

    // Update gift lantern respawns & spin.
    for (const slot of allLanternSlots) {
      const enabled = !slot.extraNight || extraLanternRace
      if (!enabled) {
        slot.mesh?.setEnabled(false)
        continue
      }
      if (slot.respawnAt > 0 && now >= slot.respawnAt) slot.respawnAt = 0
      if (slot.mesh) {
        const alive = slot.respawnAt === 0
        slot.mesh.setEnabled(alive)
        if (alive && !reducedMotion) slot.mesh.rotation.y += dt * 1.8
      }
    }

    // Update flying shuttlecocks.
    for (const sh of shuttlePool) {
      if (!sh.active) {
        sh.mesh?.setEnabled(false)
        continue
      }
      sh.life -= dt
      sh.s += 24 * dt
      if (sh.life <= 0) {
        sh.active = false
        sh.mesh?.setEnabled(false)
        continue
      }
      let hit = false
      for (let i = 0; i < activeCount; i++) {
        if (i === sh.owner) continue
        if (Math.abs(drive[i].total - sh.s) < 1.15 && Math.abs(drive[i].lat - sh.lat) < 0.85) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + SHUTTLE_WOBBLE_MS)
          drive[i].speed *= 0.7
          if (i === 0) { raceAudioListener?.('rock'); showCallout('itemStruck', now, 1200) }
          if (sh.owner === 0) showCallout('itemHit', now, 1200)
          sh.active = false
          sh.mesh?.setEnabled(false)
          hit = true
          break
        }
      }
      if (!hit && sh.mesh) {
        const sp = pointAt(sh.s, grandPrixPath, driveSampleA)
        sh.mesh.position.set(sp.x + Math.cos(sp.yaw) * sh.lat, sp.y + 0.55, sp.z - Math.sin(sp.yaw) * sh.lat)
        sh.mesh.rotation.set(Math.PI / 2, sp.yaw, 0)
        sh.mesh.setEnabled(true)
      }
    }

    // Update dropped mango peels.
    for (const peel of peelPool) {
      if (!peel.active) {
        peel.mesh?.setEnabled(false)
        continue
      }
      peel.life -= dt
      if (peel.life <= 0) {
        peel.active = false
        peel.mesh?.setEnabled(false)
        continue
      }
      let tripped = false
      for (let i = 0; i < activeCount; i++) {
        if (i === peel.owner && now < peel.safeUntil) continue
        const ws = ((drive[i].total % gpLength) + gpLength) % gpLength
        if (Math.abs(wrappedDist(ws, peel.s, gpLength)) < 0.9 && Math.abs(drive[i].lat - peel.lat) < 0.8) {
          drive[i].wobbleUntil = Math.max(drive[i].wobbleUntil, now + PEEL_WOBBLE_MS)
          if (i === 0) { raceAudioListener?.('peel'); showCallout('itemStruck', now, 1200) }
          else if (peel.owner === 0) showCallout('itemHit', now, 1200)
          peel.active = false
          peel.mesh?.setEnabled(false)
          tripped = true
          break
        }
      }
      if (!tripped && peel.mesh) {
        const sp = pointAt(peel.s, grandPrixPath, driveSampleA)
        peel.mesh.position.set(sp.x + Math.cos(sp.yaw) * peel.lat, sp.y + 0.14, sp.z - Math.sin(sp.yaw) * peel.lat)
        peel.mesh.rotation.y = sp.yaw
        peel.mesh.setEnabled(true)
      }
    }

    for (let index = 0; index < activeCount; index++) {
      const d = drive[index]
      const previousTotal = d.total
      const profile = RACER_PROFILES[index]
      if (d.trickLeftSec > 0) d.trickLeftSec = Math.max(0, d.trickLeftSec - dt)
      if (d.pushOffLeftSec > 0) d.pushOffLeftSec = Math.max(0, d.pushOffLeftSec - dt)

      const slope = slopeFactor(
        pointAt(d.total + 3, grandPrixPath, driveSampleA).y - pointAt(d.total, grandPrixPath, driveSampleB).y,
      )
      const wrappedNow = ((d.total % gpLength) + gpLength) % gpLength
      const kiteActive = now < d.kiteUntil
      const boosting = now < d.boostUntil
      const draftingBoost = now < d.draftBoostUntil
      const wobbling = now < d.wobbleUntil

      // Drafting check (zero-alloc closest valid rival tracking for player slipstream lines).
      const draftTarget = activeCount > 1 ? closestDraftTarget(d.total, d.lat, drive, index, activeCount) : -1
      const behindRival = draftTarget >= 0
      if (index === 0) playerDraftTarget = draftTarget
      const draftStep = stepDraft(d.draftTimer, behindRival, dt)
      d.draftTimer = draftStep.nextTimer
      d.drafting = behindRival && d.draftTimer > 0.25
      if (draftStep.triggered) {
        d.draftBoostUntil = Math.max(d.draftBoostUntil, now + DRAFT_BOOST_MS)
        if (index === 0) {
          playerDraftFlashUntil = now + 280
          raceAudioListener?.('boost', 1)
        }
      }

      // Rock hit (ignored while kite tow is active).
      const rockHit = !kiteActive && rockBlocks(wrappedNow, d.lat, gpRocks, gpLength)
      if (rockHit && now >= d.wobbleCooldownUntil) {
        d.wobbleUntil = Math.max(d.wobbleUntil, now + ROCK_WOBBLE_MS)
        d.wobbleCooldownUntil = now + 1100
        d.xuCount = Math.max(0, d.xuCount - ROCK_XU_DROP)
        d.speed *= 0.35
        d.velS *= 0.35
        d.velLat *= 0.35
        // Push gently toward the open side so the chair never wedges.
        const openDir = d.lat >= 0 ? 1 : -1
        d.lat = Math.max(-streetHalfWidth + 0.15, Math.min(streetHalfWidth - 0.15, d.lat + openDir * 0.55))
        if (index === 0) {
          playerRockHit = true
          raceAudioListener?.('rock')
          if (neonLayer && neonLayerVisible) {
            neonLayer.collision(0, wrappedNow, d.lat, now)
          }
        }
      } else if (rockHit && index === 0) {
        playerRockHit = true
      }

      // Tailwind strips.
      const stripIdx = hitsTailwindStrip(wrappedNow, d.lat, gpStrips, gpLength)
      if (stripIdx >= 0 && stripIdx !== d.lastStripIdx) {
        d.lastStripIdx = stripIdx
        d.boostUntil = extendBoostUntil(d.boostUntil, now, TAILWIND_BOOST_MS)
        if (index === 0) {
          playerPose.padBoostSeq++
          raceAudioListener?.('boost', 2)
        }
      } else if (stripIdx < 0) {
        d.lastStripIdx = -1
      }

      // Gift lanterns.
      if (!d.item) {
        for (const slot of allLanternSlots) {
          if (slot.extraNight && !extraLanternRace) continue
          if (slot.respawnAt > 0) continue
          if (magnetPickupInRange(wrappedNow, slot.s, d.lat - slot.lat, gpLength, kiteSegment.gapStartS, kiteSegment.gapEndS, kiteEnabled && neonTrack, 1.3, 0.95)) {
            slot.respawnAt = now + LANTERN_RESPAWN_MS
            slot.mesh?.setEnabled(false)
            let placeNow = 1
            for (let k = 0; k < activeCount; k++) if (k !== index && drive[k].total > d.total) placeNow++
            const rolled = rollRaceItem(raceSeed, placeNow, activeCount, raceProgressAt(d.total, raceDistance, raceStartOffset))
            raceSeed = rolled.nextSeed
            d.pickupSeq++
            d.item = rolled.item
            d.itemCharges = rolled.item === 'thermos3' ? 3 : 1
            d.itemSpinUntil = now + 800
            d.botItemWaitUntil = now + 1100
            if (index === 0) {
              raceAudioListener?.('roulette', 1)
              emitPickup(racers[0].position.x, racers[0].position.y + 0.8, racers[0].position.z)
            }
            break
          }
        }
      }

      // Trial run: keep-centre autopilot and a boost at the stretch entry so
      // the capture passes the bends, a rock and coins while boosting.
      const steerNow = index === 0 && trialAuto ? trialSteer(d.lat) : steerInput
      let target: number
      let driftActive = false
      let driftSign = 0
      let turboActive = false
      if (index === 0) {
        if (trialAuto && trialBoostArmed && inNeonTrial(wrappedNow, gpLength)) {
          trialBoostArmed = false
          d.boostUntil = extendBoostUntil(d.boostUntil, now, NEON_TRIAL_BOOST_MS)
          raceAudioListener?.('boost', 2)
        }
        const edgeRes = stepEdgeRule(d.lat, steerNow, false, d.stuck)
        d.stuck = edgeRes.stuck
        d.rumble = edgeRes.rumble
        if (d.rumble) {
          const prevTick = Math.floor(d.rumbleClock * 10)
          d.rumbleClock += dt
          if (Math.floor(d.rumbleClock * 10) > prevTick && d.speed > 2) raceAudioListener?.('kerb')
          // Hitting the rail sends a light wave from the contact and a short
          // electric arc around the chair (once per contact).
          if (!prevRumble[0] && d.speed > 2 && neonLayer && neonLayerVisible) {
            neonLayer.collision(0, wrappedNow, d.lat, now)
          }
        } else {
          d.rumbleClock = 0
        }
        prevRumble[0] = d.rumble ? 1 : 0

        // Manual drift for player (hop once -> slide & charge -> release mini-turbo); keep auto carve for trialAuto.
        if (!kiteActive) {
          const airborneNow = kiteEnabled && neonTrack && d.total >= 0 && isInKiteFlightGap(wrappedNow, kiteSegment)
          if (trialAuto) {
            const prevLevel = d.carve.level
            const carveRes = stepCarve(d.carve, {
              steer: steerNow,
              speed: d.speed,
              dt,
              onEdge: d.rumble || d.stuck,
              hitRock: rockHit,
              steadyHands,
            })
            if (d.carve.level > prevLevel && d.carve.level > 0) {
              if (prevLevel === 0) driftCount++
              raceAudioListener?.('carve', d.carve.level)
            }
            if (carveRes.boostMs > 0) {
              driftBoostCount++
              d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)
              if (carveRes.releasedLevel === 3) pinkCarvesCount++
              if (!raceFxSuppressed && !reducedMotion) emitDriftRelease(carveRes.releasedLevel)
              raceAudioListener?.('boost', carveRes.releasedLevel)
              showCallout(carveRes.releasedLevel === 3 ? 'driftBoost3' : carveRes.releasedLevel === 2 ? 'driftBoost2' : 'driftBoost1', now, 1100)
            }
          } else {
            const prevLevel = d.manualDrift.level
            const manualRes = stepManualDrift(d.manualDrift, {
              driftHeld: driftInput && !d.jump.consumed,
              steer: steerNow,
              speed: d.speed,
              dt,
              onEdge: d.rumble || d.stuck,
              hitRock: rockHit,
              airborne: airborneNow || d.jump.active,
              steadyHands,
            })
            d.carve.active = d.manualDrift.active
            d.carve.level = d.manualDrift.level
            d.carve.sign = d.manualDrift.sign
            driftActive = d.manualDrift.active
            driftSign = d.manualDrift.sign
            if (manualRes.landedSlide) driftCount++
            if (d.manualDrift.level > prevLevel && d.manualDrift.level > 0) {
              raceAudioListener?.('carve', d.manualDrift.level)
            }
            if (manualRes.boostMs > 0 && manualRes.releasedLevel > 0) {
              driftBoostCount++
              d.boostUntil = extendBoostUntil(d.boostUntil, now, manualRes.boostMs)
              d.turboUntil = extendBoostUntil(d.turboUntil, now, manualRes.boostMs)
              d.turboLevel = manualRes.releasedLevel >= d.turboLevel || now >= d.turboUntil ? manualRes.releasedLevel : d.turboLevel
              if (!raceFxSuppressed && !reducedMotion) emitDriftRelease(manualRes.releasedLevel)
              raceAudioListener?.('boost', manualRes.releasedLevel)
              showCallout(manualRes.releasedLevel >= 2 ? 'driftBoost2' : 'driftBoost1', now, 1100)
            }
          }
        } else {
          resetCarveState(d.carve)
          resetManualDriftState(d.manualDrift)
        }
        if (now >= d.turboUntil) d.turboLevel = 0
        turboActive = now < d.turboUntil && d.turboLevel > 0

        d.visYaw += ((index === 0 && !trialAuto ? 0 : steerNow * 0.38) - d.visYaw) * Math.min(1, dt * 10)
        target = computeTopSpeed({
          slope,
          xuCount: d.xuCount,
          paceClass,
          boosting: boosting && !turboActive,
          kiteTow: kiteActive,
          drafting: draftingBoost,
          rumbleEdge: d.rumble,
          wobble: wobbling,
          classicStuck: d.stuck,
        }) * (turboActive ? driftTurboMultiplier(d.turboLevel) : 1)
      } else {
        const elapsed = now - raceStartAt
        const yawHere = pointAt(d.total, grandPrixPath, driveSampleA).yaw
        botDecisionCtx.activeCount = activeCount
        botDecisionCtx.draftBoosting = draftingBoost
        botDecisionCtx.carveActive = d.carve.active
        botDecisionCtx.turnNow = turnDelta(yawHere, pointAt(d.total + 5, grandPrixPath, driveSampleB).yaw)
        botDecisionCtx.turnAhead = turnDelta(yawHere, pointAt(d.total + 11, grandPrixPath, driveSampleB).yaw)
        botDecisionCtx.seed = botBaseSeed
        stepBotDecisionInto(
          botDecisionOut,
          profile,
          wrappedNow,
          d.lat,
          gpLength,
          gpRocks,
          drive,
          index,
          elapsed,
          baseLanternRows,
          botDecisionCtx,
        )
        const yieldOffset = now < d.yieldUntil ? d.yieldLat : 0
        const wanted = Math.max(-streetHalfWidth + 0.35, Math.min(streetHalfWidth - 0.35, botDecisionOut.targetLat + yieldOffset))
        d.lat = Math.max(-streetHalfWidth + 0.35, Math.min(streetHalfWidth - 0.35, d.lat + (wanted - d.lat) * Math.min(1, dt * 3.2)))

        const carveRes = stepCarve(d.carve, {
          steer: botDecisionOut.carveSteer,
          speed: d.speed,
          dt,
          onEdge: Math.abs(d.lat) > streetHalfWidth - 0.3,
          hitRock: rockHit,
        })
        if (carveRes.boostMs > 0) d.boostUntil = extendBoostUntil(d.boostUntil, now, carveRes.boostMs)

        if (d.item && now >= d.botItemWaitUntil) {
          const onStraight = Math.abs(turnDelta(pointAt(d.total).yaw, pointAt(d.total + 6).yaw)) < 0.14
          if (decideBotItemUse(d.item, index, drive.slice(0, activeCount), gpLength, false, onStraight)) {
            activateItem(index, now)
          }
        }

        const paceScale = profile.baseSpeed / 9
        const band = rubberBandFactor(d.total, drive[0].total)
        target =
          computeTopSpeed({
            slope,
            xuCount: d.xuCount,
            paceClass,
            boosting,
            kiteTow: kiteActive,
            drafting: draftingBoost,
            wobble: wobbling,
          }) *
          paceScale *
          band
      }

      if (index === 0 && d.stuck) { d.speed = 0; d.velS = 0; d.velLat = 0; target = 0 }

      const beforeYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
      const shortcutBonus = inSeabedShortcut(wrappedNow, d.lat, boosting || kiteActive, gpShortcut) ? 1.24 : 1
      if (index === 0 && !trialAuto) {
        const preset = readPreset?.() ?? 2
        stepFreeDrive(d, {
          preset,
          steer: steerNow,
          throttle: throttleInput,
          brake: brakeInput,
          maxSpeed: target,
          dt,
          trackTurn: 0,
          halfWidth: streetHalfWidth,
          distanceScale: shortcutBonus,
          airborne: d.jump.active || kiteActive || (kiteEnabled && neonTrack && d.total >= 0 && isInKiteFlightGap(wrappedNow, kiteSegment)),
          stuck: d.stuck,
          driftActive,
          driftSign,
          turboBoost: turboActive,
        })
        const afterYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
        const postTurn = turnDelta(beforeYaw, afterYaw)
        if (postTurn !== 0 && !kiteActive) {
          applyRoadTurn(d, postTurn, DRIVE_PRESETS[preset])
        }
        d.yawTrack = afterYaw
        if (steadyHands && !kiteActive) {
          d.lat = applySteadyHands(d.lat, wrappedNow, gpRocks, gpLength, dt)
        }
      } else {
        advanceRaceCar(d, target, dt, shortcutBonus)
        const afterYaw = pointAt(d.total, grandPrixPath, driveSampleA).yaw
        const previousWorldYaw = d.yawTrack + d.heading
        d.yawTrack = approachYaw(d.yawTrack, afterYaw, dt, 5)
        d.velS = d.speed
        d.velLat = 0
        d.heading = 0
        d.yawRate = racerWorldYawRate(previousWorldYaw, d.yawTrack + d.heading, dt)

        if (index === 0) {
          if (kiteActive) {
            // Kite tow auto-steers cleanly down the center line.
            d.lat += (0 - d.lat) * Math.min(1, dt * 4)
          } else {
            const kickScale = d.carve.active ? 0.55 : 1.0
            const steerRate = d.carve.active ? 2.85 : 3.6
            let nextLat = driftLat(d.lat, turnDelta(beforeYaw, afterYaw), steerNow, dt, d.speed, 0.18 * kickScale, steerRate)
            if (steadyHands) nextLat = applySteadyHands(nextLat, wrappedNow, gpRocks, gpLength, dt)
            d.lat = Math.max(-streetHalfWidth, Math.min(streetHalfWidth, nextLat))
          }
        }
      }

      if (index === 0) {
        // Peak takeoff speed check & missed-launch fall / rescue / Time Trial hard-fail.
        const prevWrap = ((Math.max(0, d.total - d.speed * shortcutBonus * dt) % gpLength) + gpLength) % gpLength
        const currWrap = ((d.total % gpLength) + gpLength) % gpLength
        const lapCheck = Math.floor(Math.max(0, d.total) / gpLength)
        if (glideFallActive) {
          glideFallElapsed += dt
          d.speed = 0
          if (glideFallElapsed >= KITE_RESCUE_FALL_SEC) {
            glideFallActive = false
            glideFallElapsed = 0
            const outcome = resolveMissedTakeoffOutcome(raceMode)
            if (outcome === 'hard_fail') {
              finishRace(now, KITE_FAIL_REASON_SPEED)
              return
            }
            // Quick / Cup rescue: place cleanly onto landing deck with time loss.
            d.total = lapCheck * gpLength + kiteSegment.gapEndS + 1.0
            const minTakeoff = evaluateTakeoffSpeed(0, paceClass).minSpeed
            d.speed = minTakeoff * KITE_RESCUE_SPEED_FACTOR
            d.velS = d.speed
            d.velLat = 0
            d.heading = 0
            d.yawRate = 0
            d.lat = 0
            d.wobbleUntil = Math.max(d.wobbleUntil, now + 900)
            glideLaunchOk = true
            showCallout('rescue', now, 1600)
          }
        } else if (
          kiteEnabled &&
          neonTrack &&
          d.total > 0 &&
          glideLaunchLap !== lapCheck &&
          prevWrap < kiteSegment.gapStartS &&
          currWrap >= kiteSegment.gapStartS
        ) {
          glideLaunchLap = lapCheck
          const check = evaluateTakeoffSpeed(d.speed, paceClass)
          if (check.sufficient || kiteActive) {
            glideLaunchOk = true
            if (!raceFxSuppressed) emitKiteWingBurst()
          } else {
            glideLaunchOk = false
            glideFallActive = true
            glideFallElapsed = 0
            const fp = pointAt(kiteSegment.gapStartS, grandPrixPath, driveSampleA)
            glideFallX = fp.x + Math.cos(fp.yaw) * d.lat
            glideFallY = fp.y + 0.09
            glideFallZ = fp.z - Math.sin(fp.yaw) * d.lat
            glideFallYaw = fp.yaw
          }
        }
        if (stepRaceJump(d.jump, previousTotal, d.total, d.speed, dt, gpLength, gpRamps, kiteSegment,
          kiteEnabled && neonTrack, glideFallActive || d.total < previousTotal)) {
          d.turboUntil = now + RACE_JUMP_TUNING.boostMs
          d.turboLevel = 1
          d.boostUntil = Math.max(d.boostUntil, d.turboUntil)
          tricksLandedCount++
          raceAudioListener?.('trick')
          showCallout('trick', now, 1100)
        }
        const lapNow = Math.floor(Math.max(0, d.total) / gpLength)
        if (lapNow > playerLap && d.velS > 0) {
          lapTimes.push((now - lapStartAt) / 1000)
          lapStartAt = now
          playerLap = lapNow
          if (lapNow < laps) resetLapCoinMeshes()
        }
        if (d.total >= 0 && d.velS > 0) {
          const wrapped = ((d.total % gpLength) + gpLength) % gpLength
          for (let c = 0; c < gpStats.coins.length; c++) {
            if (collectedCoins[c]) continue
            if (magnetPickupInRange(wrapped, gpStats.coins[c], d.lat, gpLength, kiteSegment.gapStartS, kiteSegment.gapEndS, kiteEnabled && neonTrack, 1.5, 0.85)) {
              collectedCoins[c] = true
              coinsCollected++
              d.xuCount++
              d.pickupSeq++
              coinCombo = Math.min(10, coinCombo + 1)
              const coin = coinMeshes[c]
              coin.setEnabled(false)
              if (!raceFxSuppressed && !raceNeonOn) emitPickup(coin.position.x, coin.position.y, coin.position.z)
              raceAudioListener?.('coin', coinCombo)
              if (!shortTrialActive) coinListener?.(1)
            }
          }
        }
      } else {
        stepRaceJump(d.jump, previousTotal, d.total, d.speed, dt, gpLength, gpRamps, kiteSegment, kiteEnabled && neonTrack, d.total < previousTotal)
      }
    }

    // Lateral chair-to-chair bumps: damped impulse + pair cooldown (no jitter or hard stop).
    if (activeCount > 1) {
      const hitNow = resolveChairContact(drive.slice(0, activeCount), streetHalfWidth, {
        dt,
        nowMs: now,
        pairCooldowns: contactCooldowns,
      })
      for (let i = 0; i < activeCount; i++) {
        stepChairContactMotion(drive[i], dt, streetHalfWidth)
      }
      if (hitNow && neonLayer && neonLayerVisible) {
        neonLayer.collision(0, wrappedNow(drive[0].total), drive[0].lat, now)
      }
    }

    for (let index = 0; index < activeCount; index++) {
      poseDrive(index, now)
      if (drive[index].total >= raceDistance && !crossedOrder.includes(index)) crossedOrder.push(index)
    }

    updatePickupMagnet()
    updateDriftNeon(now)

    // Time Trial ghost chair update + recording.
    if (raceMode === 'timeTrial') {
      const elapsedSec = Math.max(0, (now - raceStartAt) / 1000)
      if (elapsedSec >= nextGhostAt) {
        recordedGhost.push([drive[0].total, drive[0].lat])
        nextGhostAt += GHOST_INTERVAL_SEC
      }
      if (ghostSamples && ghostSamples.length > 0) {
        const gSample = sampleGhostAt({ seconds: 999, samples: ghostSamples as [number, number][] }, elapsedSec)
        if (gSample) {
          const pt = pointAt(gSample.s, grandPrixPath, poseSample)
          const roll = rollAt(gSample.s)
          const across = gSample.lat * Math.cos(roll)
          ghostRoot.position.set(pt.x + Math.cos(pt.yaw) * across, pt.y + gSample.lat * Math.sin(roll) + 0.09, pt.z - Math.sin(pt.yaw) * across)
          ghostRoot.rotation.set(0, pt.yaw, 0)
          ghostRoot.setEnabled(true)
        }
      }
    } else {
      ghostRoot.setEnabled(false)
    }

    updateDriftRing(now)

    // HUD & audio updates.
    hudState.lap = Math.min(laps, Math.floor(Math.max(0, drive[0].total) / gpLength) + 1)
    hudState.laps = laps
    let placeNow = 1
    for (let i = 1; i < activeCount; i++) if (drive[i].total > drive[0].total) placeNow++
    if (placeNow < lastPlace && drive[0].total > 15) {
      raceAudioListener?.('overtake')
      showCallout('overtake', now, 1100)
    }
    lastPlace = placeNow
    hudState.place = placeNow
    hudState.total = activeCount
    if (sectorSplitsSec.length < 3 && raceDistance > 0 && drive[0].total >= raceStartOffset + (raceDistance - raceStartOffset) * ((sectorSplitsSec.length + 1) / 3)) {
      sectorSplitsSec.push(Math.round(((now - raceStartAt) / 1000) * 10) / 10)
    }
    hudState.sector = sectorAt(drive[0].total)
    for (let i = 0; i < racers.length; i++) {
      hudState.progress[i] = i < activeCount ? raceProgressAt(drive[i].total, raceDistance, raceStartOffset) : 0
    }

    let leaderProg = 0
    for (let i = 0; i < activeCount; i++) leaderProg = Math.max(leaderProg, raceProgressAt(drive[i].total, raceDistance, raceStartOffset))
    if (!finalStretchTriggered && leaderProg >= 0.85) {
      finalStretchTriggered = true
      raceAudioListener?.('finalStretch')
    }
    hudState.finalStretch = finalStretchTriggered

    hudState.edge = drive[0].rumble || drive[0].stuck
    hudState.guide = rockGuide(wrappedNow(drive[0].total), gpRocks)
    hudState.rock = playerRockHit
    hudState.underwater = pointAt(drive[0].total, grandPrixPath, driveSampleB).y < SEA_Y
    hudState.boost = now < drive[0].boostUntil || now < drive[0].kiteUntil || now < drive[0].turboUntil
    hudState.carveLevel = drive[0].carve.level
    hudState.driftGuide = !steadyHands && drive[0].total >= firstCurve - 15 && drive[0].total < firstCurve + 22
    hudState.carveSign = drive[0].carve.active ? drive[0].carve.sign : 0
    hudState.drafting = playerDraftTarget >= 0 && now >= drive[0].kiteUntil
    hudState.draftFill = Math.min(12, Math.floor(12 * drive[0].draftTimer / DRAFT_REQUIRED_SEC))
    hudState.draftSuccess = now < playerDraftFlashUntil
    hudState.wobble = now < drive[0].wobbleUntil
    hudState.xuCount = Math.min(10, drive[0].xuCount)
    hudState.trickOpen = isTrickZoneActive()
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = drive[0].item !== null && now < drive[0].itemSpinUntil
    hudState.incomingThreat = shuttlePool.some(
      (sh) => sh.active && sh.owner !== 0 && drive[0].total - sh.s > 0 && drive[0].total - sh.s < 16,
    )
    hudState.callout = now < calloutUntil ? calloutText : ''
    hudState.speed = drive[0].speed
    hudState.elapsedSec = Math.max(0, (now - raceStartAt) / 1000)
    if (dt > 0) {
      const rawAccel = (drive[0].speed - prevPlayerSpeed) / dt
      playerPose.accel += (rawAccel - playerPose.accel) * Math.min(1, dt * 12)
      prevPlayerSpeed = drive[0].speed
    }
    const pWrapHud = ((drive[0].total % gpLength) + gpLength) % gpLength
    const speedCheckHud = evaluateTakeoffSpeed(drive[0].speed, paceClass)
    hudState.glideCue = racing && kiteEnabled && neonTrack && drive[0].total >= 0 && !glideFallActive
      ? kiteSpeedCue(pWrapHud, drive[0].speed, paceClass, kiteSegment)
      : 'none'
    hudState.glideSpeedPct = Math.min(100, Math.round(speedCheckHud.ratio * 100))
    hudState.gliding = racing && kiteEnabled && neonTrack && !glideFallActive && glideLaunchOk && isInKiteFlightGap(pWrapHud, kiteSegment)

    raceRollListener?.(drive[0].speed, true, finalStretchTriggered)
  }

  function wrappedNow(total: number) {
    return ((total % gpLength) + gpLength) % gpLength
  }

  // Phase 3 Neon Circuit layer: built lazily on the first neon race and reused
  // across runs. The glow hook is attached for every one of its emissive
  // sources; the walkway's selective bloom layer decides when they bloom.
  function ensureNeonTrackLayer() {
    const accents = racerSlots.map((slot) => racerAccents[slot.index] ?? NEON.cyan)
    const signature = `${activeTrackId}|${accents.join(',')}`
    if (neonLayer && neonLayerAccent === signature) return neonLayer
    neonLayer?.dispose()
    neonLayer = createNeonTrackLayer(scene, racers, accents, (mesh, factor) => {
      glowHook?.(mesh, factor)
    }, (mesh) => {
      unglowHook?.(mesh)
    }, neonQualityForGovernor(uwQuality), coinMeshes, grandPrixPath, activeRollFn)
    neonLayerAccent = signature
    neonLayer.setReduced(reducedMotion)
    syncNeonFx()
    return neonLayer
  }
  // Re-derive the neon feature table from the quality tier, the bloom switch
  // and reduced motion. Trails and wheel neon stay on at every tier.
  function syncNeonFx() {
    if (!neonLayer) return
    const base = neonFxForQuality(neonQualityForGovernor(uwQuality))
    neonLayer.setReduced(reducedMotion)
    neonLayer.setFx({
      wheelNeon: base.wheelNeon,
      boostTrails: base.boostTrails,
      roadBounce: base.roadBounce,
      cruiseTrails: base.cruiseTrails,
      bloom: base.bloom && raceBloomOn && !reducedMotion,
      railMotion: base.railMotion,
      hologram: base.hologram,
      ambientParticles: base.ambientParticles,
    })
  }
  function setGlowHook(fn: (mesh: Mesh, factor: number) => void, unglow: (mesh: Mesh) => void) {
    glowHook = fn
    unglowHook = unglow
    // Racer neon parts and numbers were mounted before the glow layer existed;
    // register them now so the selective bloom sees the chairs too.
    for (const [mesh, factor] of racerGlowMeshes) fn(mesh, factor)
  }
  function hideNeonLayer() {
    neonLayerVisible = false
    neonLayer?.setVisible(false)
    neonLayer?.resetTrails()
  }
  // Exterior neon: keep the whole-track skin lit while walking the city. The
  // racer-only cues (bounce decals, trails, drift rays) stay parked until the
  // grid is live, so the circuit glows but does not paint under the parked chairs.
  function showCityNeon() {
    if (!cityNeonOn) {
      hideNeonLayer()
      return
    }
    const layer = ensureNeonTrackLayer()
    layer.setVariant('lanternNight')
    layer.setBounce(false)
    layer.setLastLap(false)
    layer.setCountdown(0, false)
    layer.setVisible(true)
    layer.resetTrails()
    neonLayerVisible = true
  }
  function restoreCityNeon() {
    if (cityNeonOn) showCityNeon()
    else hideNeonLayer()
  }
  function setCityNeon(on: boolean) {
    cityNeonOn = on
    if (racing) return
    restoreCityNeon()
  }
  // Rail flow and light cues keep animating while the neon skin is up off the
  // track; true while the layer is drawing so on-demand walking frames redraw.
  function stepCityNeon(now: number): boolean {
    if (racing || !neonLayerVisible || !neonLayer) return false
    neonLayer.update(now)
    neonLayer.writeTrails(now)
    return true
  }
  scene.onDisposeObservable.addOnce(() => {
    scene.onBeforeRenderObservable.remove(dragonRenderObs)
    neonLayer?.dispose()
    neonLayer = undefined
  })

  function resetGrid(opts: RaceStartOptions = {}, buildNeon = true) {
    const changedTrack = applyActiveTrack(opts.online ? (opts.online.snapshot.trackId ?? 'city') : (opts.trackId ?? 'city'))
    if (changedTrack && gridFlagsRoot) {
      gridFlagsRoot.dispose()
      gridFlagsRoot = null
      gridFlagPivots.length = 0
    }
    hudState.trackId = activeTrackId
    for (let c = 0; c < coinMeshes.length; c++) {
      const distance = gpLength * c / coinMeshes.length
      gpStats.coins[c] = distance
      const p = pointAt(distance, grandPrixPath, driveSampleA)
      const inGap = neonTrack && isInKiteFlightGap(distance, kiteSegment)
      const orient = Quaternion.RotationAxis(Vector3.Up(), p.yaw)
        .multiply(Quaternion.RotationAxis(Vector3.Right(), -pitchAt(distance)))
        .multiply(Quaternion.RotationAxis(alongDeck, inGap ? 0 : rollAt(distance)))
      const lift = new Vector3(0, neonTrack ? 0.62 : 0.48, 0).applyRotationQuaternion(orient)
      coinMeshes[c].position.set(p.x + lift.x, p.y + lift.y + (inGap ? kiteFlightLift(distance, kiteSegment) + 0.15 : 0), p.z + lift.z)
      coinBase[c * 3] = coinMeshes[c].position.x
      coinBase[c * 3 + 1] = coinMeshes[c].position.y
      coinBase[c * 3 + 2] = coinMeshes[c].position.z
      coinMeshes[c].rotationQuaternion = neonTrack ? orient : orient.multiply(Quaternion.RotationAxis(Vector3.Right(), Math.PI / 2))
    }
    raceMode = opts.mode ?? 'quick'
    paceClass = opts.paceClass ?? 'brisk'
    laps = Math.max(1, opts.laps ?? 1)
    raceDistance = laps * gpLength
    shortTrialActive = useShortRaceTrial(opts.shortTrial === true, raceMode, activeTrackId, paceClass, Boolean(opts.online), laps)
    raceStartOffset = shortTrialActive ? shortRaceStart(gpLength) : 0
    firstCurve = Infinity
    for (let distance = raceStartOffset + 12; distance < gpLength * (shortTrialActive ? 0.95 : 0.75); distance += 3) {
      const yaw = pointAt(distance, grandPrixPath, driveSampleA).yaw
      if (Math.abs(turnDelta(yaw, pointAt(distance + 9, grandPrixPath, driveSampleB).yaw)) >= 0.12) { firstCurve = distance; break }
    }
    extraLanternRace = opts.extraLanterns === true
    raceNeonOn = opts.neon !== false
    cloudScenery?.setEnabled(!raceNeonOn)
    raceNeonVariant = opts.neonVariant ?? 'lanternNight'
    trialAuto = opts.trialNeon === true
    readPreset = opts.online || trialAuto ? undefined : opts.readPreset
    trialBoostArmed = true
    trialBounceOn = opts.trialBounce !== false
    kiteEnabled = opts.kite !== false
    contactCooldowns.clear()
    kiteAwardedLap = -1
    kiteResolvedLap = -1
    kitePrevWrappedS = 0
    glideLaunchLap = -1
    glideLaunchOk = true
    glideFallActive = false
    glideFallElapsed = 0
    for (const rg of rivalGliders) rg?.setEnabled(false)
    glideWindRoot?.setEnabled(false)
    kiteRingFlareUntil = 0
    hudState.glideCue = 'none'
    hudState.glideSpeedPct = 0
    hudState.gliding = false
    kiteCueLapPlaced = -1
    kiteOpenAtMs = -1
    kiteOpenLap = -1
    kiteTowWasActive = false
    kiteReopenBlockedLap = -1
    festivalKiteRoot?.setEnabled(false)
    kiteCueRoot?.setEnabled(false)
    raceBloomOn = opts.trialBloom !== false && raceBloomOn
    // Recolour every chair for this race: player defaults to Electric Cyan or
    // the luminous version of their picked outfit, rivals keep their own hue.
    const playerAccent = opts.playerColors?.jersey ? neonAccent(opts.playerColors.jersey) : NEON.cyan
    for (const slot of racerSlots) {
      const accent = slot.index === 0 ? playerAccent : racerAccentFor(slot.index)
      applyRacerAccent(slot.index, accent)
    }
    prevDriftActive.fill(0)
    prevDriftLevel.fill(0)
    prevRumble.fill(0)
    for (const m of stripMeshes) m.setEnabled(!neonTrack || !raceNeonOn)
    if (raceNeonOn && buildNeon) {
      const layer = ensureNeonTrackLayer()
      layer.setVariant(raceNeonVariant)
      layer.setBounce(trialBounceOn)
      layer.setLastLap(false)
      layer.setCountdown(0, false)
      layer.setVisible(true)
      layer.resetTrails()
      for (const root of [raceRoot, ...racers]) {
        for (const mesh of root.getChildMeshes()) mesh.layerMask |= neonRaceViewLayer
      }
      for (const mesh of [...coinMeshes, raceFxPool, ...startLightsMesh]) mesh.layerMask |= neonRaceViewLayer
      neonLayerVisible = true
    } else {
      restoreCityNeon()
    }
    classicEdge = opts.classicEdge === true
    steadyHands = opts.steadyHands === true
    podiumEnabled = opts.podium === true && !reducedMotion && raceMode !== 'timeTrial'
    ghostSamples = opts.ghostSamples ?? null
    recordedGhost = []
    sectorSplitsSec = []
    nextGhostAt = 0
    raceSeed = opts.seed ?? 73129
    botBaseSeed = raceSeed

    // Apply player's equipped chair parts and Character Studio appearance.
    applyEquippedParts(opts.equippedParts ?? activeEquippedParts)
    if (opts.playerAppearance || opts.playerColors) {
      const nextLook = lookFromAppearance(
        opts.playerAppearance,
        opts.playerColors?.jersey ?? RACER_PROFILES[0].jersey,
        RACER_PROFILES[0].ink,
      )
      if (opts.playerColors?.skin && !opts.playerAppearance) nextLook.skin = opts.playerColors.skin
      racerSlots[0].look = nextLook
      populateRacerVisuals(racerSlots[0])
    }

    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const stagger = [-9.5, -8.5, -6.5, -5.5, -3.5, -2.5]
    const gridLats = [-1.05, 1.05, -1.05, 1.05, -1.05, 1.05]
    drive.forEach((d, i) => {
      racers[i].setEnabled(i < activeCount)
      poseRacerTrick(racerVisuals[i], 0, false)
      d.total = raceStartOffset + (stagger[i] ?? -6)
      d.lat = raceMode === 'timeTrial' ? 0 : (gridLats[i] ?? 0)
      d.speed = 0
      d.heading = 0
      d.yawRate = 0
      d.velS = 0
      d.velLat = 0
      d.stuck = false
      d.visYaw = 0
      d.yawTrack = pointAt(d.total, grandPrixPath).yaw
      d.xuCount = 0
      d.pickupSeq = 0
      d.boostUntil = 0
      d.wobbleUntil = 0
      d.wobbleCooldownUntil = 0
      d.kiteUntil = 0
      d.draftTimer = 0
      d.draftBoostUntil = 0
      d.drafting = false
      d.rumble = false
      d.rumbleClock = 0
      d.trickLeftSec = 0
      cancelRaceJump(d.jump)
      d.jump.held = false
      d.jump.consumed = false
      d.pushOffLeftSec = 0
      d.lastTrickZone = -1
      d.lastStripIdx = -1
      d.item = raceMode === 'timeTrial' && i === 0 ? 'thermos3' : null
      d.itemCharges = raceMode === 'timeTrial' && i === 0 ? 3 : 0
      d.itemSpinUntil = 0
      d.botItemWaitUntil = 0
      resetCarveState(d.carve)
      resetManualDriftState(d.manualDrift)
      resetRacerAnimState(d.anim)
      d.lastAnimAt = 0
      d.turboUntil = 0
      d.turboLevel = 0
      if (i === 0) driftInput = false
      d.finishPlace = 0
      d.bumpVel = 0
      d.bumpLean = 0
      d.yieldLat = 0
      d.yieldUntil = 0
    })

    prevPlayerSpeed = 0
    prevPlayerBoost = false
    prevOnlineYawValid = false
    playerPose.speed = 0
    playerPose.accel = 0
    playerPose.yawRate = 0
    playerPose.boost = false
    for (const slot of allLanternSlots) slot.respawnAt = 0
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    podiumMesh?.setEnabled(false)
    podiumMedalsRoot?.setEnabled(false)
    setVictoryPodiumClear(false)
    carveRingMesh.setEnabled(false)
    for (let i = 0; i < carveSparkBranches.length; i++) carveSparkBranches[i].mesh.setEnabled(false)
    playerDraftTarget = -1
    playerDraftFlashUntil = 0
    for (let i = 0; i < draftStreaks.length; i++) draftStreaks[i].setEnabled(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)

    hudState.lap = 1
    hudState.laps = laps
    hudState.place = 1
    hudState.total = activeCount
    hudState.sector = 0
    hudState.progress.fill(0)
    hudState.guide = ''
    hudState.edge = false
    hudState.rock = false
    hudState.underwater = false
    hudState.pushOffOpen = false
    hudState.cameraBlendAt = undefined
    hudState.flyover = false
    hudState.finalStretch = false
    hudState.podium = false
    hudState.boost = false
    hudState.carveLevel = 0
    hudState.carveSign = 0
    hudState.drafting = false
    hudState.draftFill = 0
    hudState.draftSuccess = false
    hudState.finish = undefined
    hudState.trickOpen = false
    hudState.wobble = false
    hudState.xuCount = 0
    hudState.item = drive[0].item
    hudState.itemCharges = drive[0].itemCharges
    hudState.itemSpinning = false
    hudState.incomingThreat = false
    hudState.callout = ''
    hudState.speed = 0
    hudState.elapsedSec = 0

    finishingStage = 'none'
    stageUntil = 0
    lastCountdownSent = 0
    lastSplashTotal = -99
    pushOffAttempted = false
    queuedPushOff = 'none'
    finalStretchTriggered = false
    pinkCarvesCount = 0
    tricksLandedCount = 0
    driftCount = 0
    driftBoostCount = 0
    playerParticipated = false
    hudState.driftGuide = false
    coinCombo = 0
    lastPlace = 1
    calloutText = ''
    calloutUntil = 0

    setStartLights(0)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    crossedOrder = []
    lapTimes.length = 0
    playerLap = 0
    lapStartAt = performance.now()
    resetCoins()
    steerInput = 0
    lastBoostPad = false
    for (let i = 0; i < activeCount; i++) poseDrive(i)
  }
  // Initial grid: pose the chairs without building the neon track layer yet;
  // the first race creates it lazily (keeps plaza entry light).
  resetGrid(undefined, false)

  let pendingResult: RaceResult | null = null

  function finalizeRaceResult() {
    restorePickupPositions()
    racing = false
    restoreCityNeon()
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.podium = false
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    podiumMesh?.setEnabled(false)
    podiumMedalsRoot?.setEnabled(false)
    setVictoryPodiumClear(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    festivalKiteRoot?.setEnabled(false)
    kiteCueRoot?.setEnabled(false)
    raceRollListener?.(0, false, false)
    const result = pendingResult
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    if (result) done?.(result)
  }

  const podiumOrigins = [new Vector3(), new Vector3(), new Vector3()]
  const podiumRotations = [Quaternion.Identity(), Quaternion.Identity(), Quaternion.Identity()]
  const podiumX = [ARENA.x, ARENA.x + 1.48, ARENA.x - 1.48]
  const podiumY = [ARENA.floorTop + 1.48, ARENA.floorTop + 1.02, ARENA.floorTop + 0.72]

  function arrangePodium(order: readonly number[], now: number, starting = false) {
    const amount = raceCameraEase(now - (hudState.cameraBlendAt ?? now), 500, reducedMotion)
    podiumMesh?.setEnabled(true)
    ensurePodiumMedals().setEnabled(true)
    setVictoryPodiumClear(true)
    // Hide the neon track rail only during podium so no cyan curb cuts across the 1st-place block.
    neonLayer?.setVisible(false)
    // Right-handed scene viewed from -Z looking +Z: +X is screen LEFT, -X is screen RIGHT.
    // Keep data order [1st, 2nd, 3rd] while placing chairs & rotated podium 2–1–3 left to right.
    for (let pos = 0; pos < 3 && pos < order.length; pos++) {
      const idx = order[pos]
      const racer = racers[idx]
      poseRacerTrick(racerVisuals[idx], 0, false)
      const rotation = racer.rotationQuaternion ?? (racer.rotationQuaternion = Quaternion.Identity())
      const origin = podiumOrigins[pos]
      if (starting) {
        origin.copyFrom(racer.position)
        podiumRotations[pos].copyFrom(rotation)
      }
      drive[idx].finishPlace = pos + 1
      racer.position.set(
        origin.x + (podiumX[pos] - origin.x) * amount,
        origin.y + (podiumY[pos] - origin.y) * amount,
        origin.z + (ARENA.z - origin.z) * amount,
      )
      Quaternion.RotationAxisToRef(Vector3.Up(), Math.PI, poseYawQuat)
      Quaternion.SlerpToRef(podiumRotations[pos], poseYawQuat, amount, rotation)
      sampleRacerRig(0, 0, false, reducedMotion, 0, false, 0, (performance.now() / 1000) + pos, 0, 0, pos + 1)
      for (let side = 0; side < 2; side++) {
        racerBlur[idx]?.[side].setEnabled(false)
        racerBoostRims[idx]?.[side].setEnabled(false)
      }
      const slot = racerSlots[idx]
      if (slot.headMesh) slot.headMesh.rotation.y = 0
      slot.hatSlot.rotation.y = 0
      rigs[idx].torso.rotation.set(racerRigPose.leanX, 0, 0)
      rigs[idx].shoulders[0].rotation.x = racerRigPose.leftShoulder
      rigs[idx].elbows[0].rotation.x = racerRigPose.leftElbow
      rigs[idx].shoulders[1].rotation.x = racerRigPose.rightShoulder
      rigs[idx].elbows[1].rotation.x = racerRigPose.rightElbow
      resetRacerAnimState(drive[idx].anim)
      drive[idx].lastAnimAt = 0
      racerWheels[idx][2].rotation.y = 0
      racer.scaling.set(1.12, 1.12, 1.12)
    }
  }

  function finishRace(now: number, failReason?: string) {
    if (neonLayer && neonLayerVisible) neonLayer.triggerFinish(now)
    hudState.countdown = 0
    hudState.boost = false
    hudState.edge = false
    hudState.rock = false
    hudState.speed = 0
    raceRollListener?.(0, false, false)

    const seam = pointAt(gpLength + 2.2)
    if (!raceFxSuppressed && !failReason) emitFinishConfetti(seam.x, seam.y + 1.5, seam.z, seam.yaw)
    setStartLights(0)
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    if (lapTimes.length > playerLap) lapTimes.length = playerLap
    const finishLap = (now - lapStartAt) / 1000
    const bestLap = Math.round((lapTimes.length ? Math.min(...lapTimes) : finishLap) * 10) / 10
    const place = order.indexOf(0) + 1

    const totalSec = Math.round(((now - raceStartAt) / 1000) * 10) / 10
    const finalSplits = sectorSplitsSec.length >= 2
      ? [sectorSplitsSec[0], sectorSplitsSec[1], totalSec]
      : undefined
    const result: RaceResult = {
      seconds: totalSec,
      place,
      total: activeCount,
      bestLap,
      coins: coinsCollected,
      order,
      pinkCarves: pinkCarvesCount,
      tricksLanded: tricksLandedCount,
      drifts: driftCount,
      driftBoosts: driftBoostCount,
      playerParticipated,
      xuCount: drive[0].xuCount,
      ghostSamples: raceMode === 'timeTrial' && !failReason ? recordedGhost : undefined,
      sectorSplits: !failReason ? finalSplits : undefined,
      ...(failReason ? { failed: true, failReason } : {}),
    }
    if (!failReason) {
      hudState.finish = { place, seconds: totalSec, show: true }
      raceAudioListener?.('finish', place)
    }
    for (const streak of draftStreaks) streak.setEnabled(false)
    pendingResult = result

    if (podiumEnabled && !failReason) {
      for (let i = 0; i < racers.length; i++) finishSpeeds[i] = drive[i].speed
      finishingStage = 'slowmo'
      stageUntil = now + 600
      return
    }
    racing = false
    pausedAt = 0
    countdownUntil = 0
    const complete = () => {
      restoreCityNeon()
      pendingResult = null
      racePromise = undefined
      const done = settle
      settle = undefined
      done?.(result)
    }
    if (reducedMotion) complete()
    else setTimeout(complete, 600)
  }

  function quitRace() {
    if (!racing) return
    restorePickupPositions()
    const wasOnline = !!onlineRound
    racing = false
    if (onlineRound) {
      resetOnlinePoseCache()
      resetLapCoinMeshes()
      for (const remove of onlineNameTags) remove()
      onlineNameTags.length = 0
      for (const slot of racerSlots) {
        slot.look = previousRaceLooks[slot.index]
        populateRacerVisuals(slot)
        applyRacerAccent(slot.index, racerAccentFor(slot.index))
      }
      previousRaceLooks.length = 0
      for (const glider of rivalGliders) glider?.setEnabled(false)
      glideWindRoot?.setEnabled(false)
    }
    onlineRound = undefined
    steerInput = 0
    throttleInput = 0
    brakeInput = 0
    restoreCityNeon()
    finishingStage = 'none'
    pausedAt = 0
    flyoverUntil = 0
    countdownUntil = 0
    hudState.countdown = 0
    hudState.boost = false
    hudState.cameraBlendAt = undefined
    hudState.flyover = false
    hudState.podium = false
    setStartLights(0)
    clearRaceFx()
    if (raceFxPool.isEnabled()) raceFxPool.setEnabled(false)
    podiumMesh?.setEnabled(false)
    podiumMedalsRoot?.setEnabled(false)
    setVictoryPodiumClear(false)
    ghostRoot.setEnabled(false)
    playerKiteMesh?.setEnabled(false)
    festivalKiteRoot?.setEnabled(false)
    kiteCueRoot?.setEnabled(false)
    for (const sh of shuttlePool) { sh.active = false; sh.mesh?.setEnabled(false) }
    for (const p of peelPool) { p.active = false; p.mesh?.setEnabled(false) }
    for (let i = 0; i < racers.length; i++) racers[i].setEnabled(true)
    raceRollListener?.(0, false, false)
    steerInput = 0
    lastBoostPad = false
    const activeCount = raceMode === 'timeTrial' ? 1 : racers.length
    const activeIndices = Array.from({ length: activeCount }, (_, i) => i)
    const rest = activeIndices.filter((i) => !crossedOrder.includes(i)).sort((a, b) => drive[b].total - drive[a].total)
    const order = [...crossedOrder, ...rest]
    const result: RaceResult = {
      seconds: Math.round(((performance.now() - raceStartAt) / 1000) * 10) / 10,
      place: order.indexOf(0) + 1,
      total: activeCount,
      coins: coinsCollected,
      ...(wasOnline ? {} : { playerParticipated }),
      aborted: true,
    }
    pendingResult = null
    const done = settle
    settle = undefined
    racePromise = undefined
    done?.(result)
  }

  function setUnderwaterQuality(level: number) {
    uwQuality = Math.max(0, Math.min(3, Math.floor(level)))
    syncNeonFx()
  }

  // Underwater atmosphere + sea-life animation.
  let uwBlend = 0
  let uwFogApplied = false
  let seaHidden = false
  let wasChairUnder = false
  let lastUwAt = 0
  const baseFogColor = scene.fogColor.clone()
  let baseFogDensity = scene.fogDensity
  const baseClearColor = scene.clearColor.clone()
  const shallowFog = Color3.FromHexString('#2e8fa3')
  const deepFog = Color3.FromHexString('#0a3a5c')
  const neonShallowFog = Color3.FromHexString('#0D2D3E')
  const neonDeepFog = Color3.FromHexString('#061A29')
  const shallowClear = new Color4(0.25, 0.66, 0.72, 1)
  const deepClear = new Color4(0.04, 0.21, 0.32, 1)
  const neonShallowClear = new Color4(0.04, 0.16, 0.23, 1)
  const neonDeepClear = new Color4(0.02, 0.08, 0.14, 1)
  const tmpFog = new Color3()
  const tmpClearDeep = new Color4()
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
  function updateUnderwaterFx(now: number) {
    const dt = lastUwAt ? Math.min(0.1, Math.max(0.001, (now - lastUwAt) / 1000)) : 0.016
    lastUwAt = now
    const camY = scene.activeCamera ? scene.activeCamera.position.y : playerPose.y + 3.2
    if (uwBlend <= 0.001 && camY >= SEA_Y) {
      baseFogColor.copyFrom(scene.fogColor)
      baseFogDensity = scene.fogDensity
      baseClearColor.copyFrom(scene.clearColor)
    }
    const chairUnder = racing && playerPose.y < SEA_Y
    const touched = chairUnder && !wasChairUnder
    wasChairUnder = chairUnder
    const alpha = racing ? seaSurfaceAlpha(playerPose.y, camY) : 1
    if (seaHidden !== (alpha === 0)) {
      seaHidden = alpha === 0
      onSeaSurfaceAlpha?.(alpha)
    }
    if (touched && !raceFxSuppressed) triggerFoam()
    stepFoam(dt)
    const target = camY < SEA_Y || chairUnder ? 1 : 0
    uwBlend += (target - uwBlend) * Math.min(1, dt * 3.2)
    if (touched) uwBlend = 0.65
    if (Math.abs(target - uwBlend) < 0.002) uwBlend = target
    if (uwBlend > 0) {
      const depthT = clamp01((SEA_Y - camY) / 4.5)
      Color3.LerpToRef(raceNeonOn ? neonShallowFog : shallowFog, raceNeonOn ? neonDeepFog : deepFog, depthT, tmpFog)
      Color3.LerpToRef(baseFogColor, tmpFog, uwBlend, scene.fogColor)
      scene.fogDensity = baseFogDensity + ((raceNeonOn ? 0.052 : 0.041) + 0.028 * depthT - baseFogDensity) * uwBlend
      Color4.LerpToRef(raceNeonOn ? neonShallowClear : shallowClear, raceNeonOn ? neonDeepClear : deepClear, depthT, tmpClearDeep)
      Color4.LerpToRef(baseClearColor, tmpClearDeep, uwBlend, scene.clearColor)
      uwFogApplied = true
    } else if (uwFogApplied) {
      scene.fogColor.copyFrom(baseFogColor)
      scene.fogDensity = baseFogDensity
      scene.clearColor.copyFrom(baseClearColor)
      uwFogApplied = false
    }
    for (const ray of uwGodrays) ray.setEnabled(uwBlend > 0.05 && uwQuality < 2)
    if (uwGodrayMat) uwGodrayMat.alpha = (raceNeonOn ? 0.072 : 0.055) + 0.03 * (0.5 + 0.5 * Math.sin(now / 900))
    const nearWater = camY < SEA_Y + 3.5
    if (uwCausticMesh) {
      const cm = uwCausticMesh.material as StandardMaterial | null
      if (cm) cm.alpha = raceNeonOn ? 0.24 : 0.26
      uwCausticMesh.setEnabled(nearWater && uwQuality < 3)
    }
    if (uwSnellMesh) {
      const sm = uwSnellMesh.material as StandardMaterial | null
      if (sm) sm.alpha = raceNeonOn ? 0.32 : 0.36
      uwSnellMesh.setEnabled(nearWater && uwBlend > 0.05)
    }
    if (uwNeonFloor) uwNeonFloor.setEnabled(raceNeonOn && nearWater && uwQuality < 3)
    let anySplash = false
    for (const drop of splashes) {
      if (drop.life <= 0) continue
      anySplash = true
      drop.life -= dt
      drop.vel.y -= 9 * dt
      drop.mesh.position.addInPlace(drop.vel.scale(dt))
      if (drop.life <= 0 || drop.mesh.position.y < SEA_Y - 0.25) {
        drop.life = 0
        drop.mesh.setEnabled(false)
      }
    }
    if (!nearWater) return
    const t = now / 1000
    if (uwQuality < 2) {
      for (const plant of uwPlants) {
        plant.node.rotation.set(
          Math.sin(t * 1.3 + plant.phase) * plant.amp,
          0,
          Math.cos(t * 1.1 + plant.phase * 1.7) * plant.amp,
        )
      }
      for (const anemone of uwAnemones) {
        const pulse = 1 + 0.16 * Math.sin(t * 2.2 + anemone.phase)
        anemone.node.scaling.set(2 - pulse, pulse, 2 - pulse)
      }
    }
    const fishBudget = uwQuality === 0 ? uwFish.length : uwQuality === 1 ? 16 : uwQuality === 2 ? 8 : 0
    uwFish.forEach((fish, i) => {
      const inSchool = i < 6
      const enabled = i < fishBudget && (inSchool || Math.hypot(fish.cx - playerPose.x, fish.cz - playerPose.z) < 45)
      fish.node.setEnabled(enabled)
      if (!enabled) return
      const schoolS = inSchool ? 578 + i * 7 : 0
      const basePt = inSchool ? pointAt(schoolS, grandPrixPath, driveSampleA) : null
      const cx = basePt ? basePt.x - Math.cos(basePt.yaw) * 6.2 : fish.cx
      const cz = basePt ? basePt.z + Math.sin(basePt.yaw) * 6.2 : fish.cz
      const cy = basePt ? basePt.y + 1.2 + (i % 3) * 0.45 : fish.cy
      const angle = (reducedMotion ? 0 : t * fish.speed) + fish.phase + (inSchool ? i * 1.05 : 0)
      let fx = cx + Math.cos(angle) * (inSchool ? 2.2 : fish.r)
      const fy = cy + (reducedMotion ? 0 : Math.sin(t * 1.7 + fish.bobPhase + i * 0.8) * 0.32)
      let fz = cz + Math.sin(angle) * (inSchool ? 2.2 : fish.r)
      const dx = fx - playerPose.x
      const dz = fz - playerPose.z
      const dist = Math.hypot(dx, dz)
      if (dist < 6 && dist > 0.001) {
        const push = (6 - dist) * 0.9
        fx += (dx / dist) * push
        fz += (dz / dist) * push
      }
      fish.node.position.set(fx, fy, fz)
      const dirSign = fish.speed >= 0 ? 1 : -1
      const vx = -Math.sin(angle) * dirSign
      const vz = Math.cos(angle) * dirSign
      fish.node.rotation.set(0, Math.atan2(vx, vz), 0)
      fish.tail.rotation.y = Math.sin(t * 9 + fish.bobPhase * 3) * 0.45
    })
    if (uwRay) {
      const angle = t * 0.22 + 1.2
      const rx = 18 + Math.cos(angle) * 5
      const rz = 55 + Math.sin(angle) * 5
      uwRay.node.position.set(rx, -3.3 + Math.sin(t * 0.5) * 0.3, rz)
      uwRay.node.rotation.set(0, Math.atan2(-Math.sin(angle), Math.cos(angle)) + Math.PI / 2, 0)
      const flap = Math.sin(t * 1.6) * 0.35
      uwRay.wingL.rotation.z = flap
      uwRay.wingR.rotation.z = -flap
    }
    if (uwTurtle) {
      const angle = -t * 0.12 + 0.6
      const tx = -28 + Math.cos(angle) * 3
      const tz = 47 + Math.sin(angle) * 3
      uwTurtle.position.set(tx, SEABED_TOP + 1.9 + Math.sin(t * 0.4) * 0.15, tz)
      uwTurtle.rotation.set(0, Math.atan2(Math.sin(angle), -Math.cos(angle)), 0)
    }
    for (const jelly of uwJellies) {
      const angle = t * 0.3 + jelly.phase
      jelly.node.position.set(
        jelly.cx + Math.cos(angle) * jelly.r,
        jelly.cy + Math.sin(t * 0.7 + jelly.phase) * 0.5,
        jelly.cz + Math.sin(angle) * jelly.r,
      )
      const pulse = 1 + 0.18 * Math.sin(t * 2.6 + jelly.phase * 2)
      jelly.node.scaling.set(2 - pulse, pulse, 2 - pulse)
    }
    for (const crab of uwCrabs) {
      const dx = crab.x - playerPose.x
      const dz = crab.z - playerPose.z
      const dist = Math.hypot(dx, dz)
      let tx = crab.hx
      let tz = crab.hz
      if (dist < 4 && dist > 0.001) {
        tx = crab.x + (dx / dist) * Math.min(2.5, (4 - dist) * 1.4)
        tz = crab.z + (dz / dist) * Math.min(2.5, (4 - dist) * 1.4)
      }
      crab.x += (tx - crab.x) * Math.min(1, dt * 6)
      crab.z += (tz - crab.z) * Math.min(1, dt * 6)
      crab.node.position.set(crab.x, SEABED_TOP + 0.02, crab.z)
      if (dist < 4 && dist > 0.001) crab.node.rotation.y = Math.atan2(dx, dz)
    }
    if (uwQuality < 2 && uwCausticTex) {
      uwCausticTex.uOffset = (t * 0.008) % 1
      uwCausticTex.vOffset = Math.sin(t * 0.11) * 0.05
    }
    if (uwSnellTex) {
      uwSnellTex.uOffset = (t * 0.015) % 1
      uwSnellTex.vOffset = (t * 0.006) % 1
    }
    const interval = bubbleInterval(hudState.speed, uwQuality)
    if (racing && playerPose.y < SEA_Y && !raceFxSuppressed && interval < Infinity) {
      bubbleTimer += dt
      while (bubbleTimer > interval) {
        bubbleTimer -= interval
        const bubble = bubbles[bubbleCursor++ % bubbles.length]
        const fx = Math.sin(playerPose.yaw)
        const fz = Math.cos(playerPose.yaw)
        const side = bubbleCursor % 2 ? 0.58 : -0.58
        bubble.maxLife = 0.65 + Math.random() * 0.35
        bubble.life = bubble.maxLife
        bubble.vel.set(-fx * 0.8 + (Math.random() - 0.5) * 0.4, 0.7, -fz * 0.8 + (Math.random() - 0.5) * 0.4)
        bubble.mesh.position.set(
          playerPose.x - fx * 0.6 + fz * side,
          playerPose.y + 0.45,
          playerPose.z - fz * 0.6 - fx * side,
        )
        bubble.mesh.scaling.setAll(0.4 + Math.random() * 0.45)
        bubble.mesh.setEnabled(true)
      }
    }
    for (const bubble of bubbles) {
      if (bubble.life <= 0) continue
      bubble.life -= dt
      bubble.vel.y += 1.1 * dt
      bubble.vel.scaleAndAddToRef(dt, bubble.mesh.position)
      bubble.mesh.position.x += Math.sin(t * 6 + bubble.seed) * 0.003
      if (bubble.life <= 0 || bubble.mesh.position.y > SEA_Y - 0.15) {
        bubble.life = 0
        bubble.mesh.setEnabled(false)
      }
    }
    void anySplash
  }
  const uwObserver = scene.onBeforeRenderObservable.add(() => updateUnderwaterFx(performance.now()))
  scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(uwObserver))

  function updateDriftNeon(now: number) {
    const activeCount = onlineRound ? renderOrder.length : raceMode === 'timeTrial' ? 1 : racers.length
    // Neon layer per-racer state: boost pulse, drift rays, trails, last lap.
    if (neonLayer && neonLayerVisible) {
      for (let i = 0; i < racers.length; i++) {
        const d = drive[i]
        const active = i < activeCount
        const boosting = active && (now < d.boostUntil || now < d.kiteUntil || now < d.draftBoostUntil)
        const drifting = active && d.carve.active && d.carve.level > 0
        const level = d.carve.level
        const underwater = active && pointAt(d.total, grandPrixPath, driveSampleB).y < SEA_Y
        neonLayer.setRacerState(i, active ? d.speed : 0, boosting, drifting, level, underwater, active)
        if (prevDriftActive[i] === 1 && (!d.carve.active || level === 0)) {
          neonLayer.releaseDrift(i, prevDriftLevel[i] || 1)
        }
        prevDriftActive[i] = drifting ? 1 : 0
        prevDriftLevel[i] = level
      }
      neonLayer.setLastLap(laps > 1 && Math.floor(Math.max(0, drive[0].total) / gpLength) + 1 >= laps)
    }

  }

  function updateDriftRing(now: number) {
    // Carve ring + 1/2/3 rim spark branches matching DRIFT_TIERS (blue / orange / pink).
    const branches = driftBranchCount(drive[0].carve.level)
    if (branches > 0 && !(neonTrack && raceNeonOn)) {
      if (branches === 1) {
        carveRingMat.emissiveColor.set(0.259, 0.722, 1.0)
        carveBranchMat?.emissiveColor.set(0.259, 0.722, 1.0)
      } else if (branches === 2) {
        carveRingMat.emissiveColor.set(1.0, 0.447, 0.0)
        carveBranchMat?.emissiveColor.set(1.0, 0.447, 0.0)
      } else {
        carveRingMat.emissiveColor.set(1.0, 0.361, 0.812)
        carveBranchMat?.emissiveColor.set(1.0, 0.361, 0.812)
      }
      carveRingMesh.setEnabled(true)
      const pulse = reducedMotion ? 1 : 0.85 + Math.sin(now * 0.025) * 0.22
      for (let i = 0; i < carveSparkBranches.length; i++) {
        const b = carveSparkBranches[i]
        const on = b.tier < branches
        b.mesh.setEnabled(on)
        if (on) b.mesh.scaling.set(1, pulse * (0.9 + b.tier * 0.18), 1)
      }
    } else {
      carveRingMesh.setEnabled(false)
      for (let i = 0; i < carveSparkBranches.length; i++) carveSparkBranches[i].mesh.setEnabled(false)
    }

  }

  let onlineDriftReleaseTick = 0
  let onlineCountdownSec = -1
  let onlineCountdownGo = false
  const onlineShuttleEnabled: boolean[] = []
  const onlinePeelEnabled: boolean[] = []
  const onlineLanternEnabled: boolean[] = []
  let onlineCoinMask = -1

  function resetOnlinePoseCache() {
    onlineCountdownSec = -1
    onlineCountdownGo = false
    onlineShuttleEnabled.length = 0
    onlinePeelEnabled.length = 0
    onlineLanternEnabled.length = 0
    onlineCoinMask = -1
  }

  function setPoolMeshEnabled(mesh: { setEnabled(value: boolean): void } | null | undefined, cache: boolean[], index: number, enabled: boolean) {
    if (!mesh || cache[index] === enabled) return
    cache[index] = enabled
    mesh.setEnabled(enabled)
  }

  function poseOnlineRound(round: OnlineRaceRound, now: number, alpha: number, dt = 0) {
    const serverTime = round.snapshot.tick * raceTickMs
    const seconds = round.snapshot.phase === 'countdown' ? countdownSeconds(round.snapshot.countdownMs) : 0
    const countdownGo = round.snapshot.phase === 'running' && serverTime < 500
    hudState.countdown = seconds
    if (seconds !== onlineCountdownSec || countdownGo !== onlineCountdownGo) {
      onlineCountdownSec = seconds
      onlineCountdownGo = countdownGo
      neonLayer?.setCountdown(seconds, countdownGo)
    }
    let shuttleIndex = 0
    let peelIndex = 0
    for (const hazard of round.snapshot.items?.hazards ?? []) {
      const shuttle = hazard.kind === 'shuttlecock'
      const index = shuttle ? shuttleIndex++ : peelIndex++
      const mesh = shuttle ? shuttlePool[index]?.mesh : peelPool[index]?.mesh
      if (!mesh) continue
      const p = pointAt(hazard.s, grandPrixPath, driveSampleA)
      mesh.position.set(p.x + Math.cos(p.yaw) * hazard.lat, p.y + (shuttle ? 0.55 : 0.14), p.z - Math.sin(p.yaw) * hazard.lat)
      mesh.rotation.set(shuttle ? Math.PI / 2 : 0, p.yaw, 0)
      setPoolMeshEnabled(mesh, shuttle ? onlineShuttleEnabled : onlinePeelEnabled, index, true)
    }
    for (; shuttleIndex < shuttlePool.length; shuttleIndex++) {
      setPoolMeshEnabled(shuttlePool[shuttleIndex].mesh, onlineShuttleEnabled, shuttleIndex, false)
    }
    for (; peelIndex < peelPool.length; peelIndex++) {
      setPoolMeshEnabled(peelPool[peelIndex].mesh, onlinePeelEnabled, peelIndex, false)
    }
    for (let i = 0; i < allLanternSlots.length; i++) {
      const slot = allLanternSlots[i]
      const enabled = !slot.extraNight && (round.snapshot.items?.lanterns[i] ?? 0) <= serverTime
      if (slot.mesh && onlineLanternEnabled[i] !== enabled) {
        onlineLanternEnabled[i] = enabled
        slot.mesh.setEnabled(enabled)
      }
    }
    for (let i = 0; i < renderOrder.length; i++) {
      const target = round.snapshot.cars[renderOrder[i]]
      const car = drive[i]
      const falling = target.fallSec !== undefined
      const rescued = target.total - car.total > kiteSegment.gapEndS - kiteSegment.gapStartS
      const predict = i === 0 && !falling && !target.kite && !target.wobble && target.finishTick === null
      const prevHeading = car.heading
      const previousWorldYaw = car.yawTrack + car.heading
      interpolateRaceCar(car, target, falling || rescued ? 1 : alpha, predict ? steerInput : 0, dt)
      if (i === 0 && dt > 0) {
        const rawRate = turnDelta(prevHeading, car.heading) / dt
        car.yawRate += (rawRate - car.yawRate) * Math.min(1, dt * 10)
      }
      car.boostUntil = target.boost ? now + 100 : 0
      car.kiteUntil = target.kite ? now + 100 : 0
      car.wobbleUntil = target.wobble ? now + 100 : 0
      if (i === 0 && (target.carveLevel ?? 0) > car.carve.level) raceAudioListener?.('carve', target.carveLevel)
      car.carve.active = !!target.carve
      car.carve.level = target.carveLevel ?? 0
      car.carve.sign = target.carveSign ?? 0
      car.manualDrift.hopLift = target.driftHop ?? 0
      if (target.jump) {
        car.jump.active = target.jump.active
        car.jump.gap = target.jump.gap
        car.jump.elapsed = target.jump.elapsed
        car.jump.trickAt = target.jump.trickAt
      } else cancelRaceJump(car.jump)
      car.trickLeftSec = Math.max(0, ((target.trickUntil ?? 0) - serverTime) / 1000)
      car.xuCount = target.xuCount ?? 0
      car.pickupSeq = target.pickupSeq ?? 0
      car.drafting = !!target.drafting
      if (i === 0) {
        hudState.xuCount = Math.min(10, car.xuCount)
        const total = target.coinsCollected ?? onlineCoinTotal
        const collected = Math.max(0, total - onlineCoinTotal)
        if (collected) {
          coinsCollected += collected
          coinListener?.(collected)
          raceAudioListener?.('coin', 1)
        }
        onlineCoinTotal = total
        const mask = target.coinMask ?? 0
        if (mask !== onlineCoinMask) {
          for (let c = 0; c < coinMeshes.length; c++) {
            const bit = 2 ** c
            const enabled = Math.floor(mask / bit) % 2 === 0
            if (onlineCoinMask < 0 || enabled !== (Math.floor(onlineCoinMask / bit) % 2 === 0)) {
              coinMeshes[c].setEnabled(enabled)
            }
          }
          onlineCoinMask = mask
        }
        const released = target.driftReleaseTick ?? 0
        if (released > onlineDriftReleaseTick && target.driftReleaseLevel) {
          if (!raceFxSuppressed && !reducedMotion) emitDriftRelease(target.driftReleaseLevel)
          playerPose.boostStartSeq++
          raceAudioListener?.('boost', target.driftReleaseLevel)
        }
        onlineDriftReleaseTick = released
        const count = target.itemUseCount
        if (!round.itemEventsBaseline && count !== undefined && onlineItemUseCount !== undefined && count > onlineItemUseCount) {
          if (target.usedItem === 'thermos' || target.usedItem === 'thermos3') raceAudioListener?.('thermos')
          if (target.usedItem === 'kiteTow') raceAudioListener?.('kite')
          if (target.usedItem === 'bicycleBell') raceAudioListener?.('bell')
          if (target.usedItem === 'mangoPeel') raceAudioListener?.('peel')
          if (target.usedItem === 'shuttlecock') raceAudioListener?.('shuttle')
        }
        onlineItemUseCount = count
        round.itemEventsBaseline = false
      }
      car.yawTrack = pointAt(car.total, grandPrixPath, driveSampleA).yaw
      if (i > 0 && dt > 0) {
        const rawRate = racerWorldYawRate(previousWorldYaw, car.yawTrack + car.heading, dt)
        car.yawRate += (rawRate - car.yawRate) * Math.min(1, dt * 10)
      }
      poseDrive(i, now, target.fallSec)
    }
    hudState.speed = drive[0].speed
    hudState.edge = isInRumbleZone(drive[0].lat)
    hudState.boost = now < drive[0].boostUntil
    hudState.drafting = drive[0].drafting
    if (dt > 0) {
      const rawAccel = (drive[0].speed - prevPlayerSpeed) / dt
      playerPose.accel += (rawAccel - playerPose.accel) * Math.min(1, dt * 12)
      prevPlayerSpeed = drive[0].speed
      const yawNow = playerPose.yaw
      if (prevOnlineYawValid) {
        const rawYawRate = turnDelta(prevOnlineYaw, yawNow) / dt
        playerPose.yawRate += (rawYawRate - playerPose.yawRate) * Math.min(1, dt * 10)
      }
      prevOnlineYaw = yawNow
      prevOnlineYawValid = true
    }
    const onlineBoostNow = now < drive[0].boostUntil
    if (!prevPlayerBoost && onlineBoostNow) playerPose.boostStartSeq++
    prevPlayerBoost = onlineBoostNow
    playerPose.boost = onlineBoostNow
    updatePickupMagnet()
    updateDriftNeon(now)
    updateDriftRing(now)
    stepRaceParticles(dt, now)
  }

  function stepRaceFrame() {
    if (!racing) {
      if (neonLayerVisible && neonLayer) {
        const nowIdle = performance.now()
        neonLayer.update(nowIdle)
        neonLayer.writeTrails(nowIdle)
      }
      stepRaceFxIdle()
      return
    }
    const now = performance.now()
    if (raceDiagnostics) raceDiagnostics.record('tick', now, { paused: !!pausedAt, hidden: document.hidden, online: !!onlineRound, phase: finishingStage, countdown: countdownUntil > 0, flyover: flyoverUntil > 0, hudSec: hudState.elapsedSec })
    if (onlineRound) {
      if (onlineRound.active) {
        const elapsed = Math.max(0, now - lastFrameAt)
        onlineRound.steer(steerInput, now, throttleInput, brakeInput, driftInput)
        poseOnlineRound(onlineRound, now, 1 - Math.exp(-elapsed / 55), Math.min(elapsed, 50) / 1000)
        neonLayer?.update(now)
        neonLayer?.writeTrails(now)
        lastFrameAt = now
      }
      return
    }
    if (pausedAt) return

    if (finishingStage === 'slowmo') {
      const dt = Math.min(0.02, Math.max(0.001, (now - lastFrameAt) / 1000)) * 0.35
      lastFrameAt = now
      const remaining = Math.max(0, stageUntil - now) / 600
      for (let i = 0; i < racers.length; i++) {
        const d = drive[i]
        d.speed = finishSpeeds[i] * remaining
        d.total += d.speed * dt
        d.yawTrack = pointAt(d.total, grandPrixPath, driveSampleA).yaw
        poseDrive(i, now)
      }
      neonLayer?.update(now)
      neonLayer?.writeTrails(now)
      stepRaceParticles(dt, now)
      if (now >= stageUntil) {
        finishingStage = 'podium'
        stageUntil = now + 3000
        hudState.cameraBlendAt = now
        hudState.podium = true
        arrangePodium(pendingResult?.order ?? [0, 1, 2], now, true)
      }
      return
    }

    if (finishingStage === 'podium') {
      if (hudState.finish && stageUntil - now <= 2400) hudState.finish.show = false
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000))
      lastFrameAt = now
      arrangePodium(pendingResult?.order ?? [0, 1, 2], now)
      neonLayer?.update(now)
      neonLayer?.writeTrails(now)
      stepRaceParticles(dt, now)
      if (now >= stageUntil) finalizeRaceResult()
      return
    }

    if (flyoverUntil > 0) {
      if (now < flyoverUntil) {
        hudState.flyover = true
        animateGridFlags(now, false)
        for (let i = 0; i < racers.length; i++) if (racers[i].isEnabled()) poseDrive(i, now)
        lastFrameAt = now
        return
      }
      skipFlyover()
      return
    }

    if (countdownUntil > 0) {
      if (now < countdownUntil) {
        const rem = countdownUntil - now
        const sec = countdownSeconds(rem)
        hudState.countdown = sec
        const open = isPushOffWindowOpen(rem)
        if (open && !hudState.pushOffOpen) raceAudioListener?.('pushOffTick')
        hudState.pushOffOpen = open
        hudState.pushOffClosesAt = countdownUntil - PUSH_OFF_WINDOW.minMs
        setStartLights(startLightStateForCountdown(rem, true))
        animateGridFlags(now, false)
        for (let i = 0; i < racers.length; i++) if (racers[i].isEnabled()) poseDrive(i, now)
        neonLayer?.setCountdown(sec, false)
        neonLayer?.update(now)
        neonLayer?.writeTrails(now)
        if (sec !== lastCountdownSent) {
          lastCountdownSent = sec
          raceAudioListener?.('countdown')
        }
        lastFrameAt = now
        return
      }
      // Green light: release the pack and apply queued push-off result.
      countdownUntil = 0
      hudState.countdown = 0
      hudState.pushOffOpen = false
      raceAudioListener?.('go')
      neonLayer?.setCountdown(0, true)
      if (queuedPushOff === 'boost') {
        drive[0].boostUntil = extendBoostUntil(0, now, PUSH_OFF_BOOST_MS)
        drive[0].pushOffLeftSec = 0.65
        raceAudioListener?.('boost', 2)
        showCallout('pushOff', now, 1100)
      } else if (queuedPushOff === 'wobble') {
        drive[0].wobbleUntil = now + PUSH_OFF_EARLY_WOBBLE_MS
        raceAudioListener?.('rock')
        showCallout('pushOffEarly', now, 1100)
      } else if (pushOffAttempted) {
        showCallout('pushOffLate', now, 1100)
      }
      raceStartAt = now
      lapStartAt = now
      lastFrameAt = now
    }

    setStartLights(2)
    animateGridFlags(now, now - raceStartAt < 1800)
    updateZoneEffects(now)
    const rawElapsedMs = Math.max(0, now - lastFrameAt)
    const simSpanMs = Math.min(rawElapsedMs, 250)
    if (rawElapsedMs > simSpanMs) {
      shiftOfflineDeadlines(lastFrameAt, rawElapsedMs - simSpanMs)
    }
    let simNow = lastFrameAt
    let remainingMs = simSpanMs
    if (remainingMs <= 0) {
      stepDrive(0.001, now)
      if (racing && finishingStage === 'none' && drive[0].total >= raceDistance) {
        finishRace(now)
        stepRaceParticles(0, now)
      }
    } else {
      while (remainingMs > 0) {
        const stepMs = Math.min(25, remainingMs)
        simNow += stepMs
        remainingMs -= stepMs
        stepDrive(stepMs / 1000, simNow)
        if (!racing || finishingStage !== 'none') break
        if (drive[0].total >= raceDistance) {
          finishRace(simNow)
          stepRaceParticles(0, simNow)
          break
        }
      }
    }
    if (raceDiagnostics) raceDiagnostics.record('step', now, { rawElapsedMs, simSpanMs, cutMs: rawElapsedMs - simSpanMs, processedMs: simSpanMs - remainingMs, hudSec: hudState.elapsedSec, hidden: document.hidden })
    lastFrameAt = now
    if (racing && finishingStage === 'none') {
      neonLayer?.update(now)
      neonLayer?.writeTrails(now)
      stepRaceParticles(Math.min(0.05, simSpanMs / 1000), now)
    }
  }

  function shiftOfflineDeadlines(fromAt: number, span: number) {
    if (span <= 0) return
    lastFrameAt += span
    raceStartAt += span
    lapStartAt += span
    if (playerDraftFlashUntil > fromAt) playerDraftFlashUntil += span
    if (calloutUntil > fromAt) calloutUntil += span
    shiftRaceContactDeadlines(drive, contactCooldowns, fromAt, fromAt + span)
    for (const d of drive) {
      if (d.boostUntil > fromAt) d.boostUntil += span
      if (d.wobbleUntil > fromAt) d.wobbleUntil += span
      if (d.kiteUntil > fromAt) d.kiteUntil += span
      if (d.draftBoostUntil > fromAt) d.draftBoostUntil += span
    }
    for (const slot of allLanternSlots) if (slot.respawnAt > fromAt) slot.respawnAt += span
    shiftRaceItemDeadlines(drive, peelPool, fromAt, span)
  }

  function setRacePaused(paused: boolean) {
    if (raceDiagnostics) raceDiagnostics.record('pause', performance.now(), { requested: paused, racing, hidden: document.hidden })
    if (!racing) return
    if (paused) {
      if (!pausedAt) {
        pausedAt = performance.now()
        resetDrift()
        steerInput = 0
        throttleInput = 0
        brakeInput = 0
        raceRollListener?.(0, false, false)
      }
      return
    }
    if (!pausedAt) return
    const now = performance.now()
    const span = now - pausedAt
    clock.pausedAt = pausedAt
    clock.lastFrameAt = lastFrameAt
    clock.raceStartAt = raceStartAt
    clock.lapStartAt = lapStartAt
    clock.countdownUntil = countdownUntil
    clock.boostUntil = drive[0].boostUntil
    clock.wobbleUntil = drive[0].wobbleUntil
    clock.kiteUntil = drive[0].kiteUntil
    clock.draftBoostUntil = drive[0].draftBoostUntil
    shiftRaceClock(clock, pausedAt, now)
    if (!onlineRound) {
      shiftRaceContactDeadlines(drive, contactCooldowns, pausedAt, now)
      shiftRaceItemDeadlines(drive, peelPool, pausedAt, span)
    }
    pausedAt = 0
    lastFrameAt = clock.lastFrameAt
    raceStartAt = clock.raceStartAt
    lapStartAt = clock.lapStartAt
    countdownUntil = clock.countdownUntil
    drive[0].boostUntil = clock.boostUntil
    drive[0].wobbleUntil = clock.wobbleUntil ?? 0
    drive[0].kiteUntil = clock.kiteUntil ?? 0
    drive[0].draftBoostUntil = clock.draftBoostUntil ?? 0
    if (flyoverUntil > 0) flyoverUntil += span
    if (stageUntil > 0) stageUntil += span
    for (let i = 1; i < drive.length; i++) {
      if (drive[i].boostUntil > 0) drive[i].boostUntil += span
      if (drive[i].wobbleUntil > 0) drive[i].wobbleUntil += span
      if (drive[i].kiteUntil > 0) drive[i].kiteUntil += span
      if (drive[i].draftBoostUntil > 0) drive[i].draftBoostUntil += span
    }
    for (const slot of allLanternSlots) if (slot.respawnAt > 0) slot.respawnAt += span
  }

  function ensureWheelEffects() {
    if (!neonTrack || reducedMotion || racerBlur.length) return
    const blurMaterial = paint('race wheel blur', '#aabbca')
    blurMaterial.alpha = 0.14
    const rimMaterial = paint('race boost rim', '#7ff4ff', 0.25)
    for (const wheels of racerWheels) {
      const blurDiscs: Mesh[] = []
      const boostRims: Mesh[] = []
      for (let wheel = 0; wheel < 2; wheel++) {
        const axle = wheels[wheel].parent
        const side = 2 * wheel - 1
        const disc = CreateCylinder('wheel blur disc', { diameter: 0.54, height: 0.004, tessellation: 20 }, scene)
        disc.parent = axle
        disc.position.x = side * 0.045
        disc.rotation.z = Math.PI / 2
        disc.material = blurMaterial
        disc.isPickable = false
        disc.setEnabled(false)
        blurDiscs.push(disc)
        const rim = CreateTorus('wheel boost glow', { diameter: 0.61, thickness: 0.012, tessellation: 24 }, scene)
        rim.parent = axle
        rim.position.x = side * 0.054
        rim.rotation.z = Math.PI / 2
        rim.material = rimMaterial
        rim.isPickable = false
        rim.setEnabled(false)
        boostRims.push(rim)
      }
      racerBlur.push(blurDiscs)
      racerBoostRims.push(boostRims)
    }
  }

  function startRace(opts?: RaceStartOptions): Promise<RaceResult> {
    if (racePromise) return racePromise
    resetGrid(opts)
    ensureWheelEffects()
    pausedAt = 0
    const now = performance.now()
    raceStartAt = now
    lastFrameAt = now
    onlineRound = opts?.online
    if (onlineRound) {
      hudState.xuCount = 0
      onlineItemUseCount = undefined
      const snapshot = onlineRound.snapshot
      onlineDriftReleaseTick = snapshot.cars.find(car => car.id === onlineRound!.seat)?.driftReleaseTick ?? 0
      onlineCoinTotal = snapshot.cars.find(car => car.id === onlineRound!.seat)?.coinsCollected ?? 0
      renderOrder = raceRenderOrder(snapshot, onlineRound.seat)
      for (const slot of racerSlots) {
        previousRaceLooks.push(slot.look)
        const gridIndex = renderOrder[slot.index]
        const profile = RACER_PROFILES[gridIndex]
        const seat = snapshot.seats.find(item => item.id === snapshot.cars[gridIndex]?.id)
        if (!profile) continue
        const appearance = readAppearance(seat?.look ?? null)
        const look = seat ? lookFromAppearance(appearance, profile.jersey, profile.ink)
          : ELDER_LOOKS[profile.id] ?? lookFromAppearance(undefined, profile.jersey, profile.ink)
        slot.look = { ...look, number: profile.number }
        populateRacerVisuals(slot)
        applyRacerAccent(slot.index, seat && !wearsClubShirt(appearance) ? neonAccent(look.jersey) : racerAccentFor(gridIndex))
        if (seat?.name && slot.index !== 0) onlineNameTags.push(createNameTag(slot.root, seat.name, paint, 1.78))
      }
      flyoverUntil = 0
      countdownUntil = 0
      hudState.countdown = 0
      for (const coin of coinMeshes) coin.setEnabled(true)
      resetOnlinePoseCache()
      ensureGridFlags()
      gridFlagsRoot?.setEnabled(true)
      setStartLights(2)
      racing = true
      poseOnlineRound(onlineRound, now, 1)
      racePromise = new Promise<RaceResult>(resolve => { settle = resolve })
      return racePromise
    }
    if (opts?.flyover && !reducedMotion) {
      flyoverUntil = now + 3000
      countdownUntil = 0
      hudState.flyover = true
      hudState.countdown = 0
    } else {
      flyoverUntil = 0
      countdownUntil = now + 3000
      hudState.countdown = countdownSeconds(3000)
      lastCountdownSent = hudState.countdown
      raceAudioListener?.('countdown')
    }
    ensureGridFlags()
    gridFlagsRoot?.setEnabled(true)
    animateGridFlags(now, false)
    ensureZoneProps()
    setStartLights(1)
    clearRaceFx()
    raceFxPool.setEnabled(false)
    racing = true
    racePromise = new Promise<RaceResult>((resolve) => { settle = resolve })
    return racePromise
  }
  return {
    racers,
    raceRoot,
    startRace,
    quitRace,
    setGlowHook,
    setRacePaused,
    boostRace,
    triggerRaceAction,
    useRaceItem,
    skipFlyover,
    setSteer,
    setThrottle,
    setBrake,
    setDrift,
    resetDrift,
    isTrickZoneActive,
    setBoost,
    setRaceEquippedParts: applyEquippedParts,
    racerPose,
    stepRaceFrame,
    setCoinListener,
    setRaceAudioListener,
    raceHud,
    setUnderwaterQuality,
    setRaceFxEnabled,
    clearRaceFx: clearRaceParticles,
    stepRaceFxIdle,
    setCityNeon,
    stepCityNeon,
  }
}
